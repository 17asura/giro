import { useState } from 'react';
import {
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AddRounded,
  BoltRounded,
  BookmarkRounded,
  CalendarMonthRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  CloseRounded,
  CreateNewFolderRounded,
  DarkModeRounded,
  DeleteOutlineRounded,
  EditRounded,
  ExpandMoreRounded,
  FolderRounded,
  GroupAddRounded,
  HistoryRounded,
  InboxRounded,
  InsightsRounded,
  KeyboardRounded,
  LayersRounded,
  LightModeRounded,
  LogoutRounded,
  MailOutlineRounded,
  MoreHorizRounded,
  RefreshRounded,
  SearchRounded,
  SettingsRounded,
  TimelineRounded,
  ViewKanbanRounded,
  ViewListRounded,
} from '@mui/icons-material';
import type { Project, ProjectGroup, SavedView, ScopeSelection, User, ViewMode } from '../types';
import { GiroLogo } from './Icons';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
  scope: ScopeSelection;
  onScopeChange: (s: ScopeSelection) => void;
  groups: ProjectGroup[];
  projects: Project[];
  triageCount: number;
  pendingInvitesCount: number;
  issueCountsByProject: Record<string, number>;
  issueCountsByGroup: Record<string, number>;
  totalIssuesCount: number;
  currentUser: User;
  themeMode: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenCreateIssue: () => void;
  onOpenCommandPalette: () => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
  onOpenTour?: () => void;
  savedViews?: SavedView[];
  onSelectSavedView?: (sv: SavedView) => void;
  onDeleteSavedView?: (id: string) => void;
  onOpenInvites: () => void;
  onOpenTeamModal: (project: Project) => void;
  onOpenGroupModal: (group?: ProjectGroup | null, defaultParentId?: string | null) => void;
  onDeleteGroup: (group: ProjectGroup) => void;
  onOpenProjectModal: (project?: Project | null, defaultGroupId?: string | null) => void;
  onDeleteProject: (project: Project) => void;
  onLogout: () => void;
}

export function Sidebar({
  collapsed: collapsedProp,
  onToggleCollapse,
  mobileOpen = false,
  onMobileClose,
  view,
  onViewChange,
  scope,
  onScopeChange,
  groups,
  projects,
  triageCount,
  pendingInvitesCount,
  issueCountsByProject,
  issueCountsByGroup,
  totalIssuesCount,
  currentUser,
  themeMode,
  onToggleTheme,
  onOpenCreateIssue,
  onOpenCommandPalette,
  onOpenShortcuts,
  onOpenSettings,
  onOpenTour: _onOpenTour,
  savedViews = [],
  onSelectSavedView,
  onDeleteSavedView,
  onOpenInvites,
  onOpenTeamModal,
  onOpenGroupModal,
  onDeleteGroup,
  onOpenProjectModal,
  onDeleteProject,
  onLogout,
}: SidebarProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const collapsed = isMobile ? false : collapsedProp;
  const width = collapsed ? 70 : 268;

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [groupMenu, setGroupMenu] = useState<{ el: HTMLElement; group: ProjectGroup } | null>(null);
  const [projectMenu, setProjectMenu] = useState<{ el: HTMLElement; project: Project } | null>(null);

  const isGroupExpanded = (groupId: string) => expandedGroups[groupId] ?? true;
  const toggleGroupExpand = (groupId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !isGroupExpanded(groupId) }));
  };

  const navItems: {
    id: ViewMode;
    label: string;
    shortcut: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: 'triage',
      label: 'Triagem',
      shortcut: 'G T',
      icon: <InboxRounded fontSize="small" />,
      badge: triageCount,
    },
    {
      id: 'board',
      label: 'Quadro Kanban',
      shortcut: 'G B',
      icon: <ViewKanbanRounded fontSize="small" />,
    },
    {
      id: 'list',
      label: 'Lista',
      shortcut: 'G L',
      icon: <ViewListRounded fontSize="small" />,
    },
    {
      id: 'sprints',
      label: 'Sprints & Ciclos',
      shortcut: 'G S',
      icon: <RefreshRounded fontSize="small" />,
    },
    {
      id: 'roadmap',
      label: 'Cronograma',
      shortcut: 'G R',
      icon: <TimelineRounded fontSize="small" />,
    },
    {
      id: 'calendar',
      label: 'Calendário',
      shortcut: 'G C',
      icon: <CalendarMonthRounded fontSize="small" />,
    },
    {
      id: 'reports',
      label: 'Relatórios',
      shortcut: 'G P',
      icon: <InsightsRounded fontSize="small" />,
    },
    {
      id: 'operations',
      label: 'Operações & IA',
      shortcut: 'G A',
      icon: <BoltRounded fontSize="small" />,
    },
    {
      id: 'history',
      label: 'Histórico',
      shortcut: 'G H',
      icon: <HistoryRounded fontSize="small" />,
    },
  ];

  const rootGroups = groups.filter((g) => !g.parentId);
  const ungroupedProjects = projects.filter((p) => !p.groupId);

  const activeNavSx = (active: boolean) => ({
    position: 'relative',
    borderRadius: 2,
    mb: 0.35,
    minHeight: isMobile ? 42 : 35,
    px: collapsed ? 1.25 : 1.35,
    justifyContent: collapsed ? 'center' : 'flex-start',
    border: `1px solid ${active ? alpha(theme.palette.primary.main, 0.28) : 'transparent'}`,
    bgcolor: active ? alpha(theme.palette.primary.main, isDark ? 0.14 : 0.09) : 'transparent',
    ...(active
      ? {
          '&::before': {
            content: '""',
            position: 'absolute',
            left: 0,
            top: '20%',
            bottom: '20%',
            width: 3,
            borderRadius: '0 4px 4px 0',
            bgcolor: 'primary.main',
            boxShadow: `0 0 10px ${alpha(theme.palette.primary.main, 0.7)}`,
          },
        }
      : {}),
    '@media (hover: hover) and (pointer: fine)': {
      '&:hover': {
        bgcolor: active
          ? alpha(theme.palette.primary.main, isDark ? 0.18 : 0.13)
          : alpha(theme.palette.primary.main, 0.06),
      },
    },
  });

  const renderProjectItem = (p: Project, depth: number) => {
    const active = scope.type === 'project' && scope.projectId === p.id;
    const count = issueCountsByProject[p.id] || 0;
    const isShared = (p.memberCount || 1) > 1;

    return (
      <Tooltip key={p.id} title={collapsed ? `${p.name} (${count})` : ''} placement="right">
        <ListItemButton
          selected={active}
          onClick={() => {
            onScopeChange({ type: 'project', projectId: p.id });
            onMobileClose?.();
          }}
          sx={{
            ...activeNavSx(active),
            minHeight: isMobile ? 42 : 34,
            pl: collapsed ? 1.25 : 1.35 + depth * 1.4,
            pr: 0.85,
            '&:hover .sidebar-item-actions': { opacity: 1 },
          }}
        >
          <ListItemIcon sx={{ minWidth: collapsed ? 0 : 26 }}>
            <Box
              sx={{
                width: 20,
                height: 20,
                borderRadius: 1.25,
                bgcolor: alpha(p.color, 0.16),
                border: `1.5px solid ${p.color}`,
                display: 'grid',
                placeItems: 'center',
                fontSize: '0.58rem',
                fontWeight: 800,
                color: p.color,
                fontFamily: '"JetBrains Mono", monospace',
              }}
            >
              {p.key.slice(0, 2)}
            </Box>
          </ListItemIcon>
          {!collapsed && (
            <>
              <ListItemText
                primary={p.name}
                slotProps={{
                  primary: {
                    noWrap: true,
                    sx: {
                      fontSize: '0.8rem',
                      fontWeight: active ? 700 : 500,
                      color: active ? 'text.primary' : 'text.secondary',
                    },
                  },
                }}
              />
              {isShared && (
                <Tooltip title={`Equipa: ${p.memberCount} membros`}>
                  <Chip
                    label={p.memberCount}
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenTeamModal(p);
                    }}
                    sx={{
                      height: 18,
                      fontSize: '0.62rem',
                      fontWeight: 700,
                      mr: 0.4,
                      bgcolor: alpha(theme.palette.primary.main, 0.14),
                      color: 'primary.main',
                    }}
                  />
                </Tooltip>
              )}
              <Typography
                variant="caption"
                className="font-mono"
                sx={{
                  fontSize: '0.68rem',
                  color: 'text.secondary',
                  mr: 0.35,
                }}
              >
                {count}
              </Typography>
              <IconButton
                className="sidebar-item-actions"
                size="small"
                aria-label={`Opções de ${p.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setProjectMenu({ el: e.currentTarget, project: p });
                }}
                sx={{
                  opacity: isMobile ? 0.72 : 0,
                  p: 0.4,
                  transition: 'opacity 140ms ease',
                }}
              >
                <MoreHorizRounded sx={{ fontSize: 16 }} />
              </IconButton>
            </>
          )}
        </ListItemButton>
      </Tooltip>
    );
  };

  const renderGroupNode = (group: ProjectGroup, depth = 0) => {
    const childGroups = groups.filter((g) => g.parentId === group.id);
    const groupProjects = projects.filter((p) => p.groupId === group.id);
    const expanded = isGroupExpanded(group.id);
    const active = scope.type === 'group' && scope.groupId === group.id;
    const count = issueCountsByGroup[group.id] || 0;

    return (
      <Box key={group.id}>
        <Tooltip title={collapsed ? `${group.name} (${count})` : ''} placement="right">
          <ListItemButton
            selected={active}
            onClick={() => {
              onScopeChange({ type: 'group', groupId: group.id });
              onMobileClose?.();
            }}
            sx={{
              ...activeNavSx(active),
              minHeight: isMobile ? 42 : 34,
              pl: collapsed ? 1.25 : 0.9 + depth * 1.4,
              pr: 0.85,
              '&:hover .sidebar-item-actions': { opacity: 1 },
            }}
          >
            {!collapsed && (
              <IconButton
                size="small"
                aria-label={expanded ? `Recolher ${group.name}` : `Expandir ${group.name}`}
                onClick={(e) => toggleGroupExpand(group.id, e)}
                sx={{ p: 0.35, mr: 0.35, color: 'text.secondary' }}
              >
                {expanded ? (
                  <ExpandMoreRounded sx={{ fontSize: 16 }} />
                ) : (
                  <ChevronRightRounded sx={{ fontSize: 16 }} />
                )}
              </IconButton>
            )}
            <ListItemIcon sx={{ minWidth: collapsed ? 0 : 24 }}>
              <FolderRounded sx={{ fontSize: 17, color: group.color }} />
            </ListItemIcon>
            {!collapsed && (
              <>
                <ListItemText
                  primary={group.name}
                  slotProps={{
                    primary: {
                      noWrap: true,
                      sx: {
                        fontSize: '0.8rem',
                        fontWeight: active ? 700 : 600,
                        color: active ? 'text.primary' : 'text.secondary',
                      },
                    },
                  }}
                />
                <Typography
                  variant="caption"
                  className="font-mono"
                  sx={{
                    fontSize: '0.68rem',
                    color: 'text.secondary',
                    mr: 0.35,
                  }}
                >
                  {count}
                </Typography>
                <IconButton
                  className="sidebar-item-actions"
                  size="small"
                  aria-label={`Opções de ${group.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setGroupMenu({ el: e.currentTarget, group });
                  }}
                  sx={{
                    opacity: isMobile ? 0.72 : 0,
                    p: 0.4,
                    transition: 'opacity 140ms ease',
                  }}
                >
                  <MoreHorizRounded sx={{ fontSize: 16 }} />
                </IconButton>
              </>
            )}
          </ListItemButton>
        </Tooltip>

        {!collapsed && (
          <Collapse in={expanded} timeout={180} unmountOnExit>
            {childGroups.map((cg) => renderGroupNode(cg, depth + 1))}
            {groupProjects.map((p) => renderProjectItem(p, depth + 1))}
          </Collapse>
        )}
      </Box>
    );
  };

  const drawerContent = (
    <Box
      sx={{
        width: isMobile ? '100%' : width,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
        borderRight: isMobile ? 'none' : `1px solid ${theme.palette.divider}`,
        transition: 'width 200ms var(--giro-ease-drawer)',
        overflowX: 'hidden',
        userSelect: 'none',
      }}
    >
      {/* Brand Header */}
      <Box
        sx={{
          px: collapsed ? 1.25 : 2,
          py: 1.4,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          borderBottom: `1px solid ${theme.palette.divider}`,
          minHeight: 58,
        }}
      >
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
          <GiroLogo size={28} />
          {!collapsed && (
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <Typography
                  variant="subtitle1"
                  sx={{ fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.03em' }}
                >
                  GIRO
                </Typography>
                <Chip
                  label="AGILE"
                  size="small"
                  sx={{
                    height: 17,
                    fontSize: '0.58rem',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    bgcolor: alpha(theme.palette.primary.main, 0.14),
                    color: 'primary.main',
                  }}
                />
              </Stack>
              <Typography
                variant="caption"
                noWrap
                sx={{ color: 'text.secondary', fontSize: '0.66rem', display: 'block' }}
              >
                Velocidade &amp; Controlo
              </Typography>
            </Box>
          )}
        </Stack>

        {!collapsed && (
          <Tooltip title={isMobile ? 'Fechar menu' : 'Recolher barra lateral ([)'}>
            <IconButton
              size="small"
              aria-label={isMobile ? 'Fechar menu' : 'Recolher barra lateral'}
              onClick={isMobile ? onMobileClose : onToggleCollapse}
              sx={{ color: 'text.secondary', width: 32, height: 32 }}
            >
              {isMobile ? <CloseRounded fontSize="small" /> : <ChevronLeftRounded fontSize="small" />}
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {/* Primary Action Strip */}
      <Box sx={{ p: collapsed ? 1 : 1.5 }}>
        {collapsed ? (
          <Stack spacing={1} sx={{ alignItems: 'center' }}>
            <Tooltip title="Expandir barra lateral ([)" placement="right">
              <IconButton size="small" onClick={onToggleCollapse} aria-label="Expandir barra lateral">
                <ChevronRightRounded fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Novo Item (C)" placement="right">
              <IconButton
                onClick={onOpenCreateIssue}
                aria-label="Criar novo item"
                sx={{
                  width: 38,
                  height: 38,
                  background: 'var(--giro-gradient, linear-gradient(135deg, #007CFF 0%, #0052CC 100%))',
                  color: 'primary.contrastText',
                  boxShadow: `0 6px 16px -4px ${alpha(theme.palette.primary.main, 0.55)}`,
                  '&:hover': { filter: 'brightness(1.08)' },
                }}
              >
                <AddRounded fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Paleta de Comandos (Ctrl+K)" placement="right">
              <IconButton
                size="small"
                onClick={onOpenCommandPalette}
                aria-label="Paleta de Comandos"
                sx={{
                  width: 36,
                  height: 36,
                  border: `1px solid ${theme.palette.divider}`,
                  color: 'text.secondary',
                }}
              >
                <SearchRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        ) : (
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              startIcon={<AddRounded />}
              onClick={() => {
                onOpenCreateIssue();
                onMobileClose?.();
              }}
              sx={{
                flex: 1,
                minWidth: 0,
                minHeight: isMobile ? 42 : 38,
                justifyContent: 'space-between',
                px: 1.5,
                whiteSpace: 'nowrap',
              }}
            >
              <span>Novo Item</span>
              <span
                className="kbd-chip"
                style={{ background: 'rgba(255,255,255,0.2)', color: '#FFFFFF' }}
              >
                C
              </span>
            </Button>
            <Tooltip title="Paleta de Comandos (Ctrl+K)">
              <Button
                variant="outlined"
                aria-label="Abrir paleta de comandos"
                onClick={() => {
                  onOpenCommandPalette();
                  onMobileClose?.();
                }}
                sx={{
                  minWidth: 48,
                  px: 1.25,
                  flexShrink: 0,
                  whiteSpace: 'nowrap',
                  minHeight: isMobile ? 42 : 38,
                  borderColor: theme.palette.divider,
                  color: 'text.secondary',
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: '0.72rem',
                }}
              >
                ⌘K
              </Button>
            </Tooltip>
          </Stack>
        )}
      </Box>

      {/* Scrollable Navigation + Hierarchy */}
      <Box sx={{ flex: 1, overflowY: 'auto', px: 1 }}>
        {!collapsed && (
          <Typography
            variant="caption"
            sx={{
              px: 1.25,
              pb: 0.5,
              display: 'block',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'text.secondary',
              fontSize: '0.64rem',
            }}
          >
            Vistas
          </Typography>
        )}

        <List sx={{ py: 0.2 }}>
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <Tooltip
                key={item.id}
                title={collapsed ? `${item.label} (${item.shortcut})` : ''}
                placement="right"
              >
                <ListItemButton
                  selected={active}
                  onClick={() => {
                    onViewChange(item.id);
                    onMobileClose?.();
                  }}
                  sx={activeNavSx(active)}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: collapsed ? 0 : 30,
                      color: active ? 'primary.main' : 'text.secondary',
                    }}
                  >
                    {collapsed && item.badge ? (
                      <Badge badgeContent={item.badge} color="primary" max={99}>
                        {item.icon}
                      </Badge>
                    ) : (
                      item.icon
                    )}
                  </ListItemIcon>
                  {!collapsed && (
                    <>
                      <ListItemText
                        primary={item.label}
                        slotProps={{
                          primary: {
                            sx: {
                              fontSize: '0.8rem',
                              fontWeight: active ? 700 : 500,
                              color: active ? 'text.primary' : 'text.secondary',
                            },
                          },
                        }}
                      />
                      {item.badge ? (
                        <Chip
                          label={item.badge}
                          size="small"
                          sx={{
                            height: 18,
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            bgcolor: alpha(theme.palette.primary.main, 0.16),
                            color: 'primary.main',
                          }}
                        />
                      ) : (
                        <Typography
                          variant="caption"
                          className="font-mono"
                          sx={{
                            fontSize: '0.63rem',
                            color: 'text.secondary',
                            opacity: 0.65,
                          }}
                        >
                          {item.shortcut}
                        </Typography>
                      )}
                    </>
                  )}
                </ListItemButton>
              </Tooltip>
            );
          })}
        </List>

        <Divider sx={{ my: 1.15 }} />

        {!collapsed && savedViews.length > 0 && (
          <Box sx={{ mb: 1.15 }}>
            <Typography
              variant="caption"
              sx={{
                px: 1.25,
                pb: 0.4,
                display: 'block',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'text.secondary',
                fontSize: '0.64rem',
              }}
            >
              Vistas Guardadas
            </Typography>
            <List sx={{ py: 0.2 }}>
              {savedViews.map((sv) => (
                <ListItemButton
                  key={sv.id}
                  onClick={() => {
                    onSelectSavedView?.(sv);
                    onMobileClose?.();
                  }}
                  sx={{
                    ...activeNavSx(false),
                    py: 0.45,
                    pr: 0.75,
                    '&:hover .saved-view-del': { opacity: 1 },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 26, color: 'primary.main' }}>
                    <BookmarkRounded sx={{ fontSize: 15 }} />
                  </ListItemIcon>
                  <ListItemText
                    primary={sv.name}
                    slotProps={{
                      primary: {
                        noWrap: true,
                        sx: { fontSize: '0.78rem', fontWeight: 600 },
                      },
                    }}
                  />
                  {onDeleteSavedView && (
                    <IconButton
                      size="small"
                      className="saved-view-del"
                      aria-label={`Remover vista ${sv.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSavedView(sv.id);
                      }}
                      sx={{ opacity: { xs: 0.85, md: 0 }, p: 0.3, color: 'text.secondary' }}
                    >
                      <DeleteOutlineRounded sx={{ fontSize: 14 }} />
                    </IconButton>
                  )}
                </ListItemButton>
              ))}
            </List>
            <Divider sx={{ mt: 0.9 }} />
          </Box>
        )}

        {!collapsed && (
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center', px: 1.25, py: 0.5 }}
          >
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'text.secondary',
                fontSize: '0.64rem',
              }}
            >
              Espaços &amp; Projetos
            </Typography>
            <Stack direction="row" spacing={0.25}>
              <Tooltip title="Novo Grupo / Pasta">
                <IconButton
                  size="small"
                  aria-label="Novo grupo"
                  onClick={() => {
                    onOpenGroupModal(null, null);
                    onMobileClose?.();
                  }}
                  sx={{ p: 0.4, color: 'text.secondary' }}
                >
                  <CreateNewFolderRounded sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Novo Projeto (Scrum / Kanban / ITSM)">
                <IconButton
                  size="small"
                  aria-label="Novo projeto"
                  onClick={() => {
                    onOpenProjectModal(null, null);
                    onMobileClose?.();
                  }}
                  sx={{ p: 0.4, color: 'text.secondary' }}
                >
                  <AddRounded sx={{ fontSize: 17 }} />
                </IconButton>
              </Tooltip>
            </Stack>
          </Stack>
        )}

        <List sx={{ py: 0.5 }}>
          <Tooltip title={collapsed ? 'Todo o Espaço' : ''} placement="right">
            <ListItemButton
              selected={scope.type === 'all'}
              onClick={() => {
                onScopeChange({ type: 'all' });
                onMobileClose?.();
              }}
              sx={activeNavSx(scope.type === 'all')}
            >
              <ListItemIcon sx={{ minWidth: collapsed ? 0 : 28 }}>
                <LayersRounded
                  sx={{
                    fontSize: 17,
                    color: scope.type === 'all' ? 'primary.main' : 'text.secondary',
                  }}
                />
              </ListItemIcon>
              {!collapsed && (
                <>
                  <ListItemText
                    primary="Todo o Espaço"
                    slotProps={{
                      primary: {
                        sx: {
                          fontSize: '0.8rem',
                          fontWeight: scope.type === 'all' ? 700 : 500,
                        },
                      },
                    }}
                  />
                  <Typography
                    variant="caption"
                    className="font-mono"
                    sx={{
                      fontSize: '0.68rem',
                      color: 'text.secondary',
                    }}
                  >
                    {totalIssuesCount}
                  </Typography>
                </>
              )}
            </ListItemButton>
          </Tooltip>

          {rootGroups.map((g) => renderGroupNode(g, 0))}
          {ungroupedProjects.map((p) => renderProjectItem(p, 0))}
        </List>
      </Box>

      {/* Invitations Banner */}
      {/* Invites Alert Banner (Only shown when pending invites exist) */}
      {pendingInvitesCount > 0 && !collapsed && (
        <Box sx={{ px: 1.5, pb: 1 }}>
          <Button
            fullWidth
            size="small"
            variant="outlined"
            startIcon={
              <Badge badgeContent={pendingInvitesCount} color="primary">
                <MailOutlineRounded fontSize="small" />
              </Badge>
            }
            onClick={() => {
              onOpenInvites();
              onMobileClose?.();
            }}
            sx={{
              justifyContent: 'flex-start',
              minHeight: 38,
              px: 1.5,
              borderRadius: 2,
              borderColor: alpha(theme.palette.primary.main, 0.4),
              bgcolor: alpha(theme.palette.primary.main, 0.08),
              fontWeight: 700,
              fontSize: '0.75rem',
            }}
          >
            {pendingInvitesCount} Convite{pendingInvitesCount > 1 ? 's' : ''} de Equipa
          </Button>
        </Box>
      )}

      {/* Footer Utilities + User Profile Card */}
      <Box
        sx={{
          p: 1.25,
          pb: isMobile ? 'calc(12px + env(safe-area-inset-bottom))' : 1.25,
          borderTop: `1px solid ${theme.palette.divider}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          bgcolor: alpha(theme.palette.background.default, isDark ? 0.35 : 0.45),
        }}
      >
        <Stack
          direction={collapsed ? 'column' : 'row'}
          spacing={0.5}
          sx={{ justifyContent: 'space-between', alignItems: 'center' }}
        >
          <Stack direction={collapsed ? 'column' : 'row'} spacing={0.25} sx={{ alignItems: 'center' }}>
            <Tooltip title={themeMode === 'dark' ? 'Tema Claro' : 'Tema Escuro'}>
              <IconButton size="small" onClick={onToggleTheme} aria-label="Alternar tema" sx={{ color: 'text.secondary' }}>
                {themeMode === 'dark' ? <LightModeRounded fontSize="small" /> : <DarkModeRounded fontSize="small" />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Convites de Equipa">
              <IconButton
                size="small"
                aria-label="Convites de equipa"
                onClick={() => {
                  onOpenInvites();
                  onMobileClose?.();
                }}
                sx={{ color: 'text.secondary' }}
              >
                <Badge badgeContent={pendingInvitesCount} color="primary">
                  <MailOutlineRounded fontSize="small" />
                </Badge>
              </IconButton>
            </Tooltip>
            <Tooltip title="Atalhos de Teclado (?)">
              <IconButton
                size="small"
                aria-label="Atalhos de teclado"
                onClick={() => {
                  onOpenShortcuts();
                  onMobileClose?.();
                }}
                sx={{ color: 'text.secondary' }}
              >
                <KeyboardRounded fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Definições e Governação (,)">
              <IconButton
                size="small"
                aria-label="Definições"
                onClick={() => {
                  onOpenSettings();
                  onMobileClose?.();
                }}
                sx={{ color: 'text.secondary' }}
              >
                <SettingsRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>

          <Tooltip title="Terminar Sessão">
            <IconButton size="small" onClick={onLogout} aria-label="Terminar sessão" sx={{ color: 'text.secondary' }}>
              <LogoutRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.1,
            px: collapsed ? 0 : 1,
            py: 0.75,
            borderRadius: 2,
            bgcolor: collapsed ? 'transparent' : alpha(theme.palette.background.paper, isDark ? 0.75 : 0.9),
            border: collapsed ? 'none' : `1px solid ${theme.palette.divider}`,
            justifyContent: collapsed ? 'center' : 'flex-start',
          }}
        >
          <Avatar
            sx={{
              width: 28,
              height: 28,
              fontSize: '0.68rem',
              fontWeight: 800,
              bgcolor: currentUser.color || 'primary.main',
              color: '#FFFFFF',
            }}
          >
            {currentUser.initials}
          </Avatar>
          {!collapsed && (
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="body2" noWrap sx={{ fontSize: '0.78rem', fontWeight: 700, lineHeight: 1.2 }}>
                {currentUser.name}
              </Typography>
              <Typography variant="caption" noWrap sx={{ fontSize: '0.67rem', color: 'text.secondary', display: 'block' }}>
                {currentUser.roleTitle}
              </Typography>
            </Box>
          )}
        </Box>
      </Box>

      {/* Group Context Menu */}
      <Menu
        anchorEl={groupMenu?.el}
        open={Boolean(groupMenu)}
        onClose={() => setGroupMenu(null)}
      >
        <MenuItem
          onClick={() => {
            if (groupMenu) onOpenProjectModal(null, groupMenu.group.id);
            setGroupMenu(null);
          }}
        >
          <AddRounded fontSize="small" sx={{ mr: 1 }} /> Novo Projeto neste Grupo
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (groupMenu) onOpenGroupModal(null, groupMenu.group.id);
            setGroupMenu(null);
          }}
        >
          <CreateNewFolderRounded fontSize="small" sx={{ mr: 1 }} /> Novo Subgrupo
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (groupMenu) onOpenGroupModal(groupMenu.group, groupMenu.group.parentId);
            setGroupMenu(null);
          }}
        >
          <EditRounded fontSize="small" sx={{ mr: 1 }} /> Editar Grupo
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={() => {
            if (groupMenu) onDeleteGroup(groupMenu.group);
            setGroupMenu(null);
          }}
          sx={{ color: 'error.main' }}
        >
          <DeleteOutlineRounded fontSize="small" sx={{ mr: 1 }} /> Eliminar Grupo
        </MenuItem>
      </Menu>

      {/* Project Context Menu */}
      <Menu
        anchorEl={projectMenu?.el}
        open={Boolean(projectMenu)}
        onClose={() => setProjectMenu(null)}
      >
        <MenuItem
          onClick={() => {
            if (projectMenu) onOpenTeamModal(projectMenu.project);
            setProjectMenu(null);
          }}
        >
          <GroupAddRounded fontSize="small" sx={{ mr: 1 }} /> Equipa &amp; Permissões
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (projectMenu) onOpenProjectModal(projectMenu.project, projectMenu.project.groupId);
            setProjectMenu(null);
          }}
        >
          <EditRounded fontSize="small" sx={{ mr: 1 }} /> Configurar Projeto &amp; Workflow
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={() => {
            if (projectMenu) onDeleteProject(projectMenu.project);
            setProjectMenu(null);
          }}
          sx={{ color: 'error.main' }}
        >
          <DeleteOutlineRounded fontSize="small" sx={{ mr: 1 }} /> Eliminar Projeto
        </MenuItem>
      </Menu>
    </Box>
  );

  return (
    <>
      <Box sx={{ display: { xs: 'none', md: 'block' }, flexShrink: 0 }}>{drawerContent}</Box>
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onMobileClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': {
            width: 288,
            maxWidth: '86vw',
            boxSizing: 'border-box',
          },
        }}
      >
        {drawerContent}
      </Drawer>
    </>
  );
}
