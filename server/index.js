import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  ATTACHMENTS_DIR,
  db,
  initSchema,
  seedIfEmpty,
  createStarterSampleForUser,
  getBootstrapDataForUser,
  getMemberRole,
  createNotification,
  resolveGroupPath,
  collectGroupTreeIds,
  recordProjectAudit,
  mapIssueRow,
  mapProjectRow,
  mapGroupRow,
  mapReleaseRow,
  mapAutomationRow,
  mapFormRow,
  mapKbRow,
  DEFAULT_WORKFLOW_CONFIG,
  DEFAULT_PROJECT_INTEGRATIONS,
} from './db.js';
import {
  DEFAULT_PREFERENCES,
  checkRateLimit,
  clearFailedLogins,
  computeInitials,
  createSession,
  deleteSessionByReq,
  getAuthenticatedUser,
  getClearSessionCookieHeader,
  getSessionCookieHeader,
  hashPassword,
  isValidEmail,
  listUserSessions,
  recordFailedLogin,
  revokeUserSession,
  sanitizeUser,
  verifyPassword,
} from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

initSchema();
seedIfEmpty(false);

const STATUS_LABELS = {
  triage: 'Triagem',
  todo: 'Por Fazer',
  in_progress: 'Em Curso',
  in_review: 'Em Revisão',
  done: 'Concluído',
  canceled: 'Cancelado',
};

const PRIORITY_LABELS = {
  urgent: 'Urgente',
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
  none: 'Nenhuma',
};

const TYPE_LABELS = {
  epic: 'Épico',
  story: 'História',
  task: 'Tarefa',
  feature: 'Funcionalidade',
  bug: 'Bug',
  improvement: 'Melhoria',
  chore: 'Manutenção',
  incident: 'Incidente (ITSM)',
  service_request: 'Pedido de Serviço',
  change: 'Alteração (Change)',
};

const APPROVAL_LABELS = {
  none: 'Sem aprovação exigida',
  pending: 'Aguardar Aprovação',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
};

const COLOR_NAMES = {
  '#007CFF': 'Azul Elétrico',
  '#38A3FF': 'Azul Celeste',
  '#0052CC': 'Azul Cobalto',
  '#0091EA': 'Azul Oceano',
  '#00B8D9': 'Turquesa',
  '#2962FF': 'Azul Safira',
};

function describeColor(hex) {
  const up = String(hex || '').toUpperCase();
  return COLOR_NAMES[up] || 'Azul Personalizado';
}

const AVATAR_COLORS = ['#007CFF', '#0052CC', '#2979FF', '#0091EA', '#0288D1'];

function canEditContent(member) {
  return Boolean(member && ['owner', 'admin', 'editor'].includes(member.role));
}

function canManageProject(member) {
  return Boolean(member && ['owner', 'admin'].includes(member.role));
}

function canInviteMembers(member) {
  return Boolean(member && (['owner', 'admin'].includes(member.role) || Number(member.can_invite) === 1));
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const sseClients = new Map(); // userId -> Set<ServerResponse>

function addSseClient(userId, res) {
  if (!sseClients.has(userId)) sseClients.set(userId, new Set());
  sseClients.get(userId).add(res);
}

function removeSseClient(userId, res) {
  const set = sseClients.get(userId);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) sseClients.delete(userId);
}

function sendSseToUser(userId, event, data) {
  const set = sseClients.get(userId);
  if (!set || set.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const clientRes of [...set]) {
    try {
      clientRes.write(payload);
    } catch {
      removeSseClient(userId, clientRes);
    }
  }
}

function broadcastProjectSync(projectId, actorId = null, reason = 'update') {
  if (!projectId) return;
  const members = db.prepare('SELECT user_id FROM project_members WHERE project_id = ?').all(projectId);
  for (const m of members) {
    sendSseToUser(m.user_id, 'sync', { projectId, actorId, reason, ts: Date.now() });
  }
}

function pushNotification(opts) {
  const notif = createNotification(opts);
  if (notif) {
    sendSseToUser(notif.userId, 'notification', notif);
  }
  return notif;
}

function extractMentionedUserIds(projectId, content) {
  const text = String(content || '').trim();
  if (!text.includes('@')) return [];
  const members = db
    .prepare(
      `SELECT u.id, u.name, u.email
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = ?`
    )
    .all(projectId);
  const matched = new Set();
  for (const m of members) {
    const fullName = String(m.name || '').trim().toLowerCase();
    const firstName = fullName.split(/\s+/)[0] || '';
    const emailLocal = String(m.email || '').split('@')[0]?.toLowerCase() || '';
    const slug = fullName.replace(/\s+/g, '');
    const candidates = [fullName, slug, firstName, emailLocal].filter((c) => c.length >= 2);
    for (const cand of candidates) {
      const escaped = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(^|\\s)@${escaped}(?=$|[\\s.,:;!?\\)\\]])`, 'i');
      if (re.test(text)) {
        matched.add(m.id);
        break;
      }
    }
  }
  return [...matched];
}

function isSafeWebhookUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    const h = u.hostname.toLowerCase();
    if (h === '169.254.169.254' || h === 'metadata.google.internal') return null;
    return u.toString();
  } catch {
    return null;
  }
}

function buildWebhookPayload(integ, eventName, summaryText, extra = {}) {
  const url = String(integ?.targetUrl || '').toLowerCase();
  const provider = String(integ?.provider || '').toLowerCase();
  if (provider === 'slack' || url.includes('hooks.slack.com')) {
    return { text: summaryText, ...extra };
  }
  if (url.includes('discord.com/api/webhooks') || url.includes('discordapp.com/api/webhooks')) {
    return { content: summaryText, ...extra };
  }
  return {
    event: eventName,
    source: 'Giro',
    text: summaryText,
    timestamp: new Date().toISOString(),
    ...extra,
  };
}

function dispatchProjectWebhooks(projectRow, eventName, summaryText, extra = {}) {
  if (!projectRow?.integrations_json) return;
  let integrations = [];
  try {
    integrations = JSON.parse(projectRow.integrations_json || '[]');
  } catch {
    return;
  }
  for (const integ of integrations) {
    if (!integ?.connected || !integ?.targetUrl) continue;
    const url = isSafeWebhookUrl(integ.targetUrl);
    if (!url) continue;
    const lowerUrl = url.toLowerCase();
    if (lowerUrl.includes('slack.com/app_redirect')) continue;
    const looksLikeHook =
      lowerUrl.includes('hooks.slack.com') ||
      lowerUrl.includes('discord.com/api/webhooks') ||
      lowerUrl.includes('discordapp.com/api/webhooks') ||
      lowerUrl.includes('webhook') ||
      lowerUrl.startsWith('http://127.0.0.1') ||
      lowerUrl.startsWith('http://localhost');
    if (!looksLikeHook) continue;
    const body = JSON.stringify(buildWebhookPayload(integ, eventName, summaryText, extra));
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Giro-Webhook/1.0' },
      body,
      signal: AbortSignal.timeout(4000),
    }).catch(() => {});
  }
}

function formatBytesLabel(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, bytes || 0)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function removeStoredAttachments(attachments) {
  for (const att of attachments || []) {
    if (att?.storedName) {
      const safeBase = path.basename(att.storedName);
      const filePath = path.join(ATTACHMENTS_DIR, safeBase);
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {
        // ignore cleanup failure
      }
    }
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 7_000_000) reject(new HttpError(413, 'Payload demasiado grande (máximo 4 MB por ficheiro).'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function addSystemActivity(issueId, userId, content) {
  const act = {
    id: crypto.randomUUID(),
    issueId,
    userId,
    kind: 'system',
    content,
    createdAt: new Date().toISOString(),
  };
  db.prepare(
    'INSERT INTO activities (id, issue_id, user_id, kind, content, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(act.id, act.issueId, act.userId, act.kind, act.content, act.createdAt);
  return act;
}

function evaluateAutomationsForIssue({ projectId, issueRow, triggerType, actorUser }) {
  const rules = db
    .prepare('SELECT * FROM automations WHERE project_id = ? AND enabled = 1 AND trigger_type = ?')
    .all(projectId, triggerType);

  if (rules.length === 0) return [];
  const generatedActivities = [];
  const now = new Date().toISOString();

  for (const rule of rules) {
    let matches = false;
    if (rule.condition_type === 'always') matches = true;
    else if (rule.condition_type === 'priority_is_urgent' && issueRow.priority === 'urgent') matches = true;
    else if (rule.condition_type === 'type_is_bug' && (issueRow.type === 'bug' || issueRow.type === 'incident')) matches = true;
    else if (rule.condition_type === 'type_is_incident' && issueRow.type === 'incident') matches = true;
    else if (rule.condition_type === 'status_is_in_review' && issueRow.status === 'in_review') matches = true;

    if (!matches) continue;

    let actionDesc = '';
    if (rule.action_type === 'assign_to_creator' && !issueRow.assignee_id) {
      db.prepare('UPDATE issues SET assignee_id = ?, updated_at = ? WHERE id = ?').run(actorUser.id, now, issueRow.id);
      issueRow.assignee_id = actorUser.id;
      actionDesc = `Atribuiu automaticamente a ${actorUser.name}`;
    } else if (rule.action_type === 'set_status_in_progress' && issueRow.status !== 'in_progress') {
      db.prepare("UPDATE issues SET status = 'in_progress', updated_at = ? WHERE id = ?").run(now, issueRow.id);
      issueRow.status = 'in_progress';
      actionDesc = 'Moveu automaticamente para Em Curso';
    } else if (rule.action_type === 'require_approval' && issueRow.approval_status === 'none') {
      db.prepare("UPDATE issues SET approval_status = 'pending', updated_at = ? WHERE id = ?").run(now, issueRow.id);
      issueRow.approval_status = 'pending';
      actionDesc = 'Exigiu aprovação (Aguardar Aprovação)';
    } else if (rule.action_type === 'add_qa_subtasks') {
      const subs = JSON.parse(issueRow.subtasks_json || '[]');
      const newSubs = [
        ...subs,
        { id: crypto.randomUUID(), title: 'Reproduzir e isolar causa raiz', done: false },
        { id: crypto.randomUUID(), title: 'Validar correção em ambiente de testes', done: false },
      ];
      db.prepare('UPDATE issues SET subtasks_json = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(newSubs),
        now,
        issueRow.id
      );
      issueRow.subtasks_json = JSON.stringify(newSubs);
      actionDesc = 'Adicionou checklist automática de QA';
    } else if (rule.action_type === 'post_comment') {
      actionDesc = rule.action_payload || 'Regra automática executada';
    }

    if (actionDesc) {
      db.prepare('UPDATE automations SET runs_count = runs_count + 1, last_run_at = ? WHERE id = ?').run(now, rule.id);
      generatedActivities.push(
        addSystemActivity(issueRow.id, actorUser.id, `[Automação: ${rule.name}] ${actionDesc}`)
      );
      recordProjectAudit({
        projectId,
        actorUser,
        entityType: 'automation',
        entityId: rule.id,
        entityLabel: `${rule.name} → ${issueRow.key}`,
        action: 'executed',
        summary: `Automação "${rule.name}" executada em ${issueRow.key}: ${actionDesc}`,
        changes: [{ field: 'Regra', from: rule.trigger_type, to: actionDesc }],
      });
    }
  }

  return generatedActivities;
}

function updateIssueRow(id, patch, actorUser) {
  const actorId = typeof actorUser === 'string' ? actorUser : actorUser.id;
  const current = db.prepare('SELECT * FROM issues WHERE id = ?').get(id);
  if (!current) return null;

  const projectRow = db.prepare('SELECT * FROM projects WHERE id = ?').get(current.project_id);
  let workflowConfig = DEFAULT_WORKFLOW_CONFIG;
  try {
    if (projectRow?.workflow_json) {
      workflowConfig = { ...DEFAULT_WORKFLOW_CONFIG, ...JSON.parse(projectRow.workflow_json) };
    }
  } catch {}

  const now = new Date().toISOString();
  let nextStatus = patch.status !== undefined ? patch.status : current.status;
  let nextApproval = patch.approvalStatus !== undefined ? patch.approvalStatus : current.approval_status;
  let nextAssignee = patch.assigneeId !== undefined ? patch.assigneeId : current.assignee_id;

  // Enforce project workflow lock & strict state transitions
  const statusChanged = nextStatus !== current.status;
  const callerMember = typeof actorUser === 'object' ? getMemberRole(current.project_id, actorUser.id) : null;
  if (workflowConfig.lockDoneIssues && current.status === 'done') {
    if (!statusChanged) {
      throw new HttpError(
        409,
        `A tarefa ${current.key} está Concluída e bloqueada pelo workflow do projeto. Reabre o estado antes de editar.`
      );
    }
    if (callerMember && !['owner', 'admin'].includes(callerMember.role)) {
      throw new HttpError(
        409,
        `Apenas o Proprietário ou Administradores podem reabrir tarefas Concluídas (${current.key}).`
      );
    }
  }

  if (statusChanged && workflowConfig.strictTransitions) {
    const allowed = workflowConfig.allowedTransitions?.[current.status];
    if (Array.isArray(allowed) && !allowed.includes(nextStatus)) {
      throw new HttpError(
        409,
        `Transição não permitida pelo workflow: "${STATUS_LABELS[current.status] || current.status}" → "${STATUS_LABELS[nextStatus] || nextStatus}".`
      );
    }
  }

  // Enforce project workflow rules automatically
  if (nextStatus === 'in_review' && current.status !== 'in_review' && workflowConfig.requireApprovalOnReview) {
    if (nextApproval === 'none') nextApproval = 'pending';
  }
  if (nextStatus === 'in_progress' && current.status !== 'in_progress' && workflowConfig.autoAssignCreatorOnInProgress) {
    if (!nextAssignee) nextAssignee = actorId;
  }

  const next = {
    title: patch.title !== undefined ? String(patch.title).trim() || current.title : current.title,
    description: patch.description !== undefined ? String(patch.description) : current.description,
    status: nextStatus,
    priority: patch.priority !== undefined ? patch.priority : current.priority,
    type: patch.type !== undefined ? patch.type : current.type,
    epic_id: patch.epicId !== undefined ? patch.epicId : current.epic_id,
    release_id: patch.releaseId !== undefined ? patch.releaseId : current.release_id,
    assignee_id: nextAssignee,
    reporter_id: patch.reporterId !== undefined ? patch.reporterId : current.reporter_id,
    sprint_id: patch.sprintId !== undefined ? patch.sprintId : current.sprint_id,
    estimate: patch.estimate !== undefined ? patch.estimate : current.estimate,
    time_spent_hours: patch.timeSpentHours !== undefined ? Number(patch.timeSpentHours) : Number(current.time_spent_hours || 0),
    time_estimate_hours:
      patch.timeEstimateHours !== undefined
        ? patch.timeEstimateHours !== null
          ? Number(patch.timeEstimateHours)
          : null
        : current.time_estimate_hours,
    start_date: patch.startDate !== undefined ? patch.startDate : current.start_date,
    due_date: patch.dueDate !== undefined ? patch.dueDate : current.due_date,
    component: patch.component !== undefined ? String(patch.component) : current.component || '',
    environment: patch.environment !== undefined ? String(patch.environment) : current.environment || '',
    approval_status: nextApproval,
    labels_json:
      patch.labels !== undefined
        ? JSON.stringify(patch.labels)
        : patch.labelIds !== undefined
        ? JSON.stringify(patch.labelIds)
        : current.labels_json,
    subtasks_json:
      patch.subtasks !== undefined
        ? JSON.stringify(
            patch.subtasks.map((s) => ({
              id: s.id,
              title: s.title,
              done: Boolean(s.done ?? s.completed),
              completed: Boolean(s.done ?? s.completed),
            }))
          )
        : current.subtasks_json,
    blocked_by_json:
      patch.blockedBy !== undefined
        ? JSON.stringify(
            Array.isArray(patch.blockedBy)
              ? patch.blockedBy
              : patch.blockedBy
              ? [String(patch.blockedBy)]
              : []
          )
        : current.blocked_by_json,
    links_json: patch.links !== undefined ? JSON.stringify(patch.links) : current.links_json || '[]',
    attachments_json: patch.attachments !== undefined ? JSON.stringify(patch.attachments) : current.attachments_json || '[]',
    position: patch.position !== undefined ? Number(patch.position) : patch.order !== undefined ? Number(patch.order) : current.position,
  };

  db.prepare(`
    UPDATE issues SET
      title = ?, description = ?, status = ?, priority = ?, type = ?,
      epic_id = ?, release_id = ?, assignee_id = ?, reporter_id = ?, sprint_id = ?,
      estimate = ?, time_spent_hours = ?, time_estimate_hours = ?,
      start_date = ?, due_date = ?, component = ?, environment = ?, approval_status = ?,
      labels_json = ?, subtasks_json = ?, blocked_by_json = ?, links_json = ?, attachments_json = ?,
      position = ?, updated_at = ?
    WHERE id = ?
  `).run(
    next.title, next.description, next.status, next.priority, next.type,
    next.epic_id, next.release_id, next.assignee_id, next.reporter_id, next.sprint_id,
    next.estimate, next.time_spent_hours, next.time_estimate_hours,
    next.start_date, next.due_date, next.component, next.environment, next.approval_status,
    next.labels_json, next.subtasks_json, next.blocked_by_json, next.links_json, next.attachments_json,
    next.position, now, id
  );

  const generatedActivities = [];
  const auditChanges = [];

  if (next.title !== current.title) {
    auditChanges.push({ field: 'Título', from: current.title, to: next.title });
  }
  if (next.status !== current.status) {
    const fromLabel = STATUS_LABELS[current.status] || current.status;
    const toLabel = STATUS_LABELS[next.status] || next.status;
    generatedActivities.push(
      addSystemActivity(id, actorId, `Alterou o estado de "${fromLabel}" para "${toLabel}"`)
    );
    auditChanges.push({ field: 'Estado', from: fromLabel, to: toLabel });
  }
  if (next.priority !== current.priority) {
    const fromP = PRIORITY_LABELS[current.priority] || current.priority;
    const toP = PRIORITY_LABELS[next.priority] || next.priority;
    generatedActivities.push(addSystemActivity(id, actorId, `Alterou a prioridade para "${toP}"`));
    auditChanges.push({ field: 'Prioridade', from: fromP, to: toP });
  }
  if (next.type !== current.type) {
    const fromT = TYPE_LABELS[current.type] || current.type;
    const toT = TYPE_LABELS[next.type] || next.type;
    auditChanges.push({ field: 'Tipo', from: fromT, to: toT });
  }
  if (next.epic_id !== current.epic_id) {
    const oldEp = current.epic_id
      ? db.prepare('SELECT key FROM issues WHERE id = ?').get(current.epic_id)?.key || 'Épico'
      : 'Nenhum';
    const newEp = next.epic_id
      ? db.prepare('SELECT key FROM issues WHERE id = ?').get(next.epic_id)?.key || 'Épico'
      : 'Nenhum';
    auditChanges.push({ field: 'Épico', from: oldEp, to: newEp });
  }
  if (next.release_id !== current.release_id) {
    const oldRel = current.release_id
      ? db.prepare('SELECT name FROM releases WHERE id = ?').get(current.release_id)?.name || 'Versão'
      : 'Sem versão';
    const newRel = next.release_id
      ? db.prepare('SELECT name FROM releases WHERE id = ?').get(next.release_id)?.name || 'Versão'
      : 'Sem versão';
    auditChanges.push({ field: 'Lançamento', from: oldRel, to: newRel });
  }
  if (next.approval_status !== current.approval_status) {
    const fromAp = APPROVAL_LABELS[current.approval_status] || current.approval_status;
    const toAp = APPROVAL_LABELS[next.approval_status] || next.approval_status;
    generatedActivities.push(addSystemActivity(id, actorId, `Aprovação do workflow: "${toAp}"`));
    auditChanges.push({ field: 'Aprovação', from: fromAp, to: toAp });
  }
  if (next.sprint_id !== current.sprint_id) {
    const oldSp = current.sprint_id
      ? db.prepare('SELECT name FROM sprints WHERE id = ?').get(current.sprint_id)?.name || current.sprint_id
      : 'Backlog';
    const newSp = next.sprint_id
      ? db.prepare('SELECT name FROM sprints WHERE id = ?').get(next.sprint_id)?.name || next.sprint_id
      : 'Backlog';
    generatedActivities.push(
      addSystemActivity(id, actorId, next.sprint_id ? `Moveu para o ciclo "${newSp}"` : 'Moveu para o Backlog')
    );
    auditChanges.push({ field: 'Ciclo', from: oldSp, to: newSp });
  }
  if (next.assignee_id !== current.assignee_id) {
    const oldU = current.assignee_id
      ? db.prepare('SELECT name FROM users WHERE id = ?').get(current.assignee_id)?.name || 'Membro'
      : 'Sem responsável';
    const newU = next.assignee_id
      ? db.prepare('SELECT name FROM users WHERE id = ?').get(next.assignee_id)?.name || 'Membro'
      : 'Sem responsável';
    generatedActivities.push(
      addSystemActivity(id, actorId, next.assignee_id ? `Atribuiu a ${newU}` : 'Removeu a atribuição')
    );
    auditChanges.push({ field: 'Responsável', from: oldU, to: newU });
  }
  if (next.estimate !== current.estimate) {
    auditChanges.push({
      field: 'Story Points',
      from: current.estimate ?? '—',
      to: next.estimate ?? '—',
    });
  }
  if (next.time_spent_hours !== Number(current.time_spent_hours || 0)) {
    auditChanges.push({
      field: 'Horas Registadas',
      from: `${current.time_spent_hours || 0}h`,
      to: `${next.time_spent_hours}h`,
    });
  }
  if (next.start_date !== current.start_date) {
    auditChanges.push({
      field: 'Início',
      from: current.start_date || '—',
      to: next.start_date || '—',
    });
  }
  if (next.due_date !== current.due_date) {
    auditChanges.push({
      field: 'Prazo',
      from: current.due_date || '—',
      to: next.due_date || '—',
    });
  }
  if (next.component !== (current.component || '')) {
    auditChanges.push({
      field: 'Componente',
      from: current.component || '—',
      to: next.component || '—',
    });
  }
  if (next.description !== current.description) {
    auditChanges.push({ field: 'Descrição', from: 'anterior', to: 'atualizada' });
  }
  if (next.subtasks_json !== current.subtasks_json) {
    const prevSubs = JSON.parse(current.subtasks_json || '[]');
    const nextSubs = JSON.parse(next.subtasks_json || '[]');
    auditChanges.push({
      field: 'Subtarefas',
      from: `${prevSubs.filter((s) => s.done).length}/${prevSubs.length}`,
      to: `${nextSubs.filter((s) => s.done).length}/${nextSubs.length}`,
    });
  }
  if (next.labels_json !== current.labels_json) {
    auditChanges.push({ field: 'Etiquetas', from: 'anteriores', to: 'atualizadas' });
  }
  if (next.blocked_by_json !== current.blocked_by_json || next.links_json !== (current.links_json || '[]')) {
    auditChanges.push({ field: 'Ligações / Bloqueadores', from: 'anteriores', to: 'atualizados' });
  }
  if (next.attachments_json !== (current.attachments_json || '[]')) {
    const prevAtt = JSON.parse(current.attachments_json || '[]');
    const nextAtt = JSON.parse(next.attachments_json || '[]');
    auditChanges.push({ field: 'Anexos', from: prevAtt.length, to: nextAtt.length });
  }

  // Trigger automations on status or urgent priority change
  const refreshedRow = db.prepare('SELECT * FROM issues WHERE id = ?').get(id);
  if (typeof actorUser === 'object') {
    if (next.status !== current.status) {
      const autoActs = evaluateAutomationsForIssue({
        projectId: current.project_id,
        issueRow: refreshedRow,
        triggerType: 'status_changed',
        actorUser,
      });
      generatedActivities.push(...autoActs);
    }
    if (next.priority === 'urgent' && current.priority !== 'urgent') {
      const autoActs = evaluateAutomationsForIssue({
        projectId: current.project_id,
        issueRow: refreshedRow,
        triggerType: 'priority_urgent',
        actorUser,
      });
      generatedActivities.push(...autoActs);
    }
  }

  let auditLog = null;
  if (auditChanges.length > 0 && typeof actorUser === 'object') {
    auditLog = recordProjectAudit({
      projectId: current.project_id,
      actorUser,
      entityType: 'issue',
      entityId: id,
      entityLabel: current.key,
      action: 'updated',
      summary: `Atualizou ${current.key} (${next.title})`,
      changes: auditChanges,
    });
  }

  const updated = mapIssueRow(db.prepare('SELECT * FROM issues WHERE id = ?').get(id));

  if (typeof actorUser === 'object') {
    if (next.assignee_id && next.assignee_id !== current.assignee_id) {
      pushNotification({
        userId: next.assignee_id,
        actorId: actorUser.id,
        projectId: current.project_id,
        issueId: id,
        kind: 'assigned',
        title: `${actorUser.name} atribuiu-te ${current.key}`,
        body: next.title,
      });
    }
    if (next.approval_status === 'pending' && current.approval_status !== 'pending') {
      const approvers = db
        .prepare("SELECT user_id FROM project_members WHERE project_id = ? AND role IN ('owner', 'admin')")
        .all(current.project_id);
      for (const ap of approvers) {
        pushNotification({
          userId: ap.user_id,
          actorId: actorUser.id,
          projectId: current.project_id,
          issueId: id,
          kind: 'approval',
          title: `Aprovação pendente em ${current.key}`,
          body: `${actorUser.name} colocou "${next.title}" a aguardar aprovação.`,
        });
      }
    }
    if (next.status !== current.status || next.assignee_id !== current.assignee_id) {
      dispatchProjectWebhooks(
        projectRow,
        next.status !== current.status ? 'issue.status_changed' : 'issue.updated',
        `[${current.key}] ${next.title} → ${STATUS_LABELS[next.status] || next.status} (por ${actorUser.name})`,
        { issueKey: current.key, status: next.status, priority: next.priority }
      );
    }
    broadcastProjectSync(current.project_id, actorUser.id, 'issue_updated');
  }

  return { issue: updated, activities: generatedActivities, auditLog };
}

function wouldCreateGroupCycle(groupId, candidateParentId) {
  if (!candidateParentId) return false;
  if (groupId === candidateParentId) return true;
  let curr = candidateParentId;
  const seen = new Set();
  while (curr) {
    if (curr === groupId || seen.has(curr)) return true;
    seen.add(curr);
    const row = db.prepare('SELECT parent_id FROM project_groups WHERE id = ?').get(curr);
    curr = row?.parent_id || null;
  }
  return false;
}

async function handleRovoAssist(body, authUser) {
  const rawAction = String(body.mode || body.action || 'format_description');
  const modeMap = {
    analyze_risks: 'risk_analysis',
    jql_translate: 'nl_to_jql',
    auto_assign: 'risk_analysis',
  };
  const mode = modeMap[rawAction] || rawAction;
  const projectId = body.projectId || null;
  const issueTitle = String(body.title || '').trim();
  const issueDesc = String(body.description || '').trim();
  const customPrompt = String(body.prompt || '').trim();

  // Gather project context
  const projectIssues = projectId
    ? db.prepare('SELECT * FROM issues WHERE project_id = ?').all(projectId).map(mapIssueRow)
    : db
        .prepare(
          `SELECT i.* FROM issues i
           JOIN project_members pm ON pm.project_id = i.project_id
           WHERE pm.user_id = ?`
        )
        .all(authUser.id)
        .map(mapIssueRow);

  const members = projectId
    ? db
        .prepare(
          `SELECT u.id, u.name, u.role FROM project_members pm
           JOIN users u ON u.id = pm.user_id WHERE pm.project_id = ?`
        )
        .all(projectId)
    : db
        .prepare(
          `SELECT DISTINCT u.id, u.name, u.role FROM project_members pm
           JOIN users u ON u.id = pm.user_id
           WHERE pm.project_id IN (SELECT project_id FROM project_members WHERE user_id = ?)`
        )
        .all(authUser.id);

  // Calculate deterministic intelligent insights
  const openIssues = projectIssues.filter((i) => i.status !== 'done' && i.status !== 'canceled');
  const urgentOpen = openIssues.filter((i) => i.priority === 'urgent');
  const blockedOpen = openIssues.filter(
    (i) => Boolean(i.blockedBy) || (Array.isArray(i.links) && i.links.some((l) => l.type === 'is_blocked_by'))
  );
  const unestimated = openIssues.filter((i) => !i.estimate);

  // Recommend least-loaded team member for auto-assignment
  let recommendedAssignee = null;
  if (members.length > 0) {
    const loads = members.map((m) => {
      const assigned = openIssues.filter((i) => i.assigneeId === m.id);
      const pts = assigned.reduce((acc, i) => acc + (i.estimate || 2), 0);
      return { member: m, count: assigned.length, points: pts };
    });
    loads.sort((a, b) => a.points - b.points);
    recommendedAssignee = loads[0];
  }

  // If GEMINI_API_KEY is available in process.env, call @google/genai gemini-4-hydrogen
  if (process.env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const sysInstruction =
        'És o Rovo Intelligence, o assistente de inteligência artificial integrado no Giro (plataforma de gestão ágil estilo Jira). Responde sempre em português de Portugal claro, estruturado e conciso, sem nunca mencionar códigos hexadecimais de cores.';

      let promptText = customPrompt;
      if (mode === 'format_description') {
        promptText = `Estrutura e melhora a descrição para o ticket "${issueTitle}". Rascunho atual: "${issueDesc || 'Sem descrição'}". Inclui secções claras: Contexto, Critérios de Aceitação (lista) e Notas Técnicas.`;
      } else if (mode === 'risk_analysis') {
        promptText = `Analisa os riscos deste projeto ágil: ${openIssues.length} itens abertos, ${urgentOpen.length} urgentes, ${blockedOpen.length} bloqueados e ${unestimated.length} sem estimativa. Títulos urgentes: ${urgentOpen.map((u) => u.key + ' ' + u.title).join('; ')}. Dá um resumo executivo de riscos, temas principais e 3 ações recomendadas.`;
      } else if (mode === 'status_update') {
        promptText = `Gera uma atualização de estado executiva para a equipa sobre o progresso do projeto (${projectIssues.filter((i) => i.status === 'done').length} concluídas, ${openIssues.length} em curso/por fazer).`;
      } else if (mode === 'nl_to_jql') {
        promptText = `Converte o pedido "${customPrompt || issueTitle}" numa consulta JQL válida usando os campos: project, status (triage, todo, in_progress, in_review, done, canceled), priority (urgent, high, medium, low, none), type (epic, story, task, feature, bug, improvement, chore, incident, service_request, change), assignee. Devolve apenas a linha JQL.`;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          systemInstruction: sysInstruction,
        },
      });

      if (response.text) {
        const cleanText = response.text.trim();
        return {
          source: 'gemini',
          text: cleanText,
          result: cleanText,
          suggestedJql: mode === 'nl_to_jql' ? cleanText : undefined,
          recommendedAssignee: recommendedAssignee?.member || null,
          recommendedAssigneeId: recommendedAssignee?.member?.id || null,
          recommendedLoadPoints: recommendedAssignee?.points ?? 0,
          suggestedSubtasks: [
            'Validar requisitos e critérios de aceitação',
            'Implementar e testar casos limite',
            'Submeter para revisão e atualizar documentação',
          ],
        };
      }
    } catch {
      // Fall through to deterministic structured engine if key is not configured or offline
    }
  }

  // Deterministic structured Rovo Intelligence output (works 100% offline/hermetically)
  if (mode === 'format_description') {
    const formatted = [
      `### Contexto & Objetivo`,
      issueDesc
        ? issueDesc
        : `Implementar e validar "${issueTitle || 'este item'}" garantindo conformidade com o fluxo ágil do projeto.`,
      ``,
      `### Critérios de Aceitação`,
      `- [ ] Funcionalidade validada em ambiente de testes sem regressões`,
      `- [ ] Estado e estimativa atualizados no quadro e cronograma`,
      `- [ ] Revisão concluída e registada no histórico de auditoria`,
      ``,
      `### Impacto Técnico & SLA`,
      `- Prioridade e dependências verificadas pela equipa.`,
    ].join('\n');

    return {
      source: 'rovo-engine',
      text: formatted,
      result: formatted,
      recommendedAssignee: recommendedAssignee?.member || null,
      recommendedAssigneeId: recommendedAssignee?.member?.id || null,
      recommendedLoadPoints: recommendedAssignee?.points ?? 0,
      suggestedSubtasks: [
        `Especificar critérios de "${issueTitle || 'item'}"`,
        'Executar implementação e testes unitários',
        'Validar em revisão e atualizar release',
      ],
    };
  }

  if (mode === 'nl_to_jql') {
    const q = (customPrompt || issueTitle).toLowerCase();
    const parts = [];
    if (q.includes('bug') || q.includes('erro')) parts.push('type = bug');
    if (q.includes('épico') || q.includes('epic')) parts.push('type = epic');
    if (q.includes('incidente') || q.includes('itsm')) parts.push('type = incident');
    if (q.includes('urgent') || q.includes('crític')) parts.push('priority = urgent');
    else if (q.includes('alta')) parts.push('priority = high');
    if (q.includes('curso') || q.includes('progresso')) parts.push('status = in_progress');
    else if (q.includes('revisão') || q.includes('review')) parts.push('status = in_review');
    else if (q.includes('conclu')) parts.push('status = done');
    else if (q.includes('abert') || q.includes('pendent')) parts.push('status != done');
    if (q.includes('mim') || q.includes('minha')) parts.push('assignee = me');
    const jqlOut = parts.length > 0 ? `${parts.join(' AND ')} ORDER BY priority` : 'status != done ORDER BY priority';
    return {
      source: 'rovo-engine',
      text: jqlOut,
      result: jqlOut,
      suggestedJql: jqlOut,
      recommendedAssignee: recommendedAssignee?.member || null,
      recommendedAssigneeId: recommendedAssignee?.member?.id || null,
    };
  }

  if (mode === 'status_update') {
    const doneCount = projectIssues.filter((i) => i.status === 'done').length;
    const inProgCount = projectIssues.filter((i) => i.status === 'in_progress').length;
    const reviewCount = projectIssues.filter((i) => i.status === 'in_review').length;
    const totalPts = projectIssues.reduce((acc, i) => acc + (i.estimate || 0), 0);
    const donePts = projectIssues
      .filter((i) => i.status === 'done')
      .reduce((acc, i) => acc + (i.estimate || 0), 0);

    const statusText = [
      `📊 **Relatório de Estado Rovo Intelligence**`,
      `• **Progresso Global:** ${doneCount}/${projectIssues.length} itens concluídos (${donePts}/${totalPts} story points entregues).`,
      `• **Fluxo em Execução:** ${inProgCount} em curso e ${reviewCount} em revisão.`,
      `• **Pontos de Atenção:** ${urgentOpen.length} item(ns) urgente(s) ativo(s) e ${blockedOpen.length} item(ns) com bloqueadores.`,
      recommendedAssignee
        ? `• **Recomendação de Capacidade:** ${recommendedAssignee.member.name} tem a menor carga atual (${recommendedAssignee.points} pts ativos).`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    return {
      source: 'rovo-engine',
      text: statusText,
      result: statusText,
      recommendedAssignee: recommendedAssignee?.member || null,
      recommendedAssigneeId: recommendedAssignee?.member?.id || null,
    };
  }

  // Default: risk_analysis & theme analysis
  const riskText = [
    `🔍 **Análise de Riscos, Temas e Capacidade (Rovo IA)**`,
    `1. **Riscos de Entrega:** Detetados ${urgentOpen.length} itens urgentes abertos, ${blockedOpen.length} itens bloqueados por dependências e ${unestimated.length} itens sem estimativa de pontos.`,
    `2. **Análise de Temas:** O trabalho concentra-se em Arquitetura Core (${projectIssues.filter((i) => i.type === 'feature' || i.type === 'story').length} histórias/funcionalidades), Qualidade & Bugs (${projectIssues.filter((i) => i.type === 'bug').length}) e Operações ITSM (${projectIssues.filter((i) => i.type === 'incident' || i.type === 'service_request').length}).`,
    recommendedAssignee
      ? `3. **Atribuição Inteligente:** Sugerimos atribuir o próximo item prioritário a **${recommendedAssignee.member.name}** (${recommendedAssignee.member.role}), que possui ${recommendedAssignee.points} story points em aberto.`
      : `3. **Recomendação:** Estimar os itens pendentes na fila de Triagem antes de fechar o planeamento do ciclo.`,
  ].join('\n\n');

  return {
    source: 'rovo-engine',
    text: riskText,
    result: riskText,
    recommendedAssignee: recommendedAssignee?.member || null,
    recommendedAssigneeId: recommendedAssignee?.member?.id || null,
    recommendedLoadPoints: recommendedAssignee?.points ?? 0,
  };
}

async function handleApi(req, res, pathname) {
  const method = req.method || 'GET';

  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true });
  }

  // --- AUTH ---
  if (method === 'GET' && pathname === '/api/auth/me') {
    return sendJson(res, 200, { user: getAuthenticatedUser(db, req) });
  }

  if (method === 'POST' && pathname === '/api/auth/register') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = String(body.role || 'Membro').trim() || 'Membro';

    if (name.length < 2) return sendJson(res, 400, { error: 'O nome deve ter pelo menos 2 caracteres.' });
    if (!isValidEmail(email)) return sendJson(res, 400, { error: 'Indica um endereço de email válido.' });
    if (password.length < 8) return sendJson(res, 400, { error: 'A palavra-passe deve ter pelo menos 8 caracteres.' });

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) return sendJson(res, 409, { error: 'Já existe uma conta registada com este email.' });

    const id = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const initials = computeInitials(name);
    const count = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
    const avatarColor = AVATAR_COLORS[count % AVATAR_COLORS.length];

    // New accounts ALWAYS start with onboarding_completed = 0 and ZERO demo projects!
    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, initials, avatar_color, onboarding_completed, preferences_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
    ).run(id, name, email, passwordHash, role, initials, avatarColor, JSON.stringify(DEFAULT_PREFERENCES), new Date().toISOString());

    const session = createSession(db, id, req.headers['user-agent'] || '');
    const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));

    return sendJson(
      res,
      201,
      { user, token: session.token },
      { 'Set-Cookie': getSessionCookieHeader(session.token, undefined, req) }
    );
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const rateKey = `${req.socket.remoteAddress || 'local'}:${email}`;

    const rate = checkRateLimit(rateKey);
    if (!rate.allowed) {
      return sendJson(res, 429, { error: `Demasiadas tentativas falhadas. Tenta novamente em ${rate.retryAfterSec}s.` });
    }

    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!row || !verifyPassword(password, row.password_hash)) {
      recordFailedLogin(rateKey);
      return sendJson(res, 401, { error: 'Email ou palavra-passe incorretos.' });
    }

    clearFailedLogins(rateKey);
    const session = createSession(db, row.id, req.headers['user-agent'] || '');
    const user = sanitizeUser(row);

    return sendJson(
      res,
      200,
      { user, token: session.token },
      { 'Set-Cookie': getSessionCookieHeader(session.token, undefined, req) }
    );
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    deleteSessionByReq(db, req);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': getClearSessionCookieHeader(req) });
  }

  // Real-time Server-Sent Events (SSE) stream
  if (method === 'GET' && pathname === '/api/events') {
    const sseUser = getAuthenticatedUser(db, req, { allowQueryToken: true });
    if (!sseUser) {
      return sendJson(res, 401, { error: 'Sessão expirada ou não autenticada.' });
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, userId: sseUser.id })}\n\n`);
    addSseClient(sseUser.id, res);
    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        removeSseClient(sseUser.id, res);
      }
    }, 25_000);
    req.on('close', () => {
      clearInterval(heartbeat);
      removeSseClient(sseUser.id, res);
    });
    return;
  }

  // Authenticated attachment download / preview
  const attDownloadMatch = pathname.match(/^\/api\/attachments\/([^/]+)$/);
  if (attDownloadMatch && method === 'GET') {
    const attUser = getAuthenticatedUser(db, req, { allowQueryToken: true });
    if (!attUser) {
      return sendJson(res, 401, { error: 'Sessão expirada ou não autenticada.' });
    }
    const attId = attDownloadMatch[1];
    const rows = db
      .prepare('SELECT project_id, attachments_json FROM issues WHERE attachments_json LIKE ?')
      .all(`%${attId}%`);
    let found = null;
    for (const row of rows) {
      let list = [];
      try {
        list = JSON.parse(row.attachments_json || '[]');
      } catch {}
      const item = list.find((a) => a.id === attId && a.storedName);
      if (item) {
        const member = getMemberRole(row.project_id, attUser.id);
        if (!member) return sendJson(res, 403, { error: 'Sem acesso a este anexo.' });
        found = item;
        break;
      }
    }
    if (!found) return sendJson(res, 404, { error: 'Anexo não encontrado.' });
    const filePath = path.join(ATTACHMENTS_DIR, path.basename(found.storedName));
    if (!fs.existsSync(filePath)) return sendJson(res, 404, { error: 'Ficheiro não encontrado no servidor.' });
    const safeMime = String(found.mimeType || 'application/octet-stream');
    const inlineSafe = /^(image\/(png|jpeg|jpg|webp|gif)|application\/pdf|text\/plain|text\/csv|application\/json)$/i.test(safeMime);
    const dispName = String(found.name || 'anexo').replace(/["\r\n]/g, '');
    res.writeHead(200, {
      'Content-Type': inlineSafe ? safeMime : 'application/octet-stream',
      'Content-Disposition': `${inlineSafe ? 'inline' : 'attachment'}; filename="${dispName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  const authUser = getAuthenticatedUser(db, req);
  if (!authUser) {
    return sendJson(res, 401, { error: 'Sessão expirada ou não autenticada.' });
  }

  // --- ACTIVE SESSIONS ---
  if (method === 'GET' && pathname === '/api/auth/sessions') {
    return sendJson(res, 200, { sessions: listUserSessions(db, authUser.id, authUser.currentSessionId) });
  }

  const sessionDelMatch = pathname.match(/^\/api\/auth\/sessions\/([^/]+)$/);
  if (sessionDelMatch && method === 'DELETE') {
    const sessId = sessionDelMatch[1];
    const revoked = revokeUserSession(db, authUser.id, sessId);
    if (!revoked) return sendJson(res, 404, { error: 'Sessão não encontrada.' });
    const revokedCurrent = sessId === authUser.currentSessionId;
    return sendJson(
      res,
      200,
      {
        ok: true,
        revokedCurrent,
        sessions: listUserSessions(db, authUser.id, revokedCurrent ? null : authUser.currentSessionId),
      },
      revokedCurrent ? { 'Set-Cookie': getClearSessionCookieHeader(req) } : {}
    );
  }

  // --- NOTIFICATIONS ---
  if (method === 'GET' && pathname === '/api/notifications') {
    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60')
      .all(authUser.id)
      .map((n) => ({
        id: n.id,
        userId: n.user_id,
        actorId: n.actor_id || null,
        projectId: n.project_id || null,
        issueId: n.issue_id || null,
        kind: n.kind || 'mention',
        title: n.title,
        body: n.body || '',
        readAt: n.read_at || null,
        createdAt: n.created_at,
      }));
    return sendJson(res, 200, { notifications });
  }

  if (method === 'POST' && pathname === '/api/notifications/read') {
    const body = await readJsonBody(req);
    const nowIso = new Date().toISOString();
    if (body.all) {
      db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(nowIso, authUser.id);
    } else if (Array.isArray(body.ids) && body.ids.length > 0) {
      const ph = body.ids.map(() => '?').join(',');
      db.prepare(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND id IN (${ph}) AND read_at IS NULL`).run(
        nowIso,
        authUser.id,
        ...body.ids
      );
    }
    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60')
      .all(authUser.id)
      .map((n) => ({
        id: n.id,
        userId: n.user_id,
        actorId: n.actor_id || null,
        projectId: n.project_id || null,
        issueId: n.issue_id || null,
        kind: n.kind || 'mention',
        title: n.title,
        body: n.body || '',
        readAt: n.read_at || null,
        createdAt: n.created_at,
      }));
    return sendJson(res, 200, { ok: true, notifications });
  }

  // --- SAVED JQL VIEWS ---
  if (method === 'POST' && pathname === '/api/saved-views') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim().slice(0, 60);
    const jql = String(body.jql || '').trim();
    const viewMode = String(body.viewMode || 'board');
    const projectId = body.projectId || null;
    if (!name || !jql) {
      return sendJson(res, 400, { error: 'Nome e expressão JQL são obrigatórios.' });
    }
    if (projectId && !getMemberRole(projectId, authUser.id)) {
      return sendJson(res, 403, { error: 'Sem acesso ao projeto selecionado.' });
    }
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    db.prepare(
      'INSERT INTO saved_views (id, user_id, project_id, name, jql, view_mode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, authUser.id, projectId, name, jql, viewMode, createdAt);
    return sendJson(res, 201, {
      savedView: { id, userId: authUser.id, projectId, name, jql, viewMode, createdAt },
    });
  }

  const savedViewMatch = pathname.match(/^\/api\/saved-views\/([^/]+)$/);
  if (savedViewMatch && method === 'DELETE') {
    const id = savedViewMatch[1];
    const del = db.prepare('DELETE FROM saved_views WHERE id = ? AND user_id = ?').run(id, authUser.id);
    if (!del.changes) return sendJson(res, 404, { error: 'Vista guardada não encontrada.' });
    return sendJson(res, 200, { deletedId: id });
  }

  if (method === 'PATCH' && pathname === '/api/auth/preferences') {
    const body = await readJsonBody(req);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(authUser.id);
    const current = sanitizeUser(row).preferences;
    const next = { ...current, ...(body.preferences || {}) };
    const nextName = body.name !== undefined ? String(body.name).trim() || row.name : row.name;
    const nextRole = body.role !== undefined ? String(body.role).trim() || row.role : row.role;
    const nextInitials = body.name !== undefined ? computeInitials(nextName) : row.initials;

    db.prepare('UPDATE users SET name = ?, role = ?, initials = ?, preferences_json = ? WHERE id = ?').run(
      nextName, nextRole, nextInitials, JSON.stringify(next), authUser.id
    );

    const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(authUser.id));
    return sendJson(res, 200, { user: updated });
  }

  if (method === 'PATCH' && pathname === '/api/auth/password') {
    const body = await readJsonBody(req);
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(authUser.id);

    if (!verifyPassword(currentPassword, row.password_hash)) {
      return sendJson(res, 401, { error: 'A palavra-passe atual está incorreta.' });
    }
    if (newPassword.length < 8) {
      return sendJson(res, 400, { error: 'A nova palavra-passe deve ter pelo menos 8 caracteres.' });
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), authUser.id);
    return sendJson(res, 200, { ok: true });
  }

  // --- ONBOARDING TOUR & OPTIONAL EXAMPLE ---
  if (method === 'POST' && pathname === '/api/onboarding/complete') {
    const body = await readJsonBody(req);
    if (body.loadSample) {
      createStarterSampleForUser(authUser.id);
    } else {
      db.prepare('UPDATE users SET onboarding_completed = 1 WHERE id = ?').run(authUser.id);
    }
    return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
  }

  if (method === 'POST' && pathname === '/api/onboarding/sample') {
    createStarterSampleForUser(authUser.id);
    return sendJson(res, 201, getBootstrapDataForUser(authUser.id, authUser.email));
  }

  if (method === 'GET' && pathname === '/api/bootstrap') {
    return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
  }

  // --- ROVO AI / INTELLIGENCE ---
  if (method === 'POST' && pathname === '/api/rovo/assist') {
    const body = await readJsonBody(req);
    const result = await handleRovoAssist(body, authUser);
    return sendJson(res, 200, result);
  }

  // --- HIERARCHICAL PROJECT GROUPS (USER-OWNED) ---
  if (method === 'POST' && pathname === '/api/groups') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    if (!name) return sendJson(res, 400, { error: 'O nome do grupo é obrigatório.' });

    const parentId = body.parentId || null;
    if (parentId) {
      const parent = db.prepare('SELECT id FROM project_groups WHERE id = ? AND owner_id = ?').get(parentId, authUser.id);
      if (!parent) return sendJson(res, 404, { error: 'Grupo pai não encontrado.' });
    }

    const id = crypto.randomUUID();
    const maxPos = db.prepare('SELECT MAX(position) as m FROM project_groups WHERE owner_id = ?').get(authUser.id)?.m || 0;

    db.prepare(
      'INSERT INTO project_groups (id, owner_id, name, description, color, icon, parent_id, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, authUser.id, name, String(body.description || ''), String(body.color || '#007CFF'), 'folder', parentId, maxPos + 100, new Date().toISOString());

    const group = mapGroupRow(db.prepare('SELECT * FROM project_groups WHERE id = ?').get(id));
    return sendJson(res, 201, { group });
  }

  const groupMatch = pathname.match(/^\/api\/groups\/([^/]+)$/);
  if (groupMatch && method === 'PATCH') {
    const id = groupMatch[1];
    const current = db.prepare('SELECT * FROM project_groups WHERE id = ? AND owner_id = ?').get(id, authUser.id);
    if (!current) return sendJson(res, 404, { error: 'Grupo não encontrado.' });

    const body = await readJsonBody(req);
    const parentId = body.parentId !== undefined ? body.parentId || null : current.parent_id;

    if (parentId && wouldCreateGroupCycle(id, parentId)) {
      return sendJson(res, 400, { error: 'Hierarquia inválida: um grupo não pode estar dentro de si próprio ou de um subgrupo.' });
    }

    const oldGroupPath = resolveGroupPath(id);
    const name = body.name !== undefined ? String(body.name).trim() || current.name : current.name;
    const description = body.description !== undefined ? String(body.description) : current.description;
    const color = body.color !== undefined ? String(body.color) : current.color;

    db.prepare('UPDATE project_groups SET name = ?, description = ?, color = ?, parent_id = ? WHERE id = ?').run(
      name, description, color, parentId, id
    );

    const newGroupPath = resolveGroupPath(id);
    const changes = [];
    if (name !== current.name) changes.push({ field: 'Nome do Grupo', from: current.name, to: name });
    if (parentId !== current.parent_id) changes.push({ field: 'Hierarquia', from: oldGroupPath, to: newGroupPath });
    if (color !== current.color) changes.push({ field: 'Cor do Grupo', from: describeColor(current.color), to: describeColor(color) });
    if (description !== current.description) changes.push({ field: 'Descrição', from: current.description || '—', to: description || '—' });

    if (changes.length > 0) {
      const treeIds = collectGroupTreeIds(id);
      const placeholders = treeIds.map(() => '?').join(',');
      const affectedProjects = db
        .prepare(`SELECT id FROM projects WHERE group_id IN (${placeholders})`)
        .all(...treeIds);
      for (const ap of affectedProjects) {
        recordProjectAudit({
          projectId: ap.id,
          actorUser: authUser,
          entityType: 'group',
          entityId: id,
          entityLabel: name,
          action: 'updated',
          summary: `Alterou o elemento de grupo "${name}" (${newGroupPath})`,
          changes,
        });
      }
    }

    const group = mapGroupRow(db.prepare('SELECT * FROM project_groups WHERE id = ?').get(id));
    return sendJson(res, 200, { group });
  }

  if (groupMatch && method === 'DELETE') {
    const id = groupMatch[1];
    const current = db.prepare('SELECT * FROM project_groups WHERE id = ? AND owner_id = ?').get(id, authUser.id);
    if (!current) return sendJson(res, 404, { error: 'Grupo não encontrado.' });

    const oldPath = resolveGroupPath(id);
    const directProjects = db.prepare('SELECT id FROM projects WHERE group_id = ?').all(id);

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('UPDATE project_groups SET parent_id = ? WHERE parent_id = ? AND owner_id = ?').run(current.parent_id, id, authUser.id);
      db.prepare('UPDATE projects SET group_id = ? WHERE group_id = ?').run(current.parent_id, id);
      db.prepare('DELETE FROM project_groups WHERE id = ?').run(id);
      const newParentPath = resolveGroupPath(current.parent_id) || 'Raiz';
      for (const dp of directProjects) {
        recordProjectAudit({
          projectId: dp.id,
          actorUser: authUser,
          entityType: 'group',
          entityId: id,
          entityLabel: current.name,
          action: 'deleted',
          summary: `Removeu o grupo "${current.name}" e moveu o projeto para ${newParentPath}`,
          changes: [{ field: 'Grupo', from: oldPath, to: newParentPath }],
        });
      }
      db.exec('COMMIT');
      for (const dp of directProjects) {
        broadcastProjectSync(dp.id, authUser.id, 'group_deleted');
      }
      return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // --- PROJECTS (WITH TEMPLATES, GOVERNANCE, WORKFLOWS & PERMISSIONS) ---
  if (method === 'POST' && pathname === '/api/projects') {
    const body = await readJsonBody(req);
    const rawKey = String(body.key || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const name = String(body.name || '').trim();
    if (!rawKey || !name) return sendJson(res, 400, { error: 'Prefixo e nome do projeto são obrigatórios.' });

    const existing = db.prepare('SELECT id FROM projects WHERE key = ?').get(rawKey);
    if (existing) return sendJson(res, 409, { error: `Já existe um projeto com o prefixo ${rawKey}.` });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const template = body.template || 'scrum';
    const managementStyle = body.managementStyle || 'team_managed';
    const workflowConfig = body.workflowConfig
      ? { ...DEFAULT_WORKFLOW_CONFIG, ...body.workflowConfig }
      : DEFAULT_WORKFLOW_CONFIG;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        'INSERT INTO projects (id, group_id, key, name, description, color, template, management_style, wip_in_progress, wip_in_review, workflow_json, integrations_json, next_number, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        body.groupId || null,
        rawKey,
        name,
        String(body.description || ''),
        String(body.color || '#007CFF'),
        template,
        managementStyle,
        Math.max(1, Number(body.wipInProgress || 4)),
        Math.max(1, Number(body.wipInReview || 3)),
        JSON.stringify(workflowConfig),
        JSON.stringify(DEFAULT_PROJECT_INTEGRATIONS),
        1,
        now
      );

      db.prepare(
        'INSERT INTO project_members (id, project_id, user_id, role, can_invite, joined_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(crypto.randomUUID(), id, authUser.id, 'owner', 1, now);

      const gPath = resolveGroupPath(body.groupId || null);
      recordProjectAudit({
        projectId: id,
        actorUser: authUser,
        actorRole: 'owner',
        entityType: 'project',
        entityId: id,
        entityLabel: `${rawKey} · ${name}`,
        action: 'created',
        summary: gPath
          ? `Criou o projeto ${rawKey} · ${name} (${template.toUpperCase()}) no grupo ${gPath}`
          : `Criou o projeto ${rawKey} · ${name} (${template.toUpperCase()})`,
        changes: [
          { field: 'Grupo', from: '—', to: gPath || 'Raiz (Sem grupo)' },
          { field: 'Modelo', from: '—', to: template.toUpperCase() },
          { field: 'Governação', from: '—', to: managementStyle === 'company_managed' ? 'Gerido pela Empresa' : 'Gerido pela Equipa' },
        ],
      });

      db.exec('COMMIT');
      const project = mapProjectRow(
        db
          .prepare(
            `SELECT p.*, pm.role as my_role, pm.can_invite as my_can_invite
             FROM projects p JOIN project_members pm ON pm.project_id = p.id
             WHERE p.id = ? AND pm.user_id = ?`
          )
          .get(id, authUser.id)
      );
      return sendJson(res, 201, { project });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const projectMatch = pathname.match(/^\/api\/projects\/([^/]+)$/);
  if (projectMatch && method === 'PATCH') {
    const id = projectMatch[1];
    const member = getMemberRole(id, authUser.id);
    if (!member) return sendJson(res, 404, { error: 'Projeto não encontrado.' });
    if (!canManageProject(member)) {
      return sendJson(res, 403, { error: 'Sem permissão: apenas Administradores ou Proprietário podem editar o projeto.' });
    }

    const current = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    const body = await readJsonBody(req);
    const name = body.name !== undefined ? String(body.name).trim() || current.name : current.name;
    const description = body.description !== undefined ? String(body.description) : current.description;
    const color = body.color !== undefined ? String(body.color) : current.color;
    const groupId = body.groupId !== undefined ? body.groupId || null : current.group_id;
    const template = body.template !== undefined ? String(body.template) : current.template || 'scrum';
    const managementStyle =
      body.managementStyle !== undefined ? String(body.managementStyle) : current.management_style || 'team_managed';
    const wipInProgress = body.wipInProgress !== undefined ? Math.max(1, Number(body.wipInProgress)) : current.wip_in_progress;
    const wipInReview = body.wipInReview !== undefined ? Math.max(1, Number(body.wipInReview)) : current.wip_in_review;

    const workflowJson =
      body.workflowConfig !== undefined ? JSON.stringify(body.workflowConfig) : current.workflow_json || JSON.stringify(DEFAULT_WORKFLOW_CONFIG);
    const integrationsJson =
      body.integrations !== undefined ? JSON.stringify(body.integrations) : current.integrations_json || JSON.stringify(DEFAULT_PROJECT_INTEGRATIONS);

    const oldGroupPath = resolveGroupPath(current.group_id);
    db.prepare(
      'UPDATE projects SET group_id = ?, name = ?, description = ?, color = ?, template = ?, management_style = ?, wip_in_progress = ?, wip_in_review = ?, workflow_json = ?, integrations_json = ? WHERE id = ?'
    ).run(groupId, name, description, color, template, managementStyle, wipInProgress, wipInReview, workflowJson, integrationsJson, id);

    const newGroupPath = resolveGroupPath(groupId);
    const changes = [];
    if (name !== current.name) changes.push({ field: 'Nome', from: current.name, to: name });
    if (groupId !== current.group_id) changes.push({ field: 'Grupo', from: oldGroupPath || 'Raiz', to: newGroupPath || 'Raiz' });
    if (template !== (current.template || 'scrum')) changes.push({ field: 'Modelo', from: current.template || 'scrum', to: template });
    if (managementStyle !== (current.management_style || 'team_managed')) {
      changes.push({
        field: 'Governação',
        from: current.management_style === 'company_managed' ? 'Empresa' : 'Equipa',
        to: managementStyle === 'company_managed' ? 'Empresa' : 'Equipa',
      });
    }
    if (wipInProgress !== current.wip_in_progress) changes.push({ field: 'WIP Em Curso', from: current.wip_in_progress, to: wipInProgress });
    if (wipInReview !== current.wip_in_review) changes.push({ field: 'WIP Revisão', from: current.wip_in_review, to: wipInReview });
    if (color !== current.color) changes.push({ field: 'Cor', from: describeColor(current.color), to: describeColor(color) });
    if (workflowJson !== (current.workflow_json || '{}')) changes.push({ field: 'Regras de Workflow', from: 'anteriores', to: 'atualizadas' });
    if (integrationsJson !== (current.integrations_json || '[]')) changes.push({ field: 'Integrações', from: 'anteriores', to: 'atualizadas' });

    if (changes.length > 0) {
      recordProjectAudit({
        projectId: id,
        actorUser: authUser,
        entityType: body.workflowConfig ? 'workflow' : 'project',
        entityId: id,
        entityLabel: `${current.key} · ${name}`,
        action: 'updated',
        summary: `Atualizou configuração de ${current.key} · ${name}`,
        changes,
      });
    }

    const project = mapProjectRow(
      db
        .prepare(
          `SELECT p.*, pm.role as my_role, pm.can_invite as my_can_invite
           FROM projects p JOIN project_members pm ON pm.project_id = p.id
           WHERE p.id = ? AND pm.user_id = ?`
        )
        .get(id, authUser.id)
    );
    return sendJson(res, 200, {
      project: (() => {
        broadcastProjectSync(id, authUser.id, 'project_updated');
        return project;
      })(),
    });
  }

  if (projectMatch && method === 'DELETE') {
    const id = projectMatch[1];
    const member = getMemberRole(id, authUser.id);
    if (!member) return sendJson(res, 404, { error: 'Projeto não encontrado.' });
    if (member.role !== 'owner') {
      return sendJson(res, 403, { error: 'Apenas o Proprietário pode eliminar o projeto.' });
    }
    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
  }

  // --- PROJECT INVITATIONS & MEMBER PERMISSIONS ---
  const projInviteMatch = pathname.match(/^\/api\/projects\/([^/]+)\/invitations$/);
  if (projInviteMatch && method === 'POST') {
    const projectId = projInviteMatch[1];
    const member = getMemberRole(projectId, authUser.id);
    if (!member) return sendJson(res, 404, { error: 'Projeto não encontrado.' });
    if (!canInviteMembers(member)) {
      return sendJson(res, 403, { error: 'Não tens permissão para convidar utilizadores para este projeto.' });
    }

    const body = await readJsonBody(req);
    const inviteeEmail = String(body.email || '').trim().toLowerCase();
    if (!isValidEmail(inviteeEmail)) {
      return sendJson(res, 400, { error: 'Indica um email válido para o convite.' });
    }

    let role = ['admin', 'editor', 'viewer'].includes(body.role) ? body.role : 'editor';
    if (!canManageProject(member) && role === 'admin') {
      role = 'editor';
    }
    const canInvite = role === 'admin' ? 1 : body.canInvite ? 1 : 0;

    const existingUser = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(inviteeEmail);
    if (existingUser && getMemberRole(projectId, existingUser.id)) {
      return sendJson(res, 409, { error: 'Este utilizador já faz parte do projeto.' });
    }

    db.prepare(
      "UPDATE project_invitations SET status = 'revoked' WHERE project_id = ? AND LOWER(invitee_email) = LOWER(?) AND status = 'pending'"
    ).run(projectId, inviteeEmail);

    const token = `GIRO-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const id = crypto.randomUUID();

    db.prepare(
      'INSERT INTO project_invitations (id, project_id, inviter_id, invitee_email, token, role, can_invite, status, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, projectId, authUser.id, inviteeEmail, token, role, canInvite, 'pending', now.toISOString(), expiresAt);

    recordProjectAudit({
      projectId,
      actorUser: authUser,
      entityType: 'invitation',
      entityId: id,
      entityLabel: inviteeEmail,
      action: 'created',
      summary: `Convidou ${inviteeEmail} como ${role}${canInvite ? ' (pode convidar)' : ''}`,
      changes: [{ field: 'Convite', from: '—', to: `${inviteeEmail} (${role})` }],
    });

    if (existingUser) {
      const proj = db.prepare('SELECT key, name FROM projects WHERE id = ?').get(projectId);
      pushNotification({
        userId: existingUser.id,
        actorId: authUser.id,
        projectId,
        kind: 'invite',
        title: `Convite para ${proj?.key || ''} · ${proj?.name || 'Projeto'}`,
        body: `${authUser.name} convidou-te com o papel de ${role}.`,
      });
    }

    return sendJson(res, 201, getBootstrapDataForUser(authUser.id, authUser.email));
  }

  const acceptInvMatch = pathname.match(/^\/api\/invitations\/([^/]+)\/accept$/);
  if (acceptInvMatch && method === 'POST') {
    const id = acceptInvMatch[1];
    const inv = db.prepare('SELECT * FROM project_invitations WHERE id = ?').get(id);
    if (!inv || inv.status !== 'pending') return sendJson(res, 404, { error: 'Convite não encontrado ou já utilizado.' });
    if (inv.invitee_email.toLowerCase() !== authUser.email.toLowerCase()) {
      return sendJson(res, 403, { error: 'Este convite pertence a outro endereço de email.' });
    }
    if (new Date(inv.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 410, { error: 'Este convite expirou.' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const exists = getMemberRole(inv.project_id, authUser.id);
      if (!exists) {
        db.prepare(
          'INSERT INTO project_members (id, project_id, user_id, role, can_invite, joined_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(crypto.randomUUID(), inv.project_id, authUser.id, inv.role, inv.can_invite, new Date().toISOString());
      }
      db.prepare("UPDATE project_invitations SET status = 'accepted' WHERE id = ?").run(id);
      recordProjectAudit({
        projectId: inv.project_id,
        actorUser: authUser,
        actorRole: inv.role,
        entityType: 'member',
        entityId: authUser.id,
        entityLabel: authUser.name,
        action: 'joined',
        summary: `${authUser.name} aceitou o convite e entrou no projeto (${inv.role})`,
        changes: [{ field: 'Papel', from: 'Convidado', to: inv.role }],
      });
      db.exec('COMMIT');
      broadcastProjectSync(inv.project_id, authUser.id, 'member_joined');
      return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const declineInvMatch = pathname.match(/^\/api\/invitations\/([^/]+)\/decline$/);
  if (declineInvMatch && method === 'POST') {
    const id = declineInvMatch[1];
    const inv = db.prepare('SELECT * FROM project_invitations WHERE id = ?').get(id);
    if (!inv) return sendJson(res, 404, { error: 'Convite não encontrado.' });
    if (inv.invitee_email.toLowerCase() !== authUser.email.toLowerCase()) {
      return sendJson(res, 403, { error: 'Sem permissão para recusar este convite.' });
    }
    db.prepare("UPDATE project_invitations SET status = 'revoked' WHERE id = ?").run(id);
    recordProjectAudit({
      projectId: inv.project_id,
      actorUser: authUser,
      entityType: 'invitation',
      entityId: id,
      entityLabel: inv.invitee_email,
      action: 'revoked',
      summary: `Revogou o convite enviado para ${inv.invitee_email}`,
      changes: [{ field: 'Estado', from: 'Pendente', to: 'Revogado' }],
    });
    return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
  }

  if (method === 'POST' && pathname === '/api/invitations/accept-token') {
    const body = await readJsonBody(req);
    const token = String(body.token || '').trim().toUpperCase();
    const inv = db.prepare('SELECT * FROM project_invitations WHERE UPPER(token) = ? AND status = ?').get(token, 'pending');
    if (!inv) return sendJson(res, 404, { error: 'Código de convite inválido ou expirado.' });
    if (inv.invitee_email.toLowerCase() !== authUser.email.toLowerCase()) {
      return sendJson(res, 403, { error: `Este código foi emitido para ${inv.invitee_email}.` });
    }
    if (new Date(inv.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 410, { error: 'Este código de convite expirou.' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      if (!getMemberRole(inv.project_id, authUser.id)) {
        db.prepare(
          'INSERT INTO project_members (id, project_id, user_id, role, can_invite, joined_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(crypto.randomUUID(), inv.project_id, authUser.id, inv.role, inv.can_invite, new Date().toISOString());
      }
      db.prepare("UPDATE project_invitations SET status = 'accepted' WHERE id = ?").run(inv.id);
      recordProjectAudit({
        projectId: inv.project_id,
        actorUser: authUser,
        actorRole: inv.role,
        entityType: 'member',
        entityId: authUser.id,
        entityLabel: authUser.name,
        action: 'joined',
        summary: `${authUser.name} entrou no projeto via código (${inv.role})`,
        changes: [{ field: 'Papel', from: 'Convidado', to: inv.role }],
      });
      db.exec('COMMIT');
      broadcastProjectSync(inv.project_id, authUser.id, 'member_joined');
      return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const invMatch = pathname.match(/^\/api\/invitations\/([^/]+)$/);
  if (invMatch && method === 'DELETE') {
    const id = invMatch[1];
    const inv = db.prepare('SELECT * FROM project_invitations WHERE id = ?').get(id);
    if (!inv) return sendJson(res, 404, { error: 'Convite não encontrado.' });
    const member = getMemberRole(inv.project_id, authUser.id);
    if (!canInviteMembers(member)) {
      return sendJson(res, 403, { error: 'Sem permissão para revogar convites.' });
    }
    db.prepare("UPDATE project_invitations SET status = 'revoked' WHERE id = ?").run(id);
    recordProjectAudit({
      projectId: inv.project_id,
      actorUser: authUser,
      entityType: 'invitation',
      entityId: id,
      entityLabel: inv.invitee_email,
      action: 'revoked',
      summary: `Revogou o convite enviado para ${inv.invitee_email}`,
      changes: [{ field: 'Estado', from: 'Pendente', to: 'Revogado' }],
    });
    return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
  }

  const memberMatch = pathname.match(/^\/api\/projects\/([^/]+)\/members\/([^/]+)$/);
  if (memberMatch && method === 'PATCH') {
    const [, projectId, memberId] = memberMatch;
    const caller = getMemberRole(projectId, authUser.id);
    if (!canManageProject(caller)) {
      return sendJson(res, 403, { error: 'Apenas Proprietário ou Administradores podem alterar permissões.' });
    }
    const target = db.prepare('SELECT * FROM project_members WHERE id = ? AND project_id = ?').get(memberId, projectId);
    if (!target) return sendJson(res, 404, { error: 'Membro não encontrado.' });
    if (target.role === 'owner') {
      return sendJson(res, 403, { error: 'Não é possível alterar as permissões do Proprietário.' });
    }

    const body = await readJsonBody(req);
    const nextRole = ['admin', 'editor', 'viewer'].includes(body.role) ? body.role : target.role;
    const nextCanInvite =
      nextRole === 'admin' ? 1 : body.canInvite !== undefined ? (body.canInvite ? 1 : 0) : target.can_invite;

    db.prepare('UPDATE project_members SET role = ?, can_invite = ? WHERE id = ?').run(nextRole, nextCanInvite, memberId);
    const targetUser = db.prepare('SELECT name, email FROM users WHERE id = ?').get(target.user_id);
    recordProjectAudit({
      projectId,
      actorUser: authUser,
      entityType: 'member',
      entityId: target.user_id,
      entityLabel: targetUser?.name || targetUser?.email || 'Membro',
      action: 'updated',
      summary: `Alterou permissões de ${targetUser?.name || 'membro'}`,
      changes: [
        ...(nextRole !== target.role ? [{ field: 'Papel', from: target.role, to: nextRole }] : []),
        ...(nextCanInvite !== target.can_invite ? [{ field: 'Pode convidar', from: target.can_invite ? 'Sim' : 'Não', to: nextCanInvite ? 'Sim' : 'Não' }] : []),
      ],
    });
    return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
  }

  if (memberMatch && method === 'DELETE') {
    const [, projectId, memberId] = memberMatch;
    const caller = getMemberRole(projectId, authUser.id);
    const target = db.prepare('SELECT * FROM project_members WHERE id = ? AND project_id = ?').get(memberId, projectId);
    if (!target) return sendJson(res, 404, { error: 'Membro não encontrado.' });
    if (target.role === 'owner') {
      return sendJson(res, 403, { error: 'O Proprietário não pode ser removido do projeto.' });
    }
    const isSelf = target.user_id === authUser.id;
    if (!isSelf && !canManageProject(caller)) {
      return sendJson(res, 403, { error: 'Sem permissão para remover membros.' });
    }
    const targetUser = db.prepare('SELECT name FROM users WHERE id = ?').get(target.user_id);
    db.prepare('DELETE FROM project_members WHERE id = ?').run(memberId);
    recordProjectAudit({
      projectId,
      actorUser: authUser,
      entityType: 'member',
      entityId: target.user_id,
      entityLabel: targetUser?.name || 'Membro',
      action: 'removed',
      summary: isSelf ? `${authUser.name} saiu do projeto` : `Removeu ${targetUser?.name || 'membro'} do projeto`,
      changes: [{ field: 'Membro', from: target.role, to: 'Removido' }],
    });
    return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
  }

  // --- ISSUES (PERMISSION GUARDED + AUTOMATIONS) ---
  if (method === 'POST' && pathname === '/api/issues/bulk') {
    const body = await readJsonBody(req);
    const ids = Array.isArray(body.ids) ? body.ids : [];
    if (ids.length === 0) return sendJson(res, 400, { error: 'Nenhuma tarefa selecionada.' });

    for (const id of ids) {
      const row = db.prepare('SELECT project_id FROM issues WHERE id = ?').get(id);
      if (row) {
        const m = getMemberRole(row.project_id, authUser.id);
        if (!canEditContent(m)) {
          return sendJson(res, 403, { error: 'Apenas leitura: não tens permissão para alterar tarefas neste projeto.' });
        }
      }
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      if (body.action === 'delete') {
        const del = db.prepare('DELETE FROM issues WHERE id = ?');
        const affectedProjects = new Set();
        for (const id of ids) {
          const row = db.prepare('SELECT project_id, key, title, attachments_json FROM issues WHERE id = ?').get(id);
          if (row) {
            affectedProjects.add(row.project_id);
            try {
              removeStoredAttachments(JSON.parse(row.attachments_json || '[]'));
            } catch {}
            recordProjectAudit({
              projectId: row.project_id,
              actorUser: authUser,
              entityType: 'issue',
              entityId: id,
              entityLabel: row.key,
              action: 'deleted',
              summary: `Eliminou em lote ${row.key} (${row.title})`,
              changes: [{ field: 'Tarefa', from: row.key, to: 'Eliminada' }],
            });
          }
          del.run(id);
        }
        db.exec('COMMIT');
        for (const pid of affectedProjects) {
          broadcastProjectSync(pid, authUser.id, 'issues_deleted');
        }
        return sendJson(res, 200, { deletedIds: ids });
      }

      const updatedIssues = [];
      const newActivities = [];
      const auditLogs = [];
      for (const id of ids) {
        const resUpdate = updateIssueRow(id, body.patch || {}, authUser);
        if (resUpdate) {
          updatedIssues.push(resUpdate.issue);
          newActivities.push(...resUpdate.activities);
          if (resUpdate.auditLog) auditLogs.push(resUpdate.auditLog);
        }
      }
      db.exec('COMMIT');
      return sendJson(res, 200, { issues: updatedIssues, activities: newActivities, auditLogs });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  if (method === 'POST' && pathname === '/api/issues') {
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    if (!title) return sendJson(res, 400, { error: 'O título da tarefa é obrigatório.' });
    if (!body.projectId) return sendJson(res, 400, { error: 'Projeto obrigatório.' });

    const member = getMemberRole(body.projectId, authUser.id);
    if (!member) return sendJson(res, 404, { error: 'Projeto não encontrado.' });
    if (!canEditContent(member)) {
      return sendJson(res, 403, { error: 'Apenas leitura: observadores não podem criar tarefas.' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(body.projectId);
      const keyNumber = project.next_number;
      const key = `${project.key}-${keyNumber}`;
      db.prepare('UPDATE projects SET next_number = ? WHERE id = ?').run(keyNumber + 1, project.id);

      const maxPosRow = db.prepare('SELECT MAX(position) as maxPos FROM issues WHERE status = ?').get(body.status || 'todo');
      const position = (maxPosRow?.maxPos || 0) + 100;
      const now = new Date().toISOString();
      const id = body.id || crypto.randomUUID();

      db.prepare(`
        INSERT INTO issues (
          id, project_id, key, title, description, status, priority, type,
          epic_id, release_id, assignee_id, reporter_id, sprint_id, estimate,
          time_spent_hours, time_estimate_hours, start_date, due_date,
          component, environment, approval_status,
          labels_json, subtasks_json, blocked_by_json, links_json, attachments_json,
          position, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        project.id,
        key,
        title,
        String(body.description || ''),
        body.status || 'todo',
        body.priority || 'medium',
        body.type || 'feature',
        body.epicId ?? null,
        body.releaseId ?? null,
        body.assigneeId ?? null,
        body.reporterId ?? authUser.id,
        body.sprintId ?? null,
        body.estimate ?? null,
        Number(body.timeSpentHours || 0),
        body.timeEstimateHours !== undefined && body.timeEstimateHours !== null ? Number(body.timeEstimateHours) : null,
        body.startDate ?? null,
        body.dueDate ?? null,
        String(body.component || ''),
        String(body.environment || ''),
        body.approvalStatus || 'none',
        JSON.stringify(body.labels || body.labelIds || []),
        JSON.stringify(body.subtasks || []),
        JSON.stringify(
          Array.isArray(body.blockedBy)
            ? body.blockedBy
            : body.blockedBy
            ? [String(body.blockedBy)]
            : []
        ),
        JSON.stringify(body.links || []),
        JSON.stringify(body.attachments || []),
        body.position ?? position,
        now,
        now
      );

      const act = addSystemActivity(id, authUser.id, `Criou ${key}`);
      const auditLog = recordProjectAudit({
        projectId: project.id,
        actorUser: authUser,
        entityType: 'issue',
        entityId: id,
        entityLabel: key,
        action: 'created',
        summary: `Criou ${TYPE_LABELS[body.type || 'feature'] || 'item'} ${key}: "${title}"`,
        changes: [
          { field: 'Estado inicial', from: '—', to: STATUS_LABELS[body.status || 'todo'] || 'Por Fazer' },
          { field: 'Tipo', from: '—', to: TYPE_LABELS[body.type || 'feature'] || 'Funcionalidade' },
        ],
      });

      const createdRow = db.prepare('SELECT * FROM issues WHERE id = ?').get(id);
      evaluateAutomationsForIssue({
        projectId: project.id,
        issueRow: createdRow,
        triggerType: 'issue_created',
        actorUser: authUser,
      });

      db.exec('COMMIT');

      const issue = mapIssueRow(db.prepare('SELECT * FROM issues WHERE id = ?').get(id));
      if (issue.assigneeId && issue.assigneeId !== authUser.id) {
        pushNotification({
          userId: issue.assigneeId,
          actorId: authUser.id,
          projectId: project.id,
          issueId: issue.id,
          kind: 'assigned',
          title: `${authUser.name} atribuiu-te ${issue.key}`,
          body: issue.title,
        });
      }
      dispatchProjectWebhooks(
        project,
        'issue.created',
        `Nova tarefa [${issue.key}] "${issue.title}" criada por ${authUser.name}`,
        { issueKey: issue.key, status: issue.status, priority: issue.priority }
      );
      broadcastProjectSync(project.id, authUser.id, 'issue_created');
      return sendJson(res, 201, { issue, activity: act, auditLog, nextNumber: keyNumber + 1 });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // Real File & Validated Link Attachments
  const issueAttMatch = pathname.match(/^\/api\/issues\/([^/]+)\/attachments$/);
  if (issueAttMatch && method === 'POST') {
    const issueId = issueAttMatch[1];
    const row = db.prepare('SELECT * FROM issues WHERE id = ?').get(issueId);
    if (!row) return sendJson(res, 404, { error: 'Tarefa não encontrada.' });
    const member = getMemberRole(row.project_id, authUser.id);
    if (!canEditContent(member)) {
      return sendJson(res, 403, { error: 'Apenas leitura: não tens permissão para anexar ficheiros.' });
    }

    const projectRow = db.prepare('SELECT * FROM projects WHERE id = ?').get(row.project_id);
    let workflowConfig = DEFAULT_WORKFLOW_CONFIG;
    try {
      if (projectRow?.workflow_json) workflowConfig = { ...DEFAULT_WORKFLOW_CONFIG, ...JSON.parse(projectRow.workflow_json) };
    } catch {}
    if (workflowConfig.lockDoneIssues && row.status === 'done') {
      throw new HttpError(409, `A tarefa ${row.key} está Concluída e bloqueada pelo workflow do projeto.`);
    }

    const body = await readJsonBody(req);
    const attId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    let attachment = null;

    if (body.dataBase64) {
      const cleanB64 = String(body.dataBase64).includes(',') ? String(body.dataBase64).split(',')[1] : String(body.dataBase64);
      const buffer = Buffer.from(cleanB64, 'base64');
      if (buffer.length === 0) return sendJson(res, 400, { error: 'Ficheiro vazio ou inválido.' });
      if (buffer.length > 4 * 1024 * 1024) {
        return sendJson(res, 413, { error: 'Tamanho máximo permitido por ficheiro é 4 MB.' });
      }
      const origName = path.basename(String(body.name || 'ficheiro').trim() || 'ficheiro').slice(0, 120);
      const safeName = origName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storedName = `${attId}-${safeName}`;
      fs.writeFileSync(path.join(ATTACHMENTS_DIR, storedName), buffer);
      attachment = {
        id: attId,
        name: origName,
        kind: 'file',
        mimeType: String(body.mimeType || 'application/octet-stream'),
        sizeBytes: buffer.length,
        sizeLabel: formatBytesLabel(buffer.length),
        url: `/api/attachments/${attId}`,
        storedName,
        uploadedAt: nowIso,
      };
    } else {
      const safeUrl = isSafeWebhookUrl(body.url);
      if (!safeUrl) {
        return sendJson(res, 400, { error: 'Indica um URL válido com http:// ou https://.' });
      }
      const name = String(body.name || safeUrl).trim().slice(0, 120);
      const lower = safeUrl.toLowerCase();
      const kind = lower.includes('figma.com')
        ? 'figma'
        : lower.includes('loom.com')
        ? 'loom'
        : lower.includes('github.com') || lower.includes('gitlab.com')
        ? 'git'
        : lower.includes('confluence')
        ? 'confluence'
        : 'link';
      attachment = {
        id: attId,
        name,
        kind,
        sizeLabel: 'Link Externo',
        url: safeUrl,
        uploadedAt: nowIso,
      };
    }

    const existingAtts = JSON.parse(row.attachments_json || '[]');
    const nextAtts = [...existingAtts, attachment];
    db.prepare('UPDATE issues SET attachments_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(nextAtts),
      nowIso,
      issueId
    );
    const activity = addSystemActivity(issueId, authUser.id, `Adicionou o anexo "${attachment.name}"`);
    const auditLog = recordProjectAudit({
      projectId: row.project_id,
      actorUser: authUser,
      entityType: 'issue',
      entityId: issueId,
      entityLabel: row.key,
      action: 'updated',
      summary: `Anexou "${attachment.name}" em ${row.key}`,
      changes: [{ field: 'Anexos', from: existingAtts.length, to: nextAtts.length }],
    });
    const issue = mapIssueRow(db.prepare('SELECT * FROM issues WHERE id = ?').get(issueId));
    broadcastProjectSync(row.project_id, authUser.id, 'attachment_added');
    return sendJson(res, 201, { issue, attachment, activity, auditLog });
  }

  const issueAttDelMatch = pathname.match(/^\/api\/issues\/([^/]+)\/attachments\/([^/]+)$/);
  if (issueAttDelMatch && method === 'DELETE') {
    const [, issueId, attId] = issueAttDelMatch;
    const row = db.prepare('SELECT * FROM issues WHERE id = ?').get(issueId);
    if (!row) return sendJson(res, 404, { error: 'Tarefa não encontrada.' });
    const member = getMemberRole(row.project_id, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão.' });

    const existingAtts = JSON.parse(row.attachments_json || '[]');
    const target = existingAtts.find((a) => a.id === attId);
    if (!target) return sendJson(res, 404, { error: 'Anexo não encontrado.' });
    removeStoredAttachments([target]);
    const nextAtts = existingAtts.filter((a) => a.id !== attId);
    const nowIso = new Date().toISOString();
    db.prepare('UPDATE issues SET attachments_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(nextAtts),
      nowIso,
      issueId
    );
    const activity = addSystemActivity(issueId, authUser.id, `Removeu o anexo "${target.name}"`);
    const auditLog = recordProjectAudit({
      projectId: row.project_id,
      actorUser: authUser,
      entityType: 'issue',
      entityId: issueId,
      entityLabel: row.key,
      action: 'updated',
      summary: `Removeu anexo "${target.name}" de ${row.key}`,
      changes: [{ field: 'Anexos', from: existingAtts.length, to: nextAtts.length }],
    });
    const issue = mapIssueRow(db.prepare('SELECT * FROM issues WHERE id = ?').get(issueId));
    broadcastProjectSync(row.project_id, authUser.id, 'attachment_removed');
    return sendJson(res, 200, { issue, activity, auditLog });
  }

  const issueActMatch = pathname.match(/^\/api\/issues\/([^/]+)\/activities$/);
  if (issueActMatch && method === 'POST') {
    const issueId = issueActMatch[1];
    const row = db.prepare('SELECT id, project_id, key, title, assignee_id FROM issues WHERE id = ?').get(issueId);
    if (!row) return sendJson(res, 404, { error: 'Tarefa não encontrada.' });
    const member = getMemberRole(row.project_id, authUser.id);
    if (!member) return sendJson(res, 403, { error: 'Sem acesso a este projeto.' });

    const body = await readJsonBody(req);
    const content = String(body.content || '').trim();
    if (!content) return sendJson(res, 400, { error: 'Comentário vazio.' });

    const act = {
      id: crypto.randomUUID(),
      issueId,
      userId: authUser.id,
      kind: 'comment',
      content,
      createdAt: new Date().toISOString(),
    };
    db.prepare('INSERT INTO activities (id, issue_id, user_id, kind, content, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      act.id, act.issueId, act.userId, act.kind, act.content, act.createdAt
    );
    db.prepare('UPDATE issues SET updated_at = ? WHERE id = ?').run(act.createdAt, issueId);

    const mentionedIds = extractMentionedUserIds(row.project_id, content);
    for (const uid of mentionedIds) {
      pushNotification({
        userId: uid,
        actorId: authUser.id,
        projectId: row.project_id,
        issueId,
        kind: 'mention',
        title: `${authUser.name} mencionou-te em ${row.key}`,
        body: content.slice(0, 140),
      });
    }
    if (row.assignee_id && row.assignee_id !== authUser.id && !mentionedIds.includes(row.assignee_id)) {
      pushNotification({
        userId: row.assignee_id,
        actorId: authUser.id,
        projectId: row.project_id,
        issueId,
        kind: 'comment',
        title: `Novo comentário em ${row.key}`,
        body: `${authUser.name}: "${content.slice(0, 110)}"`,
      });
    }

    const auditLog = recordProjectAudit({
      projectId: row.project_id,
      actorUser: authUser,
      entityType: 'issue',
      entityId: issueId,
      entityLabel: row.key,
      action: 'commented',
      summary: `Comentou em ${row.key}: "${content.slice(0, 60)}${content.length > 60 ? '...' : ''}"`,
      changes: [],
    });

    broadcastProjectSync(row.project_id, authUser.id, 'comment_added');
    return sendJson(res, 201, { activity: act, auditLog });
  }

  const issueMatch = pathname.match(/^\/api\/issues\/([^/]+)$/);
  if (issueMatch && method === 'PATCH') {
    const id = issueMatch[1];
    const existing = db.prepare('SELECT project_id FROM issues WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Tarefa não encontrada.' });
    const member = getMemberRole(existing.project_id, authUser.id);
    if (!canEditContent(member)) {
      return sendJson(res, 403, { error: 'Apenas leitura: não tens permissão para editar tarefas.' });
    }
    const body = await readJsonBody(req);
    const result = updateIssueRow(id, body, authUser);
    return sendJson(res, 200, result);
  }

  if (issueMatch && method === 'DELETE') {
    const id = issueMatch[1];
    const existing = db.prepare('SELECT project_id, key, title, attachments_json FROM issues WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Tarefa não encontrada.' });
    const member = getMemberRole(existing.project_id, authUser.id);
    if (!canEditContent(member)) {
      return sendJson(res, 403, { error: 'Apenas leitura: não tens permissão para eliminar tarefas.' });
    }
    try {
      removeStoredAttachments(JSON.parse(existing.attachments_json || '[]'));
    } catch {}
    const auditLog = recordProjectAudit({
      projectId: existing.project_id,
      actorUser: authUser,
      entityType: 'issue',
      entityId: id,
      entityLabel: existing.key,
      action: 'deleted',
      summary: `Eliminou a tarefa ${existing.key} (${existing.title})`,
      changes: [{ field: 'Tarefa', from: existing.key, to: 'Eliminada' }],
    });
    db.prepare('DELETE FROM issues WHERE id = ?').run(id);
    broadcastProjectSync(existing.project_id, authUser.id, 'issue_deleted');
    return sendJson(res, 200, { deletedId: id, auditLog });
  }

  // --- SPRINTS ---
  if (method === 'POST' && pathname === '/api/sprints') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const projectId = body.projectId;
    if (!name || !projectId) return sendJson(res, 400, { error: 'Nome e projeto são obrigatórios.' });

    const member = getMemberRole(projectId, authUser.id);
    if (!canEditContent(member)) {
      return sendJson(res, 403, { error: 'Sem permissão para criar ciclos neste projeto.' });
    }

    const sprint = {
      id: crypto.randomUUID(),
      projectId,
      name,
      goal: String(body.goal || ''),
      status: body.status || 'planned',
      startDate: body.startDate || null,
      endDate: body.endDate || null,
      createdAt: new Date().toISOString(),
    };

    db.exec('BEGIN IMMEDIATE');
    try {
      if (sprint.status === 'active') {
        db.prepare("UPDATE sprints SET status = 'completed' WHERE project_id = ? AND status = 'active'").run(projectId);
      }
      db.prepare(
        'INSERT INTO sprints (id, project_id, name, goal, status, start_date, end_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(sprint.id, sprint.projectId, sprint.name, sprint.goal, sprint.status, sprint.startDate, sprint.endDate, sprint.createdAt);

      const auditLog = recordProjectAudit({
        projectId,
        actorUser: authUser,
        entityType: 'sprint',
        entityId: sprint.id,
        entityLabel: sprint.name,
        action: 'created',
        summary: `Criou o ciclo "${sprint.name}" (${sprint.status})`,
        changes: [{ field: 'Estado', from: '—', to: sprint.status }],
      });

      db.exec('COMMIT');
      broadcastProjectSync(projectId, authUser.id, 'sprint_created');
      return sendJson(res, 201, { sprint, auditLog });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const sprintMatch = pathname.match(/^\/api\/sprints\/([^/]+)$/);
  if (sprintMatch && method === 'PATCH') {
    const id = sprintMatch[1];
    const current = db.prepare('SELECT * FROM sprints WHERE id = ?').get(id);
    if (!current) return sendJson(res, 404, { error: 'Ciclo não encontrado.' });

    const member = getMemberRole(current.project_id, authUser.id);
    if (!canEditContent(member)) {
      return sendJson(res, 403, { error: 'Sem permissão para alterar ciclos neste projeto.' });
    }

    const body = await readJsonBody(req);
    const nextStatus = body.status || current.status;
    const nextName = body.name !== undefined ? String(body.name).trim() || current.name : current.name;
    const nextGoal = body.goal !== undefined ? String(body.goal) : current.goal;
    const nextStart = body.startDate !== undefined ? body.startDate : current.start_date;
    const nextEnd = body.endDate !== undefined ? body.endDate : current.end_date;

    db.exec('BEGIN IMMEDIATE');
    try {
      if (nextStatus === 'active' && current.status !== 'active') {
        db.prepare("UPDATE sprints SET status = 'completed' WHERE project_id = ? AND status = 'active' AND id != ?").run(
          current.project_id, id
        );
      }

      db.prepare('UPDATE sprints SET name = ?, goal = ?, status = ?, start_date = ?, end_date = ? WHERE id = ?').run(
        nextName, nextGoal, nextStatus, nextStart, nextEnd, id
      );

      if (nextStatus === 'completed' && body.moveUnfinishedTo !== undefined) {
        const target = body.moveUnfinishedTo || null;
        db.prepare(
          "UPDATE issues SET sprint_id = ?, updated_at = ? WHERE sprint_id = ? AND status NOT IN ('done', 'canceled')"
        ).run(target, new Date().toISOString(), id);
      }

      const spChanges = [];
      if (nextStatus !== current.status) spChanges.push({ field: 'Estado', from: current.status, to: nextStatus });
      if (nextName !== current.name) spChanges.push({ field: 'Nome', from: current.name, to: nextName });
      if (spChanges.length > 0) {
        recordProjectAudit({
          projectId: current.project_id,
          actorUser: authUser,
          entityType: 'sprint',
          entityId: id,
          entityLabel: nextName,
          action: nextStatus === 'completed' ? 'completed' : 'updated',
          summary:
            nextStatus === 'completed'
              ? `Concluiu o ciclo "${nextName}"`
              : `Atualizou o ciclo "${nextName}"`,
          changes: spChanges,
        });
      }

      db.exec('COMMIT');
      broadcastProjectSync(current.project_id, authUser.id, 'sprint_updated');
      return sendJson(res, 200, getBootstrapDataForUser(authUser.id, authUser.email));
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // --- RELEASES / VERSIONS ---
  if (method === 'POST' && pathname === '/api/releases') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const projectId = body.projectId;
    if (!name || !projectId) return sendJson(res, 400, { error: 'Nome da versão e projeto são obrigatórios.' });

    const member = getMemberRole(projectId, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão para criar lançamentos.' });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const status = body.status || 'unreleased';
    db.prepare(
      'INSERT INTO releases (id, project_id, name, description, status, release_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, projectId, name, String(body.description || ''), status, body.releaseDate || null, now);

    const auditLog = recordProjectAudit({
      projectId,
      actorUser: authUser,
      entityType: 'release',
      entityId: id,
      entityLabel: name,
      action: 'created',
      summary: `Criou a versão de lançamento "${name}"`,
      changes: [{ field: 'Estado', from: '—', to: status === 'released' ? 'Lançado' : 'Por lançar' }],
    });

    const release = mapReleaseRow(db.prepare('SELECT * FROM releases WHERE id = ?').get(id));
    return sendJson(res, 201, { release, auditLog });
  }

  const releaseMatch = pathname.match(/^\/api\/releases\/([^/]+)$/);
  if (releaseMatch && method === 'PATCH') {
    const id = releaseMatch[1];
    const current = db.prepare('SELECT * FROM releases WHERE id = ?').get(id);
    if (!current) return sendJson(res, 404, { error: 'Versão não encontrada.' });
    const member = getMemberRole(current.project_id, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão.' });

    const body = await readJsonBody(req);
    const nextStatus = body.status || current.status;
    const nextName = body.name !== undefined ? String(body.name).trim() || current.name : current.name;
    const nextDesc = body.description !== undefined ? String(body.description) : current.description;
    const nextDate = body.releaseDate !== undefined ? body.releaseDate : current.release_date;

    db.prepare('UPDATE releases SET name = ?, description = ?, status = ?, release_date = ? WHERE id = ?').run(
      nextName, nextDesc, nextStatus, nextDate, id
    );

    const auditLog = recordProjectAudit({
      projectId: current.project_id,
      actorUser: authUser,
      entityType: 'release',
      entityId: id,
      entityLabel: nextName,
      action: 'updated',
      summary: `Atualizou lançamento "${nextName}" (${nextStatus === 'released' ? 'Lançado' : nextStatus})`,
      changes: [{ field: 'Estado', from: current.status, to: nextStatus }],
    });

    const release = mapReleaseRow(db.prepare('SELECT * FROM releases WHERE id = ?').get(id));
    return sendJson(res, 200, { release, auditLog });
  }

  if (releaseMatch && method === 'DELETE') {
    const id = releaseMatch[1];
    const current = db.prepare('SELECT * FROM releases WHERE id = ?').get(id);
    if (!current) return sendJson(res, 404, { error: 'Versão não encontrada.' });
    const member = getMemberRole(current.project_id, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão.' });

    db.prepare('UPDATE issues SET release_id = NULL WHERE release_id = ?').run(id);
    db.prepare('DELETE FROM releases WHERE id = ?').run(id);
    const auditLog = recordProjectAudit({
      projectId: current.project_id,
      actorUser: authUser,
      entityType: 'release',
      entityId: id,
      entityLabel: current.name,
      action: 'deleted',
      summary: `Eliminou a versão "${current.name}"`,
      changes: [{ field: 'Lançamento', from: current.name, to: 'Eliminado' }],
    });
    return sendJson(res, 200, { deletedId: id, auditLog });
  }

  // --- AUTOMATIONS (NO-CODE RULES) ---
  if (method === 'POST' && pathname === '/api/automations') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const projectId = body.projectId;
    if (!name || !projectId) return sendJson(res, 400, { error: 'Nome da regra e projeto são obrigatórios.' });

    const member = getMemberRole(projectId, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão.' });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO automations (id, project_id, name, trigger_type, condition_type, action_type, action_payload, enabled, runs_count, last_run_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, NULL, ?)'
    ).run(
      id,
      projectId,
      name,
      body.trigger || 'issue_created',
      body.condition || body.conditionText || 'always',
      body.action || 'assign_to_creator',
      String(body.actionPayload || ''),
      now
    );

    const auditLog = recordProjectAudit({
      projectId,
      actorUser: authUser,
      entityType: 'automation',
      entityId: id,
      entityLabel: name,
      action: 'created',
      summary: `Criou regra de automação "${name}"`,
      changes: [{ field: 'Gatilho → Ação', from: body.trigger || 'issue_created', to: body.action || 'assign_to_creator' }],
    });

    const automation = mapAutomationRow(db.prepare('SELECT * FROM automations WHERE id = ?').get(id));
    return sendJson(res, 201, { automation, auditLog });
  }

  const autoMatch = pathname.match(/^\/api\/automations\/([^/]+)$/);
  if (autoMatch && method === 'PATCH') {
    const id = autoMatch[1];
    const current = db.prepare('SELECT * FROM automations WHERE id = ?').get(id);
    if (!current) return sendJson(res, 404, { error: 'Automação não encontrada.' });
    const member = getMemberRole(current.project_id, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão.' });

    const body = await readJsonBody(req);
    const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : current.enabled;
    db.prepare('UPDATE automations SET enabled = ? WHERE id = ?').run(enabled, id);

    const auditLog = recordProjectAudit({
      projectId: current.project_id,
      actorUser: authUser,
      entityType: 'automation',
      entityId: id,
      entityLabel: current.name,
      action: 'updated',
      summary: `${enabled ? 'Ativou' : 'Desativou'} a regra de automação "${current.name}"`,
      changes: [{ field: 'Estado da Regra', from: current.enabled ? 'Ativa' : 'Inativa', to: enabled ? 'Ativa' : 'Inativa' }],
    });

    const automation = mapAutomationRow(db.prepare('SELECT * FROM automations WHERE id = ?').get(id));
    return sendJson(res, 200, { automation, auditLog });
  }

  if (autoMatch && method === 'DELETE') {
    const id = autoMatch[1];
    const current = db.prepare('SELECT * FROM automations WHERE id = ?').get(id);
    if (!current) return sendJson(res, 404, { error: 'Automação não encontrada.' });
    const member = getMemberRole(current.project_id, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão.' });

    db.prepare('DELETE FROM automations WHERE id = ?').run(id);
    const auditLog = recordProjectAudit({
      projectId: current.project_id,
      actorUser: authUser,
      entityType: 'automation',
      entityId: id,
      entityLabel: current.name,
      action: 'deleted',
      summary: `Removeu a regra de automação "${current.name}"`,
      changes: [{ field: 'Automação', from: current.name, to: 'Eliminada' }],
    });
    return sendJson(res, 200, { deletedId: id, auditLog });
  }

  // --- INTAKE FORMS ---
  if (method === 'POST' && pathname === '/api/forms') {
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    const projectId = body.projectId;
    if (!title || !projectId) return sendJson(res, 400, { error: 'Título e projeto são obrigatórios.' });

    const member = getMemberRole(projectId, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão.' });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const fields = Array.isArray(body.fields) && body.fields.length > 0 ? body.fields : ['Resumo', 'Descrição Detalhada', 'Impacto'];
    const targetType = body.defaultType || body.targetType || 'service_request';
    db.prepare(
      'INSERT INTO intake_forms (id, project_id, title, description, default_type, default_priority, fields_json, submissions_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
    ).run(
      id,
      projectId,
      title,
      String(body.description || ''),
      targetType,
      body.defaultPriority || 'medium',
      JSON.stringify(fields),
      now
    );

    const auditLog = recordProjectAudit({
      projectId,
      actorUser: authUser,
      entityType: 'form',
      entityId: id,
      entityLabel: title,
      action: 'created',
      summary: `Criou formulário de recolha "${title}"`,
      changes: [{ field: 'Tipo padrão', from: '—', to: TYPE_LABELS[targetType] || 'Pedido' }],
    });

    const form = mapFormRow(db.prepare('SELECT * FROM intake_forms WHERE id = ?').get(id));
    return sendJson(res, 201, { form, auditLog });
  }

  const formSubmitMatch = pathname.match(/^\/api\/forms\/([^/]+)\/submit$/);
  if (formSubmitMatch && method === 'POST') {
    const formId = formSubmitMatch[1];
    const formRow = db.prepare('SELECT * FROM intake_forms WHERE id = ?').get(formId);
    if (!formRow) return sendJson(res, 404, { error: 'Formulário não encontrado.' });

    const body = await readJsonBody(req);
    const summaryTitle = String(body.title || '').trim();
    if (!summaryTitle) return sendJson(res, 400, { error: 'O resumo do pedido é obrigatório.' });

    db.exec('BEGIN IMMEDIATE');
    try {
      const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(formRow.project_id);
      const keyNumber = project.next_number;
      const key = `${project.key}-${keyNumber}`;
      db.prepare('UPDATE projects SET next_number = ? WHERE id = ?').run(keyNumber + 1, project.id);
      db.prepare('UPDATE intake_forms SET submissions_count = submissions_count + 1 WHERE id = ?').run(formId);

      const now = new Date().toISOString();
      const issueId = crypto.randomUUID();
      db.prepare(`
        INSERT INTO issues (
          id, project_id, key, title, description, status, priority, type,
          epic_id, release_id, assignee_id, reporter_id, sprint_id, estimate,
          time_spent_hours, time_estimate_hours, start_date, due_date,
          component, environment, approval_status,
          labels_json, subtasks_json, blocked_by_json, links_json, attachments_json,
          position, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'triage', ?, ?, NULL, NULL, NULL, ?, NULL, NULL, 0, NULL, ?, NULL, 'Portal Formulários', '', 'none', '[]', '[]', '[]', '[]', '[]', 100, ?, ?)
      `).run(
        issueId,
        project.id,
        key,
        summaryTitle,
        String(body.description || `Submetido via formulário "${formRow.title}"`),
        body.priority || formRow.default_priority,
        body.type || formRow.default_type,
        authUser.id,
        now.slice(0, 10),
        now,
        now
      );

      addSystemActivity(issueId, authUser.id, `Submetido através do formulário "${formRow.title}"`);
      recordProjectAudit({
        projectId: project.id,
        actorUser: authUser,
        entityType: 'form',
        entityId: issueId,
        entityLabel: `${formRow.title} → ${key}`,
        action: 'submitted',
        summary: `Submeteu pedido via formulário "${formRow.title}" criando ${key}`,
        changes: [{ field: 'Ticket Criado', from: formRow.title, to: `${key} (${summaryTitle})` }],
      });

      db.exec('COMMIT');
      const createdIssue = mapIssueRow(db.prepare('SELECT * FROM issues WHERE id = ?').get(issueId));
      return sendJson(res, 201, {
        ...getBootstrapDataForUser(authUser.id, authUser.email),
        issue: createdIssue,
      });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // --- KNOWLEDGE BASE (ITSM / CONFLUENCE DOCS) ---
  if (method === 'POST' && pathname === '/api/kb') {
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    const projectId = body.projectId;
    if (!title || !projectId) return sendJson(res, 400, { error: 'Título e projeto são obrigatórios.' });

    const member = getMemberRole(projectId, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão.' });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const category = body.category || 'Processos Ágeis';
    db.prepare(
      'INSERT INTO kb_articles (id, project_id, title, category, content, linked_issues_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, projectId, title, category, String(body.content || ''), JSON.stringify(body.linkedIssueIds || []), now);

    const auditLog = recordProjectAudit({
      projectId,
      actorUser: authUser,
      entityType: 'kb',
      entityId: id,
      entityLabel: title,
      action: 'created',
      summary: `Publicou artigo na Base de Conhecimento: "${title}"`,
      changes: [{ field: 'Categoria', from: '—', to: category }],
    });

    const article = mapKbRow(db.prepare('SELECT * FROM kb_articles WHERE id = ?').get(id));
    return sendJson(res, 201, { article, auditLog });
  }

  const kbMatch = pathname.match(/^\/api\/kb\/([^/]+)$/);
  if (kbMatch && method === 'DELETE') {
    const id = kbMatch[1];
    const current = db.prepare('SELECT * FROM kb_articles WHERE id = ?').get(id);
    if (!current) return sendJson(res, 404, { error: 'Artigo não encontrado.' });
    const member = getMemberRole(current.project_id, authUser.id);
    if (!canEditContent(member)) return sendJson(res, 403, { error: 'Sem permissão.' });

    db.prepare('DELETE FROM kb_articles WHERE id = ?').run(id);
    const auditLog = recordProjectAudit({
      projectId: current.project_id,
      actorUser: authUser,
      entityType: 'kb',
      entityId: id,
      entityLabel: current.title,
      action: 'deleted',
      summary: `Removeu artigo da Base de Conhecimento: "${current.title}"`,
      changes: [{ field: 'Artigo', from: current.title, to: 'Eliminado' }],
    });
    return sendJson(res, 200, { deletedId: id, auditLog });
  }

  if (method === 'POST' && pathname === '/api/labels') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    if (!name) return sendJson(res, 400, { error: 'Nome da etiqueta é obrigatório.' });
    const label = { id: crypto.randomUUID(), name, color: String(body.color || '#007CFF') };
    db.prepare('INSERT INTO labels (id, name, color) VALUES (?, ?, ?)').run(label.id, label.name, label.color);
    return sendJson(res, 201, { label });
  }

  // Test outgoing project webhook
  const webhookTestMatch = pathname.match(/^\/api\/projects\/([^/]+)\/integrations\/test$/);
  if (webhookTestMatch && method === 'POST') {
    const projectId = webhookTestMatch[1];
    const member = getMemberRole(projectId, authUser.id);
    if (!canManageProject(member)) {
      return sendJson(res, 403, { error: 'Apenas Administradores ou Proprietário podem testar webhooks.' });
    }
    const body = await readJsonBody(req);
    const targetUrl = isSafeWebhookUrl(body.targetUrl);
    if (!targetUrl) {
      return sendJson(res, 400, { error: 'URL de webhook inválido. Usa http:// ou https://.' });
    }
    const proj = db.prepare('SELECT key, name FROM projects WHERE id = ?').get(projectId);
    const payload = buildWebhookPayload(
      { provider: body.provider || 'slack', targetUrl },
      'webhook.test',
      `⚡ Teste de integração Giro no projeto [${proj?.key || ''}] ${proj?.name || ''} por ${authUser.name}`,
      { projectKey: proj?.key }
    );
    try {
      const resp = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Giro-Webhook/1.0' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      return sendJson(res, 200, {
        ok: resp.ok,
        statusCode: resp.status,
        message: resp.ok
          ? `Webhook entregue com sucesso (HTTP ${resp.status}).`
          : `O servidor remoto respondeu HTTP ${resp.status}.`,
      });
    } catch (err) {
      return sendJson(res, 502, {
        ok: false,
        statusCode: 0,
        error: `Falha ao contactar webhook: ${err?.message || 'Timeout ou rede indisponível'}`,
      });
    }
  }

  return sendJson(res, 404, { error: 'Endpoint não encontrado.' });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

async function startServer() {
  let vite = null;
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    vite = await createServer({ root: ROOT_DIR, server: { middlewareMode: true }, appType: 'spa' });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
      const pathname = parsedUrl.pathname;

      if (pathname.startsWith('/api/')) {
        await handleApi(req, res, pathname);
        return;
      }

      if (!IS_PROD && vite) {
        vite.middlewares(req, res, () => {
          res.statusCode = 404;
          res.end('Not Found');
        });
        return;
      }

      const safePath = pathname === '/' ? '/index.html' : pathname;
      let filePath = path.join(DIST_DIR, safePath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      if (!err?.statusCode || err.statusCode >= 500) {
        console.error('[Giro Server Error]', err);
      }
      if (!res.headersSent) {
        sendJson(res, err?.statusCode || 500, { error: err?.message || 'Erro interno do servidor.' });
      }
    }
  });

  server.listen(PORT, () => {
    console.log(`\n  ⚡ Giro a correr em http://localhost:${PORT}\n`);
  });
}

startServer();
