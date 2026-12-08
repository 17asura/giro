import { useState } from 'react';
import {
  Badge,
  Box,
  Chip,
  Collapse,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  AddRounded,
  AutoAwesomeRounded,
  BoltRounded,
  ChevronRightRounded,
  CreateNewFolderRounded,
  DarkModeRounded,
  ExpandMoreRounded,
  FolderOpenRounded,
  FolderRounded,
  GroupAddRounded,
  HistoryRounded,
  InboxRounded,
  KeyboardRounded,
  LayersRounded,
  LightModeRounded,
  LogoutRounded,
  MailOutlineRounded,
  PlaylistAddCheckRounded,
  RefreshRounded,
  SettingsRounded,
  TuneRounded,
  ViewKanbanRounded,
  ViewListRounded,
} from '@mui/icons-material';
import type {
  Project,
  ProjectGroup,
  ScopeSelection,
  ThemePaletteId,
  User,
  ViewMode,
} from '../types';
import { getPaletteGradient } from '../theme';
import { GradientIcon, UserAvatar } from './Icons';

interface SidebarProps {
  groups: ProjectGroup[];
  projects: Project[];
  scope: ScopeSelection;
  onSelectScope: (scope: ScopeSelection) => void;
  view: ViewMode;
  onChangeView: (view: ViewMode) => void;
  triageCount: number;
  urgentCount: number;
  myCount: number;
  pendingInvitesCount: number;
  onApplyPreset: (preset: 'mine' | 'urgent') => void;
  activePreset: 'mine' | 'urgent' | null;
  currentUser: User;
  paletteId: ThemePaletteId;
  themeMode: 'dark' | 'light';
  onToggleThemeMode: () => void;
  onOpenCommandPalette: () => void;
  onOpenNewGroup: (parentId: string | null) => void;
  onEditGroup: (group: ProjectGroup) => void;
  onOpenNewProject: (groupId: string | null) => void;
  onEditProject: (project: Project) => void;
  onOpenTeam: (project: Project) => void;
  onOpenInvites: () => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
  collapsed: boolean;
  isMobile: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  groups,
  projects,
  scope,
  onSelectScope,
  view,
  onChangeView,
  triageCount,
  urgentCount,
  myCount,
  pendingInvitesCount,
  onApplyPreset,
  activePreset,
  currentUser,
  paletteId,
  themeMode,
  onToggleThemeMode,
  onOpenCommandPalette,
  onOpenNewGroup,
  onEditGroup,
  onOpenNewProject,
  onEditProject,
  onOpenTeam,
  onOpenInvites,
  onOpenShortcuts,
  onOpenSettings,
  onLogout,
  collapsed,
  isMobile,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const theme = useTheme();
  const brandGradient = getPaletteGradient(paletteId, themeMode);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const g of groups) init[g.id] = true;
    return init;
  });

  function toggleGroupExpand(groupId: string, e: React.MouseEvent) {
    e.stopPropagation();
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !(prev[groupId] ?? true) }));
  }

  const navItems: { id: ViewMode; label: string; icon: React.ReactNode; badge?: number; shortcut: string }[] = [
    { id: 'triage', label: 'Triagem', icon: <InboxRounded fontSize="small" />, badge: triageCount, shortcut: 'G T' },
    { id: 'board', label: 'Quadro', icon: <ViewKanbanRounded fontSize="small" />, shortcut: 'G B' },
    { id: 'list', label: 'Lista', icon: <ViewListRounded fontSize="small" />, shortcut: 'G L' },
    { id: 'sprints', label: 'Ciclos & Backlog', icon: <RefreshRounded fontSize="small" />, shortcut: 'G S' },
    { id: 'history', label: 'Histórico', icon: <HistoryRounded fontSize="small" />, shortcut: 'G H' },
  ];

  function renderGroupTree(parentId: string | null, depth: number) {
    const childGroups = groups.filter((g) => g.parentId === parentId);
    const childProjects = projects.filter((p) => p.groupId === parentId);

    return (
      <>
        {childGroups.map((group) => {
          const isExpanded = expandedGroups[group.id] ?? true;
          const isSelected = scope.type === 'group' && scope.id === group.id;
          const hasChildren =
            groups.some((g) => g.parentId === group.id) ||
            projects.some((p) => p.groupId === group.id);

          return (
            <Box key={group.id}>
              <ListItemButton
                selected={isSelected}
                onClick={() => onSelectScope({ type: 'group', id: group.id })}
                sx={{
                  pl: 1 + depth * 1.5,
                  pr: 0.75,
                  py: 0.5,
                  borderRadius: 2,
                  mb: 0.25,
                  '&.Mui-selected': {
                    bgcolor: alpha(group.color, 0.16),
                    '&:hover': { bgcolor: alpha(group.color, 0.22) },
                  },
                  '&:hover .group-actions': { opacity: 1 },
                }}
              >
                <IconButton
                  size="small"
                  onClick={(e) => toggleGroupExpand(group.id, e)}
                  sx={{ p: 0.25, mr: 0.5, color: 'text.secondary' }}
                >
                  {hasChildren ? (
                    isExpanded ? (
                      <ExpandMoreRounded sx={{ fontSize: 16 }} />
                    ) : (
                      <ChevronRightRounded sx={{ fontSize: 16 }} />
                    )
                  ) : (
                    <Box sx={{ width: 16 }} />
                  )}
                </IconButton>

                {isExpanded ? (
                  <FolderOpenRounded sx={{ fontSize: 16, color: group.color, mr: 1 }} />
                ) : (
                  <FolderRounded sx={{ fontSize: 16, color: group.color, mr: 1 }} />
                )}

                <Typography
                  variant="body2"
                  noWrap
                  sx={{ flex: 1, fontSize: 12.5, fontWeight: isSelected ? 700 : 600 }}
                >
                  {group.name}
                </Typography>

                <Stack
                  direction="row"
                  spacing={0.25}
                  className="group-actions"
                  sx={{ opacity: 0, transition: 'opacity 150ms' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Tooltip title="Novo projeto neste grupo">
                    <IconButton size="small" onClick={() => onOpenNewProject(group.id)} sx={{ p: 0.3 }}>
                      <AddRounded sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Novo subgrupo">
                    <IconButton size="small" onClick={() => onOpenNewGroup(group.id)} sx={{ p: 0.3 }}>
                      <CreateNewFolderRounded sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Editar grupo">
                    <IconButton size="small" onClick={() => onEditGroup(group)} sx={{ p: 0.3 }}>
                      <TuneRounded sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </ListItemButton>

              <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                {renderGroupTree(group.id, depth + 1)}
              </Collapse>
            </Box>
          );
        })}

        {childProjects.map((project) => {
          const isSelected = scope.type === 'project' && scope.id === project.id;
          return (
            <ListItemButton
              key={project.id}
              selected={isSelected}
              onClick={() => onSelectScope({ type: 'project', id: project.id })}
              sx={{
                pl: 1.5 + depth * 1.5,
                pr: 0.75,
                py: 0.55,
                borderRadius: 2,
                mb: 0.25,
                '&.Mui-selected': {
                  bgcolor: alpha(project.color, 0.18),
                  '&:hover': { bgcolor: alpha(project.color, 0.25) },
                },
                '&:hover .proj-actions': { opacity: 1 },
              }}
            >
              <Box
                sx={{
                  width: 9,
                  height: 9,
                  borderRadius: 0.75,
                  bgcolor: project.color,
                  boxShadow: `0 0 8px ${alpha(project.color, 0.6)}`,
                  mr: 1,
                  flexShrink: 0,
                }}
              />
              <Typography
                variant="caption"
                className="font-mono"
                color="text.secondary"
                sx={{ mr: 0.75, fontSize: 11, fontWeight: 600 }}
              >
                {project.key}
              </Typography>
              <Typography
                variant="body2"
                noWrap
                sx={{ flex: 1, fontSize: 12.5, fontWeight: isSelected ? 700 : 500 }}
              >
                {project.name}
              </Typography>
              <Stack
                direction="row"
                spacing={0.25}
                className="proj-actions"
                sx={{ opacity: 0, transition: 'opacity 150ms' }}
                onClick={(e) => e.stopPropagation()}
              >
                <Tooltip title="Equipa & Convites">
                  <IconButton size="small" onClick={() => onOpenTeam(project)} sx={{ p: 0.3 }}>
                    <GroupAddRounded sx={{ fontSize: 14 }} />
                  </IconButton>
                </Tooltip>
                {(project.myRole === 'owner' || project.myRole === 'admin') && (
                  <Tooltip title="Definições do projeto">
                    <IconButton size="small" onClick={() => onEditProject(project)} sx={{ p: 0.3 }}>
                      <TuneRounded sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Tooltip>
                )}
              </Stack>
            </ListItemButton>
          );
        })}
      </>
    );
  }

  if (!isMobile && collapsed) {
    return (
      <Box
        component="aside"
        sx={{
          width: 62,
          flexShrink: 0,
          borderRight: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          py: 1.5,
          gap: 1,
        }}
      >
        <Tooltip title="Paleta de Comandos (Ctrl+K)" placement="right">
          <IconButton
            onClick={onOpenCommandPalette}
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2.5,
              background: brandGradient,
              color: '#fff',
            }}
          >
            <BoltRounded />
          </IconButton>
        </Tooltip>

        <Divider flexItem sx={{ my: 0.5 }} />

        {navItems.map((item) => (
          <Tooltip key={item.id} title={`${item.label} (${item.shortcut})`} placement="right">
            <IconButton
              onClick={() => onChangeView(item.id)}
              color={view === item.id ? 'primary' : 'default'}
              sx={{
                borderRadius: 2.5,
                bgcolor: view === item.id ? alpha(theme.palette.primary.main, 0.14) : 'transparent',
              }}
            >
              <Badge badgeContent={item.badge || 0} color="secondary" max={99}>
                {item.icon}
              </Badge>
            </IconButton>
          </Tooltip>
        ))}

        <Box sx={{ mt: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
          <Tooltip title="Alternar tema Claro/Escuro" placement="right">
            <IconButton onClick={onToggleThemeMode} size="small">
              {themeMode === 'dark' ? <LightModeRounded fontSize="small" /> : <DarkModeRounded fontSize="small" />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Definições & Temas" placement="right">
            <IconButton onClick={onOpenSettings} size="small">
              <SettingsRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          <UserAvatar user={currentUser} size={30} />
        </Box>
      </Box>
    );
  }

  const sidebarBody = (
    <Box
      component={isMobile ? 'div' : 'aside'}
      sx={{
        width: 288,
        height: '100%',
        flexShrink: 0,
        borderRight: isMobile ? 0 : 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: 'column',
        userSelect: 'none',
      }}
    >
      <Box sx={{ px: 2, pt: 1.75, pb: 1.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2.25,
              background: brandGradient,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              boxShadow: `0 6px 16px -3px ${alpha('#007CFF', 0.5)}`,
            }}
          >
            <BoltRounded fontSize="small" />
          </Box>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 800, lineHeight: 1.1 }}>
              Giro
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>
              #007CFF · Material UI
            </Typography>
          </Box>
        </Stack>

        <Tooltip title="Paleta de Comandos (Ctrl+K)">
          <Chip
            size="small"
            label="⌘ K"
            onClick={onOpenCommandPalette}
            variant="outlined"
            className="font-mono"
            sx={{ fontSize: 11, height: 24, cursor: 'pointer' }}
          />
        </Tooltip>
      </Box>

      <List dense sx={{ px: 1.25, py: 0.5 }}>
        <Typography variant="overline" color="text.secondary" sx={{ px: 1, fontSize: 10, fontWeight: 700 }}>
          Espaço de Trabalho
        </Typography>
        {navItems.map((item) => {
          const active = view === item.id;
          return (
            <ListItemButton
              key={item.id}
              selected={active}
              onClick={() => onChangeView(item.id)}
              sx={{
                borderRadius: 2,
                py: 0.65,
                mb: 0.25,
                '&.Mui-selected': {
                  bgcolor: alpha(theme.palette.primary.main, 0.14),
                  color: 'primary.main',
                  '& .MuiListItemIcon-root': { color: 'primary.main' },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 30, color: 'text.secondary' }}>
                {active ? <GradientIcon>{item.icon}</GradientIcon> : item.icon}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                slotProps={{ primary: { sx: { fontSize: 13, fontWeight: active ? 700 : 500 } } }}
              />
              {item.badge !== undefined && item.badge > 0 ? (
                <Chip
                  size="small"
                  label={item.badge}
                  color="secondary"
                  sx={{ height: 20, fontSize: 11, fontWeight: 700 }}
                />
              ) : (
                <Typography variant="caption" color="text.disabled" className="font-mono" sx={{ fontSize: 10 }}>
                  {item.shortcut}
                </Typography>
              )}
            </ListItemButton>
          );
        })}
      </List>

      <Divider sx={{ mx: 1.5, my: 0.5 }} />

      <List dense sx={{ px: 1.25, py: 0.5 }}>
        <Typography variant="overline" color="text.secondary" sx={{ px: 1, fontSize: 10, fontWeight: 700 }}>
          Foco Rápido
        </Typography>
        <ListItemButton
          selected={activePreset === 'mine'}
          onClick={() => onApplyPreset('mine')}
          sx={{ borderRadius: 2, py: 0.55 }}
        >
          <ListItemIcon sx={{ minWidth: 30 }}>
            <AutoAwesomeRounded sx={{ fontSize: 17, color: theme.palette.primary.main }} />
          </ListItemIcon>
          <ListItemText
            primary="As minhas tarefas"
            slotProps={{ primary: { sx: { fontSize: 12.5, fontWeight: 500 } } }}
          />
          <Typography variant="caption" className="font-mono" color="text.secondary">
            {myCount}
          </Typography>
        </ListItemButton>

        <ListItemButton
          selected={activePreset === 'urgent'}
          onClick={() => onApplyPreset('urgent')}
          sx={{ borderRadius: 2, py: 0.55 }}
        >
          <ListItemIcon sx={{ minWidth: 30 }}>
            <PlaylistAddCheckRounded sx={{ fontSize: 17, color: '#ff1744' }} />
          </ListItemIcon>
          <ListItemText
            primary="Urgentes abertas"
            slotProps={{ primary: { sx: { fontSize: 12.5, fontWeight: 500 } } }}
          />
          <Typography variant="caption" className="font-mono" color="error.main" sx={{ fontWeight: 700 }}>
            {urgentCount}
          </Typography>
        </ListItemButton>
      </List>

      <Divider sx={{ mx: 1.5, my: 0.5 }} />

      <Box sx={{ flex: 1, overflowY: 'auto', px: 1.25, py: 0.5 }}>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', px: 1, mb: 0.5 }}>
          <Typography variant="overline" color="text.secondary" sx={{ fontSize: 10, fontWeight: 700 }}>
            Grupos &amp; Projetos
          </Typography>
          <Stack direction="row" spacing={0.25}>
            <Tooltip title="Novo Grupo de Projetos">
              <IconButton size="small" onClick={() => onOpenNewGroup(null)} sx={{ p: 0.4 }}>
                <CreateNewFolderRounded sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Novo Projeto">
              <IconButton size="small" onClick={() => onOpenNewProject(null)} sx={{ p: 0.4 }}>
                <AddRounded sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        <List dense disablePadding>
          <ListItemButton
            selected={scope.type === 'all'}
            onClick={() => onSelectScope({ type: 'all' })}
            sx={{ borderRadius: 2, py: 0.6, mb: 0.5 }}
          >
            <ListItemIcon sx={{ minWidth: 28 }}>
              <LayersRounded sx={{ fontSize: 16, color: 'text.secondary' }} />
            </ListItemIcon>
            <ListItemText
              primary="Todos os Projetos"
              slotProps={{ primary: { sx: { fontSize: 12.5, fontWeight: scope.type === 'all' ? 700 : 500 } } }}
            />
          </ListItemButton>

          {renderGroupTree(null, 0)}
        </List>
      </Box>

      <Box
        sx={{
          p: 1.25,
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: alpha(theme.palette.action.hover, 0.25),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
          <UserAvatar user={currentUser} size={28} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" noWrap sx={{ fontWeight: 700, display: 'block' }}>
              {currentUser.name}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: 10, display: 'block' }}>
              {currentUser.role}
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
          <Tooltip title="Convites de Projeto">
            <IconButton size="small" onClick={onOpenInvites}>
              <Badge badgeContent={pendingInvitesCount} color="primary" max={9}>
                <MailOutlineRounded sx={{ fontSize: 16 }} />
              </Badge>
            </IconButton>
          </Tooltip>
          <Tooltip title={themeMode === 'dark' ? 'Tema Claro (#007CFF + Branco)' : 'Tema Escuro (#007CFF + Preto)'}>
            <IconButton size="small" onClick={onToggleThemeMode}>
              {themeMode === 'dark' ? <LightModeRounded sx={{ fontSize: 16 }} /> : <DarkModeRounded sx={{ fontSize: 16 }} />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Atalhos (?)">
            <IconButton size="small" onClick={onOpenShortcuts}>
              <KeyboardRounded sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Definições & Temas">
            <IconButton size="small" onClick={onOpenSettings}>
              <SettingsRounded sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Terminar Sessão">
            <IconButton size="small" onClick={onLogout} color="error">
              <LogoutRounded sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>
    </Box>
  );

  if (isMobile) {
    return (
      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={onCloseMobile}
        slotProps={{ paper: { sx: { width: 288, bgcolor: 'background.paper' } } }}
      >
        {sidebarBody}
      </Drawer>
    );
  }

  return sidebarBody;
}
