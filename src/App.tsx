import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  CircularProgress,
  CssBaseline,
  Paper,
  Snackbar,
  ThemeProvider,
  Typography,
  useMediaQuery,
} from '@mui/material';
import {
  HistoryRounded,
  InboxRounded,
  RefreshRounded,
  ViewKanbanRounded,
  ViewListRounded,
} from '@mui/icons-material';
import { api } from './api';
import type {
  BootstrapPayload,
  FilterState,
  GroupByMode,
  Issue,
  IssueStatus,
  Label,
  Project,
  ProjectGroup,
  ScopeSelection,
  Sprint,
  User,
  UserPreferences,
  ViewMode,
} from './types';
import { buildGiroTheme } from './theme';
import { GiroGradientDefs } from './components/Icons';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { BoardView } from './components/BoardView';
import { ListView } from './components/ListView';
import { TriageView } from './components/TriageView';
import { SprintsView } from './components/SprintsView';
import { HistoryView } from './components/HistoryView';
import { IssueDrawer } from './components/IssueDrawer';
import { CreateIssueModal } from './components/CreateIssueModal';
import { CommandPalette } from './components/CommandPalette';
import { GroupModal, ProjectModal, SettingsModal, ShortcutsModal } from './components/Modals';
import { EmptyWorkspaceState, OnboardingTour } from './components/OnboardingTour';
import { InvitationsInboxModal, TeamModal } from './components/TeamModal';

const DEFAULT_PREFERENCES: UserPreferences = {
  themePalette: 'azure',
  themeMode: 'dark',
  density: 'comfortable',
  motionLevel: 'dynamic',
  defaultView: 'board',
  showTriageOnBoard: true,
  confirmDelete: true,
};

const DEFAULT_FILTERS: FilterState = {
  search: '',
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
    activities: [],
    auditLogs: [],
    pendingInvitations: [],
    sentInvitations: [],
  });
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' | 'info' } | null>(null);

  const [view, setView] = useState<ViewMode>('board');
  const [scope, setScope] = useState<ScopeSelection>({ type: 'all' });
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [activePreset, setActivePreset] = useState<'mine' | 'urgent' | null>(null);
  const [groupBy, setGroupBy] = useState<GroupByMode>('status');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);
  const [focusedIssueId, setFocusedIssueId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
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

  // Collaborative background sync (shared progress across project members)
  useEffect(() => {
    if (!currentUser) return;
    const sync = () => {
      api
        .bootstrap()
        .then((payload) => setData(payload))
        .catch(() => {});
    };
    const timer = setInterval(sync, 8000);
    window.addEventListener('focus', sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', sync);
    };
  }, [currentUser]);

  const muiTheme = useMemo(
    () =>
      buildGiroTheme(
        preferences.themePalette,
        preferences.themeMode,
        preferences.motionLevel
      ),
    [preferences.themePalette, preferences.themeMode, preferences.motionLevel]
  );

  const isMobile = useMediaQuery(muiTheme.breakpoints.down('md'));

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

  const handleUpdateProfile = useCallback(
    async (name: string, role: string) => {
      const res = await api.updatePreferences({ name, role });
      setCurrentUser(res.user);
      setData((curr) => ({
        ...curr,
        users: curr.users.map((u) => (u.id === res.user.id ? res.user : u)),
      }));
    },
    []
  );

  const handleLogout = useCallback(async () => {
    await api.logout();
    setCurrentUser(null);
    setActiveIssueId(null);
    setSelectedIds([]);
    setScope({ type: 'all' });
    setTourOpen(false);
  }, []);

  const scopedProjects = useMemo(() => {
    if (scope.type === 'all') return data.projects;
    if (scope.type === 'project') return data.projects.filter((p) => p.id === scope.id);
    const groupIds = collectDescendantGroupIds(data.groups, scope.id);
    return data.projects.filter((p) => p.groupId && groupIds.has(p.groupId));
  }, [data.projects, data.groups, scope]);

  const scopedProjectIds = useMemo(
    () => new Set(scopedProjects.map((p) => p.id)),
    [scopedProjects]
  );

  const selectedProject = useMemo(
    () => (scope.type === 'project' ? data.projects.find((p) => p.id === scope.id) : undefined),
    [data.projects, scope]
  );

  const activeProjectForTeam = selectedProject || scopedProjects[0] || data.projects[0];
  const activeProjectTeamCount = activeProjectForTeam
    ? data.members.filter((m) => m.projectId === activeProjectForTeam.id).length
    : 0;

  const editableProjects = useMemo(
    () => data.projects.filter((p) => p.myRole && p.myRole !== 'viewer'),
    [data.projects]
  );

  const canCreateIssue = editableProjects.length > 0 && (!selectedProject || selectedProject.myRole !== 'viewer');
  const isReadOnlyViewer = Boolean(selectedProject && selectedProject.myRole === 'viewer');

  const projectScopedIssues = useMemo(() => {
    if (scope.type === 'all') return data.issues;
    return data.issues.filter((i) => scopedProjectIds.has(i.projectId));
  }, [data.issues, scope.type, scopedProjectIds]);

  const activeSprintIds = useMemo(
    () => new Set(data.sprints.filter((s) => s.status === 'active').map((s) => s.id)),
    [data.sprints]
  );

  const filteredIssues = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return projectScopedIssues.filter((issue) => {
      if (q && !issue.key.toLowerCase().includes(q) && !issue.title.toLowerCase().includes(q)) {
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
      if (filters.labelId !== 'all' && !issue.labels.includes(filters.labelId)) {
        return false;
      }
      if (filters.sprintFilter === 'backlog' && issue.sprintId !== null) {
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
        filters.sprintFilter !== 'active' &&
        issue.sprintId !== filters.sprintFilter
      ) {
        return false;
      }
      return true;
    });
  }, [projectScopedIssues, filters, activeSprintIds]);

  const triageIssues = useMemo(
    () => projectScopedIssues.filter((i) => i.status === 'triage'),
    [projectScopedIssues]
  );

  const urgentCount = useMemo(
    () =>
      data.issues.filter(
        (i) => i.priority === 'urgent' && i.status !== 'done' && i.status !== 'canceled'
      ).length,
    [data.issues]
  );

  const myCount = useMemo(
    () =>
      currentUser
        ? data.issues.filter(
            (i) =>
              i.assigneeId === currentUser.id && i.status !== 'done' && i.status !== 'canceled'
          ).length
        : 0,
    [data.issues, currentUser]
  );

  const scopedAuditLogs = useMemo(() => {
    if (scope.type === 'all') return data.auditLogs;
    return data.auditLogs.filter((l) => scopedProjectIds.has(l.projectId));
  }, [data.auditLogs, scope.type, scopedProjectIds]);

  const activeIssue = useMemo(
    () => data.issues.find((i) => i.id === activeIssueId) || null,
    [data.issues, activeIssueId]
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
    async (payload: Partial<Issue> & { title: string }) => {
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
        notify(`${res.issue.key} criada`, 'success');
      } catch (err: any) {
        notify(err.message, 'error');
      }
    },
    [selectedProject, editableProjects, notify]
  );

  const handleQuickCreateBoard = useCallback(
    async (title: string, status: IssueStatus) => {
      const targetProjectId =
        (selectedProject && selectedProject.myRole !== 'viewer' ? selectedProject.id : undefined) ||
        editableProjects[0]?.id;
      if (!targetProjectId) {
        notify('Sem permissão de edição para criar tarefas.', 'error');
        return;
      }
      const activeSp = data.sprints.find(
        (s) => s.projectId === targetProjectId && s.status === 'active'
      );
      await handleCreateIssue({
        projectId: targetProjectId,
        title,
        status,
        sprintId: status === 'triage' ? null : activeSp?.id || null,
      });
    },
    [selectedProject, editableProjects, data.sprints, handleCreateIssue, notify]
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
        notify('Tarefa eliminada');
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
        assigneeId: source.assigneeId,
        sprintId: source.sprintId,
        estimate: source.estimate,
        labels: source.labels,
      });
    },
    [handleCreateIssue]
  );

  const handleBulkUpdate = useCallback(
    async (patch: Partial<Issue>) => {
      if (selectedIds.length === 0) return;
      const ids = [...selectedIds];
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
        notify(`${ids.length} tarefas atualizadas`, 'success');
      } catch (err: any) {
        setData((curr) => ({ ...curr, issues: prev }));
        notify(err.message, 'error');
      }
    },
    [selectedIds, data.issues, notify]
  );

  const handleBulkDelete = useCallback(async () => {
    if (selectedIds.length === 0) return;
    const ids = [...selectedIds];
    const idSet = new Set(ids);
    const prev = data.issues;
    setData((curr) => ({ ...curr, issues: curr.issues.filter((i) => !idSet.has(i.id)) }));
    setSelectedIds([]);

    try {
      await api.bulkIssues({ ids, action: 'delete' });
      notify(`${ids.length} tarefas eliminadas`);
    } catch (err: any) {
      setData((curr) => ({ ...curr, issues: prev }));
      notify(err.message, 'error');
    }
  }, [selectedIds, data.issues, notify]);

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

  const handleCreateLabel = useCallback(async (name: string, color: string): Promise<Label> => {
    const res = await api.createLabel(name, color);
    setData((curr) => ({ ...curr, labels: [...curr.labels, res.label] }));
    return res.label;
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
        notify(`Ciclo "${res.sprint.name}" criado`, 'success');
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
        notify('Ciclo atualizado', 'success');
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
        const fresh = await api.bootstrap();
        applyBootstrap(fresh);
        notify(`Grupo "${res.group.name}" atualizado`, 'success');
      } else {
        const res = await api.createGroup(payload);
        setData((curr) => ({ ...curr, groups: [...curr.groups, res.group] }));
        setScope({ type: 'group', id: res.group.id });
        notify(`Grupo "${res.group.name}" criado`, 'success');
      }
    },
    [notify]
  );

  const handleDeleteGroup = useCallback(
    async (id: string) => {
      const payload = await api.deleteGroup(id);
      applyBootstrap(payload);
      if (scope.type === 'group' && scope.id === id) setScope({ type: 'all' });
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
      wipInProgress: number;
      wipInReview: number;
    }) => {
      if (payload.id) {
        await api.updateProject(payload.id, payload);
        const fresh = await api.bootstrap();
        applyBootstrap(fresh);
        notify(`Projeto atualizado`, 'success');
      } else {
        const res = await api.createProject(payload);
        const fresh = await api.bootstrap();
        applyBootstrap(fresh);
        setScope({ type: 'project', id: res.project.id });
        notify(`Projeto ${res.project.key} criado`, 'success');
      }
    },
    [applyBootstrap, notify]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      const payload = await api.deleteProject(id);
      applyBootstrap(payload);
      if (scope.type === 'project' && scope.id === id) setScope({ type: 'all' });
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
        if (k === 't') {
          e.preventDefault();
          setView('triage');
          gSequenceRef.current = 0;
          return;
        }
        if (k === 'b') {
          e.preventDefault();
          setView('board');
          gSequenceRef.current = 0;
          return;
        }
        if (k === 'l') {
          e.preventDefault();
          setView('list');
          gSequenceRef.current = 0;
          return;
        }
        if (k === 's') {
          e.preventDefault();
          setView('sprints');
          gSequenceRef.current = 0;
          return;
        }
        if (k === 'h') {
          e.preventDefault();
          setView('history');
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
        setCreateOpen(true);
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
  ]);

  const showTour = Boolean(currentUser && !currentUser.onboardingCompleted) || tourOpen;

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <GiroGradientDefs mode={preferences.themeMode} />

      <Box className={`motion-${preferences.motionLevel}`} sx={{ height: '100vh', width: '100vw', overflow: 'hidden' }}>
        {authChecking ? (
          <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
            <CircularProgress color="primary" />
            <Typography variant="body2" color="text.secondary">
              A iniciar Giro...
            </Typography>
          </Box>
        ) : !currentUser ? (
          <AuthScreen
            onAuthenticated={(user) => {
              loadWorkspace(user);
              notify(`Bem-vindo(a), ${user.name}!`, 'success');
            }}
          />
        ) : (
          <Box sx={{ height: '100%', width: '100%', display: 'flex', overflow: 'hidden' }}>
            <Sidebar
              groups={data.groups}
              projects={data.projects}
              scope={scope}
              onSelectScope={(s) => {
                setScope(s);
                setActivePreset(null);
                setMobileSidebarOpen(false);
              }}
              view={view}
              onChangeView={(v) => {
                setView(v);
                setMobileSidebarOpen(false);
              }}
              triageCount={triageIssues.length}
              urgentCount={urgentCount}
              myCount={myCount}
              pendingInvitesCount={data.pendingInvitations.length}
              onApplyPreset={(p) => {
                handleApplyPreset(p);
                setMobileSidebarOpen(false);
              }}
              activePreset={activePreset}
              currentUser={currentUser}
              paletteId={preferences.themePalette}
              themeMode={preferences.themeMode}
              onToggleThemeMode={() =>
                handleUpdatePreferences({
                  themeMode: preferences.themeMode === 'dark' ? 'light' : 'dark',
                })
              }
              onOpenCommandPalette={() => {
                setMobileSidebarOpen(false);
                setPaletteOpen(true);
              }}
              onOpenNewGroup={(parentId) => {
                setMobileSidebarOpen(false);
                setGroupModalState({ open: true, editing: null, defaultParentId: parentId });
              }}
              onEditGroup={(g) => {
                setMobileSidebarOpen(false);
                setGroupModalState({ open: true, editing: g, defaultParentId: g.parentId });
              }}
              onOpenNewProject={(groupId) => {
                setMobileSidebarOpen(false);
                setProjectModalState({ open: true, editing: null, defaultGroupId: groupId });
              }}
              onEditProject={(p) => {
                setMobileSidebarOpen(false);
                setProjectModalState({ open: true, editing: p, defaultGroupId: p.groupId });
              }}
              onOpenTeam={(p) => {
                setMobileSidebarOpen(false);
                setTeamProject(p);
              }}
              onOpenInvites={() => {
                setMobileSidebarOpen(false);
                setInvitesOpen(true);
              }}
              onOpenShortcuts={() => {
                setMobileSidebarOpen(false);
                setShortcutsOpen(true);
              }}
              onOpenSettings={() => {
                setMobileSidebarOpen(false);
                setSettingsOpen(true);
              }}
              onLogout={handleLogout}
              collapsed={sidebarCollapsed}
              isMobile={isMobile}
              mobileOpen={mobileSidebarOpen}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />

            <Box component="main" sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
              <TopBar
                view={view}
                scope={scope}
                groups={data.groups}
                selectedProject={selectedProject}
                activeProjectForTeam={activeProjectForTeam}
                teamCount={activeProjectTeamCount}
                pendingInvitesCount={data.pendingInvitations.length}
                canCreateIssue={canCreateIssue}
                isReadOnlyViewer={isReadOnlyViewer}
                filteredCount={filteredIssues.length}
                totalCount={projectScopedIssues.length}
                filters={filters}
                onChangeFilters={(next) => {
                  setActivePreset(null);
                  setFilters(next);
                }}
                onResetFilters={() => {
                  setActivePreset(null);
                  setFilters(DEFAULT_FILTERS);
                }}
                users={data.users}
                labels={data.labels}
                sprints={data.sprints.filter((s) => scopedProjectIds.has(s.projectId))}
                density={preferences.density}
                onToggleDensity={() =>
                  handleUpdatePreferences({
                    density: preferences.density === 'comfortable' ? 'compact' : 'comfortable',
                  })
                }
                groupBy={groupBy}
                onChangeGroupBy={setGroupBy}
                onOpenCreate={() => setCreateOpen(true)}
                onOpenTeam={(p) => setTeamProject(p)}
                onOpenInvites={() => setInvitesOpen(true)}
                onToggleSidebar={() => {
                  if (isMobile) setMobileSidebarOpen((v) => !v);
                  else setSidebarCollapsed((v) => !v);
                }}
                searchInputRef={searchInputRef}
              />

              {data.projects.length === 0 ? (
                <EmptyWorkspaceState
                  pendingInvitations={data.pendingInvitations}
                  onCreateProject={() =>
                    setProjectModalState({ open: true, editing: null, defaultGroupId: null })
                  }
                  onCreateGroup={() =>
                    setGroupModalState({ open: true, editing: null, defaultParentId: null })
                  }
                  onLoadSample={async () => {
                    const payload = await api.loadStarterSample();
                    applyBootstrap(payload);
                    notify('Projeto de exemplo carregado!', 'success');
                  }}
                  onOpenInvites={() => setInvitesOpen(true)}
                  onAcceptInvite={async (id) => {
                    const payload = await api.acceptInvitation(id);
                    applyBootstrap(payload);
                    notify('Convite aceite! Já fazes parte do projeto.', 'success');
                  }}
                  onOpenTour={() => setTourOpen(true)}
                />
              ) : (
                <>
                  {view === 'board' && (
                    <BoardView
                      issues={filteredIssues}
                      allIssues={data.issues}
                      users={data.users}
                      labels={data.labels}
                      selectedProject={selectedProject}
                      showTriageColumn={preferences.showTriageOnBoard}
                      density={preferences.density}
                      activeIssueId={activeIssueId}
                      focusedIssueId={focusedIssueId}
                      onSelectIssue={(iss) => {
                        setFocusedIssueId(iss.id);
                        setActiveIssueId(iss.id);
                      }}
                      onMoveIssue={(id, status) => handleUpdateIssue(id, { status })}
                      onQuickCreate={handleQuickCreateBoard}
                    />
                  )}

                  {view === 'list' && (
                    <ListView
                      issues={filteredIssues}
                      allIssues={data.issues}
                      users={data.users}
                      labels={data.labels}
                      sprints={data.sprints}
                      density={preferences.density}
                      groupBy={groupBy}
                      activeIssueId={activeIssueId}
                      focusedIssueId={focusedIssueId}
                      selectedIds={selectedIds}
                      onToggleSelect={(id) =>
                        setSelectedIds((curr) =>
                          curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]
                        )
                      }
                      onClearSelection={() => setSelectedIds([])}
                      onSelectIssue={(iss) => {
                        setFocusedIssueId(iss.id);
                        setActiveIssueId(iss.id);
                      }}
                      onUpdateIssue={handleUpdateIssue}
                      onBulkUpdate={handleBulkUpdate}
                      onBulkDelete={handleBulkDelete}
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

                  {view === 'history' && (
                    <HistoryView
                      auditLogs={scopedAuditLogs}
                      projects={data.projects}
                      groups={data.groups}
                      issues={data.issues}
                      scope={scope}
                      onSelectIssue={(iss) => setActiveIssueId(iss.id)}
                      onSelectScope={(s) => {
                        setScope(s);
                        setActivePreset(null);
                      }}
                    />
                  )}
                </>
              )}

              {/* Mobile Bottom Navigation */}
              {data.projects.length > 0 && (
                <Paper
                  elevation={8}
                  sx={{
                    display: { xs: 'block', sm: 'none' },
                    borderTop: 1,
                    borderColor: 'divider',
                    flexShrink: 0,
                  }}
                >
                  <BottomNavigation
                    showLabels
                    value={view}
                    onChange={(_, v) => setView(v as ViewMode)}
                    sx={{ height: 58, bgcolor: 'background.paper' }}
                  >
                    <BottomNavigationAction
                      value="triage"
                      label="Triagem"
                      icon={
                        <Badge badgeContent={triageIssues.length} color="primary" max={99}>
                          <InboxRounded fontSize="small" />
                        </Badge>
                      }
                    />
                    <BottomNavigationAction value="board" label="Quadro" icon={<ViewKanbanRounded fontSize="small" />} />
                    <BottomNavigationAction value="list" label="Lista" icon={<ViewListRounded fontSize="small" />} />
                    <BottomNavigationAction value="sprints" label="Ciclos" icon={<RefreshRounded fontSize="small" />} />
                    <BottomNavigationAction value="history" label="Histórico" icon={<HistoryRounded fontSize="small" />} />
                  </BottomNavigation>
                </Paper>
              )}
            </Box>

            <IssueDrawer
              issue={activeIssue}
              allIssues={data.issues}
              projects={data.projects}
              users={data.users}
              labels={data.labels}
              sprints={data.sprints}
              activities={data.activities}
              currentUser={currentUser}
              confirmDelete={preferences.confirmDelete}
              onClose={() => setActiveIssueId(null)}
              onUpdateIssue={handleUpdateIssue}
              onDeleteIssue={handleDeleteIssue}
              onDuplicateIssue={handleDuplicateIssue}
              onAddComment={handleAddComment}
              onCreateLabel={handleCreateLabel}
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
              defaultStatus={view === 'triage' ? 'triage' : 'todo'}
              onCreate={handleCreateIssue}
            />

            <CommandPalette
              open={paletteOpen}
              onClose={() => setPaletteOpen(false)}
              issues={data.issues}
              groups={data.groups}
              projects={data.projects}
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
            />

            <OnboardingTour
              open={showTour}
              onComplete={async (loadSample) => {
                const payload = await api.completeOnboarding(loadSample);
                applyBootstrap(payload);
                setTourOpen(false);
                if (loadSample) {
                  notify('Projeto de exemplo carregado!', 'success');
                } else {
                  notify('Espaço pronto! Começa do zero ao teu ritmo.', 'success');
                }
              }}
            />

            <TeamModal
              open={Boolean(teamProject)}
              onClose={() => setTeamProject(null)}
              project={
                teamProject
                  ? data.projects.find((p) => p.id === teamProject.id) || teamProject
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
