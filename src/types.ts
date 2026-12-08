export type IssueStatus = 'triage' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'canceled';
export type IssuePriority = 'urgent' | 'high' | 'medium' | 'low' | 'none';
export type IssueType = 'feature' | 'bug' | 'improvement' | 'chore';
export type SprintStatus = 'planned' | 'active' | 'completed';
export type ViewMode = 'triage' | 'board' | 'list' | 'sprints' | 'history';
export type AuditEntityType = 'project' | 'group' | 'issue' | 'sprint' | 'member' | 'invitation';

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
export type GroupByMode = 'status' | 'priority' | 'sprint' | 'assignee';
export type ThemePaletteId = 'azure' | 'arctic' | 'cobalt';
export type MotionLevel = 'dynamic' | 'subtle' | 'reduced';
export type ProjectRole = 'owner' | 'admin' | 'editor' | 'viewer';

export interface UserPreferences {
  themePalette: ThemePaletteId;
  themeMode: 'dark' | 'light';
  density: DensityMode;
  motionLevel: MotionLevel;
  defaultView: ViewMode;
  showTriageOnBoard: boolean;
  confirmDelete: boolean;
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

export interface Project {
  id: string;
  groupId: string | null;
  key: string;
  name: string;
  description: string;
  color: string;
  wipInProgress: number;
  wipInReview: number;
  nextNumber: number;
  createdAt: string;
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
  role: string;
  initials: string;
  avatarColor: string;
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
  createdAt: string;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Issue {
  id: string;
  projectId: string;
  key: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  type: IssueType;
  assigneeId: string | null;
  sprintId: string | null;
  estimate: number | null;
  dueDate: string | null;
  labels: string[];
  subtasks: Subtask[];
  blockedBy: string[];
  position: number;
  createdAt: string;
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
  activities: Activity[];
  auditLogs: ProjectAuditLog[];
  pendingInvitations: ProjectInvitation[];
  sentInvitations: ProjectInvitation[];
  currentUser?: User;
}

export type ScopeSelection =
  | { type: 'all' }
  | { type: 'group'; id: string }
  | { type: 'project'; id: string };

export interface FilterState {
  search: string;
  statuses: IssueStatus[];
  priorities: IssuePriority[];
  assigneeId: string | 'all' | 'unassigned';
  labelId: string | 'all';
  sprintFilter: string | 'all' | 'backlog' | 'active';
}

export const STATUS_ORDER: IssueStatus[] = ['triage', 'todo', 'in_progress', 'in_review', 'done', 'canceled'];
export const BOARD_COLUMNS: IssueStatus[] = ['triage', 'todo', 'in_progress', 'in_review', 'done'];

export const STATUS_META: Record<
  IssueStatus,
  { label: string; short: string; color: string; shortcut: string }
> = {
  triage: { label: 'Triagem', short: 'Triagem', color: '#5BB2FF', shortcut: '1' },
  todo: { label: 'Por Fazer', short: 'Por Fazer', color: '#78909C', shortcut: '2' },
  in_progress: { label: 'Em Curso', short: 'Em Curso', color: '#007CFF', shortcut: '3' },
  in_review: { label: 'Em Revisão', short: 'Revisão', color: '#00B8D9', shortcut: '4' },
  done: { label: 'Concluído', short: 'Concluído', color: '#00C853', shortcut: '5' },
  canceled: { label: 'Cancelado', short: 'Cancelado', color: '#FF3B5C', shortcut: '6' },
};

export const PRIORITY_ORDER: IssuePriority[] = ['urgent', 'high', 'medium', 'low', 'none'];

export const PRIORITY_META: Record<IssuePriority, { label: string; color: string }> = {
  urgent: { label: 'Urgente', color: '#FF3B5C' },
  high: { label: 'Alta', color: '#007CFF' },
  medium: { label: 'Média', color: '#38A3FF' },
  low: { label: 'Baixa', color: '#78909C' },
  none: { label: 'Nenhuma', color: '#64748B' },
};

export const TYPE_META: Record<IssueType, { label: string; color: string }> = {
  feature: { label: 'Funcionalidade', color: '#007CFF' },
  bug: { label: 'Bug', color: '#FF3B5C' },
  improvement: { label: 'Melhoria', color: '#38A3FF' },
  chore: { label: 'Manutenção', color: '#0052CC' },
};

export const ROLE_META: Record<ProjectRole, { label: string; description: string }> = {
  owner: { label: 'Proprietário', description: 'Controlo total, eliminar projeto e gerir equipa' },
  admin: { label: 'Administrador', description: 'Gerir membros, permissões, definições e tarefas' },
  editor: { label: 'Editor', description: 'Criar e editar tarefas, ciclos e comentários' },
  viewer: { label: 'Observador', description: 'Apenas leitura e comentários' },
};

export const ESTIMATE_OPTIONS = [1, 2, 3, 5, 8, 13];
