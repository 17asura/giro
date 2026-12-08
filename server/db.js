import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PREFERENCES, hashPassword, sanitizeUser } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'giro.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  // Check if migrating from v2 (missing project_members or onboarding_completed)
  const membersTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='project_members'")
    .get();
  if (!membersTable) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      DROP TABLE IF EXISTS activities;
      DROP TABLE IF EXISTS issues;
      DROP TABLE IF EXISTS sprints;
      DROP TABLE IF EXISTS labels;
      DROP TABLE IF EXISTS project_invitations;
      DROP TABLE IF EXISTS project_members;
      DROP TABLE IF EXISTS projects;
      DROP TABLE IF EXISTS project_groups;
      DROP TABLE IF EXISTS sessions;
      DROP TABLE IF EXISTS users;
      PRAGMA foreign_keys = ON;
    `);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Membro',
      initials TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#007CFF',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      preferences_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_groups (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '#007CFF',
      icon TEXT NOT NULL DEFAULT 'folder',
      parent_id TEXT,
      position REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES project_groups(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      group_id TEXT,
      key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '#007CFF',
      wip_in_progress INTEGER NOT NULL DEFAULT 4,
      wip_in_review INTEGER NOT NULL DEFAULT 3,
      next_number INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (group_id) REFERENCES project_groups(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS project_members (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'editor',
      can_invite INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      UNIQUE (project_id, user_id),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_invitations (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      inviter_id TEXT NOT NULL,
      invitee_email TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'editor',
      can_invite INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (inviter_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS labels (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sprints (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      goal TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'planned',
      start_date TEXT,
      end_date TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'medium',
      type TEXT NOT NULL DEFAULT 'feature',
      assignee_id TEXT,
      sprint_id TEXT,
      estimate INTEGER,
      due_date TEXT,
      labels_json TEXT NOT NULL DEFAULT '[]',
      subtasks_json TEXT NOT NULL DEFAULT '[]',
      blocked_by_json TEXT NOT NULL DEFAULT '[]',
      position REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'comment',
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_audit_logs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      group_id TEXT,
      group_path TEXT NOT NULL DEFAULT '',
      actor_id TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL DEFAULT 'editor',
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      entity_label TEXT NOT NULL,
      action TEXT NOT NULL,
      summary TEXT NOT NULL,
      changes_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );
  `);
}

function nowOffset(minutesAgo = 0) {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

function dayOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function seedIfEmpty(force = false) {
  const count = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (count > 0 && !force) return;

  if (force) {
    db.exec(`
      DELETE FROM activities;
      DELETE FROM issues;
      DELETE FROM sprints;
      DELETE FROM labels;
      DELETE FROM project_invitations;
      DELETE FROM project_members;
      DELETE FROM projects;
      DELETE FROM project_groups;
      DELETE FROM sessions;
      DELETE FROM users;
    `);
  }

  const demoPassHash = hashPassword('Giro2026!');
  const defaultPrefs = JSON.stringify(DEFAULT_PREFERENCES);

  const users = [
    { id: 'u1', name: 'Inês Costa', email: 'ines@giro.app', role: 'Lead Engineer', initials: 'IC', avatar_color: '#007CFF' },
    { id: 'u2', name: 'Tiago Silva', email: 'tiago@giro.app', role: 'Product Designer', initials: 'TS', avatar_color: '#0052CC' },
    { id: 'u3', name: 'Mariana Rocha', email: 'mariana@giro.app', role: 'Backend Dev', initials: 'MR', avatar_color: '#1E88E5' },
    { id: 'u4', name: 'Duarte Mendes', email: 'duarte@giro.app', role: 'QA & Ops', initials: 'DM', avatar_color: '#0288D1' },
  ];

  const insertUser = db.prepare(
    'INSERT INTO users (id, name, email, password_hash, role, initials, avatar_color, onboarding_completed, preferences_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)'
  );
  for (const u of users) {
    insertUser.run(u.id, u.name, u.email, demoPassHash, u.role, u.initials, u.avatar_color, defaultPrefs, nowOffset(60 * 24 * 30));
  }

  const labels = [
    { id: 'l1', name: 'Performance', color: '#007CFF' },
    { id: 'l2', name: 'Material UI', color: '#38A3FF' },
    { id: 'l3', name: 'Segurança', color: '#FF3B5C' },
    { id: 'l4', name: 'API', color: '#0052CC' },
    { id: 'l5', name: 'Atalhos', color: '#00B8D9' },
    { id: 'l6', name: 'Dívida Técnica', color: '#64748B' },
  ];
  const insertLabel = db.prepare('INSERT INTO labels (id, name, color) VALUES (?, ?, ?)');
  for (const l of labels) insertLabel.run(l.id, l.name, l.color);

  // Demo groups & projects belong ONLY to the demo team (u1..u4), NOT to newly registered accounts!
  const groups = [
    { id: 'g-eng', owner_id: 'u1', name: 'Engenharia', description: 'Produtos e infraestrutura', color: '#007CFF', parent_id: null, position: 100 },
    { id: 'g-prod', owner_id: 'u1', name: 'Produto Core', description: 'Interface Material UI', color: '#38A3FF', parent_id: 'g-eng', position: 100 },
    { id: 'g-plat', owner_id: 'u1', name: 'Plataforma & API', description: 'Persistência e segurança', color: '#0052CC', parent_id: 'g-eng', position: 200 },
  ];
  const insertGroup = db.prepare(
    'INSERT INTO project_groups (id, owner_id, name, description, color, icon, parent_id, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const g of groups) {
    insertGroup.run(g.id, g.owner_id, g.name, g.description, g.color, 'folder', g.parent_id, g.position, nowOffset(60 * 24 * 20));
  }

  const projects = [
    { id: 'p1', group_id: 'g-prod', key: 'GIR', name: 'Giro Core', description: 'Aplicação principal', color: '#007CFF', wip_in_progress: 4, wip_in_review: 3, next_number: 5 },
    { id: 'p2', group_id: 'g-plat', key: 'API', name: 'Sync & Auth', description: 'Permissões e SQLite', color: '#0052CC', wip_in_progress: 3, wip_in_review: 2, next_number: 3 },
  ];
  const insertProject = db.prepare(
    'INSERT INTO projects (id, group_id, key, name, description, color, wip_in_progress, wip_in_review, next_number, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const p of projects) {
    insertProject.run(p.id, p.group_id, p.key, p.name, p.description, p.color, p.wip_in_progress, p.wip_in_review, p.next_number, nowOffset(60 * 24 * 14));
  }

  const insertMember = db.prepare(
    'INSERT INTO project_members (id, project_id, user_id, role, can_invite, joined_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const pid of ['p1', 'p2']) {
    insertMember.run(crypto.randomUUID(), pid, 'u1', 'owner', 1, nowOffset(60 * 24 * 14));
    insertMember.run(crypto.randomUUID(), pid, 'u2', 'admin', 1, nowOffset(60 * 24 * 13));
    insertMember.run(crypto.randomUUID(), pid, 'u3', 'editor', 1, nowOffset(60 * 24 * 12));
    insertMember.run(crypto.randomUUID(), pid, 'u4', 'viewer', 0, nowOffset(60 * 24 * 11));
  }

  const sprints = [
    { id: 's1', project_id: 'p1', name: 'Ciclo 14 · Velocidade Azul', goal: 'Polimento total do tema #007CFF e permissões.', status: 'active', start_date: dayOffset(-4), end_date: dayOffset(10) },
    { id: 's2', project_id: 'p2', name: 'Ciclo 08 · Segurança & Convites', goal: 'RBAC completo e convites por email.', status: 'active', start_date: dayOffset(-3), end_date: dayOffset(11) },
  ];
  const insertSprint = db.prepare(
    'INSERT INTO sprints (id, project_id, name, goal, status, start_date, end_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const s of sprints) {
    insertSprint.run(s.id, s.project_id, s.name, s.goal, s.status, s.start_date, s.end_date, nowOffset(60 * 24 * 4));
  }

  const issues = [
    { id: 'i1', project_id: 'p1', key: 'GIR-1', title: 'Sistema de permissões por função e convites', description: 'Owner, Admin, Editor e Observador com flag can_invite.', status: 'done', priority: 'high', type: 'feature', assignee_id: 'u1', sprint_id: 's1', estimate: 5, due_date: dayOffset(-1), labels: ['l3', 'l4'], subtasks: [{ id: 'st1', title: 'RBAC no servidor', done: true }, { id: 'st2', title: 'Gestão de membros na UI', done: true }], blocked_by: [], position: 100 },
    { id: 'i2', project_id: 'p1', key: 'GIR-2', title: 'Paleta #007CFF Preto/Branco com ícones em gradiente', description: 'Coerência visual total nos temas claro e escuro.', status: 'in_progress', priority: 'urgent', type: 'improvement', assignee_id: 'u2', sprint_id: 's1', estimate: 3, due_date: dayOffset(2), labels: ['l2'], subtasks: [], blocked_by: [], position: 100 },
    { id: 'i3', project_id: 'p1', key: 'GIR-3', title: 'Tour interativo para novas contas antes de iniciar vazio', description: 'Explicar funcionalidades e oferecer opção opcional de exemplo.', status: 'in_review', priority: 'high', type: 'feature', assignee_id: 'u1', sprint_id: 's1', estimate: 3, due_date: dayOffset(1), labels: ['l2', 'l5'], subtasks: [], blocked_by: [], position: 100 },
    { id: 'i4', project_id: 'p1', key: 'GIR-4', title: 'Triagem: validar sincronização automática entre membros', description: 'Confirmar que todos no mesmo projeto veem progresso guardado.', status: 'triage', priority: 'medium', type: 'feature', assignee_id: null, sprint_id: null, estimate: 2, due_date: null, labels: ['l1'], subtasks: [], blocked_by: [], position: 100 },
    { id: 'i5', project_id: 'p2', key: 'API-1', title: 'Cookies HttpOnly + hashing Scrypt por utilizador', description: 'Autenticação robusta e proteção contra força bruta.', status: 'done', priority: 'urgent', type: 'feature', assignee_id: 'u3', sprint_id: 's2', estimate: 5, due_date: dayOffset(-2), labels: ['l3', 'l4'], subtasks: [], blocked_by: [], position: 100 },
    { id: 'i6', project_id: 'p2', key: 'API-2', title: 'Endpoints de convites por email e código', description: 'Aceitar, recusar e revogar convites com validação de permissões.', status: 'in_progress', priority: 'high', type: 'feature', assignee_id: 'u3', sprint_id: 's2', estimate: 3, due_date: dayOffset(3), labels: ['l4'], subtasks: [], blocked_by: [], position: 100 },
  ];

  const insertIssue = db.prepare(`
    INSERT INTO issues (
      id, project_id, key, title, description, status, priority, type,
      assignee_id, sprint_id, estimate, due_date, labels_json, subtasks_json,
      blocked_by_json, position, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const iss of issues) {
    insertIssue.run(
      iss.id, iss.project_id, iss.key, iss.title, iss.description, iss.status, iss.priority, iss.type,
      iss.assignee_id, iss.sprint_id, iss.estimate, iss.due_date, JSON.stringify(iss.labels),
      JSON.stringify(iss.subtasks), JSON.stringify(iss.blocked_by), iss.position, nowOffset(180), nowOffset(30)
    );
  }

  const seedAudits = [
    {
      project_id: 'p1',
      group_id: 'g-prod',
      group_path: 'Engenharia › Produto Core',
      actor_id: 'u1',
      actor_name: 'Inês Costa',
      actor_email: 'ines@giro.app',
      actor_role: 'owner',
      entity_type: 'project',
      entity_id: 'p1',
      entity_label: 'GIR · Giro Core',
      action: 'created',
      summary: 'Criou o projeto GIR · Giro Core no grupo Engenharia › Produto Core',
      changes: [{ field: 'Grupo', from: '—', to: 'Engenharia › Produto Core' }],
      mins: 300,
    },
    {
      project_id: 'p1',
      group_id: 'g-prod',
      group_path: 'Engenharia › Produto Core',
      actor_id: 'u2',
      actor_name: 'Tiago Silva',
      actor_email: 'tiago@giro.app',
      actor_role: 'admin',
      entity_type: 'issue',
      entity_id: 'i2',
      entity_label: 'GIR-2',
      action: 'updated',
      summary: 'Moveu GIR-2 para Em Curso',
      changes: [{ field: 'Estado', from: 'Por Fazer', to: 'Em Curso' }],
      mins: 65,
    },
    {
      project_id: 'p2',
      group_id: 'g-plat',
      group_path: 'Engenharia › Plataforma & API',
      actor_id: 'u3',
      actor_name: 'Mariana Rocha',
      actor_email: 'mariana@giro.app',
      actor_role: 'editor',
      entity_type: 'issue',
      entity_id: 'i5',
      entity_label: 'API-1',
      action: 'updated',
      summary: 'Concluiu API-1',
      changes: [{ field: 'Estado', from: 'Em Revisão', to: 'Concluído' }],
      mins: 45,
    },
  ];
  const insertAudit = db.prepare(`
    INSERT INTO project_audit_logs (
      id, project_id, group_id, group_path, actor_id, actor_name, actor_email, actor_role,
      entity_type, entity_id, entity_label, action, summary, changes_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const a of seedAudits) {
    insertAudit.run(
      crypto.randomUUID(), a.project_id, a.group_id, a.group_path,
      a.actor_id, a.actor_name, a.actor_email, a.actor_role,
      a.entity_type, a.entity_id, a.entity_label, a.action, a.summary,
      JSON.stringify(a.changes), nowOffset(a.mins)
    );
  }
}

export function createStarterSampleForUser(userId) {
  const now = new Date().toISOString();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const key = `EX${suffix}`.slice(0, 5);
  const groupId = crypto.randomUUID();
  const projectId = crypto.randomUUID();
  const sprintId = crypto.randomUUID();

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      'INSERT INTO project_groups (id, owner_id, name, description, color, icon, parent_id, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(groupId, userId, 'Espaço de Exemplo', 'Grupo de demonstração opcional', '#007CFF', 'folder', null, 100, now);

    db.prepare(
      'INSERT INTO projects (id, group_id, key, name, description, color, wip_in_progress, wip_in_review, next_number, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(projectId, groupId, key, 'Projeto Exemplo', 'Projeto modelo para explorar quadro, lista, ciclos e convites.', '#007CFF', 4, 3, 5, now);

    db.prepare(
      'INSERT INTO project_members (id, project_id, user_id, role, can_invite, joined_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(crypto.randomUUID(), projectId, userId, 'owner', 1, now);

    db.prepare(
      'INSERT INTO sprints (id, project_id, name, goal, status, start_date, end_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(sprintId, projectId, 'Ciclo 1 · Arranque', 'Explorar o fluxo do Giro do início ao fim.', 'active', dayOffset(0), dayOffset(14), now);

    const sampleIssues = [
      {
        num: 1,
        title: 'Explorar o Quadro Kanban e arrastar cartões entre colunas',
        desc: 'Podes arrastar qualquer tarefa entre Triagem, Por Fazer, Em Curso, Em Revisão e Concluído.',
        status: 'todo',
        priority: 'high',
        type: 'feature',
        sprint: sprintId,
        est: 2,
        subtasks: [{ id: crypto.randomUUID(), title: 'Arrastar um cartão para Em Curso', done: false }],
      },
      {
        num: 2,
        title: 'Experimentar a Paleta de Comandos (Ctrl+K) e criar tarefa (C)',
        desc: 'Usa atalhos para navegar e criar tarefas em segundos.',
        status: 'in_progress',
        priority: 'urgent',
        type: 'improvement',
        sprint: sprintId,
        est: 3,
        subtasks: [],
      },
      {
        num: 3,
        title: 'Convidar um colega para colaborar neste projeto',
        desc: 'Clica em Equipa / Convidar na barra superior para partilhar o projeto e definir permissões.',
        status: 'in_review',
        priority: 'medium',
        type: 'feature',
        sprint: sprintId,
        est: 2,
        subtasks: [],
      },
      {
        num: 4,
        title: 'Pedido de exemplo na Triagem Rápida',
        desc: 'Abre a vista Triagem para aceitar para o ciclo ativo, enviar para o backlog ou recusar.',
        status: 'triage',
        priority: 'low',
        type: 'chore',
        sprint: null,
        est: 1,
        subtasks: [],
      },
    ];

    const insertIssue = db.prepare(`
      INSERT INTO issues (
        id, project_id, key, title, description, status, priority, type,
        assignee_id, sprint_id, estimate, due_date, labels_json, subtasks_json,
        blocked_by_json, position, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const s of sampleIssues) {
      const iid = crypto.randomUUID();
      insertIssue.run(
        iid,
        projectId,
        `${key}-${s.num}`,
        s.title,
        s.desc,
        s.status,
        s.priority,
        s.type,
        userId,
        s.sprint,
        s.est,
        dayOffset(5),
        '["l2"]',
        JSON.stringify(s.subtasks),
        '[]',
        s.num * 100,
        now,
        now
      );
      db.prepare(
        'INSERT INTO activities (id, issue_id, user_id, kind, content, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(crypto.randomUUID(), iid, userId, 'system', `Criou ${key}-${s.num} (Exemplo inicial)`, now);
    }

    db.prepare('UPDATE users SET onboarding_completed = 1 WHERE id = ?').run(userId);

    const ownerUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (ownerUser) {
      db.prepare(`
        INSERT INTO project_audit_logs (
          id, project_id, group_id, group_path, actor_id, actor_name, actor_email, actor_role,
          entity_type, entity_id, entity_label, action, summary, changes_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(), projectId, groupId, 'Espaço de Exemplo',
        ownerUser.id, ownerUser.name, ownerUser.email, 'owner',
        'project', projectId, `${key} · Projeto Exemplo`, 'created',
        `Criou o projeto exemplo ${key} no grupo Espaço de Exemplo`,
        JSON.stringify([{ field: 'Grupo', from: '—', to: 'Espaço de Exemplo' }]),
        now
      );
    }

    db.exec('COMMIT');
    return { projectId, groupId };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function mapIssueRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    key: row.key,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    type: row.type,
    assigneeId: row.assignee_id,
    sprintId: row.sprint_id,
    estimate: row.estimate,
    dueDate: row.due_date,
    labels: JSON.parse(row.labels_json || '[]'),
    subtasks: JSON.parse(row.subtasks_json || '[]'),
    blockedBy: JSON.parse(row.blocked_by_json || '[]'),
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapProjectRow(p) {
  return {
    id: p.id,
    groupId: p.group_id || null,
    key: p.key,
    name: p.name,
    description: p.description,
    color: p.color,
    wipInProgress: p.wip_in_progress,
    wipInReview: p.wip_in_review,
    nextNumber: p.next_number,
    createdAt: p.created_at,
    myRole: p.my_role || undefined,
    myCanInvite: p.my_can_invite !== undefined ? Boolean(p.my_can_invite) : undefined,
  };
}

export function mapGroupRow(g) {
  return {
    id: g.id,
    ownerId: g.owner_id,
    name: g.name,
    description: g.description,
    color: g.color,
    icon: g.icon,
    parentId: g.parent_id || null,
    position: g.position,
    createdAt: g.created_at,
  };
}

export function resolveGroupPath(groupId) {
  if (!groupId) return '';
  const names = [];
  let curr = groupId;
  const seen = new Set();
  while (curr && !seen.has(curr)) {
    seen.add(curr);
    const g = db.prepare('SELECT id, name, parent_id FROM project_groups WHERE id = ?').get(curr);
    if (!g) break;
    names.unshift(g.name);
    curr = g.parent_id;
  }
  return names.join(' › ');
}

export function collectGroupTreeIds(rootGroupId) {
  const ids = new Set([rootGroupId]);
  let added = true;
  while (added) {
    added = false;
    const all = db.prepare('SELECT id, parent_id FROM project_groups').all();
    for (const g of all) {
      if (g.parent_id && ids.has(g.parent_id) && !ids.has(g.id)) {
        ids.add(g.id);
        added = true;
      }
    }
  }
  return [...ids];
}

export function recordProjectAudit({
  projectId,
  actorUser,
  actorRole,
  entityType,
  entityId = null,
  entityLabel,
  action,
  summary,
  changes = [],
  groupIdOverride,
  groupPathOverride,
}) {
  const proj = db.prepare('SELECT id, group_id FROM projects WHERE id = ?').get(projectId);
  if (!proj) return null;

  const groupId = groupIdOverride !== undefined ? groupIdOverride : proj.group_id || null;
  const groupPath = groupPathOverride !== undefined ? groupPathOverride : resolveGroupPath(groupId);
  const member = actorRole
    ? { role: actorRole }
    : db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, actorUser.id);

  const entry = {
    id: crypto.randomUUID(),
    projectId,
    groupId,
    groupPath,
    actorId: actorUser.id,
    actorName: actorUser.name,
    actorEmail: actorUser.email,
    actorRole: member?.role || 'editor',
    entityType,
    entityId,
    entityLabel,
    action,
    summary,
    changes,
    createdAt: new Date().toISOString(),
  };

  db.prepare(`
    INSERT INTO project_audit_logs (
      id, project_id, group_id, group_path, actor_id, actor_name, actor_email, actor_role,
      entity_type, entity_id, entity_label, action, summary, changes_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    entry.id, entry.projectId, entry.groupId, entry.groupPath,
    entry.actorId, entry.actorName, entry.actorEmail, entry.actorRole,
    entry.entityType, entry.entityId, entry.entityLabel, entry.action, entry.summary,
    JSON.stringify(entry.changes), entry.createdAt
  );

  return entry;
}

export function mapAuditRow(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    groupId: row.group_id || null,
    groupPath: row.group_path || '',
    actorId: row.actor_id,
    actorName: row.actor_name,
    actorEmail: row.actor_email,
    actorRole: row.actor_role,
    entityType: row.entity_type,
    entityId: row.entity_id || null,
    entityLabel: row.entity_label,
    action: row.action,
    summary: row.summary,
    changes: JSON.parse(row.changes_json || '[]'),
    createdAt: row.created_at,
  };
}

export function getMemberRole(projectId, userId) {
  return db
    .prepare('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?')
    .get(projectId, userId);
}

export function getBootstrapDataForUser(userId, userEmail) {
  const groups = db
    .prepare('SELECT * FROM project_groups WHERE owner_id = ? ORDER BY position ASC, created_at ASC')
    .all(userId)
    .map(mapGroupRow);

  const userGroupIds = new Set(groups.map((g) => g.id));

  const projects = db
    .prepare(
      `SELECT p.*, pm.role as my_role, pm.can_invite as my_can_invite
       FROM projects p
       JOIN project_members pm ON pm.project_id = p.id
       WHERE pm.user_id = ?
       ORDER BY p.created_at ASC`
    )
    .all(userId)
    .map((row) => {
      const mapped = mapProjectRow(row);
      // If project's group belongs to another user (shared project), show at root of invitee's sidebar cleanly
      if (mapped.groupId && !userGroupIds.has(mapped.groupId)) {
        mapped.groupId = null;
      }
      return mapped;
    });

  const projectIds = projects.map((p) => p.id);
  const labels = db.prepare('SELECT * FROM labels ORDER BY name ASC').all();

  if (projectIds.length === 0) {
    const me = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));
    const pendingInvitations = getPendingInvitationsForEmail(userEmail);
    return {
      groups,
      projects: [],
      members: [],
      users: me ? [me] : [],
      labels,
      sprints: [],
      issues: [],
      activities: [],
      auditLogs: [],
      pendingInvitations,
      sentInvitations: [],
      currentUser: me,
    };
  }

  const placeholders = projectIds.map(() => '?').join(',');

  const members = db
    .prepare(
      `SELECT pm.*, u.name, u.email, u.role as user_role, u.initials, u.avatar_color
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id IN (${placeholders})
       ORDER BY pm.joined_at ASC`
    )
    .all(...projectIds)
    .map((m) => ({
      id: m.id,
      projectId: m.project_id,
      userId: m.user_id,
      role: m.role,
      canInvite: Boolean(m.can_invite),
      joinedAt: m.joined_at,
      name: m.name,
      email: m.email,
      userRole: m.user_role,
      initials: m.initials,
      avatarColor: m.avatar_color,
    }));

  const userIdsSet = new Set([userId, ...members.map((m) => m.userId)]);
  const uPlaceholders = [...userIdsSet].map(() => '?').join(',');
  const users = db
    .prepare(`SELECT * FROM users WHERE id IN (${uPlaceholders}) ORDER BY name ASC`)
    .all(...userIdsSet)
    .map(sanitizeUser);

  const sprints = db
    .prepare(`SELECT * FROM sprints WHERE project_id IN (${placeholders}) ORDER BY created_at ASC`)
    .all(...projectIds)
    .map((s) => ({
      id: s.id,
      projectId: s.project_id,
      name: s.name,
      goal: s.goal,
      status: s.status,
      startDate: s.start_date,
      endDate: s.end_date,
      createdAt: s.created_at,
    }));

  const issues = db
    .prepare(`SELECT * FROM issues WHERE project_id IN (${placeholders}) ORDER BY position ASC, created_at DESC`)
    .all(...projectIds)
    .map(mapIssueRow);

  const issueIds = issues.map((i) => i.id);
  const activities =
    issueIds.length > 0
      ? db
          .prepare(
            `SELECT * FROM activities WHERE issue_id IN (${issueIds.map(() => '?').join(',')}) ORDER BY created_at ASC`
          )
          .all(...issueIds)
          .map((a) => ({
            id: a.id,
            issueId: a.issue_id,
            userId: a.user_id,
            kind: a.kind,
            content: a.content,
            createdAt: a.created_at,
          }))
      : [];

  const pendingInvitations = getPendingInvitationsForEmail(userEmail);

  const sentInvitations = db
    .prepare(
      `SELECT inv.*, p.name as project_name, p.key as project_key
       FROM project_invitations inv
       JOIN projects p ON p.id = inv.project_id
       WHERE inv.project_id IN (${placeholders}) AND inv.status = 'pending'
       ORDER BY inv.created_at DESC`
    )
    .all(...projectIds)
    .map((inv) => ({
      id: inv.id,
      projectId: inv.project_id,
      projectName: inv.project_name,
      projectKey: inv.project_key,
      inviterId: inv.inviter_id,
      inviteeEmail: inv.invitee_email,
      token: inv.token,
      role: inv.role,
      canInvite: Boolean(inv.can_invite),
      status: inv.status,
      createdAt: inv.created_at,
      expiresAt: inv.expires_at,
    }));

  const auditLogs = db
    .prepare(
      `SELECT * FROM project_audit_logs WHERE project_id IN (${placeholders}) ORDER BY created_at DESC LIMIT 400`
    )
    .all(...projectIds)
    .map(mapAuditRow);

  const currentUser = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));

  return {
    groups,
    projects,
    members,
    users,
    labels,
    sprints,
    issues,
    activities,
    auditLogs,
    pendingInvitations,
    sentInvitations,
    currentUser,
  };
}

export function getPendingInvitationsForEmail(email) {
  if (!email) return [];
  const now = new Date().toISOString();
  return db
    .prepare(
      `SELECT inv.*, p.name as project_name, p.key as project_key, p.color as project_color, u.name as inviter_name
       FROM project_invitations inv
       JOIN projects p ON p.id = inv.project_id
       JOIN users u ON u.id = inv.inviter_id
       WHERE LOWER(inv.invitee_email) = LOWER(?) AND inv.status = 'pending' AND inv.expires_at > ?
       ORDER BY inv.created_at DESC`
    )
    .all(email, now)
    .map((inv) => ({
      id: inv.id,
      projectId: inv.project_id,
      projectName: inv.project_name,
      projectKey: inv.project_key,
      projectColor: inv.project_color,
      inviterId: inv.inviter_id,
      inviterName: inv.inviter_name,
      inviteeEmail: inv.invitee_email,
      token: inv.token,
      role: inv.role,
      canInvite: Boolean(inv.can_invite),
      status: inv.status,
      createdAt: inv.created_at,
      expiresAt: inv.expires_at,
    }));
}
