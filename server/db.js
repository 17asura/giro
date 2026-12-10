import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PREFERENCES, hashPassword, sanitizeUser } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
export const ATTACHMENTS_DIR = path.join(DATA_DIR, 'attachments');
const DB_PATH = path.join(DATA_DIR, 'giro.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(ATTACHMENTS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export const DEFAULT_WORKFLOW_CONFIG = {
  requireApprovalOnReview: false,
  autoAssignCreatorOnInProgress: false,
  lockDoneIssues: false,
  strictTransitions: false,
  allowedTransitions: {
    triage: ['todo', 'in_progress', 'canceled'],
    todo: ['triage', 'in_progress', 'canceled'],
    in_progress: ['todo', 'in_review', 'done', 'canceled'],
    in_review: ['in_progress', 'done', 'canceled'],
    done: ['in_review', 'in_progress'],
    canceled: ['triage', 'todo'],
  },
};

export const DEFAULT_PROJECT_INTEGRATIONS = [
  {
    id: 'int-confluence',
    provider: 'confluence',
    name: 'Confluence Docs & Base de Conhecimento',
    connected: true,
    targetUrl: 'https://confluence.workspace.local/spaces/GIRO',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'int-github',
    provider: 'github',
    name: 'Git / Repositório & Pull Requests',
    connected: true,
    targetUrl: 'https://github.com/org/giro-core',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'int-figma',
    provider: 'figma',
    name: 'Figma Design System',
    connected: true,
    targetUrl: 'https://figma.com/file/giro-design-system',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'int-slack',
    provider: 'slack',
    name: 'Slack #engenharia-alertas',
    connected: false,
    targetUrl: 'https://slack.com/app_redirect?channel=engenharia',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'int-loom',
    provider: 'loom',
    name: 'Loom Video Demos',
    connected: false,
    targetUrl: 'https://loom.com/share/workspace',
    updatedAt: new Date().toISOString(),
  },
];

function ensureColumn(tableName, colName, colDef) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!cols.some((c) => c.name === colName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${colName} ${colDef}`);
  }
}

export function initSchema() {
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
      template TEXT NOT NULL DEFAULT 'scrum',
      management_style TEXT NOT NULL DEFAULT 'team_managed',
      wip_in_progress INTEGER NOT NULL DEFAULT 4,
      wip_in_review INTEGER NOT NULL DEFAULT 3,
      workflow_json TEXT NOT NULL DEFAULT '{}',
      integrations_json TEXT NOT NULL DEFAULT '[]',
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

    CREATE TABLE IF NOT EXISTS releases (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'unreleased',
      release_date TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS automations (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      condition_type TEXT NOT NULL DEFAULT 'always',
      action_type TEXT NOT NULL,
      action_payload TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      runs_count INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS intake_forms (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      default_type TEXT NOT NULL DEFAULT 'service_request',
      default_priority TEXT NOT NULL DEFAULT 'medium',
      fields_json TEXT NOT NULL DEFAULT '[]',
      submissions_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS kb_articles (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Processos Ágeis',
      content TEXT NOT NULL DEFAULT '',
      linked_issues_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL,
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
      epic_id TEXT,
      release_id TEXT,
      assignee_id TEXT,
      reporter_id TEXT,
      sprint_id TEXT,
      estimate INTEGER,
      time_spent_hours REAL NOT NULL DEFAULT 0,
      time_estimate_hours REAL,
      start_date TEXT,
      due_date TEXT,
      component TEXT NOT NULL DEFAULT '',
      environment TEXT NOT NULL DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'none',
      labels_json TEXT NOT NULL DEFAULT '[]',
      subtasks_json TEXT NOT NULL DEFAULT '[]',
      blocked_by_json TEXT NOT NULL DEFAULT '[]',
      links_json TEXT NOT NULL DEFAULT '[]',
      attachments_json TEXT NOT NULL DEFAULT '[]',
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

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      actor_id TEXT,
      project_id TEXT,
      issue_id TEXT,
      kind TEXT NOT NULL DEFAULT 'mention',
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      read_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS saved_views (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      project_id TEXT,
      name TEXT NOT NULL,
      jql TEXT NOT NULL DEFAULT '',
      view_mode TEXT NOT NULL DEFAULT 'board',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe migrations for existing giro.db tables
  ensureColumn('sessions', 'user_agent', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('sessions', 'last_active_at', "TEXT NOT NULL DEFAULT ''");

  ensureColumn('projects', 'template', "TEXT NOT NULL DEFAULT 'scrum'");
  ensureColumn('projects', 'management_style', "TEXT NOT NULL DEFAULT 'team_managed'");
  ensureColumn('projects', 'workflow_json', "TEXT NOT NULL DEFAULT '{}'");
  ensureColumn('projects', 'integrations_json', "TEXT NOT NULL DEFAULT '[]'");

  ensureColumn('issues', 'epic_id', 'TEXT');
  ensureColumn('issues', 'release_id', 'TEXT');
  ensureColumn('issues', 'reporter_id', 'TEXT');
  ensureColumn('issues', 'time_spent_hours', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('issues', 'time_estimate_hours', 'REAL');
  ensureColumn('issues', 'start_date', 'TEXT');
  ensureColumn('issues', 'component', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('issues', 'environment', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('issues', 'approval_status', "TEXT NOT NULL DEFAULT 'none'");
  ensureColumn('issues', 'links_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('issues', 'attachments_json', "TEXT NOT NULL DEFAULT '[]'");

  // Ensure existing rows have no mention of #007CFF or literal hex codes in titles/goals
  db.prepare(
    "UPDATE sprints SET goal = REPLACE(goal, '#007CFF', 'Azul Elétrico') WHERE goal LIKE '%#007CFF%'"
  ).run();
  db.prepare(
    "UPDATE issues SET title = REPLACE(title, '#007CFF', 'Azul Elétrico'), description = REPLACE(description, '#007CFF', 'Azul Elétrico') WHERE title LIKE '%#007CFF%' OR description LIKE '%#007CFF%'"
  ).run();
  db.prepare(
    "UPDATE project_audit_logs SET summary = REPLACE(summary, '#007CFF', 'Azul Elétrico'), changes_json = REPLACE(changes_json, '#007CFF', 'Azul Elétrico') WHERE summary LIKE '%#007CFF%' OR changes_json LIKE '%#007CFF%'"
  ).run();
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
  if (count > 0 && !force) {
    // Also ensure demo projects have Jira entities seeded if upgrading from v1
    seedJiraExtrasForDemoIfEmpty();
    return;
  }

  if (force) {
    db.exec(`
      DELETE FROM activities;
      DELETE FROM issues;
      DELETE FROM kb_articles;
      DELETE FROM intake_forms;
      DELETE FROM automations;
      DELETE FROM releases;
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
    { id: 'l6', name: 'ITSM & SLA', color: '#FF9100' },
  ];
  const insertLabel = db.prepare('INSERT INTO labels (id, name, color) VALUES (?, ?, ?)');
  for (const l of labels) insertLabel.run(l.id, l.name, l.color);

  const groups = [
    { id: 'g-eng', owner_id: 'u1', name: 'Engenharia', description: 'Produtos e infraestrutura', color: '#007CFF', parent_id: null, position: 100 },
    { id: 'g-prod', owner_id: 'u1', name: 'Produto Core', description: 'Interface Material UI', color: '#38A3FF', parent_id: 'g-eng', position: 100 },
    { id: 'g-plat', owner_id: 'u1', name: 'Plataforma & ITSM', description: 'Persistência, segurança e operações', color: '#0052CC', parent_id: 'g-eng', position: 200 },
  ];
  const insertGroup = db.prepare(
    'INSERT INTO project_groups (id, owner_id, name, description, color, icon, parent_id, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const g of groups) {
    insertGroup.run(g.id, g.owner_id, g.name, g.description, g.color, 'folder', g.parent_id, g.position, nowOffset(60 * 24 * 20));
  }

  const projects = [
    {
      id: 'p1',
      group_id: 'g-prod',
      key: 'GIR',
      name: 'Giro Core',
      description: 'Plataforma ágil Scrum & Kanban com Material UI',
      color: '#007CFF',
      template: 'scrum',
      management_style: 'team_managed',
      wip_in_progress: 4,
      wip_in_review: 3,
      next_number: 7,
    },
    {
      id: 'p2',
      group_id: 'g-plat',
      key: 'API',
      name: 'Sync, Auth & ITSM',
      description: 'Segurança, Service Management e Automações',
      color: '#0052CC',
      template: 'itsm',
      management_style: 'company_managed',
      wip_in_progress: 3,
      wip_in_review: 2,
      next_number: 4,
    },
  ];
  const insertProject = db.prepare(
    'INSERT INTO projects (id, group_id, key, name, description, color, template, management_style, wip_in_progress, wip_in_review, workflow_json, integrations_json, next_number, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const p of projects) {
    insertProject.run(
      p.id,
      p.group_id,
      p.key,
      p.name,
      p.description,
      p.color,
      p.template,
      p.management_style,
      p.wip_in_progress,
      p.wip_in_review,
      JSON.stringify(DEFAULT_WORKFLOW_CONFIG),
      JSON.stringify(DEFAULT_PROJECT_INTEGRATIONS),
      p.next_number,
      nowOffset(60 * 24 * 14)
    );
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
    { id: 's1', project_id: 'p1', name: 'Ciclo 14 · Velocidade Ágil', goal: 'Polimento total da interface Material UI, JQL e permissões.', status: 'active', start_date: dayOffset(-4), end_date: dayOffset(10) },
    { id: 's2', project_id: 'p2', name: 'Ciclo 08 · Segurança & ITSM', goal: 'RBAC completo, automações sem código e convites por email.', status: 'active', start_date: dayOffset(-3), end_date: dayOffset(11) },
    { id: 's0', project_id: 'p1', name: 'Ciclo 13 · Fundação', goal: 'Estrutura de grupos hierárquicos e quadro Kanban.', status: 'completed', start_date: dayOffset(-18), end_date: dayOffset(-5) },
  ];
  const insertSprint = db.prepare(
    'INSERT INTO sprints (id, project_id, name, goal, status, start_date, end_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const s of sprints) {
    insertSprint.run(s.id, s.project_id, s.name, s.goal, s.status, s.start_date, s.end_date, nowOffset(60 * 24 * 4));
  }

  const issues = [
    {
      id: 'i-epic-1',
      project_id: 'p1',
      key: 'GIR-1',
      title: 'Épico: Ecossistema Completo Jira & Metodologias Ágeis',
      description: 'Iniciativa estratégica com suporte a Scrum, Kanban, Swimlanes, Cronogramas (Roadmaps), JQL e Relatórios de Velocidade.',
      status: 'in_progress',
      priority: 'urgent',
      type: 'epic',
      epic_id: null,
      release_id: 'rel-1',
      assignee_id: 'u1',
      reporter_id: 'u1',
      sprint_id: 's1',
      estimate: 13,
      time_spent_hours: 18,
      time_estimate_hours: 32,
      start_date: dayOffset(-10),
      due_date: dayOffset(14),
      component: 'Arquitetura Core',
      environment: 'Produção',
      approval_status: 'approved',
      labels: ['l1', 'l2'],
      subtasks: [
        { id: 'st-e1', title: 'Motor de pesquisa JQL', done: true },
        { id: 'st-e2', title: 'Cronograma Gantt e mapeamento de dependências', done: true },
        { id: 'st-e3', title: 'Automações sem código e Rovo IA', done: false },
      ],
      blocked_by: [],
      links: [{ id: 'lnk-1', type: 'blocks', targetIssueId: 'i2' }],
      attachments: [
        { id: 'att-1', name: 'Especificação Arquitetura Jira v2.pdf', url: 'https://confluence.workspace.local/spaces/GIRO/specs', kind: 'confluence', sizeLabel: '1.4 MB', addedAt: nowOffset(120) },
        { id: 'att-2', name: 'Sistema de Componentes Material UI', url: 'https://figma.com/file/giro-design-system', kind: 'figma', sizeLabel: 'Figma', addedAt: nowOffset(90) },
      ],
      position: 50,
    },
    {
      id: 'i1',
      project_id: 'p1',
      key: 'GIR-2',
      title: 'Sistema de permissões por função e convites de equipa',
      description: 'Owner, Admin, Editor e Observador com controlo de acessos e auditoria.',
      status: 'done',
      priority: 'high',
      type: 'story',
      epic_id: 'i-epic-1',
      release_id: 'rel-1',
      assignee_id: 'u1',
      reporter_id: 'u1',
      sprint_id: 's1',
      estimate: 5,
      time_spent_hours: 10,
      time_estimate_hours: 10,
      start_date: dayOffset(-6),
      due_date: dayOffset(-1),
      component: 'Autenticação & RBAC',
      environment: 'Produção',
      approval_status: 'approved',
      labels: ['l3', 'l4'],
      subtasks: [
        { id: 'st1', title: 'RBAC no servidor', done: true },
        { id: 'st2', title: 'Gestão de membros na UI', done: true },
      ],
      blocked_by: [],
      links: [],
      attachments: [],
      position: 100,
    },
    {
      id: 'i2',
      project_id: 'p1',
      key: 'GIR-3',
      title: 'Design System de alto contraste com ícones em gradiente',
      description: 'Coerência visual total nos temas claro e escuro com fluidez e responsividade mobile.',
      status: 'in_progress',
      priority: 'urgent',
      type: 'improvement',
      epic_id: 'i-epic-1',
      release_id: 'rel-1',
      assignee_id: 'u2',
      reporter_id: 'u1',
      sprint_id: 's1',
      estimate: 5,
      time_spent_hours: 6,
      time_estimate_hours: 8,
      start_date: dayOffset(-3),
      due_date: dayOffset(3),
      component: 'Design System UI',
      environment: 'Staging',
      approval_status: 'pending',
      labels: ['l2'],
      subtasks: [],
      blocked_by: [],
      links: [],
      attachments: [],
      position: 150,
    },
    {
      id: 'i3',
      project_id: 'p1',
      key: 'GIR-4',
      title: 'Tour interativo sempre disponível e arranque limpo para novas contas',
      description: 'Explicar funcionalidades passo a passo no registo e disponibilizar o tour a qualquer momento.',
      status: 'in_review',
      priority: 'high',
      type: 'feature',
      epic_id: 'i-epic-1',
      release_id: 'rel-1',
      assignee_id: 'u1',
      reporter_id: 'u2',
      sprint_id: 's1',
      estimate: 3,
      time_spent_hours: 4,
      time_estimate_hours: 4,
      start_date: dayOffset(-2),
      due_date: dayOffset(2),
      component: 'Onboarding',
      environment: 'Staging',
      approval_status: 'approved',
      labels: ['l2', 'l5'],
      subtasks: [],
      blocked_by: [],
      links: [],
      attachments: [],
      position: 200,
    },
    {
      id: 'i4',
      project_id: 'p1',
      key: 'GIR-5',
      title: 'Triagem: validar sincronização colaborativa e pesquisa JQL',
      description: 'Confirmar que filtros JQL e alterações de estado são sincronizados entre membros.',
      status: 'triage',
      priority: 'medium',
      type: 'task',
      epic_id: 'i-epic-1',
      release_id: 'rel-2',
      assignee_id: null,
      reporter_id: 'u4',
      sprint_id: null,
      estimate: 2,
      time_spent_hours: 0,
      time_estimate_hours: 4,
      start_date: dayOffset(1),
      due_date: dayOffset(7),
      component: 'Pesquisa JQL',
      environment: 'Dev',
      approval_status: 'none',
      labels: ['l1'],
      subtasks: [],
      blocked_by: [],
      links: [],
      attachments: [],
      position: 250,
    },
    {
      id: 'i5',
      project_id: 'p2',
      key: 'API-1',
      title: 'Cookies HttpOnly + hashing Scrypt por utilizador e SAML/SSO',
      description: 'Autenticação robusta, proteção contra força bruta e governação empresarial.',
      status: 'done',
      priority: 'urgent',
      type: 'feature',
      epic_id: null,
      release_id: null,
      assignee_id: 'u3',
      reporter_id: 'u1',
      sprint_id: 's2',
      estimate: 8,
      time_spent_hours: 12,
      time_estimate_hours: 12,
      start_date: dayOffset(-8),
      due_date: dayOffset(-2),
      component: 'Segurança',
      environment: 'Produção',
      approval_status: 'approved',
      labels: ['l3', 'l4'],
      subtasks: [],
      blocked_by: [],
      links: [],
      attachments: [],
      position: 100,
    },
    {
      id: 'i6',
      project_id: 'p2',
      key: 'API-2',
      title: 'Incidente ITSM: Latência em webhooks de integração Git',
      description: 'Monitorizar fila de eventos e validar SLA de resposta de 15 minutos.',
      status: 'in_progress',
      priority: 'high',
      type: 'incident',
      epic_id: null,
      release_id: null,
      assignee_id: 'u3',
      reporter_id: 'u4',
      sprint_id: 's2',
      estimate: 3,
      time_spent_hours: 2.5,
      time_estimate_hours: 5,
      start_date: dayOffset(-1),
      due_date: dayOffset(3),
      component: 'ITSM & Webhooks',
      environment: 'Produção',
      approval_status: 'pending',
      labels: ['l4', 'l6'],
      subtasks: [],
      blocked_by: [],
      links: [],
      attachments: [],
      position: 150,
    },
  ];

  const insertIssue = db.prepare(`
    INSERT INTO issues (
      id, project_id, key, title, description, status, priority, type,
      epic_id, release_id, assignee_id, reporter_id, sprint_id, estimate,
      time_spent_hours, time_estimate_hours, start_date, due_date,
      component, environment, approval_status,
      labels_json, subtasks_json, blocked_by_json, links_json, attachments_json,
      position, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const iss of issues) {
    insertIssue.run(
      iss.id, iss.project_id, iss.key, iss.title, iss.description, iss.status, iss.priority, iss.type,
      iss.epic_id, iss.release_id, iss.assignee_id, iss.reporter_id, iss.sprint_id, iss.estimate,
      iss.time_spent_hours, iss.time_estimate_hours, iss.start_date, iss.due_date,
      iss.component, iss.environment, iss.approval_status,
      JSON.stringify(iss.labels), JSON.stringify(iss.subtasks), JSON.stringify(iss.blocked_by),
      JSON.stringify(iss.links), JSON.stringify(iss.attachments),
      iss.position, nowOffset(180), nowOffset(30)
    );
  }

  seedJiraExtrasForDemoIfEmpty();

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
      entity_label: 'GIR-3',
      action: 'updated',
      summary: 'Moveu GIR-3 para Em Curso',
      changes: [{ field: 'Estado', from: 'Por Fazer', to: 'Em Curso' }],
      mins: 65,
    },
    {
      project_id: 'p2',
      group_id: 'g-plat',
      group_path: 'Engenharia › Plataforma & ITSM',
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

function seedJiraExtrasForDemoIfEmpty() {
  const p1Exists = db.prepare("SELECT id FROM projects WHERE id = 'p1'").get();
  if (!p1Exists) return;

  // Ensure projects have default integrations if empty
  const projs = db.prepare('SELECT id, workflow_json, integrations_json FROM projects').all();
  for (const p of projs) {
    if (!p.workflow_json || p.workflow_json === '{}') {
      db.prepare('UPDATE projects SET workflow_json = ? WHERE id = ?').run(JSON.stringify(DEFAULT_WORKFLOW_CONFIG), p.id);
    }
    if (!p.integrations_json || p.integrations_json === '[]') {
      db.prepare('UPDATE projects SET integrations_json = ? WHERE id = ?').run(JSON.stringify(DEFAULT_PROJECT_INTEGRATIONS), p.id);
    }
  }

  const relCount = db.prepare('SELECT COUNT(*) as c FROM releases').get().c;
  if (relCount === 0) {
    const insertRel = db.prepare(
      'INSERT INTO releases (id, project_id, name, description, status, release_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertRel.run('rel-1', 'p1', 'v2.4.0 · Lançamento Enterprise Jira', 'Inclui JQL, Cronograma Gantt, Swimlanes e Rovo IA.', 'unreleased', dayOffset(12), nowOffset(60 * 24 * 5));
    insertRel.run('rel-2', 'p1', 'v2.5.0 · Mobile & Automações Avançadas', 'Otimização touch e regras multi-projeto.', 'unreleased', dayOffset(28), nowOffset(60 * 24 * 2));
    insertRel.run('rel-0', 'p1', 'v2.3.0 · Core Material UI & RBAC', 'Versão estável em produção.', 'released', dayOffset(-7), nowOffset(60 * 24 * 15));
  }

  const autoCount = db.prepare('SELECT COUNT(*) as c FROM automations').get().c;
  if (autoCount === 0) {
    const insertAuto = db.prepare(
      'INSERT INTO automations (id, project_id, name, trigger_type, condition_type, action_type, action_payload, enabled, runs_count, last_run_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertAuto.run(
      'auto-1',
      'p1',
      'Auto-atribuir criador em tarefas Urgentes',
      'issue_created',
      'priority_is_urgent',
      'assign_to_creator',
      'Atribui automaticamente ao autor quando um item urgente é criado',
      1,
      4,
      nowOffset(40),
      nowOffset(60 * 24 * 6)
    );
    insertAuto.run(
      'auto-2',
      'p1',
      'Exigir aprovação quando entra em Revisão',
      'status_changed',
      'status_is_in_review',
      'require_approval',
      'Marca o estado de aprovação como Pendente ao entrar em Revisão',
      1,
      7,
      nowOffset(25),
      nowOffset(60 * 24 * 5)
    );
    insertAuto.run(
      'auto-3',
      'p2',
      'Adicionar checklist QA em Bugs e Incidentes ITSM',
      'issue_created',
      'type_is_bug',
      'add_qa_subtasks',
      'Adiciona subtarefas de reprodução, correção e validação SLA',
      1,
      3,
      nowOffset(90),
      nowOffset(60 * 24 * 4)
    );
  }

  const formCount = db.prepare('SELECT COUNT(*) as c FROM intake_forms').get().c;
  if (formCount === 0) {
    const insertForm = db.prepare(
      'INSERT INTO intake_forms (id, project_id, title, description, default_type, default_priority, fields_json, submissions_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertForm.run(
      'form-1',
      'p1',
      'Formulário de Pedido de Funcionalidade / Produto',
      'Recolha estruturada de propostas de produto, impacto no cliente e critérios de aceitação.',
      'story',
      'medium',
      JSON.stringify(['Resumo do Pedido', 'Problema / Contexto de Negócio', 'Critérios de Aceitação', 'Componente Afetado']),
      5,
      nowOffset(60 * 24 * 5)
    );
    insertForm.run(
      'form-2',
      'p2',
      'Portal ITSM · Reportar Incidente ou Pedido de Serviço',
      'Submissão rápida para suporte técnico, incidentes de produção e alterações de infraestrutura.',
      'incident',
      'urgent',
      JSON.stringify(['Título do Incidente', 'Impacto & Ambiente', 'Passos para Reproduzir / Logs']),
      8,
      nowOffset(60 * 24 * 4)
    );
  }

  const kbCount = db.prepare('SELECT COUNT(*) as c FROM kb_articles').get().c;
  if (kbCount === 0) {
    const insertKb = db.prepare(
      'INSERT INTO kb_articles (id, project_id, title, category, content, linked_issues_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertKb.run(
      'kb-1',
      'p1',
      'Guia de Pesquisa JQL (Jira Query Language) & Atalhos',
      'Processos Ágeis',
      'Usa consultas JQL na barra superior (atalho Q) como: type = bug AND priority IN (urgent, high) ORDER BY priority. Podes combinar project, status, priority, type, assignee e texto livre.',
      JSON.stringify(['i1', 'i4']),
      nowOffset(120)
    );
    insertKb.run(
      'kb-2',
      'p2',
      'Runbook ITSM: Resposta a Incidentes Críticos e Aprovações de Change',
      'ITSM & Incidentes',
      '1. Classificar severidade na Triagem.\n2. Associar ao Épico ou Release correspondente.\n3. Registar tempo gasto e submeter para aprovação antes de fechar.',
      JSON.stringify(['i5', 'i6']),
      nowOffset(60)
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
  const releaseId = crypto.randomUUID();
  const epicId = crypto.randomUUID();

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      'INSERT INTO project_groups (id, owner_id, name, description, color, icon, parent_id, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(groupId, userId, 'Espaço de Exemplo', 'Grupo de demonstração opcional', '#007CFF', 'folder', null, 100, now);

    db.prepare(
      'INSERT INTO projects (id, group_id, key, name, description, color, template, management_style, wip_in_progress, wip_in_review, workflow_json, integrations_json, next_number, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      projectId,
      groupId,
      key,
      'Projeto Exemplo Jira',
      'Projeto modelo com Scrum, Kanban, Cronograma, JQL, Automações e Relatórios.',
      '#007CFF',
      'scrum',
      'team_managed',
      4,
      3,
      JSON.stringify(DEFAULT_WORKFLOW_CONFIG),
      JSON.stringify(DEFAULT_PROJECT_INTEGRATIONS),
      6,
      now
    );

    db.prepare(
      'INSERT INTO project_members (id, project_id, user_id, role, can_invite, joined_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(crypto.randomUUID(), projectId, userId, 'owner', 1, now);

    db.prepare(
      'INSERT INTO sprints (id, project_id, name, goal, status, start_date, end_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(sprintId, projectId, 'Ciclo 1 · Arranque Ágil', 'Explorar o fluxo completo do Giro do início ao fim.', 'active', dayOffset(-2), dayOffset(12), now);

    db.prepare(
      'INSERT INTO releases (id, project_id, name, description, status, release_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(releaseId, projectId, 'v1.0.0 · Primeiro Lançamento', 'Versão inicial do projeto exemplo.', 'unreleased', dayOffset(14), now);

    db.prepare(
      'INSERT INTO automations (id, project_id, name, trigger_type, condition_type, action_type, action_payload, enabled, runs_count, last_run_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      crypto.randomUUID(),
      projectId,
      'Auto-atribuir tarefas urgentes criadas',
      'issue_created',
      'priority_is_urgent',
      'assign_to_creator',
      'Atribuição imediata ao autor',
      1,
      1,
      now,
      now
    );

    db.prepare(
      'INSERT INTO intake_forms (id, project_id, title, description, default_type, default_priority, fields_json, submissions_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      crypto.randomUUID(),
      projectId,
      'Formulário Rápido de Pedidos & Bugs',
      'Submete novos pedidos estruturados diretamente para a fila de triagem.',
      'feature',
      'medium',
      JSON.stringify(['Resumo', 'Contexto', 'Critérios de Aceitação']),
      0,
      now
    );

    const sampleIssues = [
      {
        id: epicId,
        num: 1,
        title: 'Épico: Lançamento da Plataforma Ágil',
        desc: 'Iniciativa principal que agrupa histórias, tarefas e entregas no Cronograma.',
        status: 'in_progress',
        priority: 'high',
        type: 'epic',
        epic: null,
        sprint: sprintId,
        est: 8,
        start: dayOffset(-2),
        due: dayOffset(12),
        subtasks: [{ id: crypto.randomUUID(), title: 'Definir metas e roadmap', done: true }],
      },
      {
        id: crypto.randomUUID(),
        num: 2,
        title: 'Explorar o Quadro Kanban, Swimlanes e arrastar cartões',
        desc: 'Podes agrupar o quadro por Épico, Prioridade ou Responsável e usar os separadores mobile.',
        status: 'todo',
        priority: 'high',
        type: 'story',
        epic: epicId,
        sprint: sprintId,
        est: 3,
        start: dayOffset(0),
        due: dayOffset(5),
        subtasks: [{ id: crypto.randomUUID(), title: 'Arrastar um cartão para Em Curso', done: false }],
      },
      {
        id: crypto.randomUUID(),
        num: 3,
        title: 'Experimentar a pesquisa JQL (Q) e o Assistente Rovo IA',
        desc: 'Usa JQL para filtrar trabalho e o Rovo IA no inspetor para formatar descrições e detetar riscos.',
        status: 'in_progress',
        priority: 'urgent',
        type: 'feature',
        epic: epicId,
        sprint: sprintId,
        est: 5,
        start: dayOffset(-1),
        due: dayOffset(4),
        subtasks: [],
      },
      {
        id: crypto.randomUUID(),
        num: 4,
        title: 'Rever Cronograma (Roadmap), Calendário e Relatórios de Burndown',
        desc: 'Alterna entre as vistas na barra lateral ou com os atalhos G R, G C e G P.',
        status: 'in_review',
        priority: 'medium',
        type: 'improvement',
        epic: epicId,
        sprint: sprintId,
        est: 2,
        start: dayOffset(1),
        due: dayOffset(7),
        subtasks: [],
      },
      {
        id: crypto.randomUUID(),
        num: 5,
        title: 'Pedido de exemplo na Triagem Rápida',
        desc: 'Abre a vista Triagem para aceitar para o ciclo ativo, enviar para o backlog ou recusar.',
        status: 'triage',
        priority: 'low',
        type: 'service_request',
        epic: epicId,
        sprint: null,
        est: 1,
        start: dayOffset(2),
        due: dayOffset(9),
        subtasks: [],
      },
    ];

    const insertIssue = db.prepare(`
      INSERT INTO issues (
        id, project_id, key, title, description, status, priority, type,
        epic_id, release_id, assignee_id, reporter_id, sprint_id, estimate,
        time_spent_hours, time_estimate_hours, start_date, due_date,
        component, environment, approval_status,
        labels_json, subtasks_json, blocked_by_json, links_json, attachments_json,
        position, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const s of sampleIssues) {
      insertIssue.run(
        s.id,
        projectId,
        `${key}-${s.num}`,
        s.title,
        s.desc,
        s.status,
        s.priority,
        s.type,
        s.epic,
        releaseId,
        userId,
        userId,
        s.sprint,
        s.est,
        s.status === 'in_progress' ? 2 : 0,
        s.est * 2,
        s.start,
        s.due,
        'Core',
        'Produção',
        s.status === 'in_review' ? 'pending' : 'none',
        '["l2"]',
        JSON.stringify(s.subtasks),
        '[]',
        '[]',
        '[]',
        s.num * 100,
        now,
        now
      );
      db.prepare(
        'INSERT INTO activities (id, issue_id, user_id, kind, content, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(crypto.randomUUID(), s.id, userId, 'system', `Criou ${key}-${s.num} (Exemplo inicial)`, now);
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
        'project', projectId, `${key} · Projeto Exemplo Jira`, 'created',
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
  const labels = JSON.parse(row.labels_json || '[]');
  const rawSubtasks = JSON.parse(row.subtasks_json || '[]');
  const subtasks = rawSubtasks.map((s) => ({
    id: s.id,
    title: s.title,
    done: Boolean(s.done ?? s.completed),
    completed: Boolean(s.done ?? s.completed),
  }));
  const rawBlocked = JSON.parse(row.blocked_by_json || '[]');
  const blockedBy = Array.isArray(rawBlocked)
    ? rawBlocked[0] || null
    : rawBlocked
    ? String(rawBlocked)
    : null;

  return {
    id: row.id,
    projectId: row.project_id,
    key: row.key,
    identifier: row.key,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    type: row.type,
    epicId: row.epic_id || null,
    releaseId: row.release_id || null,
    assigneeId: row.assignee_id || null,
    reporterId: row.reporter_id || null,
    sprintId: row.sprint_id || null,
    estimate: row.estimate,
    timeSpentHours: Number(row.time_spent_hours || 0),
    timeEstimateHours:
      row.time_estimate_hours !== null && row.time_estimate_hours !== undefined
        ? Number(row.time_estimate_hours)
        : null,
    startDate: row.start_date || null,
    dueDate: row.due_date || null,
    component: row.component || '',
    environment: row.environment || '',
    approvalStatus: row.approval_status || 'none',
    labels,
    labelIds: labels,
    subtasks,
    comments: [],
    blockedBy,
    links: JSON.parse(row.links_json || '[]'),
    attachments: JSON.parse(row.attachments_json || '[]'),
    position: row.position,
    order: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapProjectRow(p) {
  let workflowConfig = DEFAULT_WORKFLOW_CONFIG;
  let integrations = DEFAULT_PROJECT_INTEGRATIONS;
  try {
    if (p.workflow_json && p.workflow_json !== '{}') {
      workflowConfig = { ...DEFAULT_WORKFLOW_CONFIG, ...JSON.parse(p.workflow_json) };
    }
  } catch {}
  try {
    if (p.integrations_json && p.integrations_json !== '[]') {
      integrations = JSON.parse(p.integrations_json);
    }
  } catch {}

  return {
    id: p.id,
    groupId: p.group_id || null,
    key: p.key,
    name: p.name,
    description: p.description,
    color: p.color,
    template: p.template || 'scrum',
    managementStyle: p.management_style || 'team_managed',
    wipInProgress: p.wip_in_progress,
    wipInReview: p.wip_in_review,
    wipLimits: {
      in_progress: p.wip_in_progress,
      in_review: p.wip_in_review,
    },
    workflowConfig,
    integrations,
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

export function mapReleaseRow(r) {
  return {
    id: r.id,
    projectId: r.project_id,
    name: r.name,
    description: r.description,
    status: r.status,
    releaseDate: r.release_date || null,
    createdAt: r.created_at,
  };
}

export function mapAutomationRow(a) {
  return {
    id: a.id,
    projectId: a.project_id,
    name: a.name,
    trigger: a.trigger_type,
    condition: a.condition_type,
    conditionText: a.condition_type,
    action: a.action_type,
    actionPayload: a.action_payload || '',
    enabled: Boolean(a.enabled),
    runsCount: Number(a.runs_count || 0),
    runCount: Number(a.runs_count || 0),
    lastRunAt: a.last_run_at || null,
    createdAt: a.created_at,
  };
}

export function mapFormRow(f) {
  return {
    id: f.id,
    projectId: f.project_id,
    title: f.title,
    description: f.description,
    defaultType: f.default_type,
    defaultPriority: f.default_priority,
    fields: JSON.parse(f.fields_json || '[]'),
    submissionsCount: Number(f.submissions_count || 0),
    createdAt: f.created_at,
  };
}

export function mapKbRow(k) {
  return {
    id: k.id,
    projectId: k.project_id,
    title: k.title,
    category: k.category,
    content: k.content,
    linkedIssueIds: JSON.parse(k.linked_issues_json || '[]'),
    updatedAt: k.updated_at,
  };
}

export function mapNotificationRow(n) {
  return {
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
  };
}

export function mapSavedViewRow(v) {
  return {
    id: v.id,
    userId: v.user_id,
    projectId: v.project_id || null,
    name: v.name,
    jql: v.jql || '',
    viewMode: v.view_mode || 'board',
    createdAt: v.created_at,
  };
}

export function createNotification({
  userId,
  actorId = null,
  projectId = null,
  issueId = null,
  kind = 'mention',
  title,
  body = '',
}) {
  if (!userId || (actorId && userId === actorId)) return null;
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO notifications (id, user_id, actor_id, project_id, issue_id, kind, title, body, read_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`
  ).run(id, userId, actorId, projectId, issueId, kind, String(title || '').slice(0, 160), String(body || '').slice(0, 320), createdAt);
  return mapNotificationRow({
    id,
    user_id: userId,
    actor_id: actorId,
    project_id: projectId,
    issue_id: issueId,
    kind,
    title: String(title || '').slice(0, 160),
    body: String(body || '').slice(0, 320),
    read_at: null,
    created_at: createdAt,
  });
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
      releases: [],
      automations: [],
      forms: [],
      kbArticles: [],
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

  const releases = db
    .prepare(`SELECT * FROM releases WHERE project_id IN (${placeholders}) ORDER BY created_at DESC`)
    .all(...projectIds)
    .map(mapReleaseRow);

  const automations = db
    .prepare(`SELECT * FROM automations WHERE project_id IN (${placeholders}) ORDER BY created_at DESC`)
    .all(...projectIds)
    .map(mapAutomationRow);

  const forms = db
    .prepare(`SELECT * FROM intake_forms WHERE project_id IN (${placeholders}) ORDER BY created_at DESC`)
    .all(...projectIds)
    .map(mapFormRow);

  const kbArticles = db
    .prepare(`SELECT * FROM kb_articles WHERE project_id IN (${placeholders}) ORDER BY updated_at DESC`)
    .all(...projectIds)
    .map(mapKbRow);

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
      `SELECT * FROM project_audit_logs WHERE project_id IN (${placeholders}) ORDER BY created_at DESC LIMIT 500`
    )
    .all(...projectIds)
    .map(mapAuditRow);

  const currentUser = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));

  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60')
    .all(userId)
    .map(mapNotificationRow);

  const savedViews = db
    .prepare('SELECT * FROM saved_views WHERE user_id = ? ORDER BY created_at ASC')
    .all(userId)
    .map(mapSavedViewRow);

  return {
    groups,
    projects,
    members,
    users,
    labels,
    sprints,
    issues,
    releases,
    automations,
    forms,
    kbArticles,
    activities,
    auditLogs,
    pendingInvitations,
    sentInvitations,
    notifications,
    savedViews,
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
