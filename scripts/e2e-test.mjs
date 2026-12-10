import assert from 'node:assert/strict';

const BASE = process.env.GIRO_URL || 'http://127.0.0.1:3000';

class SessionClient {
  constructor() {
    this.cookie = '';
  }

  async req(path, { method = 'GET', body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.cookie) headers.Cookie = this.cookie;

    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const pair = setCookie.split(';')[0];
      this.cookie = pair.endsWith('=') ? '' : pair;
    }

    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }
}

async function run() {
  const userA = new SessionClient();
  const userB = new SessionClient();
  const userC = new SessionClient();

  const suffix = Date.now().toString().slice(-6);
  const emailA = `ana.${suffix}@giro.app`;
  const emailB = `bruno.${suffix}@giro.app`;
  const emailC = `carla.${suffix}@giro.app`;
  const emailD = `david.${suffix}@giro.app`;
  const pass = 'Segura2026!';

  console.log('1. Verificar proteção sem autenticação e registo limpo (sem exemplos)...');
  const unauth = await userA.req('/api/bootstrap');
  assert.equal(unauth.status, 401);

  const regA = await userA.req('/api/auth/register', {
    method: 'POST',
    body: { name: 'Ana Dona', email: emailA, password: pass, role: 'Lead' },
  });
  assert.equal(regA.status, 201);
  assert.equal(regA.data.user.onboardingCompleted, false, 'Nova conta deve iniciar o Tour');
  assert.equal(regA.data.user.preferences.themePalette, 'azure');

  const bootBeforeTour = await userA.req('/api/bootstrap');
  assert.equal(bootBeforeTour.data.projects.length, 0, 'Nova conta não deve ter projetos pré-criados');
  assert.equal(bootBeforeTour.data.groups.length, 0);
  assert.equal(bootBeforeTour.data.issues.length, 0);

  console.log('2. Concluir Tour Inicial sem exemplo -> espaço continua vazio...');
  const afterTour = await userA.req('/api/onboarding/complete', {
    method: 'POST',
    body: { loadSample: false },
  });
  assert.equal(afterTour.status, 200);
  assert.equal(afterTour.data.currentUser.onboardingCompleted, true);
  assert.equal(afterTour.data.projects.length, 0, 'Após tour sem exemplo deve continuar vazio');

  console.log('3. Testar opção opcional de carregar exemplo inicial...');
  const withSample = await userA.req('/api/onboarding/sample', { method: 'POST' });
  assert.equal(withSample.status, 201);
  assert.equal(withSample.data.projects.length, 1);
  assert.equal(withSample.data.issues.length, 5);
  const sampleProjId = withSample.data.projects[0].id;

  console.log('4. Criar grupo hierárquico, projeto partilhado e ciclo...');
  const rootGrp = await userA.req('/api/groups', {
    method: 'POST',
    body: { name: `Equipa ${suffix}`, color: '#007CFF' },
  });
  const subGrp = await userA.req('/api/groups', {
    method: 'POST',
    body: { name: `SubWeb ${suffix}`, parentId: rootGrp.data.group.id, color: '#0052CC' },
  });
  assert.equal(subGrp.status, 201);

  const cycleCheck = await userA.req(`/api/groups/${rootGrp.data.group.id}`, {
    method: 'PATCH',
    body: { parentId: subGrp.data.group.id },
  });
  assert.equal(cycleCheck.status, 400);

  const projKey = `C${suffix.slice(-3)}`;
  const projRes = await userA.req('/api/projects', {
    method: 'POST',
    body: { groupId: subGrp.data.group.id, key: projKey, name: 'Projeto Partilhado' },
  });
  assert.equal(projRes.status, 201);
  const projectId = projRes.data.project.id;

  const sprintRes = await userA.req('/api/sprints', {
    method: 'POST',
    body: { projectId, name: 'Ciclo Colaborativo', status: 'active' },
  });
  const sprintId = sprintRes.data.sprint.id;

  console.log('5. Registar Utilizadores B (Observador) e C (Editor com permissão de convite)...');
  await userB.req('/api/auth/register', { method: 'POST', body: { name: 'Bruno Leitor', email: emailB, password: pass } });
  await userB.req('/api/onboarding/complete', { method: 'POST', body: { loadSample: false } });

  await userC.req('/api/auth/register', { method: 'POST', body: { name: 'Carla Editora', email: emailC, password: pass } });
  await userC.req('/api/onboarding/complete', { method: 'POST', body: { loadSample: false } });

  const invB = await userA.req(`/api/projects/${projectId}/invitations`, {
    method: 'POST',
    body: { email: emailB, role: 'viewer', canInvite: false },
  });
  assert.equal(invB.status, 201);

  const invC = await userA.req(`/api/projects/${projectId}/invitations`, {
    method: 'POST',
    body: { email: emailC, role: 'editor', canInvite: true },
  });
  assert.equal(invC.status, 201);
  const tokenC = invC.data.sentInvitations.find((i) => i.inviteeEmail === emailC).token;

  console.log('6. Utilizador B aceita convite por inbox e valida restrições de Observador...');
  const bootB1 = await userB.req('/api/bootstrap');
  assert.equal(bootB1.data.pendingInvitations.length, 1);
  const accB = await userB.req(`/api/invitations/${bootB1.data.pendingInvitations[0].id}/accept`, { method: 'POST' });
  assert.equal(accB.status, 200);
  assert.equal(accB.data.projects.length, 1);

  const bCreateAttempt = await userB.req('/api/issues', {
    method: 'POST',
    body: { projectId, title: 'Não deve criar' },
  });
  assert.equal(bCreateAttempt.status, 403, 'Observador não pode criar tarefas');

  const bInviteAttempt = await userB.req(`/api/projects/${projectId}/invitations`, {
    method: 'POST',
    body: { email: emailD, role: 'viewer', canInvite: false },
  });
  assert.equal(bInviteAttempt.status, 403, 'Observador sem canInvite não pode convidar');

  console.log('7. Utilizador C aceita via código, guarda progresso e convida David...');
  const accC = await userC.req('/api/invitations/accept-token', {
    method: 'POST',
    body: { token: tokenC },
  });
  assert.equal(accC.status, 200);

  const cIssue = await userC.req('/api/issues', {
    method: 'POST',
    body: { projectId, title: 'Tarefa criada pela Carla', status: 'in_progress', sprintId, estimate: 5 },
  });
  assert.equal(cIssue.status, 201);
  const issueId = cIssue.data.issue.id;

  // Carla (editor with canInvite=true) invites David
  const invD = await userC.req(`/api/projects/${projectId}/invitations`, {
    method: 'POST',
    body: { email: emailD, role: 'admin', canInvite: false },
  });
  assert.equal(invD.status, 201);
  const sentToD = invD.data.sentInvitations.find((i) => i.inviteeEmail === emailD);
  assert.equal(sentToD.role, 'editor', 'Editor não pode escalar convite para admin');

  console.log('8. Ana vê progresso da Carla, promove Bruno e verifica Histórico completo...');
  const renameGrp = await userA.req(`/api/groups/${subGrp.data.group.id}`, {
    method: 'PATCH',
    body: { name: `SubWeb Renomeado ${suffix}` },
  });
  assert.equal(renameGrp.status, 200);

  const bootA2 = await userA.req('/api/bootstrap');
  const sharedIssue = bootA2.data.issues.find((i) => i.id === issueId);
  assert.ok(sharedIssue, 'Ana deve ver a tarefa guardada pela Carla');
  assert.equal(sharedIssue.status, 'in_progress');

  const brunoMember = bootA2.data.members.find((m) => m.email === emailB && m.projectId === projectId);
  const promoteB = await userA.req(`/api/projects/${projectId}/members/${brunoMember.id}`, {
    method: 'PATCH',
    body: { role: 'editor', canInvite: false },
  });
  assert.equal(promoteB.status, 200);

  const bDone = await userB.req(`/api/issues/${issueId}`, {
    method: 'PATCH',
    body: { status: 'done' },
  });
  assert.equal(bDone.status, 200);
  assert.equal(bDone.data.issue.status, 'done');

  const bootHistory = await userA.req('/api/bootstrap');
  const projLogs = bootHistory.data.auditLogs.filter((l) => l.projectId === projectId);
  assert.ok(projLogs.some((l) => l.entityType === 'project' && l.actorName === 'Ana Dona' && l.groupPath.includes(`Equipa ${suffix}`)), 'Histórico deve identificar criação do projeto, grupo e autor');
  assert.ok(projLogs.some((l) => l.entityType === 'group' && l.actorName === 'Ana Dona' && l.entityLabel === `SubWeb Renomeado ${suffix}`), 'Histórico do projeto deve identificar alterações em elementos do grupo');
  assert.ok(projLogs.some((l) => l.entityType === 'issue' && l.actorName === 'Carla Editora' && l.action === 'created'), 'Histórico deve identificar criação da tarefa pela Carla');
  assert.ok(projLogs.some((l) => l.entityType === 'issue' && l.actorName === 'Bruno Leitor' && l.changes.some((c) => c.field === 'Estado' && c.to === 'Concluído')), 'Histórico deve identificar mudança de estado pelo Bruno');
  assert.ok(projLogs.some((l) => l.entityType === 'member' && l.actorName === 'Ana Dona' && l.entityLabel === 'Bruno Leitor'), 'Histórico deve registar alterações de permissões de membros');

  console.log('9. Validar workflow estrito, @menções, anexos reais, vistas guardadas e sessões...');
  // Enable lockDoneIssues & strictTransitions on shared project
  const wfUpdate = await userA.req(`/api/projects/${projectId}`, {
    method: 'PATCH',
    body: {
      workflowConfig: {
        requireApprovalOnReview: false,
        autoAssignCreatorOnInProgress: false,
        lockDoneIssues: true,
        strictTransitions: true,
        allowedTransitions: {
          triage: ['todo', 'in_progress', 'canceled'],
          todo: ['triage', 'in_progress', 'canceled'],
          in_progress: ['todo', 'in_review', 'done', 'canceled'],
          in_review: ['in_progress', 'done', 'canceled'],
          done: ['in_review', 'in_progress'],
          canceled: ['triage', 'todo'],
        },
      },
    },
  });
  assert.equal(wfUpdate.status, 200);

  // Locked done issue cannot be edited by editor while status remains done
  const lockedEdit = await userC.req(`/api/issues/${issueId}`, {
    method: 'PATCH',
    body: { title: 'Edição bloqueada' },
  });
  assert.equal(lockedEdit.status, 409, 'Workflow lockDoneIssues deve bloquear edição de tarefa concluída');

  // Editor cannot reopen a locked done issue
  const lockedReopenByEditor = await userC.req(`/api/issues/${issueId}`, {
    method: 'PATCH',
    body: { status: 'in_progress' },
  });
  assert.equal(lockedReopenByEditor.status, 409, 'Apenas Administradores podem reabrir tarefas Concluídas quando bloqueadas');

  // Owner reopens done -> in_review, then verifies strictTransitions blocks in_review -> todo
  const ownerReopen = await userA.req(`/api/issues/${issueId}`, {
    method: 'PATCH',
    body: { status: 'in_review' },
  });
  assert.equal(ownerReopen.status, 200);
  const blockedTransition = await userA.req(`/api/issues/${issueId}`, {
    method: 'PATCH',
    body: { status: 'todo' },
  });
  assert.equal(blockedTransition.status, 409, 'Workflow strictTransitions deve bloquear in_review -> todo');

  // Comment with @mention triggers real notification for Bruno
  const mentionComment = await userA.req(`/api/issues/${issueId}/activities`, {
    method: 'POST',
    body: { content: 'Bom trabalho @Bruno!' },
  });
  assert.equal(mentionComment.status, 201);
  const notifsB = await userB.req('/api/notifications');
  assert.equal(notifsB.status, 200);
  assert.ok(notifsB.data.notifications.some((n) => n.kind === 'mention'), 'Bruno deve receber notificação de @menção');

  // Upload real attachment and fetch it back
  const fileB64 = Buffer.from('Relatorio Giro QA\nOK', 'utf8').toString('base64');
  const attRes = await userA.req(`/api/issues/${issueId}/attachments`, {
    method: 'POST',
    body: { name: 'qa-report.txt', mimeType: 'text/plain', dataBase64: fileB64 },
  });
  assert.equal(attRes.status, 201);
  assert.ok(attRes.data.attachment?.url?.startsWith('/api/attachments/'));
  const attFetch = await fetch(`${BASE}${attRes.data.attachment.url}`, {
    headers: { Cookie: userA.cookie },
  });
  assert.equal(attFetch.status, 200);
  assert.equal(await attFetch.text(), 'Relatorio Giro QA\nOK');

  // Saved JQL View + Active Sessions
  const svRes = await userA.req('/api/saved-views', {
    method: 'POST',
    body: { projectId, name: 'Críticas em Curso', jql: 'priority = urgent', viewMode: 'board' },
  });
  assert.equal(svRes.status, 201);
  const sessRes = await userA.req('/api/auth/sessions');
  assert.equal(sessRes.status, 200);
  assert.ok(sessRes.data.sessions.length >= 1 && sessRes.data.sessions.some((s) => s.isCurrent));

  console.log('10. Concluir ciclo e limpar recursos de teste...');
  await userA.req(`/api/sprints/${sprintId}`, {
    method: 'PATCH',
    body: { status: 'completed', moveUnfinishedTo: null },
  });
  await userA.req(`/api/projects/${projectId}`, { method: 'DELETE' });
  await userA.req(`/api/projects/${sampleProjId}`, { method: 'DELETE' });
  await userA.req(`/api/groups/${subGrp.data.group.id}`, { method: 'DELETE' });
  await userA.req(`/api/groups/${rootGrp.data.group.id}`, { method: 'DELETE' });

  console.log('✅ TODOS OS TESTES E2E (TOUR, ESPAÇO VAZIO, PERMISSÕES, CONVITES E PROGRESSO PARTILHADO) PASSARAM!');
}

run().catch((err) => {
  console.error('❌ Falha no teste E2E:', err);
  process.exit(1);
});
