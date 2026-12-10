export type IssueStatus =
  | 'triage'
  | 'backlog'
  | 'todo'
  | 'in_progress'
  | 'in_review'
  | 'done'
  | 'canceled';

export type IssuePriority = 'urgent' | 'high' | 'medium' | 'low' | 'none';
export type IssueType =
  | 'epic'
  | 'story'
  | 'task'
  | 'feature'
  | 'bug'
  | 'improvement'
  | 'chore'
  | 'incident'
  | 'service_request'
  | 'change';

export type SprintStatus = 'planned' | 'active' | 'completed';
export type ViewMode =
  | 'triage'
  | 'board'
  | 'list'
  | 'roadmap'
  | 'calendar'
  | 'sprints'
  | 'reports'
  | 'operations'
  | 'history';

export type AuditEntityType =
  | 'project'
  | 'group'
  | 'issue'
  | 'sprint'
  | 'member'
  | 'invitation'
  | 'release'
  | 'automation'
  | 'form'
  | 'kb'
  | 'workflow';

export type ProjectTemplate =
  | 'scrum'
  | 'kanban'
  | 'scrumban'
  | 'itsm'
  | 'marketing'
  | 'software';

export type ProjectManagementStyle = 'team_managed' | 'company_managed';
export type SwimlaneMode = 'none' | 'epic' | 'priority' | 'assignee' | 'type';
export type ApprovalStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface AuditChange {
  field: string;
  from: string | number;
  to: string | number;
}

export interface ProjectAuditLog {
  id: string;
  projectId: string;
  groupId: string | null;
  groupPath: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  actorRole: ProjectRole;
  entityType: AuditEntityType;
  entityId: string | null;
  entityLabel: string;
  action: string;
  summary: string;
  changes: AuditChange[];
  createdAt: string;
}

export type DensityMode = 'comfortable' | 'compact';
export type GroupByMode =
  | 'status'
  | 'priority'
  | 'sprint'
  | 'assignee'
  | 'epic'
  | 'type'
  | 'none';
export type ThemePaletteId =
  | 'azure'
  | 'arctic'
  | 'cobalt'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'crimson';
export type MotionLevel = 'dynamic' | 'subtle' | 'reduced';
export type ProjectRole = 'owner' | 'admin' | 'editor' | 'viewer';

export interface UserPreferences {
  themePalette: ThemePaletteId;
  themeMode: 'dark' | 'light';
  customAccent?: string | null;
  density: DensityMode;
  motionLevel: MotionLevel;
  defaultView: ViewMode;
  showTriageOnBoard: boolean;
  confirmDelete: boolean;
  defaultSwimlane?: SwimlaneMode;
  estimationUnit?: 'points' | 'hours';
}

export interface SessionInfo {
  id: string;
  userAgent: string;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  actorId: string | null;
  projectId: string | null;
  issueId: string | null;
  kind: 'mention' | 'assigned' | 'approval' | 'invite' | 'comment' | string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface SavedView {
  id: string;
  userId: string;
  projectId: string | null;
  name: string;
  jql: string;
  viewMode: ViewMode;
  createdAt: string;
}

export interface ProjectGroup {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  parentId: string | null;
  position: number;
  createdAt: string;
}

export interface WorkflowConfig {
  requireApprovalOnReview: boolean;
  autoAssignCreatorOnInProgress: boolean;
  lockDoneIssues: boolean;
  strictTransitions?: boolean;
  allowedTransitions?: Partial<Record<IssueStatus, IssueStatus[]>>;
}

export interface ProjectIntegration {
  id: string;
  provider?: 'confluence' | 'figma' | 'slack' | 'github' | 'loom' | 'gitlab';
  category?: string;
  name: string;
  connected: boolean;
  targetUrl?: string;
  updatedAt?: string;
}

export interface Project {
  id: string;
  groupId: string | null;
  key: string;
  name: string;
  description: string;
  color: string;
  template: ProjectTemplate;
  managementStyle: ProjectManagementStyle;
  wipInProgress: number;
  wipInReview: number;
  wipLimits?: Partial<Record<IssueStatus, number>>;
  workflowConfig: WorkflowConfig;
  integrations: ProjectIntegration[];
  nextNumber: number;
  createdAt: string;
  memberCount?: number;
  myRole?: ProjectRole;
  myCanInvite?: boolean;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  role: ProjectRole;
  canInvite: boolean;
  joinedAt: string;
  name: string;
  email: string;
  userRole: string;
  initials: string;
  avatarColor: string;
}

export interface ProjectInvitation {
  id: string;
  projectId: string;
  projectName: string;
  projectKey: string;
  projectColor?: string;
  inviterId: string;
  inviterName?: string;
  inviteeEmail: string;
  token: string;
  role: Exclude<ProjectRole, 'owner'>;
  canInvite: boolean;
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: string;
  expiresAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role?: string;
  roleTitle: string;
  initials: string;
  avatarColor?: string;
  color: string;
  onboardingCompleted?: boolean;
  preferences?: UserPreferences;
}

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface Sprint {
  id: string;
  projectId: string;
  name: string;
  goal: string;
  status: SprintStatus;
  startDate: string | null;
  endDate: string | null;
  createdAt?: string;
}

export interface Subtask {
  id: string;
  title: string;
  done?: boolean;
  completed: boolean;
}

export interface IssueComment {
  id: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface IssueAttachment {
  id: string;
  name: string;
  url: string;
  kind?: 'figma' | 'confluence' | 'loom' | 'git' | 'file' | 'link';
  mimeType?: string;
  sizeBytes?: number;
  storedName?: string;
  sizeLabel: string;
  addedAt?: string;
  uploadedAt?: string;
}

export type IssueLinkType = 'blocks' | 'is_blocked_by' | 'relates_to' | 'duplicates';

export interface IssueLink {
  id: string;
  type: IssueLinkType;
  targetIssueId: string;
  targetIdentifier?: string;
  targetTitle?: string;
}

export interface Issue {
  id: string;
  projectId: string;
  key?: string;
  identifier: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  type: IssueType;
  epicId?: string | null;
  releaseId?: string | null;
  assigneeId: string | null;
  reporterId?: string | null;
  sprintId: string | null;
  estimate: number | null;
  timeSpentHours?: number;
  timeEstimateHours?: number | null;
  startDate?: string | null;
  dueDate: string | null;
  component?: string | null;
  environment?: string | null;
  approvalStatus?: ApprovalStatus;
  labels?: string[];
  labelIds: string[];
  subtasks: Subtask[];
  comments: IssueComment[];
  blockedBy?: string | null;
  links?: IssueLink[];
  attachments?: IssueAttachment[];
  position?: number;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReleaseVersion {
  id: string;
  projectId: string;
  name: string;
  description: string;
  status: 'unreleased' | 'planned' | 'in_progress' | 'released' | 'archived';
  releaseDate: string | null;
  createdAt: string;
}

export type AutomationTrigger =
  | 'issue_created'
  | 'status_changed'
  | 'priority_urgent'
  | 'sprint_started';

export type AutomationCondition =
  | 'always'
  | 'priority_is_urgent'
  | 'type_is_bug'
  | 'type_is_incident'
  | 'status_is_in_review'
  | string;

export type AutomationAction =
  | 'assign_to_creator'
  | 'assign_lead'
  | 'set_status_in_progress'
  | 'move_to_in_progress'
  | 'require_approval'
  | 'add_qa_subtasks'
  | 'post_comment'
  | 'add_comment';

export interface AutomationRule {
  id: string;
  projectId: string;
  name: string;
  trigger: AutomationTrigger;
  condition?: AutomationCondition;
  conditionText: string;
  action: AutomationAction;
  actionPayload?: string;
  enabled: boolean;
  runsCount?: number;
  runCount: number;
  lastRunAt?: string | null;
  createdAt: string;
}

export interface IntakeForm {
  id: string;
  projectId: string;
  title: string;
  description: string;
  defaultType?: IssueType;
  targetType?: IssueType;
  defaultPriority: IssuePriority;
  fields?: string[];
  submissionsCount: number;
  createdAt: string;
}

export interface KnowledgeArticle {
  id: string;
  projectId: string;
  title: string;
  category: string;
  content: string;
  tags?: string[];
  linkedIssueIds?: string[];
  updatedAt: string;
}

export interface Activity {
  id: string;
  issueId: string;
  userId: string;
  kind: 'comment' | 'system';
  content: string;
  createdAt: string;
}

export interface BootstrapPayload {
  groups: ProjectGroup[];
  projects: Project[];
  members: ProjectMember[];
  users: User[];
  labels: Label[];
  sprints: Sprint[];
  issues: Issue[];
  releases?: ReleaseVersion[];
  automations?: AutomationRule[];
  forms?: IntakeForm[];
  intakeForms?: IntakeForm[];
  kbArticles?: KnowledgeArticle[];
  activities: Activity[];
  auditLogs: ProjectAuditLog[];
  pendingInvitations: ProjectInvitation[];
  sentInvitations: ProjectInvitation[];
  notifications?: NotificationItem[];
  savedViews?: SavedView[];
  currentUser?: User;
}

export type ScopeSelection =
  | { type: 'all'; id?: string; groupId?: string; projectId?: string }
  | { type: 'group'; id?: string; groupId?: string; projectId?: string }
  | { type: 'project'; id?: string; groupId?: string; projectId?: string };

export interface FilterState {
  search: string;
  jql?: string;
  useJql?: boolean;
  jqlQuery?: string;
  jqlMode?: boolean;
  statuses: IssueStatus[];
  priorities: IssuePriority[];
  types?: IssueType[];
  assigneeId: string | 'all' | 'unassigned';
  labelId: string | 'all';
  sprintFilter: string | 'all' | 'backlog' | 'active' | 'none';
  epicId?: string | 'all';
  releaseId?: string | 'all';
}

export const STATUS_ORDER: IssueStatus[] = [
  'triage',
  'todo',
  'in_progress',
  'in_review',
  'done',
  'canceled',
];
export const BOARD_COLUMNS: IssueStatus[] = [
  'triage',
  'todo',
  'in_progress',
  'in_review',
  'done',
];

export const STATUS_META: Record<
  IssueStatus,
  { label: string; short: string; color: string; shortcut: string }
> = {
  triage: { label: 'Triagem', short: 'Triagem', color: '#5BB2FF', shortcut: '1' },
  backlog: { label: 'Backlog', short: 'Backlog', color: '#64748B', shortcut: '0' },
  todo: { label: 'Por Fazer', short: 'Por Fazer', color: '#78909C', shortcut: '2' },
  in_progress: { label: 'Em Curso', short: 'Em Curso', color: '#007CFF', shortcut: '3' },
  in_review: { label: 'Em Revisão', short: 'Revisão', color: '#00B8D9', shortcut: '4' },
  done: { label: 'Concluído', short: 'Concluído', color: '#00C853', shortcut: '5' },
  canceled: { label: 'Cancelado', short: 'Cancelado', color: '#FF3B5C', shortcut: '6' },
};

export const ISSUE_STATUSES: Array<{ value: IssueStatus; label: string; color: string }> =
  STATUS_ORDER.map((value) => ({
    value,
    label: STATUS_META[value].label,
    color: STATUS_META[value].color,
  }));

export const PRIORITY_ORDER: IssuePriority[] = ['urgent', 'high', 'medium', 'low', 'none'];

export const PRIORITY_META: Record<IssuePriority, { label: string; short: string; color: string }> = {
  urgent: { label: 'Urgente', short: 'URG', color: '#FF3B5C' },
  high: { label: 'Alta', short: 'ALT', color: '#F97316' },
  medium: { label: 'Média', short: 'MÉD', color: '#007CFF' },
  low: { label: 'Baixa', short: 'BAI', color: '#78909C' },
  none: { label: 'Nenhuma', short: 'SEM', color: '#64748B' },
};

export const ISSUE_PRIORITIES: Array<{
  value: IssuePriority;
  label: string;
  short: string;
  color: string;
}> = PRIORITY_ORDER.map((value) => ({
  value,
  label: PRIORITY_META[value].label,
  short: PRIORITY_META[value].short,
  color: PRIORITY_META[value].color,
}));

export const TYPE_ORDER: IssueType[] = [
  'epic',
  'story',
  'task',
  'feature',
  'bug',
  'improvement',
  'chore',
  'incident',
  'service_request',
  'change',
];

export const TYPE_META: Record<
  IssueType,
  { label: string; color: string; category: 'agile' | 'itsm' }
> = {
  epic: { label: 'Épico', color: '#A855F7', category: 'agile' },
  story: { label: 'História', color: '#10B981', category: 'agile' },
  task: { label: 'Tarefa', color: '#0EA5E9', category: 'agile' },
  feature: { label: 'Funcionalidade', color: '#007CFF', category: 'agile' },
  bug: { label: 'Bug', color: '#EF4444', category: 'agile' },
  improvement: { label: 'Melhoria', color: '#38A3FF', category: 'agile' },
  chore: { label: 'Manutenção', color: '#64748B', category: 'agile' },
  incident: { label: 'Incidente (ITSM)', color: '#DC2626', category: 'itsm' },
  service_request: { label: 'Pedido de Serviço', color: '#06B6D4', category: 'itsm' },
  change: { label: 'Alteração (Change)', color: '#F59E0B', category: 'itsm' },
};

export const ISSUE_TYPES: Array<{
  value: IssueType;
  label: string;
  color: string;
  category: 'agile' | 'itsm';
}> = TYPE_ORDER.map((value) => ({
  value,
  label: TYPE_META[value].label,
  color: TYPE_META[value].color,
  category: TYPE_META[value].category,
}));

export const TEMPLATE_META: Record<
  ProjectTemplate,
  { label: string; subtitle: string; methodology: string }
> = {
  scrum: {
    label: 'Scrum Ágil',
    subtitle: 'Sprints com duração fixa, estimativas em story points, velocidade e burndown',
    methodology: 'Scrum',
  },
  kanban: {
    label: 'Kanban Contínuo',
    subtitle: 'Fluxo contínuo com limites WIP, swimlanes e otimização de tempo de ciclo',
    methodology: 'Kanban',
  },
  scrumban: {
    label: 'Scrumban / Híbrido',
    subtitle: 'Combina planeamento de ciclos com limites WIP e fluxo contínuo (Kanplan)',
    methodology: 'Mista',
  },
  itsm: {
    label: 'Jira Service Management (ITSM)',
    subtitle: 'Gestão de incidentes, problemas, alterações, pedidos de serviço e base de conhecimento',
    methodology: 'ITSM',
  },
  software: {
    label: 'Desenvolvimento de Software',
    subtitle: 'Épicos, histórias, bugs, lançamentos de versões (Releases) e integração Git/CI',
    methodology: 'DevOps',
  },
  marketing: {
    label: 'Marketing & Campanhas',
    subtitle: 'Cronogramas, calendário de entregas, formulários de pedidos e aprovações',
    methodology: 'Business',
  },
};

export const ROLE_META: Record<ProjectRole, { label: string; description: string }> = {
  owner: { label: 'Proprietário', description: 'Controlo total, eliminar projeto e gerir equipa' },
  admin: { label: 'Administrador', description: 'Gerir membros, permissões, definições e fluxos' },
  editor: { label: 'Editor', description: 'Criar e editar itens, ciclos, releases e comentários' },
  viewer: { label: 'Observador', description: 'Apenas leitura e comentários' },
};

export const APPROVAL_META: Record<
  ApprovalStatus,
  { label: string; color: 'default' | 'warning' | 'success' | 'error' }
> = {
  none: { label: 'Sem aprovação exigida', color: 'default' },
  pending: { label: 'Aguardar Aprovação', color: 'warning' },
  approved: { label: 'Aprovado', color: 'success' },
  rejected: { label: 'Rejeitado', color: 'error' },
};

export const ESTIMATE_OPTIONS = [1, 2, 3, 5, 8, 13, 21];

export const DEFAULT_WORKFLOW_CONFIG: WorkflowConfig = {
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
