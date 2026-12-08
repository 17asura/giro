import type {
  Activity,
  BootstrapPayload,
  Issue,
  Label,
  Project,
  ProjectAuditLog,
  ProjectGroup,
  ProjectRole,
  Sprint,
  User,
  UserPreferences,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Erro na comunicação com o servidor' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  me: () => request<{ user: User | null }>('/api/auth/me'),

  register: (data: { name: string; email: string; password: string; role?: string }) =>
    request<{ user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(data) }),

  login: (data: { email: string; password: string }) =>
    request<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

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
    wipInProgress?: number;
    wipInReview?: number;
  }) => request<{ project: Project }>('/api/projects', { method: 'POST', body: JSON.stringify(data) }),

  updateProject: (
    id: string,
    patch: Partial<Pick<Project, 'groupId' | 'name' | 'description' | 'color' | 'wipInProgress' | 'wipInReview'>>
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
};
