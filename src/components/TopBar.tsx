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
  AutoAwesomeRounded,
  BoltRounded,
  CalendarMonthRounded,
  ClearRounded,
  CodeRounded,
  ExploreRounded,
  FilterListRounded,
  GroupAddRounded,
  HistoryRounded,
  InboxRounded,
  InsightsRounded,
  MenuRounded,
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
}: TopBarProps) {
  const theme = useTheme();
  const [filterAnchor, setFilterAnchor] = useState<null | HTMLElement>(null);
  const [rovoConverting, setRovoConverting] = useState(false);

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

  // Breadcrumb trail for current scope
  const renderScopeHeader = () => {
    if (activeProject) {
      const parentGroup = groups.find((g) => g.id === activeProject.groupId);
      return (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Box
            sx={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              bgcolor: activeProject.color,
              boxShadow: `0 0 10px ${activeProject.color}`,
            }}
          />
          {parentGroup && (
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', fontWeight: 600, display: { xs: 'none', sm: 'inline' } }}
            >
              {parentGroup.name} /
            </Typography>
          )}
          <Typography variant="h6" sx={{ fontSize: '0.96rem', fontWeight: 700 }} noWrap>
            {activeProject.name}
          </Typography>
          <Chip
            label={(activeProject.template || 'scrum').toUpperCase()}
            size="small"
            sx={{
              height: 19,
              fontSize: '0.62rem',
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
                  ml: 0.5,
                  py: 0.25,
                  px: 1,
                  fontSize: '0.72rem',
                  borderColor: alpha(theme.palette.primary.main, 0.35),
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
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Box
            sx={{
              width: 10,
              height: 10,
              borderRadius: 0.8,
              bgcolor: activeGroup.color,
            }}
          />
          <Typography variant="h6" sx={{ fontSize: '0.96rem', fontWeight: 700 }} noWrap>
            {activeGroup.name}
          </Typography>
          <Chip
            label="Grupo"
            size="small"
            sx={{ height: 19, fontSize: '0.65rem', fontWeight: 700 }}
          />
        </Stack>
      );
    }

    return (
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <Box
          sx={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            bgcolor: 'primary.main',
            boxShadow: `0 0 10px ${theme.palette.primary.main}`,
          }}
        />
        <Typography variant="h6" sx={{ fontSize: '0.96rem', fontWeight: 700 }} noWrap>
          Todo o Espaço
        </Typography>
      </Stack>
    );
  };

  return (
    <Box
      sx={{
        borderBottom: `1px solid ${theme.palette.divider}`,
        bgcolor: alpha(theme.palette.background.paper, 0.82),
        backdropFilter: 'blur(14px)',
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}
    >
      <Box
        sx={{
          px: { xs: 1.5, md: 3 },
          py: 1.25,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        {/* Left: Mobile drawer trigger + Breadcrumb + Count + Quick Presets */}
        <Stack direction="row" spacing={1.2} sx={{ alignItems: "center", minWidth: 0 }}>
          <IconButton
            size="small"
            onClick={onOpenMobileMenu}
            sx={{ display: { xs: 'inline-flex', md: 'none' } }}
            aria-label="Abrir navegação"
          >
            <MenuRounded fontSize="small" />
          </IconButton>

          {renderScopeHeader()}

          <Chip
            label={
              visibleCount === totalCount
                ? `${totalCount}`
                : `${visibleCount} / ${totalCount}`
            }
            size="small"
            sx={{
              height: 20,
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: '0.68rem',
              fontWeight: 600,
              bgcolor: alpha(theme.palette.text.primary, 0.06),
            }}
          />

          <Stack
            direction="row"
            spacing={0.75}
             sx={{ display: { xs: 'none', xl: 'flex' }, pl: 0.5 }}
          >
            <Chip
              label="Meus Itens (M)"
              size="small"
              clickable
              onClick={() => onTogglePreset('mine')}
              color={activePreset === 'mine' ? 'primary' : 'default'}
              variant={activePreset === 'mine' ? 'filled' : 'outlined'}
              sx={{ height: 24, fontSize: '0.71rem', fontWeight: 600 }}
            />
            <Chip
              label="Urgentes (U)"
              size="small"
              clickable
              onClick={() => onTogglePreset('urgent')}
              color={activePreset === 'urgent' ? 'primary' : 'default'}
              variant={activePreset === 'urgent' ? 'filled' : 'outlined'}
              sx={{ height: 24, fontSize: '0.71rem', fontWeight: 600 }}
            />
          </Stack>
        </Stack>

        {/* Right: Search, JQL toggle, Filters, Swimlanes, View Switcher */}
        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
          {/* Search Input */}
          <TextField
            inputRef={searchInputRef}
            size="small"
            placeholder="Filtrar rápido... (/)"
            value={filters.search}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            sx={{
              width: { xs: 145, sm: 200 },
              '& .MuiOutlinedInput-root': {
                height: 32,
                fontSize: '0.79rem',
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

          {/* JQL Mode Toggle Button */}
          <Tooltip title="Alternar Pesquisa JQL — Jira Query Language (Q)">
            <Button
              size="small"
              variant={filters.jqlMode ? 'contained' : 'outlined'}
              startIcon={<CodeRounded sx={{ fontSize: 16 }} />}
              onClick={() =>
                onFiltersChange({ ...filters, jqlMode: !filters.jqlMode })
              }
              sx={{
                height: 32,
                fontSize: '0.74rem',
                fontWeight: 700,
                borderColor: theme.palette.divider,
              }}
            >
              JQL
            </Button>
          </Tooltip>

          {/* Filter Popover Trigger */}
          <Badge badgeContent={activeFilterCount} color="primary">
            <Button
              size="small"
              variant="outlined"
              startIcon={<FilterListRounded sx={{ fontSize: 16 }} />}
              onClick={(e) => setFilterAnchor(e.currentTarget)}
              sx={{
                height: 32,
                borderColor:
                  activeFilterCount > 0
                    ? theme.palette.primary.main
                    : theme.palette.divider,
                color: activeFilterCount > 0 ? 'primary.main' : 'text.secondary',
                fontSize: '0.76rem',
              }}
            >
              Filtros
            </Button>
          </Badge>

          {activeFilterCount > 0 && (
            <Tooltip title="Limpar todos os filtros">
              <IconButton size="small" onClick={clearAllFilters}>
                <ClearRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          )}

          {/* Swimlane Selector when in Board View */}
          {view === 'board' && (
            <FormControl size="small" sx={{ minWidth: 140, display: { xs: 'none', sm: 'inline-flex' } }}>
              <Select
                value={swimlaneBy}
                onChange={(e) => onSwimlaneChange(e.target.value as SwimlaneMode)}
                startAdornment={<ViewStreamRounded sx={{ fontSize: 15, mr: 0.6, color: 'text.secondary' }} />}
                sx={{ height: 32, fontSize: '0.75rem', borderRadius: 2 }}
              >
                <MenuItem value="none">Swimlane: Padrão</MenuItem>
                <MenuItem value="epic">Raiar por Épico</MenuItem>
                <MenuItem value="priority">Raiar por Prioridade</MenuItem>
                <MenuItem value="assignee">Raiar por Responsável</MenuItem>
                <MenuItem value="type">Raiar por Tipo</MenuItem>
              </Select>
            </FormControl>
          )}

          {/* Group By selector when in List view */}
          {view === 'list' && (
            <FormControl size="small" sx={{ minWidth: 138 }}>
              <Select
                value={groupBy}
                onChange={(e) => onGroupByChange(e.target.value as GroupByMode)}
                sx={{ height: 32, fontSize: '0.76rem', borderRadius: 2 }}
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

          {/* View Switcher */}
          <ToggleButtonGroup
            size="small"
            exclusive
            value={view}
            onChange={(_, next) => next && onViewChange(next)}
            sx={{
              display: { xs: 'none', lg: 'inline-flex' },
              height: 32,
              '& .MuiToggleButton-root': {
                px: 1,
                py: 0.5,
                border: `1px solid ${theme.palette.divider}`,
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

          <Tooltip title="Abrir Tour Guiado da App">
            <IconButton
              size="small"
              onClick={onOpenTour}
              sx={{
                border: `1px solid ${alpha(theme.palette.primary.main, 0.35)}`,
                color: 'primary.main',
              }}
            >
              <ExploreRounded sx={{ fontSize: 17 }} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      {/* Collapsible JQL Bar */}
      <Collapse in={Boolean(filters.jqlMode)} timeout="auto" unmountOnExit>
        <Box
          sx={{
            px: { xs: 1.5, md: 3 },
            py: 1.1,
            borderTop: `1px solid ${theme.palette.divider}`,
            bgcolor: alpha(theme.palette.background.default, 0.65),
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
          }}
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}>
            <TextField
              fullWidth
              size="small"
              placeholder='Ex: type IN (bug, incident) AND priority = urgent ORDER BY dueDate ASC'
              value={filters.jqlQuery || ''}
              onChange={(e) =>
                onFiltersChange({ ...filters, jqlQuery: e.target.value })
              }
              error={!jqlValid}
              helperText={!jqlValid ? jqlError : undefined}
              sx={{
                '& .MuiOutlinedInput-root': {
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: '0.76rem',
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
                sx={{ whiteSpace: 'nowrap', height: 34 }}
              >
                Rovo NL → JQL
              </Button>
            </Tooltip>
          </Stack>

          <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", overflowX: 'auto', pb: 0.2 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', mr: 0.5, whiteSpace: 'nowrap' }}>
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
                  height: 22,
                  fontSize: '0.68rem',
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

      {/* Filter Menu Popover */}
      <Menu
        anchorEl={filterAnchor}
        open={Boolean(filterAnchor)}
        onClose={() => setFilterAnchor(null)}
        slotProps={{
          paper: {
            sx: {
              width: 320,
              p: 2,
              mt: 1,
            },
          },
        }}
      >
        <Stack spacing={1.75}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Filtros Avançados
            </Typography>
            {activeFilterCount > 0 && (
              <Button size="small" onClick={clearAllFilters} sx={{ fontSize: '0.72rem' }}>
                Repor
              </Button>
            )}
          </Stack>

          {/* Status Chips */}
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75 }}>
              Estado
            </Typography>
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.6 }}>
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
                      height: 24,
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

          {/* Priority Chips */}
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75 }}>
              Prioridade
            </Typography>
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.6 }}>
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
                      height: 24,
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

          {/* Assignee Select */}
          <FormControl size="small" fullWidth>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.5 }}>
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
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Avatar sx={{ width: 18, height: 18, fontSize: '0.6rem', bgcolor: u.color }}>
                      {u.initials}
                    </Avatar>
                    <span>{u.name}</span>
                  </Stack>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Label Select */}
          <FormControl size="small" fullWidth>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.5 }}>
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
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: l.color }} />
                    <span>{l.name}</span>
                  </Stack>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Sprint Select */}
          <FormControl size="small" fullWidth>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.5 }}>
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
