import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  CircularProgress,
  CssBaseline,
  Drawer,
  Paper,
  Snackbar,
  ThemeProvider,
  Typography,
  alpha,
  useMediaQuery,
} from '@mui/material';
import {
  BoltRounded,
  CalendarMonthRounded,
  HistoryRounded,
  InboxRounded,
  InsightsRounded,
  MoreHorizRounded,
  RefreshRounded,
  TimelineRounded,
  ViewKanbanRounded,
  ViewListRounded,
} from '@mui/icons-material';
import { api, getEventsStreamUrl } from './api';
import type {
  BootstrapPayload,
  FilterState,
  GroupByMode,
  Issue,
  IssueStatus,
  NotificationItem,
  Project,
  ProjectGroup,
  ProjectManagementStyle,
  ProjectTemplate,
  SavedView,
  ScopeSelection,
  Sprint,
  SwimlaneMode,
  User,
  UserPreferences,
  ViewMode,
  WorkflowConfig,
} from './types';
import { buildGiroTheme } from './theme';
import { GiroGradientDefs } from './components/Icons';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { EmptyWorkspaceState, OnboardingTour } from './components/OnboardingTour';
import { evaluateJql } from './utils/jql';

const BoardView = lazy(() => import('./components/BoardView').then((m) => ({ default: m.BoardView })));
const ListView = lazy(() => import('./components/ListView').then((m) => ({ default: m.ListView })));
const TriageView = lazy(() => import('./components/TriageView').then((m) => ({ default: m.TriageView })));
const SprintsView = lazy(() => import('./components/SprintsView').then((m) => ({ default: m.SprintsView })));
const RoadmapView = lazy(() => import('./components/RoadmapView').then((m) => ({ default: m.RoadmapView })));
const CalendarView = lazy(() => import('./components/CalendarView').then((m) => ({ default: m.CalendarView })));
const ReportsView = lazy(() => import('./components/ReportsView').then((m) => ({ default: m.ReportsView })));
const OperationsView = lazy(() => import('./components/OperationsView').then((m) => ({ default: m.OperationsView })));
const HistoryView = lazy(() => import('./components/HistoryView').then((m) => ({ default: m.HistoryView })));
const IssueDrawer = lazy(() => import('./components/IssueDrawer').then((m) => ({ default: m.IssueDrawer })));
const CreateIssueModal = lazy(() => import('./components/CreateIssueModal').then((m) => ({ default: m.CreateIssueModal })));
const CommandPalette = lazy(() => import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette })));
const GroupModal = lazy(() => import('./components/Modals').then((m) => ({ default: m.GroupModal })));
const ProjectModal = lazy(() => import('./components/Modals').then((m) => ({ default: m.ProjectModal })));
const SettingsModal = lazy(() => import('./components/Modals').then((m) => ({ default: m.SettingsModal })));
const ShortcutsModal = lazy(() => import('./components/Modals').then((m) => ({ default: m.ShortcutsModal })));
const InvitationsInboxModal = lazy(() => import('./components/TeamModal').then((m) => ({ default: m.InvitationsInboxModal })));
const TeamModal = lazy(() => import('./components/TeamModal').then((m) => ({ default: m.TeamModal })));

const DEFAULT_PREFERENCES: UserPreferences = {
  themePalette: 'azure',
  themeMode: 'dark',
  density: 'comfortable',
  motionLevel: 'dynamic',
  defaultView: 'board',
  showTriageOnBoard: true,
  confirmDelete: true,
  defaultSwimlane: 'none',
  estimationUnit: 'points',
};

const DEFAULT_FILTERS: FilterState = {
  search: '',
  jqlQuery: '',
  jqlMode: false,
  statuses: [],
  priorities: [],
  assigneeId: 'all',
  labelId: 'all',
  sprintFilter: 'all',
};

function collectDescendantGroupIds(groups: ProjectGroup[], rootGroupId: string): Set<string> {
  const result = new Set<string>([rootGroupId]);
  let added = true;
  while (added) {
    added = false;
    for (const g of groups) {
      if (g.parentId && result.has(g.parentId) && !result.has(g.id)) {
        result.add(g.id);
        added = true;
      }
    }
  }
  return result;
}

export function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);

  const [data, setData] = useState<BootstrapPayload>({
    groups: [],
    projects: [],
    members: [],
    users: [],
    labels: [],
    sprints: [],
    issues: [],
    releases: [],
    automations: [],
    forms: [],
    kbArticles: [],
    activities: [],
    auditLogs: [],
    pendingInvitations: [],
    sentInvitations: [],
    notifications: [],
    savedViews: [],
  });
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' | 'info' } | null>(null);

  const [view, setView] = useState<ViewMode>('board');
  const [scope, setScope] = useState<ScopeSelection>({ type: 'all' });
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [activePreset, setActivePreset] = useState<'mine' | 'urgent' | null>(null);
  const [groupBy, setGroupBy] = useState<GroupByMode>('status');
  const [swimlaneBy, setSwimlaneBy] = useState<SwimlaneMode>('none');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileViewsOpen, setMobileViewsOpen] = useState(false);

  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);
  const [focusedIssueId, setFocusedIssueId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaultStatus, setCreateDefaultStatus] = useState<IssueStatus>('todo');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [invitesOpen, setInvitesOpen] = useState(false);
  const [teamProject, setTeamProject] = useState<Project | null>(null);

  const [groupModalState, setGroupModalState] = useState<{
    open: boolean;
    editing: ProjectGroup | null;
    defaultParentId: string | null;
  }>({ open: false, editing: null, defaultParentId: null });
  const [projectModalState, setProjectModalState] = useState<{
    open: boolean;
    editing: Project | null;
    defaultGroupId: string | null;
  }>({ open: false, editing: null, defaultGroupId: null });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const gSequenceRef = useRef<number>(0);

  const notify = useCallback((msg: string, tone: 'success' | 'error' | 'info' = 'info') => {
    setToast({ msg, tone });
  }, []);

  const applyBootstrap = useCallback((payload: BootstrapPayload) => {
    setData(payload);
    if (payload.currentUser) {
      setCurrentUser(payload.currentUser);
      if (payload.currentUser.preferences) {
        setPreferences({ ...DEFAULT_PREFERENCES, ...payload.currentUser.preferences });
      }
    }
  }, []);

  const refreshData = useCallback(async () => {
    const payload = await api.bootstrap();
    applyBootstrap(payload);
  }, [applyBootstrap]);

  const loadWorkspace = useCallback(
    async (user: User) => {
      setCurrentUser(user);
      if (user.preferences) {
        setPreferences({ ...DEFAULT_PREFERENCES, ...user.preferences });
        setView(user.preferences.defaultView || 'board');
      }
      const payload = await api.bootstrap();
      applyBootstrap(payload);
    },
    [applyBootstrap]
  );

  useEffect(() => {
    api
      .me()
      .then(async (res) => {
        if (res.user) await loadWorkspace(res.user);
      })
      .catch(() => {})
      .finally(() => setAuthChecking(false));
  }, [loadWorkspace]);

  // Real-time Server-Sent Events (SSE) + focus fallback sync
  useEffect(() => {
    if (!currentUser) return;
    let syncTimer: number | null = null;
    const sync = () => {
      api
        .bootstrap()
        .then((payload) => setData(payload))
        .catch(() => {});
    };
    const scheduleSync = () => {
      if (syncTimer) window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(sync, 250);
    };

    let es: EventSource | null = null;
    try {
      es = new EventSource(getEventsStreamUrl(), { withCredentials: true });
      es.addEventListener('sync', () => {
        scheduleSync();
      });
      es.addEventListener('notification', (ev) => {
        try {
          const notif = JSON.parse((ev as MessageEvent).data) as NotificationItem;
          setData((curr) => ({
            ...curr,
            notifications: [
              notif,
              ...(curr.notifications || []).filter((n) => n.id !== notif.id),
            ].slice(0, 60),
          }));
        } catch {
          // ignore malformed event
        }
      });
    } catch {
      // EventSource unsupported edge case
    }

    const fallbackTimer = window.setInterval(sync, 60_000);
    window.addEventListener('focus', sync);
    return () => {
      if (syncTimer) window.clearTimeout(syncTimer);
      window.clearInterval(fallbackTimer);
      window.removeEventListener('focus', sync);
      es?.close();
    };
  }, [currentUser]);

  const muiTheme = useMemo(
    () =>
      buildGiroTheme(
        preferences.themePalette,
        preferences.themeMode,
        preferences.motionLevel,
        preferences.customAccent
      ),
    [preferences.themePalette, preferences.themeMode, preferences.motionLevel, preferences.customAccent]
  );

  const isMobile = useMediaQuery(muiTheme.breakpoints.down('md'));

  // Enrich projects with memberCount & issues with comments from activities
  const enrichedProjects = useMemo(() => {
    const countMap: Record<string, number> = {};
    for (const m of data.members) {
      countMap[m.projectId] = (countMap[m.projectId] || 0) + 1;
    }
    return data.projects.map((p) => ({
      ...p,
      memberCount: countMap[p.id] || 1,
    }));
  }, [data.projects, data.members]);

  const enrichedIssues = useMemo(() => {
    const commentsByIssue: Record<string, Issue['comments']> = {};
    for (const act of data.activities) {
      if (act.kind === 'comment') {
        if (!commentsByIssue[act.issueId]) commentsByIssue[act.issueId] = [];
        commentsByIssue[act.issueId].push({
          id: act.id,
          authorId: act.userId,
          body: act.content,
          createdAt: act.createdAt,
        });
      }
    }
    return data.issues.map((iss) => ({
      ...iss,
      identifier: iss.identifier || iss.key || '',
      labelIds: iss.labelIds || iss.labels || [],
      order: iss.order ?? iss.position ?? 0,
      comments: commentsByIssue[iss.id] || iss.comments || [],
    }));
  }, [data.issues, data.activities]);

  const handleUpdatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next = { ...preferences, ...patch };
      setPreferences(next);
      try {
        const res = await api.updatePreferences({ preferences: next });
        setCurrentUser(res.user);
      } catch (err: any) {
        notify(err.message, 'error');
      }
    },
    [preferences, notify]
  );

  const handleUpdateProfile = useCallback(async (name: string, role: string) => {
    const res = await api.updatePreferences({ name, role });
    setCurrentUser(res.user);
    setData((curr) => ({
      ...curr,
      users: curr.users.map((u) => (u.id === res.user.id ? res.user : u)),
    }));
  }, []);

  const handleLogout = useCallback(async () => {
    await api.logout();
    setCurrentUser(null);
    setActiveIssueId(null);
    setSelectedIds([]);
    setScope({ type: 'all' });
    setTourOpen(false);
  }, []);

  const activeScopeProjectId = scope.type === 'project' ? scope.projectId || scope.id || null : null;
  const activeScopeGroupId = scope.type === 'group' ? scope.groupId || scope.id || null : null;

  const scopedProjects = useMemo(() => {
    if (scope.type === 'all') return enrichedProjects;
    if (scope.type === 'project' && activeScopeProjectId) {
      return enrichedProjects.filter((p) => p.id === activeScopeProjectId);
    }
    if (scope.type === 'group' && activeScopeGroupId) {
      const groupIds = collectDescendantGroupIds(data.groups, activeScopeGroupId);
      return enrichedProjects.filter((p) => p.groupId && groupIds.has(p.groupId));
    }
    return enrichedProjects;
  }, [enrichedProjects, data.groups, scope.type, activeScopeProjectId, activeScopeGroupId]);

  const scopedProjectIds = useMemo(
    () => new Set(scopedProjects.map((p) => p.id)),
    [scopedProjects]
  );

  const selectedProject = useMemo(
    () => (activeScopeProjectId ? enrichedProjects.find((p) => p.id === activeScopeProjectId) || null : null),
    [enrichedProjects, activeScopeProjectId]
  );

  const editableProjects = useMemo(
    () => enrichedProjects.filter((p) => p.myRole && p.myRole !== 'viewer'),
    [enrichedProjects]
  );

  const canCreateIssue =
    editableProjects.length > 0 && (!selectedProject || selectedProject.myRole !== 'viewer');

  const projectScopedIssues = useMemo(() => {
    if (scope.type === 'all') return enrichedIssues;
    return enrichedIssues.filter((i) => scopedProjectIds.has(i.projectId));
  }, [enrichedIssues, scope.type, scopedProjectIds]);

  const activeSprintIds = useMemo(
    () => new Set(data.sprints.filter((s) => s.status === 'active').map((s) => s.id)),
    [data.sprints]
  );

  // JQL + Standard Filter Pipeline
  const { filteredIssues, jqlValid, jqlError } = useMemo(() => {
    let base = projectScopedIssues;
    let valid = true;
    let errorMsg: string | undefined;

    if (filters.jqlMode && filters.jqlQuery?.trim()) {
      const res = evaluateJql(filters.jqlQuery, base, {
        currentUserId: currentUser?.id,
        projects: enrichedProjects,
        users: data.users,
        sprints: data.sprints,
        labels: data.labels,
        releases: data.releases || [],
      });
      valid = res.valid;
      errorMsg = res.error;
      if (res.valid) {
        base = res.issues;
      }
    }

    const q = filters.search.trim().toLowerCase();
    const out = base.filter((issue) => {
      if (
        q &&
        !issue.identifier.toLowerCase().includes(q) &&
        !issue.title.toLowerCase().includes(q) &&
        !(issue.description || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filters.statuses.length > 0 && !filters.statuses.includes(issue.status)) {
        return false;
      }
      if (filters.priorities.length > 0 && !filters.priorities.includes(issue.priority)) {
        return false;
      }
      if (filters.assigneeId === 'unassigned' && issue.assigneeId !== null) {
        return false;
      }
      if (
        filters.assigneeId !== 'all' &&
        filters.assigneeId !== 'unassigned' &&
        issue.assigneeId !== filters.assigneeId
      ) {
        return false;
      }
      if (filters.labelId !== 'all' && !issue.labelIds.includes(filters.labelId)) {
        return false;
      }
      if (
        (filters.sprintFilter === 'backlog' || filters.sprintFilter === 'none') &&
        issue.sprintId !== null
      ) {
        return false;
      }
      if (
        filters.sprintFilter === 'active' &&
        (!issue.sprintId || !activeSprintIds.has(issue.sprintId))
      ) {
        return false;
      }
      if (
        filters.sprintFilter !== 'all' &&
        filters.sprintFilter !== 'backlog' &&
        filters.sprintFilter !== 'none' &&
        filters.sprintFilter !== 'active' &&
        issue.sprintId !== filters.sprintFilter
      ) {
        return false;
      }
      return true;
    });

    return { filteredIssues: out, jqlValid: valid, jqlError: errorMsg };
  }, [
    projectScopedIssues,
    filters,
    activeSprintIds,
    currentUser?.id,
    enrichedProjects,
    data.users,
    data.sprints,
    data.labels,
    data.releases,
  ]);

  const issueCountsByProject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const iss of enrichedIssues) {
      map[iss.projectId] = (map[iss.projectId] || 0) + 1;
    }
    return map;
  }, [enrichedIssues]);

  const issueCountsByGroup = useMemo(() => {
    const map: Record<string, number> = {};
    for (const g of data.groups) {
      const tree = collectDescendantGroupIds(data.groups, g.id);
      const pIds = new Set(
        enrichedProjects.filter((p) => p.groupId && tree.has(p.groupId)).map((p) => p.id)
      );
      map[g.id] = enrichedIssues.filter((i) => pIds.has(i.projectId)).length;
    }
    return map;
  }, [data.groups, enrichedProjects, enrichedIssues]);

  const triageIssues = useMemo(
    () => projectScopedIssues.filter((i) => i.status === 'triage'),
    [projectScopedIssues]
  );

  const scopedAuditLogs = useMemo(() => {
    if (scope.type === 'all') return data.auditLogs;
    return data.auditLogs.filter((l) => scopedProjectIds.has(l.projectId));
  }, [data.auditLogs, scope.type, scopedProjectIds]);

  const scopedReleases = useMemo(() => {
    const rels = data.releases || [];
    if (scope.type === 'all') return rels;
    return rels.filter((r) => scopedProjectIds.has(r.projectId));
  }, [data.releases, scope.type, scopedProjectIds]);

  const scopedAutomations = useMemo(() => {
    const autos = data.automations || [];
    if (scope.type === 'all') return autos;
    return autos.filter((a) => scopedProjectIds.has(a.projectId));
  }, [data.automations, scope.type, scopedProjectIds]);

  const scopedForms = useMemo(() => {
    const list = data.forms || data.intakeForms || [];
    if (scope.type === 'all') return list;
    return list.filter((f) => scopedProjectIds.has(f.projectId));
  }, [data.forms, data.intakeForms, scope.type, scopedProjectIds]);

  const scopedKbArticles = useMemo(() => {
    const list = data.kbArticles || [];
    if (scope.type === 'all') return list;
    return list.filter((k) => scopedProjectIds.has(k.projectId));
  }, [data.kbArticles, scope.type, scopedProjectIds]);

  const scopedSprints = useMemo(() => {
    if (scope.type === 'all') return data.sprints;
    return data.sprints.filter((s) => scopedProjectIds.has(s.projectId));
  }, [data.sprints, scope.type, scopedProjectIds]);

  const activeIssue = useMemo(
    () => enrichedIssues.find((i) => i.id === activeIssueId) || null,
    [enrichedIssues, activeIssueId]
  );

  // CRUD Handlers
  const handleUpdateIssue = useCallback(
    async (id: string, patch: Partial<Issue>) => {
      const prevIssues = data.issues;
      setData((curr) => ({
        ...curr,
        issues: curr.issues.map((iss) =>
          iss.id === id ? { ...iss, ...patch, updatedAt: new Date().toISOString() } : iss
        ),
      }));

      try {
        const res = await api.updateIssue(id, patch);
        setData((curr) => ({
          ...curr,
          issues: curr.issues.map((iss) => (iss.id === id ? res.issue : iss)),
          activities: res.activities.length
            ? [...curr.activities, ...res.activities]
            : curr.activities,
          auditLogs: res.auditLog ? [res.auditLog, ...curr.auditLogs] : curr.auditLogs,
        }));
      } catch (err: any) {
        setData((curr) => ({ ...curr, issues: prevIssues }));
        notify(err.message, 'error');
      }
    },
    [data.issues, notify]
  );

  const handleCreateIssue = useCallback(
    async (payload: Partial<Issue>) => {
      try {
        const targetProjectId =
          payload.projectId ||
          (selectedProject && selectedProject.myRole !== 'viewer' ? selectedProject.id : undefined) ||
          editableProjects[0]?.id;

        if (!targetProjectId) {
          notify('Cria ou entra num projeto com permissão de edição primeiro.', 'error');
          return;
        }

        const res = await api.createIssue({
          ...payload,
          title: payload.title || 'Novo Item',
          projectId: targetProjectId,
        });
        setData((curr) => ({
          ...curr,
          issues: [res.issue, ...curr.issues],
          activities: [...curr.activities, res.activity],
          auditLogs: res.auditLog ? [res.auditLog, ...curr.auditLogs] : curr.auditLogs,
          projects: curr.projects.map((p) =>
            p.id === res.issue.projectId ? { ...p, nextNumber: res.nextNumber } : p
          ),
        }));
        notify(`${res.issue.identifier || res.issue.key} criado`, 'success');
      } catch (err: any) {
        notify(err.message, 'error');
      }
    },
    [selectedProject, editableProjects, notify]
  );

  const handleDeleteIssue = useCallback(
    async (id: string) => {
      const prev = data.issues;
      setData((curr) => ({ ...curr, issues: curr.issues.filter((i) => i.id !== id) }));
      setSelectedIds((curr) => curr.filter((x) => x !== id));
      try {
        const res = await api.deleteIssue(id);
        if (res.auditLog) {
          setData((curr) => ({ ...curr, auditLogs: [res.auditLog!, ...curr.auditLogs] }));
        }
        notify('Item eliminado');
      } catch (err: any) {
        setData((curr) => ({ ...curr, issues: prev }));
        notify(err.message, 'error');
      }
    },
    [data.issues, notify]
  );

  const handleDuplicateIssue = useCallback(
    async (source: Issue) => {
      await handleCreateIssue({
        projectId: source.projectId,
        title: `${source.title} (Cópia)`,
        description: source.description,
        status: source.status,
        priority: source.priority,
        type: source.type,
        epicId: source.epicId,
        releaseId: source.releaseId,
        assigneeId: source.assigneeId,
        sprintId: source.sprintId,
        estimate: source.estimate,
        labelIds: source.labelIds,
      });
    },
    [handleCreateIssue]
  );

  const handleBulkUpdate = useCallback(
    async (ids: string[], patch: Partial<Issue>) => {
      if (ids.length === 0) return;
      const prev = data.issues;
      const idSet = new Set(ids);
      setData((curr) => ({
        ...curr,
        issues: curr.issues.map((iss) =>
          idSet.has(iss.id) ? { ...iss, ...patch, updatedAt: new Date().toISOString() } : iss
        ),
      }));
      setSelectedIds([]);

      try {
        const res = await api.bulkIssues({ ids, action: 'update', patch });
        if (res.issues) {
          const updatedMap = new Map(res.issues.map((i) => [i.id, i]));
          setData((curr) => ({
            ...curr,
            issues: curr.issues.map((i) => updatedMap.get(i.id) || i),
            activities: res.activities ? [...curr.activities, ...res.activities] : curr.activities,
            auditLogs: res.auditLogs?.length ? [...res.auditLogs, ...curr.auditLogs] : curr.auditLogs,
          }));
        }
        notify(`${ids.length} itens atualizados`, 'success');
      } catch (err: any) {
        setData((curr) => ({ ...curr, issues: prev }));
        notify(err.message, 'error');
      }
    },
    [data.issues, notify]
  );

  const handleBulkDelete = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const prev = data.issues;
      setData((curr) => ({ ...curr, issues: curr.issues.filter((i) => !idSet.has(i.id)) }));
      setSelectedIds([]);

      try {
        await api.bulkIssues({ ids, action: 'delete' });
        notify(`${ids.length} itens eliminados`);
      } catch (err: any) {
        setData((curr) => ({ ...curr, issues: prev }));
        notify(err.message, 'error');
      }
    },
    [data.issues, notify]
  );

  const handleAddSubtask = useCallback(
    async (issueId: string, title: string) => {
      const target = enrichedIssues.find((i) => i.id === issueId);
      if (!target) return;
      const nextSubtasks = [
        ...target.subtasks,
        { id: `st-${Date.now()}`, title, done: false, completed: false },
      ];
      await handleUpdateIssue(issueId, { subtasks: nextSubtasks });
    },
    [enrichedIssues, handleUpdateIssue]
  );

  const handleToggleSubtask = useCallback(
    async (issueId: string, subtaskId: string) => {
      const target = enrichedIssues.find((i) => i.id === issueId);
      if (!target) return;
      const nextSubtasks = target.subtasks.map((st) =>
        st.id === subtaskId ? { ...st, done: !st.completed, completed: !st.completed } : st
      );
      await handleUpdateIssue(issueId, { subtasks: nextSubtasks });
    },
    [enrichedIssues, handleUpdateIssue]
  );

  const handleDeleteSubtask = useCallback(
    async (issueId: string, subtaskId: string) => {
      const target = enrichedIssues.find((i) => i.id === issueId);
      if (!target) return;
      const nextSubtasks = target.subtasks.filter((st) => st.id !== subtaskId);
      await handleUpdateIssue(issueId, { subtasks: nextSubtasks });
    },
    [enrichedIssues, handleUpdateIssue]
  );

  const handleAddComment = useCallback(
    async (issueId: string, content: string) => {
      try {
        const res = await api.addComment(issueId, content);
        setData((curr) => ({
          ...curr,
          activities: [...curr.activities, res.activity],
          auditLogs: res.auditLog ? [res.auditLog, ...curr.auditLogs] : curr.auditLogs,
        }));
      } catch (err: any) {
        notify(err.message, 'error');
      }
    },
    [notify]
  );

  const handleAddAttachment = useCallback(
    async (
      issueId: string,
      payload: { name: string; url?: string; dataBase64?: string; mimeType?: string }
    ) => {
      try {
        const res = await api.addAttachment(issueId, payload);
        setData((curr) => ({
          ...curr,
          issues: curr.issues.map((i) => (i.id === issueId ? res.issue : i)),
          activities: [...curr.activities, res.activity],
          auditLogs: res.auditLog ? [res.auditLog, ...curr.auditLogs] : curr.auditLogs,
        }));
        notify(`Anexo "${res.attachment.name}" adicionado`, 'success');
      } catch (err: any) {
        notify(err?.message || 'Erro ao adicionar anexo.', 'error');
      }
    },
    [notify]
  );

  const handleRemoveAttachment = useCallback(
    async (issueId: string, attId: string) => {
      try {
        const res = await api.removeAttachment(issueId, attId);
        setData((curr) => ({
          ...curr,
          issues: curr.issues.map((i) => (i.id === issueId ? res.issue : i)),
          activities: [...curr.activities, res.activity],
          auditLogs: res.auditLog ? [res.auditLog, ...curr.auditLogs] : curr.auditLogs,
        }));
        notify('Anexo removido');
      } catch (err: any) {
        notify(err?.message || 'Erro ao remover anexo.', 'error');
      }
    },
    [notify]
  );

  const handleMarkNotificationsRead = useCallback(
    async (opts: { all?: boolean; ids?: string[] }) => {
      try {
        const res = await api.markNotificationsRead(opts);
        setData((curr) => ({ ...curr, notifications: res.notifications }));
      } catch {
        // ignore silent failure
      }
    },
    []
  );

  const handleSelectNotification = useCallback(
    (n: NotificationItem) => {
      if (n.kind === 'invite') {
        setInvitesOpen(true);
        return;
      }
      if (n.issueId) {
        setActiveIssueId(n.issueId);
      } else if (n.projectId) {
        setScope({ type: 'project', projectId: n.projectId, id: n.projectId });
      }
    },
    []
  );

  const handleSaveJqlView = useCallback(
    async (name: string, jql: string, viewMode: ViewMode) => {
      try {
        const res = await api.createSavedView({
          projectId: scope.type === 'project' ? scope.projectId || null : null,
          name,
          jql,
          viewMode,
        });
        setData((curr) => ({
          ...curr,
          savedViews: [...(curr.savedViews || []), res.savedView],
        }));
        notify(`Vista "${res.savedView.name}" guardada na barra lateral`, 'success');
      } catch (err: any) {
        notify(err?.message || 'Erro ao guardar vista.', 'error');
      }
    },
    [scope, notify]
  );

  const handleDeleteSavedView = useCallback(
    async (id: string) => {
      try {
        await api.deleteSavedView(id);
        setData((curr) => ({
          ...curr,
          savedViews: (curr.savedViews || []).filter((sv) => sv.id !== id),
        }));
        notify('Vista guardada removida');
      } catch (err: any) {
        notify(err?.message || 'Erro ao remover vista.', 'error');
      }
    },
    [notify]
  );

  const handleSelectSavedView = useCallback((sv: SavedView) => {
    if (sv.projectId) {
      setScope({ type: 'project', projectId: sv.projectId, id: sv.projectId });
    }
    setView(sv.viewMode || 'board');
    setActivePreset(null);
    setFilters((f) => ({
      ...f,
      jqlMode: true,
      jqlQuery: sv.jql,
    }));
  }, []);

  const handleCreateSprint = useCallback(
    async (payload: {
      projectId: string;
      name: string;
      goal: string;
      startDate: string | null;
      endDate: string | null;
      status: Sprint['status'];
    }) => {
      try {
        const res = await api.createSprint(payload);
        setData((curr) => ({
          ...curr,
          sprints: [...curr.sprints, res.sprint],
          auditLogs: res.auditLog ? [res.auditLog, ...curr.auditLogs] : curr.auditLogs,
        }));
        notify(`Sprint "${res.sprint.name}" criado`, 'success');
      } catch (err: any) {
        notify(err.message, 'error');
      }
    },
    [notify]
  );

  const handleUpdateSprint = useCallback(
    async (id: string, patch: Partial<Sprint> & { moveUnfinishedTo?: string | null }) => {
      try {
        const payload = await api.updateSprint(id, patch);
        applyBootstrap(payload);
        notify('Sprint atualizado', 'success');
      } catch (err: any) {
        notify(err.message, 'error');
      }
    },
    [applyBootstrap, notify]
  );

  const handleSaveGroup = useCallback(
    async (payload: {
      id?: string;
      name: string;
      description: string;
      color: string;
      parentId: string | null;
    }) => {
      if (payload.id) {
        const res = await api.updateGroup(payload.id, payload);
        await refreshData();
        notify(`Grupo "${res.group.name}" atualizado`, 'success');
      } else {
        const res = await api.createGroup(payload);
        setData((curr) => ({ ...curr, groups: [...curr.groups, res.group] }));
        setScope({ type: 'group', groupId: res.group.id, id: res.group.id });
        notify(`Grupo "${res.group.name}" criado`, 'success');
      }
    },
    [refreshData, notify]
  );

  const handleDeleteGroup = useCallback(
    async (id: string) => {
      const payload = await api.deleteGroup(id);
      applyBootstrap(payload);
      if (scope.type === 'group' && (scope.groupId === id || scope.id === id)) {
        setScope({ type: 'all' });
      }
      notify('Grupo eliminado');
    },
    [scope, applyBootstrap, notify]
  );

  const handleSaveProject = useCallback(
    async (payload: {
      id?: string;
      groupId: string | null;
      key: string;
      name: string;
      description: string;
      color: string;
      template: ProjectTemplate;
      managementStyle: ProjectManagementStyle;
      wipInProgress: number;
      wipInReview: number;
      workflowConfig: WorkflowConfig;
    }) => {
      if (payload.id) {
        await api.updateProject(payload.id, payload);
        await refreshData();
        notify('Projeto atualizado', 'success');
      } else {
        const res = await api.createProject(payload);
        await refreshData();
        setScope({ type: 'project', projectId: res.project.id, id: res.project.id });
        notify(`Projeto ${res.project.key} criado`, 'success');
      }
    },
    [refreshData, notify]
  );

  const handleUpdateProjectPatch = useCallback(
    async (id: string, patch: Partial<Project>) => {
      await api.updateProject(id, patch);
      await refreshData();
      notify('Configuração do projeto atualizada', 'success');
    },
    [refreshData, notify]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      const payload = await api.deleteProject(id);
      applyBootstrap(payload);
      if (scope.type === 'project' && (scope.projectId === id || scope.id === id)) {
        setScope({ type: 'all' });
      }
      notify('Projeto eliminado');
    },
    [scope, applyBootstrap, notify]
  );

  const handleApplyPreset = useCallback(
    (preset: 'mine' | 'urgent') => {
      if (!currentUser) return;
      if (activePreset === preset) {
        setActivePreset(null);
        setFilters(DEFAULT_FILTERS);
        return;
      }
      setActivePreset(preset);
      setScope({ type: 'all' });
      if (view === 'triage' || view === 'sprints') setView('list');
      if (preset === 'mine') {
        setFilters({ ...DEFAULT_FILTERS, assigneeId: currentUser.id });
      } else {
        setFilters({ ...DEFAULT_FILTERS, priorities: ['urgent'] });
      }
    },
    [activePreset, currentUser, view]
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    if (!currentUser) return;

    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        if (paletteOpen) setPaletteOpen(false);
        else if (createOpen) setCreateOpen(false);
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (invitesOpen) setInvitesOpen(false);
        else if (teamProject) setTeamProject(null);
        else if (groupModalState.open) setGroupModalState({ open: false, editing: null, defaultParentId: null });
        else if (projectModalState.open) setProjectModalState({ open: false, editing: null, defaultGroupId: null });
        else if (activeIssueId) setActiveIssueId(null);
        else if (selectedIds.length > 0) setSelectedIds([]);
        return;
      }

      if (isEditable || paletteOpen || createOpen || tourOpen) return;

      const now = Date.now();
      if (now - gSequenceRef.current < 800) {
        const k = e.key.toLowerCase();
        const viewMap: Record<string, ViewMode> = {
          t: 'triage',
          b: 'board',
          l: 'list',
          r: 'roadmap',
          c: 'calendar',
          s: 'sprints',
          p: 'reports',
          a: 'operations',
          h: 'history',
        };
        if (viewMap[k]) {
          e.preventDefault();
          setView(viewMap[k]);
          gSequenceRef.current = 0;
          return;
        }
      }

      if (e.key.toLowerCase() === 'g') {
        gSequenceRef.current = now;
        return;
      }

      if (e.key.toLowerCase() === 'c' && canCreateIssue) {
        e.preventDefault();
        setCreateDefaultStatus(view === 'triage' ? 'triage' : 'todo');
        setCreateOpen(true);
        return;
      }

      if (e.key.toLowerCase() === 'q') {
        e.preventDefault();
        setFilters((f) => ({ ...f, jqlMode: !f.jqlMode }));
        return;
      }

      if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleApplyPreset('mine');
        return;
      }

      if (e.key.toLowerCase() === 'u') {
        e.preventDefault();
        handleApplyPreset('urgent');
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (e.key === ',') {
        e.preventDefault();
        setSettingsOpen((v) => !v);
        return;
      }

      if (e.key === '[') {
        e.preventDefault();
        if (isMobile) setMobileSidebarOpen((v) => !v);
        else setSidebarCollapsed((v) => !v);
        return;
      }

      if ((view === 'list' || view === 'board') && filteredIssues.length > 0) {
        if (e.key.toLowerCase() === 'j' || e.key === 'ArrowDown') {
          e.preventDefault();
          const idx = filteredIssues.findIndex((i) => i.id === focusedIssueId);
          const next = filteredIssues[Math.min(filteredIssues.length - 1, idx + 1)];
          if (next) setFocusedIssueId(next.id);
          return;
        }
        if (e.key.toLowerCase() === 'k' || e.key === 'ArrowUp') {
          e.preventDefault();
          const idx = filteredIssues.findIndex((i) => i.id === focusedIssueId);
          const prev = filteredIssues[Math.max(0, idx <= 0 ? 0 : idx - 1)];
          if (prev) setFocusedIssueId(prev.id);
          return;
        }
        if (e.key === 'Enter' && focusedIssueId) {
          e.preventDefault();
          setActiveIssueId(focusedIssueId);
          return;
        }
        if (e.key.toLowerCase() === 'x' && focusedIssueId && view === 'list') {
          e.preventDefault();
          setSelectedIds((curr) =>
            curr.includes(focusedIssueId)
              ? curr.filter((x) => x !== focusedIssueId)
              : [...curr, focusedIssueId]
          );
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentUser,
    paletteOpen,
    createOpen,
    tourOpen,
    shortcutsOpen,
    settingsOpen,
    invitesOpen,
    teamProject,
    groupModalState.open,
    projectModalState.open,
    activeIssueId,
    selectedIds.length,
    canCreateIssue,
    view,
    filteredIssues,
    focusedIssueId,
    isMobile,
    handleApplyPreset,
  ]);

  const showTour = Boolean(currentUser && !currentUser.onboardingCompleted) || tourOpen;

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <GiroGradientDefs />

      <Box
        className={`motion-${preferences.motionLevel}`}
        sx={
          currentUser
            ? { height: '100dvh', width: '100%', overflow: 'hidden' }
            : { minHeight: '100dvh', width: '100%', overflowX: 'clip' }
        }
      >
        {authChecking ? (
          <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
            <CircularProgress color="primary" />
            <Typography variant="body2" color="text.secondary">
              A iniciar Giro...
            </Typography>
          </Box>
        ) : !currentUser ? (
          <AuthScreen
            themeMode={preferences.themeMode}
            paletteId={preferences.themePalette}
            customAccent={preferences.customAccent}
            onChangePalette={(paletteId) =>
              setPreferences((p) => ({
                ...p,
                themePalette: paletteId,
                customAccent: null,
              }))
            }
            onToggleTheme={() =>
              setPreferences((p) => ({
                ...p,
                themeMode: p.themeMode === 'dark' ? 'light' : 'dark',
              }))
            }
            onAuthenticated={(user) => {
              loadWorkspace(user);
              notify(`Bem-vindo(a), ${user.name}!`, 'success');
            }}
          />
        ) : (
          <Box sx={{ height: '100%', width: '100%', display: 'flex', overflow: 'hidden' }}>
            <Sidebar
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
              mobileOpen={mobileSidebarOpen}
              onMobileClose={() => setMobileSidebarOpen(false)}
              view={view}
              onViewChange={(v) => {
                setView(v);
                setMobileSidebarOpen(false);
              }}
              scope={scope}
              onScopeChange={(s) => {
                setScope(s);
                setActivePreset(null);
                setMobileSidebarOpen(false);
              }}
              groups={data.groups}
              projects={enrichedProjects}
              triageCount={triageIssues.length}
              pendingInvitesCount={data.pendingInvitations.length}
              issueCountsByProject={issueCountsByProject}
              issueCountsByGroup={issueCountsByGroup}
              totalIssuesCount={enrichedIssues.length}
              currentUser={currentUser}
              themeMode={preferences.themeMode}
              onToggleTheme={() =>
                handleUpdatePreferences({
                  themeMode: preferences.themeMode === 'dark' ? 'light' : 'dark',
                })
              }
              onOpenCreateIssue={() => {
                setCreateDefaultStatus(view === 'triage' ? 'triage' : 'todo');
                setCreateOpen(true);
              }}
              onOpenCommandPalette={() => setPaletteOpen(true)}
              onOpenShortcuts={() => setShortcutsOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenTour={() => setTourOpen(true)}
              savedViews={data.savedViews || []}
              onSelectSavedView={handleSelectSavedView}
              onDeleteSavedView={handleDeleteSavedView}
              onOpenInvites={() => setInvitesOpen(true)}
              onOpenTeamModal={(p) => setTeamProject(p)}
              onOpenGroupModal={(g, defaultParentId) =>
                setGroupModalState({
                  open: true,
                  editing: g || null,
                  defaultParentId: defaultParentId ?? null,
                })
              }
              onDeleteGroup={(g) => handleDeleteGroup(g.id)}
              onOpenProjectModal={(p, defaultGroupId) =>
                setProjectModalState({
                  open: true,
                  editing: p || null,
                  defaultGroupId: defaultGroupId ?? null,
                })
              }
              onDeleteProject={(p) => handleDeleteProject(p.id)}
              onLogout={handleLogout}
            />

            <Box component="main" sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
              <TopBar
                view={view}
                onViewChange={setView}
                scope={scope}
                groups={data.groups}
                projects={enrichedProjects}
                users={data.users}
                labels={data.labels}
                sprints={scopedSprints}
                filters={filters}
                onFiltersChange={(next) => {
                  setActivePreset(null);
                  setFilters(next);
                }}
                groupBy={groupBy}
                onGroupByChange={setGroupBy}
                swimlaneBy={swimlaneBy}
                onSwimlaneChange={setSwimlaneBy}
                jqlValid={jqlValid}
                jqlError={jqlError}
                visibleCount={filteredIssues.length}
                totalCount={projectScopedIssues.length}
                searchInputRef={searchInputRef}
                activePreset={activePreset}
                onTogglePreset={handleApplyPreset}
                onOpenMobileMenu={() => setMobileSidebarOpen(true)}
                onOpenTeamModal={(p) => setTeamProject(p)}
                onOpenTour={() => setTourOpen(true)}
                onOpenCreateIssue={() => {
                  setCreateDefaultStatus(view === 'triage' ? 'triage' : 'todo');
                  setCreateOpen(true);
                }}
                onOpenCommandPalette={() => setPaletteOpen(true)}
                canCreateIssue={canCreateIssue}
                notifications={data.notifications || []}
                onMarkNotificationsRead={handleMarkNotificationsRead}
                onSelectNotification={handleSelectNotification}
                onSaveJqlView={handleSaveJqlView}
              />

              <Box sx={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                {enrichedProjects.length === 0 ? (
                  <EmptyWorkspaceState
                    userName={currentUser.name}
                    pendingInvitesCount={data.pendingInvitations.length}
                    onCreateProject={() =>
                      setProjectModalState({ open: true, editing: null, defaultGroupId: null })
                    }
                    onCreateGroup={() =>
                      setGroupModalState({ open: true, editing: null, defaultParentId: null })
                    }
                    onOpenTour={() => setTourOpen(true)}
                    onOpenInvites={() => setInvitesOpen(true)}
                  />
                ) : (
                  <Box
                    key={view}
                    className="giro-view-enter"
                    sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}
                  >
                    <Suspense
                      fallback={
                        <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', py: 6 }}>
                          <CircularProgress size={26} />
                        </Box>
                      }
                    >
                      {view === 'board' && (
                        <BoardView
                          issues={filteredIssues}
                          allIssues={enrichedIssues}
                          projects={enrichedProjects}
                          users={data.users}
                          labels={data.labels}
                          releases={scopedReleases}
                          activeProject={selectedProject}
                          activeIssueId={activeIssueId}
                          focusedIssueId={focusedIssueId}
                          showTriageColumn={preferences.showTriageOnBoard}
                          density={preferences.density}
                          swimlaneBy={swimlaneBy}
                          onSelectIssue={(id) => setActiveIssueId(id)}
                          onFocusIssue={(id) => setFocusedIssueId(id)}
                          onMoveIssueStatus={(id, status, order) =>
                            handleUpdateIssue(id, order !== undefined ? { status, order } : { status })
                          }
                          onOpenCreateWithStatus={(status) => {
                            setCreateDefaultStatus(status);
                            setCreateOpen(true);
                          }}
                          onQuickCreateIssue={
                            canCreateIssue
                              ? (title, status) => handleCreateIssue({ title, status })
                              : undefined
                          }
                        />
                      )}

                      {view === 'list' && (
                        <ListView
                          issues={filteredIssues}
                          projects={enrichedProjects}
                          users={data.users}
                          labels={data.labels}
                          sprints={data.sprints}
                          groupBy={groupBy}
                          activeIssueId={activeIssueId}
                          focusedIssueId={focusedIssueId}
                          selectedIds={selectedIds}
                          density={preferences.density}
                          onSelectIssue={(id) => setActiveIssueId(id)}
                          onFocusIssue={(id) => setFocusedIssueId(id)}
                          onToggleSelectId={(id) =>
                            setSelectedIds((curr) =>
                              curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]
                            )
                          }
                          onClearSelection={() => setSelectedIds([])}
                          onUpdateIssue={handleUpdateIssue}
                          onBulkUpdate={handleBulkUpdate}
                          onBulkDelete={handleBulkDelete}
                          onOpenCreate={() => setCreateOpen(true)}
                        />
                      )}

                      {view === 'roadmap' && (
                        <RoadmapView
                          issues={filteredIssues}
                          projects={enrichedProjects}
                          users={data.users}
                          sprints={scopedSprints}
                          releases={scopedReleases}
                          onSelectIssue={(id) => setActiveIssueId(id)}
                          onUpdateIssue={handleUpdateIssue}
                          onOpenCreate={() => setCreateOpen(true)}
                        />
                      )}

                      {view === 'calendar' && (
                        <CalendarView
                          issues={filteredIssues}
                          sprints={scopedSprints}
                          releases={scopedReleases}
                          onSelectIssue={(id) => setActiveIssueId(id)}
                          onOpenCreate={() => setCreateOpen(true)}
                          onScheduleIssue={(issueId, dueDate) => handleUpdateIssue(issueId, { dueDate })}
                        />
                      )}

                      {view === 'triage' && (
                        <TriageView
                          triageIssues={triageIssues}
                          users={data.users}
                          sprints={data.sprints}
                          onUpdateIssue={handleUpdateIssue}
                          onOpenDrawer={(iss) => setActiveIssueId(iss.id)}
                        />
                      )}

                      {view === 'sprints' && (
                        <SprintsView
                          projects={scopedProjects}
                          selectedProjectId={selectedProject?.id || null}
                          sprints={data.sprints}
                          issues={projectScopedIssues}
                          users={data.users}
                          onSelectIssue={(iss) => setActiveIssueId(iss.id)}
                          onUpdateIssue={handleUpdateIssue}
                          onCreateSprint={handleCreateSprint}
                          onUpdateSprint={handleUpdateSprint}
                        />
                      )}

                      {view === 'reports' && (
                        <ReportsView
                          issues={filteredIssues}
                          sprints={scopedSprints}
                          users={data.users}
                          activeProject={selectedProject}
                          onSelectIssue={(id) => setActiveIssueId(id)}
                        />
                      )}

                      {view === 'operations' && (
                        <OperationsView
                          activeProject={selectedProject}
                          projects={enrichedProjects}
                          issues={projectScopedIssues}
                          releases={scopedReleases}
                          automations={scopedAutomations}
                          intakeForms={scopedForms}
                          kbArticles={scopedKbArticles}
                          onSelectIssue={(id) => setActiveIssueId(id)}
                          onUpdateProject={handleUpdateProjectPatch}
                          onApplyJql={(jql) => {
                            setFilters((f) => ({ ...f, jqlMode: true, jqlQuery: jql }));
                            setView('list');
                          }}
                          onRefreshData={refreshData}
                          notify={notify}
                        />
                      )}

                      {view === 'history' && (
                        <HistoryView
                          auditLogs={scopedAuditLogs}
                          projects={enrichedProjects}
                          groups={data.groups}
                          issues={enrichedIssues}
                          scope={scope}
                          onSelectIssue={(iss) => setActiveIssueId(iss.id)}
                          onSelectScope={(s) => {
                            setScope(s);
                            setActivePreset(null);
                          }}
                        />
                      )}
                    </Suspense>
                  </Box>
                )}
              </Box>

              {/* Mobile Bottom Navigation + All Views Drawer */}
              {enrichedProjects.length > 0 && (
                <>
                  <Paper
                    elevation={0}
                    sx={{
                      display: { xs: 'block', md: 'none' },
                      borderTop: `1px solid ${muiTheme.palette.divider}`,
                      bgcolor: alpha(muiTheme.palette.background.paper, 0.92),
                      backdropFilter: 'blur(16px)',
                      pb: 'env(safe-area-inset-bottom)',
                      flexShrink: 0,
                    }}
                  >
                    <BottomNavigation
                      showLabels
                      value={
                        ['board', 'list', 'triage', 'sprints'].includes(view) ? view : 'more'
                      }
                      onChange={(_, v) => {
                        if (v === 'more') {
                          setMobileViewsOpen(true);
                        } else {
                          setView(v as ViewMode);
                        }
                      }}
                      sx={{
                        height: 60,
                        bgcolor: 'transparent',
                        '& .MuiBottomNavigationAction-root': {
                          minWidth: 0,
                          px: 0.5,
                          color: 'text.secondary',
                          '&.Mui-selected': {
                            color: 'primary.main',
                          },
                        },
                        '& .MuiBottomNavigationAction-label': {
                          fontSize: '0.67rem',
                          fontWeight: 700,
                          mt: 0.2,
                        },
                      }}
                    >
                      <BottomNavigationAction value="board" label="Quadro" icon={<ViewKanbanRounded fontSize="small" />} />
                      <BottomNavigationAction value="list" label="Lista" icon={<ViewListRounded fontSize="small" />} />
                      <BottomNavigationAction
                        value="triage"
                        label="Triagem"
                        icon={
                          <Badge badgeContent={triageIssues.length} color="primary" max={99}>
                            <InboxRounded fontSize="small" />
                          </Badge>
                        }
                      />
                      <BottomNavigationAction value="sprints" label="Sprints" icon={<RefreshRounded fontSize="small" />} />
                      <BottomNavigationAction value="more" label="Mais" icon={<MoreHorizRounded fontSize="small" />} />
                    </BottomNavigation>
                  </Paper>

                  <Drawer
                    anchor="bottom"
                    open={mobileViewsOpen}
                    onClose={() => setMobileViewsOpen(false)}
                    sx={{ display: { xs: 'block', md: 'none' } }}
                    slotProps={{
                      paper: {
                        sx: {
                          borderRadius: '20px 20px 0 0',
                          bgcolor: 'background.paper',
                          p: 2,
                          pb: 'calc(20px + env(safe-area-inset-bottom))',
                          borderTop: `1px solid ${muiTheme.palette.divider}`,
                        },
                      },
                    }}
                  >
                    <Box
                      sx={{
                        width: 36,
                        height: 4,
                        borderRadius: 99,
                        bgcolor: alpha(muiTheme.palette.text.primary, 0.2),
                        mx: 'auto',
                        mb: 1.75,
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{
                        display: 'block',
                        fontWeight: 800,
                        letterSpacing: '0.07em',
                        textTransform: 'uppercase',
                        color: 'text.secondary',
                        mb: 1.25,
                      }}
                    >
                      Todas as Vistas
                    </Typography>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: 1,
                      }}
                    >
                      {[
                        { id: 'board' as ViewMode, label: 'Quadro', icon: <ViewKanbanRounded fontSize="small" /> },
                        { id: 'list' as ViewMode, label: 'Lista', icon: <ViewListRounded fontSize="small" /> },
                        { id: 'triage' as ViewMode, label: 'Triagem', icon: <InboxRounded fontSize="small" /> },
                        { id: 'sprints' as ViewMode, label: 'Sprints', icon: <RefreshRounded fontSize="small" /> },
                        { id: 'roadmap' as ViewMode, label: 'Cronograma', icon: <TimelineRounded fontSize="small" /> },
                        { id: 'calendar' as ViewMode, label: 'Calendário', icon: <CalendarMonthRounded fontSize="small" /> },
                        { id: 'reports' as ViewMode, label: 'Relatórios', icon: <InsightsRounded fontSize="small" /> },
                        { id: 'operations' as ViewMode, label: 'Operações', icon: <BoltRounded fontSize="small" /> },
                        { id: 'history' as ViewMode, label: 'Histórico', icon: <HistoryRounded fontSize="small" /> },
                      ].map((item) => {
                        const active = view === item.id;
                        return (
                          <Box
                            key={item.id}
                            component="button"
                            type="button"
                            onClick={() => {
                              setView(item.id);
                              setMobileViewsOpen(false);
                            }}
                            sx={{
                              p: 1.25,
                              minHeight: 68,
                              borderRadius: 2.5,
                              cursor: 'pointer',
                              fontFamily: 'inherit',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 0.6,
                              border: `1px solid ${
                                active ? muiTheme.palette.primary.main : muiTheme.palette.divider
                              }`,
                              bgcolor: active ? alpha(muiTheme.palette.primary.main, 0.14) : 'transparent',
                              color: active ? 'primary.main' : 'text.primary',
                              transition: 'transform 140ms var(--giro-ease-out), background-color 140ms ease',
                              '&:active': { transform: 'scale(0.96)' },
                              '&:focus-visible': {
                                outline: `2px solid ${muiTheme.palette.primary.main}`,
                                outlineOffset: 2,
                              },
                            }}
                          >
                            {item.icon}
                            <Typography sx={{ fontSize: '0.73rem', fontWeight: 700 }} noWrap>
                              {item.label}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Box>
                  </Drawer>
                </>
              )}
            </Box>

            <Suspense fallback={null}>
              <IssueDrawer
                issue={activeIssue}
                allIssues={enrichedIssues}
                projects={enrichedProjects}
                users={data.users}
                labels={data.labels}
                sprints={data.sprints}
                releases={data.releases || []}
                onClose={() => setActiveIssueId(null)}
                onUpdate={handleUpdateIssue}
                onDelete={handleDeleteIssue}
                onDuplicate={handleDuplicateIssue}
                onAddSubtask={handleAddSubtask}
                onToggleSubtask={handleToggleSubtask}
                onDeleteSubtask={handleDeleteSubtask}
                onAddComment={handleAddComment}
                onAddAttachment={handleAddAttachment}
                onRemoveAttachment={handleRemoveAttachment}
                notify={(msg, tone = 'info') => notify(msg, tone)}
              />

              <CreateIssueModal
                open={createOpen}
                onClose={() => setCreateOpen(false)}
                projects={editableProjects}
                defaultProjectId={
                  selectedProject && selectedProject.myRole !== 'viewer'
                    ? selectedProject.id
                    : editableProjects[0]?.id
                }
                users={data.users}
                labels={data.labels}
                sprints={data.sprints}
                releases={data.releases || []}
                epics={enrichedIssues.filter((i) => i.type === 'epic')}
                defaultStatus={createDefaultStatus}
                onCreate={handleCreateIssue}
              />

              <CommandPalette
                open={paletteOpen}
                onClose={() => setPaletteOpen(false)}
                issues={enrichedIssues}
                groups={data.groups}
                projects={enrichedProjects}
                themeMode={preferences.themeMode}
                onToggleThemeMode={() =>
                  handleUpdatePreferences({
                    themeMode: preferences.themeMode === 'dark' ? 'light' : 'dark',
                  })
                }
                onChangeView={setView}
                onSelectScope={setScope}
                onSelectIssue={(iss) => setActiveIssueId(iss.id)}
                onOpenCreate={() => canCreateIssue && setCreateOpen(true)}
                onOpenShortcuts={() => setShortcutsOpen(true)}
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenTour={() => setTourOpen(true)}
              />
            </Suspense>

            <OnboardingTour
              open={showTour}
              userName={currentUser.name}
              onFinish={async (action) => {
                try {
                  if (!currentUser.onboardingCompleted) {
                    const payload = await api.completeOnboarding(false);
                    applyBootstrap(payload);
                  }
                } catch (err) {
                  notify(
                    err instanceof Error ? err.message : 'Erro ao concluir o tour inicial',
                    'error'
                  );
                }
                setTourOpen(false);
                if (action === 'create_project') {
                  setProjectModalState({ open: true, editing: null, defaultGroupId: null });
                } else if (action === 'create_group') {
                  setGroupModalState({ open: true, editing: null, defaultParentId: null });
                }
              }}
            />

            <Suspense fallback={null}>
              <TeamModal
              open={Boolean(teamProject)}
              onClose={() => setTeamProject(null)}
              project={
                teamProject
                  ? enrichedProjects.find((p) => p.id === teamProject.id) || teamProject
                  : null
              }
              members={data.members}
              sentInvitations={data.sentInvitations}
              currentUser={currentUser}
              onInvite={async (projectId, payload) => {
                const fresh = await api.inviteToProject(projectId, payload);
                applyBootstrap(fresh);
                notify(`Convite enviado para ${payload.email}`, 'success');
              }}
              onUpdateMember={async (projectId, memberId, patch) => {
                const fresh = await api.updateMember(projectId, memberId, patch);
                applyBootstrap(fresh);
                notify('Permissões atualizadas', 'success');
              }}
              onRemoveMember={async (projectId, memberId) => {
                const fresh = await api.removeMember(projectId, memberId);
                applyBootstrap(fresh);
                notify('Membro removido do projeto');
              }}
              onRevokeInvitation={async (invId) => {
                const fresh = await api.revokeInvitation(invId);
                applyBootstrap(fresh);
                notify('Convite revogado');
              }}
            />

            <InvitationsInboxModal
              open={invitesOpen}
              onClose={() => setInvitesOpen(false)}
              pendingInvitations={data.pendingInvitations}
              onAccept={async (id) => {
                const fresh = await api.acceptInvitation(id);
                applyBootstrap(fresh);
                notify('Convite aceite! Projeto adicionado.', 'success');
              }}
              onDecline={async (id) => {
                const fresh = await api.declineInvitation(id);
                applyBootstrap(fresh);
                notify('Convite recusado');
              }}
              onAcceptToken={async (token) => {
                const fresh = await api.acceptInviteToken(token);
                applyBootstrap(fresh);
                notify('Entraste no projeto com sucesso!', 'success');
              }}
            />

            <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

            <GroupModal
              open={groupModalState.open}
              editingGroup={groupModalState.editing}
              defaultParentId={groupModalState.defaultParentId}
              groups={data.groups}
              onClose={() =>
                setGroupModalState({ open: false, editing: null, defaultParentId: null })
              }
              onSave={handleSaveGroup}
              onDelete={handleDeleteGroup}
            />

            <ProjectModal
              open={projectModalState.open}
              editingProject={projectModalState.editing}
              defaultGroupId={projectModalState.defaultGroupId}
              groups={data.groups}
              onClose={() =>
                setProjectModalState({ open: false, editing: null, defaultGroupId: null })
              }
              onSave={handleSaveProject}
              onDelete={handleDeleteProject}
            />

            <SettingsModal
              open={settingsOpen}
              onClose={() => setSettingsOpen(false)}
              currentUser={currentUser}
              preferences={preferences}
              onUpdatePreferences={handleUpdatePreferences}
              onUpdateProfile={handleUpdateProfile}
              snapshot={data}
              onLoadSample={async () => {
                const payload = await api.loadStarterSample();
                applyBootstrap(payload);
                notify('Projeto de exemplo adicionado!', 'success');
              }}
              onOpenTour={() => setTourOpen(true)}
              onNotify={notify}
            />
            </Suspense>
          </Box>
        )}

        <Snackbar
          open={Boolean(toast)}
          autoHideDuration={2800}
          onClose={() => setToast(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          {toast ? (
            <Alert
              onClose={() => setToast(null)}
              severity={toast.tone}
              variant="filled"
              sx={{ borderRadius: 2.5, fontWeight: 600 }}
            >
              {toast.msg}
            </Alert>
          ) : undefined}
        </Snackbar>
      </Box>
    </ThemeProvider>
  );
}
