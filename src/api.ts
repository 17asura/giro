import type {
  Activity,
  AutomationRule,
  BootstrapPayload,
  IntakeForm,
  Issue,
  IssueAttachment,
  KnowledgeArticle,
  Label,
  NotificationItem,
  Project,
  ProjectAuditLog,
  ProjectGroup,
  ProjectRole,
  ReleaseVersion,
  SavedView,
  SessionInfo,
  Sprint,
  User,
  UserPreferences,
  ViewMode,
} from './types';

const TOKEN_STORAGE_KEY = 'giro_session_token';
let inMemoryToken: string | null = null;

function getStoredToken(): string | null {
  if (inMemoryToken) return inMemoryToken;
  try {
    const stored = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (stored) {
      inMemoryToken = stored;
      return stored;
    }
  } catch {
    // ignore storage restriction in sandboxed iframes
  }
  return null;
}

function setStoredToken(token: string | null) {
  inMemoryToken = token;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction in sandboxed iframes
  }
}

export function getAuthenticatedMediaUrl(url: string): string {
  if (!url) return '#';
  if (!url.startsWith('/api/attachments/')) return url;
  const token = getStoredToken();
  return token ? `${url}?token=${encodeURIComponent(token)}` : url;
}

export function getEventsStreamUrl(): string {
  const token = getStoredToken();
  return token ? `/api/events?token=${encodeURIComponent(token)}` : '/api/events';
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Erro na comunicação com o servidor' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  me: async () => {
    const res = await request<{ user: User | null }>('/api/auth/me');
    if (!res.user) setStoredToken(null);
    return res;
  },

  register: async (data: { name: string; email: string; password: string; role?: string }) => {
    const res = await request<{ user: User; token?: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.token) setStoredToken(res.token);
    return res;
  },

  login: async (data: { email: string; password: string }) => {
    const res = await request<{ user: User; token?: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.token) setStoredToken(res.token);
    return res;
  },

  logout: async () => {
    try {
      return await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    } finally {
      setStoredToken(null);
    }
  },

  updatePreferences: (data: {
    name?: string;
    role?: string;
    preferences?: Partial<UserPreferences>;
  }) =>
    request<{ user: User }>('/api/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/auth/password', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Onboarding
  completeOnboarding: (loadSample: boolean) =>
    request<BootstrapPayload>('/api/onboarding/complete', {
      method: 'POST',
      body: JSON.stringify({ loadSample }),
    }),

  loadStarterSample: () =>
    request<BootstrapPayload>('/api/onboarding/sample', { method: 'POST' }),

  bootstrap: () => request<BootstrapPayload>('/api/bootstrap'),

  // Rovo AI Intelligence
  rovoAssist: (data: {
    mode?: 'format_description' | 'risk_analysis' | 'status_update' | 'nl_to_jql' | 'custom';
    action?: 'format_description' | 'analyze_risks' | 'status_update' | 'jql_translate' | 'auto_assign';
    projectId?: string | null;
    issueId?: string | null;
    title?: string;
    description?: string;
    prompt?: string;
  }) =>
    request<{
      source: string;
      text: string;
      result: string;
      suggestedJql?: string;
      recommendedAssignee?: { id: string; name: string; role: string } | null;
      recommendedAssigneeId?: string | null;
      recommendedLoadPoints?: number;
      suggestedSubtasks?: string[];
    }>('/api/rovo/assist', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Hierarchical Groups
  createGroup: (data: {
    name: string;
    description?: string;
    color?: string;
    parentId?: string | null;
  }) => request<{ group: ProjectGroup }>('/api/groups', { method: 'POST', body: JSON.stringify(data) }),

  updateGroup: (
    id: string,
    patch: Partial<Pick<ProjectGroup, 'name' | 'description' | 'color' | 'parentId'>>
  ) => request<{ group: ProjectGroup }>(`/api/groups/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  deleteGroup: (id: string) => request<BootstrapPayload>(`/api/groups/${id}`, { method: 'DELETE' }),

  // Projects
  createProject: (data: {
    groupId?: string | null;
    key: string;
    name: string;
    description?: string;
    color?: string;
    template?: Project['template'];
    managementStyle?: Project['managementStyle'];
    wipInProgress?: number;
    wipInReview?: number;
    workflowConfig?: Project['workflowConfig'];
  }) => request<{ project: Project }>('/api/projects', { method: 'POST', body: JSON.stringify(data) }),

  updateProject: (
    id: string,
    patch: Partial<
      Pick<
        Project,
        | 'groupId'
        | 'name'
        | 'description'
        | 'color'
        | 'template'
        | 'managementStyle'
        | 'wipInProgress'
        | 'wipInReview'
        | 'workflowConfig'
        | 'integrations'
      >
    >
  ) => request<{ project: Project }>(`/api/projects/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  deleteProject: (id: string) =>
    request<BootstrapPayload>(`/api/projects/${id}`, { method: 'DELETE' }),

  // Invitations & Permissions
  inviteToProject: (
    projectId: string,
    data: { email: string; role: Exclude<ProjectRole, 'owner'>; canInvite: boolean }
  ) =>
    request<BootstrapPayload>(`/api/projects/${projectId}/invitations`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  acceptInvitation: (id: string) =>
    request<BootstrapPayload>(`/api/invitations/${id}/accept`, { method: 'POST' }),

  declineInvitation: (id: string) =>
    request<BootstrapPayload>(`/api/invitations/${id}/decline`, { method: 'POST' }),

  acceptInviteToken: (token: string) =>
    request<BootstrapPayload>('/api/invitations/accept-token', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  revokeInvitation: (id: string) =>
    request<BootstrapPayload>(`/api/invitations/${id}`, { method: 'DELETE' }),

  updateMember: (
    projectId: string,
    memberId: string,
    patch: { role?: Exclude<ProjectRole, 'owner'>; canInvite?: boolean }
  ) =>
    request<BootstrapPayload>(`/api/projects/${projectId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  removeMember: (projectId: string, memberId: string) =>
    request<BootstrapPayload>(`/api/projects/${projectId}/members/${memberId}`, {
      method: 'DELETE',
    }),

  // Issues
  createIssue: (data: Partial<Issue> & { title: string }) =>
    request<{ issue: Issue; activity: Activity; auditLog?: ProjectAuditLog; nextNumber: number }>('/api/issues', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateIssue: (id: string, patch: Partial<Issue>) =>
    request<{ issue: Issue; activities: Activity[]; auditLog?: ProjectAuditLog | null }>(`/api/issues/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  bulkIssues: (data: { ids: string[]; action: 'update' | 'delete'; patch?: Partial<Issue> }) =>
    request<{ issues?: Issue[]; activities?: Activity[]; auditLogs?: ProjectAuditLog[]; deletedIds?: string[] }>('/api/issues/bulk', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteIssue: (id: string) =>
    request<{ deletedId: string; auditLog?: ProjectAuditLog }>(`/api/issues/${id}`, { method: 'DELETE' }),

  addComment: (issueId: string, content: string) =>
    request<{ activity: Activity; auditLog?: ProjectAuditLog }>(`/api/issues/${issueId}/activities`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),

  // Sprints & Labels
  createSprint: (data: {
    projectId: string;
    name: string;
    goal?: string;
    status?: Sprint['status'];
    startDate?: string | null;
    endDate?: string | null;
  }) => request<{ sprint: Sprint; auditLog?: ProjectAuditLog }>('/api/sprints', { method: 'POST', body: JSON.stringify(data) }),

  updateSprint: (id: string, patch: Partial<Sprint> & { moveUnfinishedTo?: string | null }) =>
    request<BootstrapPayload>(`/api/sprints/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  createLabel: (name: string, color: string) =>
    request<{ label: Label }>('/api/labels', { method: 'POST', body: JSON.stringify({ name, color }) }),

  // Releases / Versions
  createRelease: (data: {
    projectId: string;
    name: string;
    description?: string;
    status?: ReleaseVersion['status'];
    releaseDate?: string | null;
  }) =>
    request<{ release: ReleaseVersion; auditLog?: ProjectAuditLog }>('/api/releases', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateRelease: (id: string, patch: Partial<ReleaseVersion>) =>
    request<{ release: ReleaseVersion; auditLog?: ProjectAuditLog }>(`/api/releases/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteRelease: (id: string) =>
    request<{ deletedId: string; auditLog?: ProjectAuditLog }>(`/api/releases/${id}`, {
      method: 'DELETE',
    }),

  // Automations
  createAutomation: (data: {
    projectId: string;
    name: string;
    trigger: AutomationRule['trigger'];
    condition?: AutomationRule['condition'];
    conditionText?: string;
    action: AutomationRule['action'];
    actionPayload?: string;
  }) =>
    request<{ automation: AutomationRule; auditLog?: ProjectAuditLog }>('/api/automations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  toggleAutomation: (id: string, enabled: boolean) =>
    request<{ automation: AutomationRule; auditLog?: ProjectAuditLog }>(`/api/automations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }),

  deleteAutomation: (id: string) =>
    request<{ deletedId: string; auditLog?: ProjectAuditLog }>(`/api/automations/${id}`, {
      method: 'DELETE',
    }),

  // Intake Forms
  createForm: (data: {
    projectId: string;
    title: string;
    description?: string;
    defaultType?: Issue['type'];
    targetType?: Issue['type'];
    defaultPriority?: Issue['priority'];
    fields?: string[];
  }) =>
    request<{ form: IntakeForm; auditLog?: ProjectAuditLog }>('/api/forms', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  submitForm: (
    formId: string,
    data: { title: string; description: string; priority?: Issue['priority']; type?: Issue['type'] }
  ) =>
    request<BootstrapPayload & { issue: Issue }>(`/api/forms/${formId}/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Knowledge Base (ITSM / Confluence)
  createKbArticle: (data: {
    projectId: string;
    title: string;
    category: string;
    content: string;
    tags?: string[];
    linkedIssueIds?: string[];
  }) =>
    request<{ article: KnowledgeArticle; auditLog?: ProjectAuditLog }>('/api/kb', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteKbArticle: (id: string) =>
    request<{ deletedId: string; auditLog?: ProjectAuditLog }>(`/api/kb/${id}`, {
      method: 'DELETE',
    }),

  // Active Sessions
  sessions: () => request<{ sessions: SessionInfo[] }>('/api/auth/sessions'),

  revokeSession: (id: string) =>
    request<{ ok: boolean; revokedCurrent: boolean; sessions: SessionInfo[] }>(`/api/auth/sessions/${id}`, {
      method: 'DELETE',
    }),

  // Notifications
  notifications: () => request<{ notifications: NotificationItem[] }>('/api/notifications'),

  markNotificationsRead: (opts: { all?: boolean; ids?: string[] }) =>
    request<{ ok: boolean; notifications: NotificationItem[] }>('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify(opts),
    }),

  // Saved JQL Views
  createSavedView: (data: { projectId: string | null; name: string; jql: string; viewMode: ViewMode }) =>
    request<{ savedView: SavedView }>('/api/saved-views', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteSavedView: (id: string) =>
    request<{ deletedId: string }>(`/api/saved-views/${id}`, {
      method: 'DELETE',
    }),

  // Attachments (real file upload & validated external links)
  addAttachment: (
    issueId: string,
    payload: { name: string; url?: string; dataBase64?: string; mimeType?: string }
  ) =>
    request<{ issue: Issue; attachment: IssueAttachment; activity: Activity; auditLog?: ProjectAuditLog }>(
      `/api/issues/${issueId}/attachments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  removeAttachment: (issueId: string, attId: string) =>
    request<{ issue: Issue; activity: Activity; auditLog?: ProjectAuditLog }>(
      `/api/issues/${issueId}/attachments/${attId}`,
      {
        method: 'DELETE',
      }
    ),

  // Test Outgoing Webhook
  testIntegrationWebhook: (
    projectId: string,
    data: { integrationId?: string; provider?: string; targetUrl: string }
  ) =>
    request<{ ok: boolean; statusCode: number; message?: string; error?: string }>(
      `/api/projects/${projectId}/integrations/test`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    ),
};
