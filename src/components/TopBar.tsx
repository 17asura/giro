import { useState } from 'react';
import {
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  FormControl,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Popover,
  Select,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AddRounded,
  AutoAwesomeRounded,
  BoltRounded,
  BookmarkAddRounded,
  CalendarMonthRounded,
  ClearRounded,
  CodeRounded,
  DoneAllRounded,
  ExploreRounded,
  FilterListRounded,
  GroupAddRounded,
  HistoryRounded,
  InboxRounded,
  InsightsRounded,
  MenuRounded,
  NotificationsNoneRounded,
  NotificationsRounded,
  RefreshRounded,
  SearchRounded,
  TimelineRounded,
  ViewKanbanRounded,
  ViewListRounded,
  ViewStreamRounded,
} from '@mui/icons-material';
import type {
  FilterState,
  GroupByMode,
  IssuePriority,
  IssueStatus,
  Label,
  NotificationItem,
  Project,
  ProjectGroup,
  ScopeSelection,
  Sprint,
  SwimlaneMode,
  User,
  ViewMode,
} from '../types';
import { ISSUE_PRIORITIES, ISSUE_STATUSES } from '../types';
import { PriorityIcon, StatusIcon } from './Icons';
import { JQL_PRESET_QUERIES } from '../utils/jql';
import { api } from '../api';

interface TopBarProps {
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
  scope: ScopeSelection;
  groups: ProjectGroup[];
  projects: Project[];
  users: User[];
  labels: Label[];
  sprints: Sprint[];
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  groupBy: GroupByMode;
  onGroupByChange: (g: GroupByMode) => void;
  swimlaneBy: SwimlaneMode;
  onSwimlaneChange: (s: SwimlaneMode) => void;
  jqlValid: boolean;
  jqlError?: string;
  visibleCount: number;
  totalCount: number;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  activePreset: 'mine' | 'urgent' | null;
  onTogglePreset: (preset: 'mine' | 'urgent') => void;
  onOpenMobileMenu: () => void;
  onOpenTeamModal?: (project: Project) => void;
  onOpenTour: () => void;
  onOpenCreateIssue?: () => void;
  onOpenCommandPalette?: () => void;
  canCreateIssue?: boolean;
  notifications?: NotificationItem[];
  onMarkNotificationsRead?: (opts: { all?: boolean; ids?: string[] }) => void;
  onSelectNotification?: (n: NotificationItem) => void;
  onSaveJqlView?: (name: string, jql: string, viewMode: ViewMode) => Promise<void>;
}

export function TopBar({
  view,
  onViewChange,
  scope,
  groups,
  projects,
  users,
  labels,
  sprints,
  filters,
  onFiltersChange,
  groupBy,
  onGroupByChange,
  swimlaneBy,
  onSwimlaneChange,
  jqlValid,
  jqlError,
  visibleCount,
  totalCount,
  searchInputRef,
  activePreset,
  onTogglePreset,
  onOpenMobileMenu,
  onOpenTeamModal,
  onOpenTour,
  onOpenCreateIssue,
  onOpenCommandPalette,
  canCreateIssue = true,
  notifications = [],
  onMarkNotificationsRead,
  onSelectNotification,
  onSaveJqlView,
}: TopBarProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [filterAnchor, setFilterAnchor] = useState<null | HTMLElement>(null);
  const [notifAnchor, setNotifAnchor] = useState<null | HTMLElement>(null);
  const [saveViewAnchor, setSaveViewAnchor] = useState<null | HTMLElement>(null);
  const [savedViewName, setSavedViewName] = useState('');
  const [rovoConverting, setRovoConverting] = useState(false);
  const unreadNotifCount = notifications.filter((n) => !n.readAt).length;

  const activeProject =
    scope.type === 'project' ? projects.find((p) => p.id === scope.projectId) || null : null;
  const activeGroup =
    scope.type === 'group' ? groups.find((g) => g.id === scope.groupId) || null : null;

  const activeFilterCount =
    filters.statuses.length +
    filters.priorities.length +
    (filters.assigneeId !== 'all' ? 1 : 0) +
    (filters.labelId !== 'all' ? 1 : 0) +
    (filters.sprintFilter !== 'all' ? 1 : 0) +
    (filters.jqlMode && filters.jqlQuery?.trim() ? 1 : 0);

  const toggleStatusFilter = (status: IssueStatus) => {
    const exists = filters.statuses.includes(status);
    onFiltersChange({
      ...filters,
      statuses: exists
        ? filters.statuses.filter((s) => s !== status)
        : [...filters.statuses, status],
    });
  };

  const togglePriorityFilter = (priority: IssuePriority) => {
    const exists = filters.priorities.includes(priority);
    onFiltersChange({
      ...filters,
      priorities: exists
        ? filters.priorities.filter((p) => p !== priority)
        : [...filters.priorities, priority],
    });
  };

  const clearAllFilters = () => {
    onFiltersChange({
      search: '',
      statuses: [],
      priorities: [],
      assigneeId: 'all',
      labelId: 'all',
      sprintFilter: 'all',
      jqlQuery: '',
      jqlMode: false,
    });
  };

  const handleRovoNlToJql = async () => {
    const input = filters.jqlQuery?.trim() || filters.search.trim();
    if (!input) return;
    setRovoConverting(true);
    try {
      const res = await api.rovoAssist({
        action: 'jql_translate',
        prompt: input,
      });
      if (res.suggestedJql) {
        onFiltersChange({
          ...filters,
          jqlMode: true,
          jqlQuery: res.suggestedJql,
        });
      }
    } finally {
      setRovoConverting(false);
    }
  };

  const renderScopeHeader = () => {
    if (activeProject) {
      const parentGroup = groups.find((g) => g.id === activeProject.groupId);
      return (
        <Stack direction="row" spacing={0.9} sx={{ alignItems: 'center', minWidth: 0 }}>
          <Box
            sx={{
              width: 9,
              height: 9,
              borderRadius: '50%',
              bgcolor: activeProject.color,
              boxShadow: `0 0 10px ${activeProject.color}`,
              flexShrink: 0,
            }}
          />
          {parentGroup && (
            <Typography
              variant="body2"
              noWrap
              sx={{ color: 'text.secondary', fontWeight: 600, display: { xs: 'none', sm: 'inline' } }}
            >
              {parentGroup.name} /
            </Typography>
          )}
          <Typography variant="h6" sx={{ fontSize: { xs: '0.92rem', md: '0.98rem' }, fontWeight: 800 }} noWrap>
            {activeProject.name}
          </Typography>
          <Chip
            label={(activeProject.template || 'scrum').toUpperCase()}
            size="small"
            sx={{
              height: 19,
              fontSize: '0.6rem',
              fontWeight: 800,
              display: { xs: 'none', lg: 'inline-flex' },
              bgcolor: alpha(theme.palette.primary.main, 0.14),
              color: 'primary.main',
            }}
          />
          {onOpenTeamModal && (
            <Tooltip title="Gerir equipa e convites deste projeto">
              <Button
                size="small"
                variant="outlined"
                startIcon={<GroupAddRounded sx={{ fontSize: 15 }} />}
                onClick={() => onOpenTeamModal(activeProject)}
                sx={{
                  display: { xs: 'none', sm: 'inline-flex' },
                  ml: 0.25,
                  py: 0.2,
                  px: 1,
                  fontSize: '0.72rem',
                  borderColor: alpha(theme.palette.primary.main, 0.32),
                }}
              >
                Equipa ({activeProject.memberCount || 1})
              </Button>
            </Tooltip>
          )}
        </Stack>
      );
    }

    if (activeGroup) {
      return (
        <Stack direction="row" spacing={0.9} sx={{ alignItems: 'center', minWidth: 0 }}>
          <Box
            sx={{
              width: 9,
              height: 9,
              borderRadius: 0.75,
              bgcolor: activeGroup.color,
              flexShrink: 0,
            }}
          />
          <Typography variant="h6" sx={{ fontSize: { xs: '0.92rem', md: '0.98rem' }, fontWeight: 800 }} noWrap>
            {activeGroup.name}
          </Typography>
          <Chip
            label="Grupo"
            size="small"
            sx={{ height: 19, fontSize: '0.64rem', fontWeight: 700, display: { xs: 'none', sm: 'inline-flex' } }}
          />
        </Stack>
      );
    }

    return (
      <Stack direction="row" spacing={0.9} sx={{ alignItems: 'center', minWidth: 0 }}>
        <Box
          sx={{
            width: 9,
            height: 9,
            borderRadius: '50%',
            bgcolor: 'primary.main',
            boxShadow: `0 0 10px ${theme.palette.primary.main}`,
            flexShrink: 0,
          }}
        />
        <Typography variant="h6" sx={{ fontSize: { xs: '0.92rem', md: '0.98rem' }, fontWeight: 800 }} noWrap>
          Todo o Espaço
        </Typography>
      </Stack>
    );
  };

  return (
    <Box
      component="header"
      sx={{
        borderBottom: `1px solid ${theme.palette.divider}`,
        bgcolor: alpha(theme.palette.background.paper, isDark ? 0.84 : 0.9),
        backdropFilter: 'blur(18px)',
        position: 'sticky',
        top: 0,
        zIndex: 20,
      }}
    >
      {/* Row 1: Primary Bar */}
      <Box
        sx={{
          px: { xs: 1.25, md: 2.5 },
          py: { xs: 1, md: 1.15 },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        {/* Left: Hamburger + Scope + Count + Presets */}
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}>
          <IconButton
            size="small"
            onClick={onOpenMobileMenu}
            sx={{
              display: { xs: 'inline-flex', md: 'none' },
              width: 38,
              height: 38,
              border: `1px solid ${theme.palette.divider}`,
            }}
            aria-label="Abrir navegação"
          >
            <MenuRounded fontSize="small" />
          </IconButton>

          {renderScopeHeader()}

          <Chip
            label={
              visibleCount === totalCount
                ? `${totalCount}`
                : `${visibleCount}/${totalCount}`
            }
            size="small"
            className="font-mono"
            sx={{
              height: 20,
              fontSize: '0.67rem',
              fontWeight: 700,
              bgcolor: alpha(theme.palette.primary.main, 0.1),
              color: 'primary.main',
              flexShrink: 0,
            }}
          />

          <Stack
            direction="row"
            spacing={0.65}
            sx={{ display: { xs: 'none', xl: 'flex' }, pl: 0.5 }}
          >
            <Chip
              label="Meus Itens (M)"
              size="small"
              clickable
              onClick={() => onTogglePreset('mine')}
              color={activePreset === 'mine' ? 'primary' : 'default'}
              variant={activePreset === 'mine' ? 'filled' : 'outlined'}
              sx={{ height: 24, fontSize: '0.7rem', fontWeight: 600 }}
            />
            <Chip
              label="Urgentes (U)"
              size="small"
              clickable
              onClick={() => onTogglePreset('urgent')}
              color={activePreset === 'urgent' ? 'primary' : 'default'}
              variant={activePreset === 'urgent' ? 'filled' : 'outlined'}
              sx={{ height: 24, fontSize: '0.7rem', fontWeight: 600 }}
            />
          </Stack>
        </Stack>

        {/* Right: Desktop full controls + Mobile compact actions */}
        <Stack direction="row" spacing={0.85} sx={{ alignItems: 'center', flexShrink: 0 }}>
          {/* Desktop Search Input */}
          <TextField
            inputRef={searchInputRef}
            size="small"
            placeholder="Filtrar rápido... (/)"
            value={filters.search}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            sx={{
              display: { xs: 'none', md: 'inline-flex' },
              width: { md: 175, lg: 205 },
              '& .MuiOutlinedInput-root': {
                height: 33,
                fontSize: '0.78rem',
                borderRadius: 2,
              },
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ fontSize: 16, color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                endAdornment: filters.search ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      aria-label="Limpar pesquisa"
                      onClick={() => onFiltersChange({ ...filters, search: '' })}
                      sx={{ p: 0.25 }}
                    >
                      <ClearRounded sx={{ fontSize: 14 }} />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />

          {/* Mobile Quick Command + New Item */}
          {onOpenCommandPalette && (
            <IconButton
              size="small"
              onClick={onOpenCommandPalette}
              aria-label="Paleta de Comandos"
              sx={{
                display: { xs: 'inline-flex', md: 'none' },
                width: 36,
                height: 36,
                border: `1px solid ${theme.palette.divider}`,
              }}
            >
              <SearchRounded fontSize="small" />
            </IconButton>
          )}

          {/* JQL Toggle */}
          <Tooltip title="Alternar Pesquisa JQL — Jira Query Language (Q)">
            <Button
              size="small"
              variant={filters.jqlMode ? 'contained' : 'outlined'}
              startIcon={<CodeRounded sx={{ fontSize: 15 }} />}
              onClick={() => onFiltersChange({ ...filters, jqlMode: !filters.jqlMode })}
              sx={{
                height: { xs: 36, md: 33 },
                minWidth: { xs: 'auto', md: 64 },
                px: { xs: 1, md: 1.25 },
                fontSize: '0.73rem',
                fontWeight: 700,
                borderColor: theme.palette.divider,
              }}
            >
              JQL
            </Button>
          </Tooltip>

          {/* Filters Popover */}
          <Badge badgeContent={activeFilterCount} color="primary">
            <Button
              size="small"
              variant="outlined"
              startIcon={<FilterListRounded sx={{ fontSize: 16 }} />}
              onClick={(e) => setFilterAnchor(e.currentTarget)}
              sx={{
                height: { xs: 36, md: 33 },
                minWidth: { xs: 36, md: 'auto' },
                px: { xs: 1, md: 1.3 },
                borderColor:
                  activeFilterCount > 0 ? theme.palette.primary.main : theme.palette.divider,
                color: activeFilterCount > 0 ? 'primary.main' : 'text.secondary',
                fontSize: '0.75rem',
                '& .MuiButton-startIcon': { mr: { xs: 0, sm: 0.75 } },
              }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Filtros
              </Box>
            </Button>
          </Badge>

          {activeFilterCount > 0 && (
            <Tooltip title="Limpar todos os filtros">
              <IconButton size="small" onClick={clearAllFilters} aria-label="Limpar filtros">
                <ClearRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          )}

          {/* Mobile Quick Create CTA */}
          {onOpenCreateIssue && canCreateIssue && (
            <IconButton
              size="small"
              onClick={onOpenCreateIssue}
              aria-label="Novo item"
              sx={{
                display: { xs: 'inline-flex', md: 'none' },
                width: 36,
                height: 36,
                background: 'var(--giro-gradient, linear-gradient(135deg, #007CFF 0%, #0052CC 100%))',
                color: 'primary.contrastText',
                boxShadow: `0 4px 12px ${alpha(theme.palette.primary.main, 0.45)}`,
              }}
            >
              <AddRounded fontSize="small" />
            </IconButton>
          )}

          {/* Swimlane Selector (Desktop Board) */}
          {view === 'board' && (
            <FormControl size="small" sx={{ minWidth: 142, display: { xs: 'none', md: 'inline-flex' } }}>
              <Select
                value={swimlaneBy}
                onChange={(e) => onSwimlaneChange(e.target.value as SwimlaneMode)}
                startAdornment={<ViewStreamRounded sx={{ fontSize: 15, mr: 0.6, color: 'text.secondary' }} />}
                sx={{ height: 33, fontSize: '0.75rem', borderRadius: 2 }}
              >
                <MenuItem value="none">Swimlane: Padrão</MenuItem>
                <MenuItem value="epic">Raiar por Épico</MenuItem>
                <MenuItem value="priority">Raiar por Prioridade</MenuItem>
                <MenuItem value="assignee">Raiar por Responsável</MenuItem>
                <MenuItem value="type">Raiar por Tipo</MenuItem>
              </Select>
            </FormControl>
          )}

          {/* Group By Selector (Desktop List) */}
          {view === 'list' && (
            <FormControl size="small" sx={{ minWidth: 142, display: { xs: 'none', md: 'inline-flex' } }}>
              <Select
                value={groupBy}
                onChange={(e) => onGroupByChange(e.target.value as GroupByMode)}
                sx={{ height: 33, fontSize: '0.75rem', borderRadius: 2 }}
              >
                <MenuItem value="status">Agrupar: Estado</MenuItem>
                <MenuItem value="epic">Agrupar: Épico</MenuItem>
                <MenuItem value="priority">Agrupar: Prioridade</MenuItem>
                <MenuItem value="type">Agrupar: Tipo</MenuItem>
                <MenuItem value="sprint">Agrupar: Sprint</MenuItem>
                <MenuItem value="assignee">Agrupar: Responsável</MenuItem>
                <MenuItem value="none">Sem Agrupamento</MenuItem>
              </Select>
            </FormControl>
          )}

          {/* View Switcher (Desktop lg+) */}
          <ToggleButtonGroup
            size="small"
            exclusive
            value={view}
            onChange={(_, next) => next && onViewChange(next)}
            sx={{
              display: { xs: 'none', lg: 'inline-flex' },
              height: 33,
              '& .MuiToggleButton-root': {
                px: 0.9,
                py: 0.45,
                border: `1px solid ${theme.palette.divider}`,
                '&.Mui-selected': {
                  bgcolor: alpha(theme.palette.primary.main, 0.16),
                  color: 'primary.main',
                },
              },
            }}
          >
            <ToggleButton value="triage" aria-label="Triagem">
              <Tooltip title="Triagem (G T)">
                <InboxRounded sx={{ fontSize: 16 }} />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="board" aria-label="Quadro">
              <Tooltip title="Quadro Kanban (G B)">
                <ViewKanbanRounded sx={{ fontSize: 16 }} />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="list" aria-label="Lista">
              <Tooltip title="Lista (G L)">
                <ViewListRounded sx={{ fontSize: 16 }} />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="roadmap" aria-label="Cronograma">
              <Tooltip title="Cronograma / Roadmap (G R)">
                <TimelineRounded sx={{ fontSize: 16 }} />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="calendar" aria-label="Calendário">
              <Tooltip title="Calendário (G C)">
                <CalendarMonthRounded sx={{ fontSize: 16 }} />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="sprints" aria-label="Sprints">
              <Tooltip title="Sprints (G S)">
                <RefreshRounded sx={{ fontSize: 16 }} />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="reports" aria-label="Relatórios">
              <Tooltip title="Relatórios & Métricas (G P)">
                <InsightsRounded sx={{ fontSize: 16 }} />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="operations" aria-label="Operações & IA">
              <Tooltip title="Automações, Releases, ITSM & Rovo IA (G A)">
                <BoltRounded sx={{ fontSize: 16 }} />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="history" aria-label="Histórico">
              <Tooltip title="Histórico (G H)">
                <HistoryRounded sx={{ fontSize: 16 }} />
              </Tooltip>
            </ToggleButton>
          </ToggleButtonGroup>

          {/* Notifications Bell */}
          <Tooltip title="Notificações & Menções">
            <IconButton
              size="small"
              aria-label="Abrir notificações"
              onClick={(e) => setNotifAnchor(e.currentTarget)}
              sx={{
                width: 33,
                height: 33,
                border: `1px solid ${
                  unreadNotifCount > 0 ? alpha(theme.palette.primary.main, 0.45) : theme.palette.divider
                }`,
                color: unreadNotifCount > 0 ? 'primary.main' : 'text.secondary',
              }}
            >
              <Badge badgeContent={unreadNotifCount} color="primary" max={99}>
                {unreadNotifCount > 0 ? (
                  <NotificationsRounded sx={{ fontSize: 17 }} />
                ) : (
                  <NotificationsNoneRounded sx={{ fontSize: 17 }} />
                )}
              </Badge>
            </IconButton>
          </Tooltip>

          <Tooltip title="Abrir Tour Guiado da App">
            <IconButton
              size="small"
              aria-label="Abrir Tour Guiado"
              onClick={onOpenTour}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                width: 33,
                height: 33,
                border: `1px solid ${alpha(theme.palette.primary.main, 0.3)}`,
                color: 'primary.main',
              }}
            >
              <ExploreRounded sx={{ fontSize: 17 }} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      {/* Mobile Compact Secondary Strip (Search + Context Control + Quick Presets) */}
      <Box
        sx={{
          display: { xs: 'flex', md: 'none' },
          alignItems: 'center',
          gap: 1,
          px: 1.25,
          pb: 1,
          overflowX: 'auto',
        }}
      >
        <TextField
          size="small"
          placeholder="Filtrar itens..."
          value={filters.search}
          onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
          sx={{
            flex: 1,
            minWidth: 145,
            '& .MuiOutlinedInput-root': {
              height: 34,
              fontSize: '0.82rem',
              borderRadius: 2,
            },
          }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded sx={{ fontSize: 16, color: 'text.secondary' }} />
                </InputAdornment>
              ),
              endAdornment: filters.search ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    aria-label="Limpar pesquisa"
                    onClick={() => onFiltersChange({ ...filters, search: '' })}
                    sx={{ p: 0.25 }}
                  >
                    <ClearRounded sx={{ fontSize: 14 }} />
                  </IconButton>
                </InputAdornment>
              ) : null,
            },
          }}
        />

        {view === 'board' && (
          <Select
            size="small"
            value={swimlaneBy}
            onChange={(e) => onSwimlaneChange(e.target.value as SwimlaneMode)}
            sx={{ height: 34, fontSize: '0.75rem', borderRadius: 2, flexShrink: 0 }}
          >
            <MenuItem value="none">Padrão</MenuItem>
            <MenuItem value="epic">Épico</MenuItem>
            <MenuItem value="priority">Prioridade</MenuItem>
            <MenuItem value="assignee">Pessoa</MenuItem>
            <MenuItem value="type">Tipo</MenuItem>
          </Select>
        )}

        {view === 'list' && (
          <Select
            size="small"
            value={groupBy}
            onChange={(e) => onGroupByChange(e.target.value as GroupByMode)}
            sx={{ height: 34, fontSize: '0.75rem', borderRadius: 2, flexShrink: 0 }}
          >
            <MenuItem value="status">Estado</MenuItem>
            <MenuItem value="epic">Épico</MenuItem>
            <MenuItem value="priority">Prioridade</MenuItem>
            <MenuItem value="type">Tipo</MenuItem>
            <MenuItem value="sprint">Sprint</MenuItem>
            <MenuItem value="assignee">Pessoa</MenuItem>
            <MenuItem value="none">Todos</MenuItem>
          </Select>
        )}

        <Chip
          label="Meus"
          size="small"
          clickable
          onClick={() => onTogglePreset('mine')}
          color={activePreset === 'mine' ? 'primary' : 'default'}
          variant={activePreset === 'mine' ? 'filled' : 'outlined'}
          sx={{ height: 30, fontSize: '0.72rem', fontWeight: 700, flexShrink: 0 }}
        />
        <Chip
          label="Urgentes"
          size="small"
          clickable
          onClick={() => onTogglePreset('urgent')}
          color={activePreset === 'urgent' ? 'primary' : 'default'}
          variant={activePreset === 'urgent' ? 'filled' : 'outlined'}
          sx={{ height: 30, fontSize: '0.72rem', fontWeight: 700, flexShrink: 0 }}
        />
      </Box>

      {/* Collapsible JQL Bar */}
      <Collapse in={Boolean(filters.jqlMode)} timeout={200} unmountOnExit>
        <Box
          sx={{
            px: { xs: 1.25, md: 2.5 },
            py: 1.15,
            borderTop: `1px solid ${theme.palette.divider}`,
            bgcolor: alpha(theme.palette.background.default, 0.7),
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}
          >
            <TextField
              fullWidth
              size="small"
              placeholder="Ex: type IN (bug, incident) AND priority = urgent ORDER BY dueDate ASC"
              value={filters.jqlQuery || ''}
              onChange={(e) => onFiltersChange({ ...filters, jqlQuery: e.target.value })}
              error={!jqlValid}
              helperText={!jqlValid ? jqlError : undefined}
              sx={{
                '& .MuiOutlinedInput-root': {
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: '0.77rem',
                },
              }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Chip
                        label={jqlValid ? 'JQL OK' : 'ERRO'}
                        size="small"
                        color={jqlValid ? 'success' : 'error'}
                        sx={{ height: 19, fontSize: '0.62rem', fontWeight: 800 }}
                      />
                    </InputAdornment>
                  ),
                  endAdornment: filters.jqlQuery ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        onClick={() => onFiltersChange({ ...filters, jqlQuery: '' })}
                      >
                        <ClearRounded sx={{ fontSize: 15 }} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />

            <Tooltip title="Escreva em português e converta automaticamente para JQL com Rovo IA">
              <Button
                size="small"
                variant="outlined"
                startIcon={<AutoAwesomeRounded fontSize="small" />}
                onClick={handleRovoNlToJql}
                disabled={rovoConverting}
                sx={{ whiteSpace: 'nowrap', minHeight: 36 }}
              >
                Rovo NL → JQL
              </Button>
            </Tooltip>

            {onSaveJqlView && (
              <Tooltip title="Guardar esta consulta JQL na barra lateral">
                <span>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<BookmarkAddRounded fontSize="small" />}
                    disabled={!jqlValid || !String(filters.jqlQuery || '').trim()}
                    onClick={(e) => {
                      setSavedViewName('');
                      setSaveViewAnchor(e.currentTarget);
                    }}
                    sx={{ whiteSpace: 'nowrap', minHeight: 36 }}
                  >
                    Guardar vista
                  </Button>
                </span>
              </Tooltip>
            )}
          </Stack>

          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', overflowX: 'auto', pb: 0.2 }}>
            <Typography
              variant="caption"
              sx={{ fontWeight: 700, color: 'text.secondary', mr: 0.5, whiteSpace: 'nowrap' }}
            >
              Consultas JQL:
            </Typography>
            {JQL_PRESET_QUERIES.map((preset) => (
              <Chip
                key={preset.label}
                label={preset.label}
                size="small"
                clickable
                onClick={() =>
                  onFiltersChange({
                    ...filters,
                    jqlMode: true,
                    jqlQuery: preset.jql,
                  })
                }
                sx={{
                  height: 24,
                  fontSize: '0.69rem',
                  fontWeight: 600,
                  bgcolor:
                    filters.jqlQuery === preset.jql
                      ? alpha(theme.palette.primary.main, 0.2)
                      : undefined,
                }}
              />
            ))}
          </Stack>
        </Box>
      </Collapse>

      {/* Save JQL View Popover */}
      <Popover
        open={Boolean(saveViewAnchor)}
        anchorEl={saveViewAnchor}
        onClose={() => setSaveViewAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { p: 1.75, width: 280, mt: 0.75, borderRadius: 2.5 } } }}
      >
        <Box
          component="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!savedViewName.trim() || !onSaveJqlView || !filters.jqlQuery?.trim()) return;
            await onSaveJqlView(savedViewName.trim(), filters.jqlQuery.trim(), view);
            setSaveViewAnchor(null);
            setSavedViewName('');
          }}
        >
          <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>
            Guardar Vista JQL
          </Typography>
          <Stack direction="row" spacing={0.75}>
            <TextField
              autoFocus
              size="small"
              fullWidth
              placeholder="Ex: Bugs Urgentes"
              value={savedViewName}
              onChange={(e) => setSavedViewName(e.target.value)}
            />
            <Button type="submit" size="small" variant="contained" disabled={!savedViewName.trim()}>
              Guardar
            </Button>
          </Stack>
        </Box>
      </Popover>

      {/* Notifications Popover */}
      <Popover
        open={Boolean(notifAnchor)}
        anchorEl={notifAnchor}
        onClose={() => setNotifAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              width: { xs: 'calc(100vw - 24px)', sm: 360 },
              maxHeight: 440,
              mt: 1,
              borderRadius: 2.5,
              display: 'flex',
              flexDirection: 'column',
            },
          },
        }}
      >
        <Stack
          direction="row"
          sx={{
            px: 2,
            py: 1.25,
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${theme.palette.divider}`,
          }}
        >
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <NotificationsRounded color="primary" fontSize="small" />
            <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
              Notificações
            </Typography>
            {unreadNotifCount > 0 && (
              <Chip label={unreadNotifCount} size="small" color="primary" sx={{ height: 18, fontSize: '0.66rem', fontWeight: 700 }} />
            )}
          </Stack>
          {unreadNotifCount > 0 && onMarkNotificationsRead && (
            <Button
              size="small"
              startIcon={<DoneAllRounded sx={{ fontSize: 14 }} />}
              onClick={() => onMarkNotificationsRead({ all: true })}
              sx={{ fontSize: '0.7rem', py: 0.2 }}
            >
              Marcar lidas
            </Button>
          )}
        </Stack>
        <Box sx={{ overflowY: 'auto', flex: 1 }}>
          {notifications.length === 0 ? (
            <Box sx={{ py: 4, px: 2, textAlign: 'center' }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Sem notificações recentes
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Menções (@nome), atribuições, aprovações e convites aparecem aqui em tempo real.
              </Typography>
            </Box>
          ) : (
            notifications.map((n) => {
              const unread = !n.readAt;
              return (
                <Box
                  key={n.id}
                  onClick={() => {
                    if (unread && onMarkNotificationsRead) {
                      onMarkNotificationsRead({ ids: [n.id] });
                    }
                    onSelectNotification?.(n);
                    setNotifAnchor(null);
                  }}
                  sx={{
                    px: 2,
                    py: 1.25,
                    cursor: 'pointer',
                    borderBottom: `1px solid ${theme.palette.divider}`,
                    bgcolor: unread ? alpha(theme.palette.primary.main, isDark ? 0.1 : 0.06) : 'transparent',
                    '&:hover': {
                      bgcolor: alpha(theme.palette.primary.main, isDark ? 0.14 : 0.09),
                    },
                  }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <Typography sx={{ fontSize: '0.8rem', fontWeight: unread ? 700 : 600 }}>
                      {n.title}
                    </Typography>
                    {unread && (
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'primary.main', mt: 0.7, flexShrink: 0 }} />
                    )}
                  </Stack>
                  {n.body && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        mt: 0.25,
                      }}
                    >
                      {n.body}
                    </Typography>
                  )}
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem', display: 'block', mt: 0.4 }}>
                    {new Date(n.createdAt).toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </Typography>
                </Box>
              );
            })
          )}
        </Box>
      </Popover>

      {/* Filter Menu Popover */}
      <Menu
        anchorEl={filterAnchor}
        open={Boolean(filterAnchor)}
        onClose={() => setFilterAnchor(null)}
        slotProps={{
          paper: {
            sx: {
              width: { xs: 'calc(100vw - 24px)', sm: 330 },
              maxWidth: 340,
              p: 2,
              mt: 1,
            },
          },
        }}
      >
        <Stack spacing={1.75}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
              Filtros Avançados
            </Typography>
            {activeFilterCount > 0 && (
              <Button size="small" onClick={clearAllFilters} sx={{ fontSize: '0.72rem' }}>
                Repor
              </Button>
            )}
          </Stack>

          <Box>
            <Typography
              variant="caption"
              sx={{ color: 'text.secondary', fontWeight: 700, display: 'block', mb: 0.75 }}
            >
              Estado
            </Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.6 }}>
              {ISSUE_STATUSES.map((s) => {
                const selected = filters.statuses.includes(s.value);
                return (
                  <Chip
                    key={s.value}
                    icon={<StatusIcon status={s.value} size={12} />}
                    label={s.label}
                    size="small"
                    clickable
                    onClick={() => toggleStatusFilter(s.value)}
                    sx={{
                      height: 26,
                      fontSize: '0.72rem',
                      bgcolor: selected ? alpha(theme.palette.primary.main, 0.18) : 'transparent',
                      border: `1px solid ${
                        selected ? theme.palette.primary.main : theme.palette.divider
                      }`,
                    }}
                  />
                );
              })}
            </Stack>
          </Box>

          <Box>
            <Typography
              variant="caption"
              sx={{ color: 'text.secondary', fontWeight: 700, display: 'block', mb: 0.75 }}
            >
              Prioridade
            </Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.6 }}>
              {ISSUE_PRIORITIES.map((p) => {
                const selected = filters.priorities.includes(p.value);
                return (
                  <Chip
                    key={p.value}
                    icon={<PriorityIcon priority={p.value} size={12} />}
                    label={p.label}
                    size="small"
                    clickable
                    onClick={() => togglePriorityFilter(p.value)}
                    sx={{
                      height: 26,
                      fontSize: '0.72rem',
                      bgcolor: selected ? alpha(theme.palette.primary.main, 0.18) : 'transparent',
                      border: `1px solid ${
                        selected ? theme.palette.primary.main : theme.palette.divider
                      }`,
                    }}
                  />
                );
              })}
            </Stack>
          </Box>

          <Divider />

          <FormControl size="small" fullWidth>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, mb: 0.5 }}>
              Responsável
            </Typography>
            <Select
              value={filters.assigneeId}
              onChange={(e) => onFiltersChange({ ...filters, assigneeId: e.target.value })}
              sx={{ fontSize: '0.8rem' }}
            >
              <MenuItem value="all">Qualquer responsável</MenuItem>
              <MenuItem value="unassigned">Sem responsável</MenuItem>
              {users.map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Avatar sx={{ width: 18, height: 18, fontSize: '0.6rem', bgcolor: u.color }}>
                      {u.initials}
                    </Avatar>
                    <span>{u.name}</span>
                  </Stack>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" fullWidth>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, mb: 0.5 }}>
              Etiqueta
            </Typography>
            <Select
              value={filters.labelId}
              onChange={(e) => onFiltersChange({ ...filters, labelId: e.target.value })}
              sx={{ fontSize: '0.8rem' }}
            >
              <MenuItem value="all">Todas as etiquetas</MenuItem>
              {labels.map((l) => (
                <MenuItem key={l.id} value={l.id}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: l.color }} />
                    <span>{l.name}</span>
                  </Stack>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" fullWidth>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, mb: 0.5 }}>
              Ciclo / Sprint
            </Typography>
            <Select
              value={filters.sprintFilter}
              onChange={(e) => onFiltersChange({ ...filters, sprintFilter: e.target.value })}
              sx={{ fontSize: '0.8rem' }}
            >
              <MenuItem value="all">Todos os sprints</MenuItem>
              <MenuItem value="active">Sprint Ativo</MenuItem>
              <MenuItem value="none">Sem Sprint (Backlog)</MenuItem>
              {sprints.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Menu>
    </Box>
  );
}
