import React, { useState } from 'react';
import {
  AppBar,
  Badge,
  Box,
  Button,
  Chip,
  Collapse,
  FormControl,
  IconButton,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  AddRounded,
  CloseRounded,
  CompressRounded,
  ExpandRounded,
  FilterListRounded,
  GroupAddRounded,
  MailOutlineRounded,
  MenuOpenRounded,
  SearchRounded,
  VisibilityRounded,
} from '@mui/icons-material';
import type {
  DensityMode,
  FilterState,
  GroupByMode,
  Label,
  Project,
  ProjectGroup,
  ScopeSelection,
  Sprint,
  User,
  ViewMode,
} from '../types';
import { PRIORITY_META, PRIORITY_ORDER } from '../types';

interface TopBarProps {
  view: ViewMode;
  scope: ScopeSelection;
  groups: ProjectGroup[];
  selectedProject?: Project;
  activeProjectForTeam?: Project;
  teamCount: number;
  pendingInvitesCount: number;
  canCreateIssue: boolean;
  isReadOnlyViewer: boolean;
  filteredCount: number;
  totalCount: number;
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  onResetFilters: () => void;
  users: User[];
  labels: Label[];
  sprints: Sprint[];
  density: DensityMode;
  onToggleDensity: () => void;
  groupBy: GroupByMode;
  onChangeGroupBy: (g: GroupByMode) => void;
  onOpenCreate: () => void;
  onOpenTeam: (p: Project) => void;
  onOpenInvites: () => void;
  onToggleSidebar: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

const VIEW_TITLES: Record<ViewMode, string> = {
  triage: 'Triagem Rápida',
  board: 'Quadro Kanban',
  list: 'Lista de Tarefas',
  sprints: 'Ciclos & Backlog',
  history: 'Histórico do Projeto',
};

export function TopBar({
  view,
  scope,
  groups,
  selectedProject,
  activeProjectForTeam,
  teamCount,
  pendingInvitesCount,
  canCreateIssue,
  isReadOnlyViewer,
  filteredCount,
  totalCount,
  filters,
  onChangeFilters,
  onResetFilters,
  users,
  labels,
  sprints,
  density,
  onToggleDensity,
  groupBy,
  onChangeGroupBy,
  onOpenCreate,
  onOpenTeam,
  onOpenInvites,
  onToggleSidebar,
  searchInputRef,
}: TopBarProps) {
  const theme = useTheme();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const groupMap = new Map(groups.map((g) => [g.id, g]));

  function getGroupBreadcrumb(groupId: string | null): ProjectGroup[] {
    const trail: ProjectGroup[] = [];
    let curr = groupId;
    const seen = new Set<string>();
    while (curr && !seen.has(curr)) {
      seen.add(curr);
      const g = groupMap.get(curr);
      if (!g) break;
      trail.unshift(g);
      curr = g.parentId;
    }
    return trail;
  }

  const groupTrail =
    scope.type === 'group'
      ? getGroupBreadcrumb(scope.id)
      : selectedProject?.groupId
      ? getGroupBreadcrumb(selectedProject.groupId)
      : [];

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.priorities.length > 0 ||
    filters.assigneeId !== 'all' ||
    filters.labelId !== 'all' ||
    filters.sprintFilter !== 'all';

  return (
    <AppBar
      position="static"
      color="transparent"
      elevation={0}
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: alpha(theme.palette.background.paper, 0.85),
        backdropFilter: 'blur(14px)',
      }}
    >
      <Toolbar variant="dense" sx={{ minHeight: 54, justifyContent: 'space-between', gap: { xs: 0.75, sm: 1.5 }, px: { xs: 1.25, sm: 2 } }}>
        <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}>
          <Tooltip title="Alternar barra lateral ([)">
            <IconButton size="small" onClick={onToggleSidebar}>
              <MenuOpenRounded fontSize="small" />
            </IconButton>
          </Tooltip>

          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0, overflow: 'hidden' }}>
            {groupTrail.map((g) => (
              <Stack key={g.id} direction="row" spacing={0.5} sx={{ alignItems: 'center', flexShrink: 0, display: { xs: 'none', sm: 'flex' } }}>
                <Chip
                  size="small"
                  label={g.name}
                  sx={{
                    height: 22,
                    fontSize: 11,
                    bgcolor: alpha(g.color, 0.16),
                    color: g.color,
                    border: `1px solid ${alpha(g.color, 0.3)}`,
                  }}
                />
                <Typography color="text.disabled" variant="caption">/</Typography>
              </Stack>
            ))}

            {selectedProject && (
              <>
                <Chip
                  size="small"
                  label={`${selectedProject.key}`}
                  sx={{
                    display: { xs: 'inline-flex', sm: 'none' },
                    height: 21,
                    fontSize: 10.5,
                    bgcolor: alpha(selectedProject.color, 0.16),
                    color: selectedProject.color,
                  }}
                />
                <Chip
                  size="small"
                  label={`${selectedProject.key} · ${selectedProject.name}`}
                  sx={{
                    display: { xs: 'none', sm: 'inline-flex' },
                    height: 22,
                    fontSize: 11,
                    bgcolor: alpha(selectedProject.color, 0.16),
                    color: selectedProject.color,
                  }}
                />
                <Typography color="text.disabled" variant="caption" sx={{ display: { xs: 'none', sm: 'inline' } }}>/</Typography>
              </>
            )}

            {scope.type === 'all' && (
              <>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: { xs: 'none', sm: 'inline' } }}>
                  Todos
                </Typography>
                <Typography color="text.disabled" variant="caption" sx={{ display: { xs: 'none', sm: 'inline' } }}>/</Typography>
              </>
            )}

            <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, fontSize: { xs: 13, sm: 14 } }}>
              {VIEW_TITLES[view]}
            </Typography>
            <Chip
              size="small"
              label={filteredCount === totalCount ? totalCount : `${filteredCount}/${totalCount}`}
              className="font-mono"
              sx={{ height: 20, fontSize: 11, display: { xs: 'none', sm: 'inline-flex' } }}
            />
          </Stack>
        </Stack>

        <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} sx={{ alignItems: 'center', flexShrink: 0 }}>
          <Tooltip title="Pesquisar">
            <IconButton
              size="small"
              onClick={() => setMobileSearchOpen((v) => !v)}
              color={mobileSearchOpen || filters.search ? 'primary' : 'default'}
              sx={{
                display: { xs: 'inline-flex', md: 'none' },
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                height: 32,
                width: 32,
              }}
            >
              <SearchRounded fontSize="small" />
            </IconButton>
          </Tooltip>

          <TextField
            inputRef={searchInputRef}
            size="small"
            value={filters.search}
            onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
            placeholder="Procurar chave ou título... (/)"
            sx={{
              display: { xs: 'none', md: 'flex' },
              width: 240,
              '& .MuiInputBase-root': { height: 34, fontSize: 12.5, borderRadius: 2.5 },
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ fontSize: 17, color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                endAdornment: filters.search ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => onChangeFilters({ ...filters, search: '' })}>
                      <CloseRounded sx={{ fontSize: 14 }} />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />

          <Tooltip title={`Densidade: ${density === 'comfortable' ? 'Confortável' : 'Compacto'}`}>
            <IconButton
              size="small"
              onClick={onToggleDensity}
              color={density === 'compact' ? 'primary' : 'default'}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                height: 34,
                width: 34,
              }}
            >
              {density === 'compact' ? <CompressRounded fontSize="small" /> : <ExpandRounded fontSize="small" />}
            </IconButton>
          </Tooltip>

          <Tooltip title="Convites recebidos">
            <IconButton
              size="small"
              onClick={onOpenInvites}
              sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                height: { xs: 32, sm: 34 },
                width: { xs: 32, sm: 34 },
              }}
            >
              <Badge badgeContent={pendingInvitesCount} color="primary" max={9}>
                <MailOutlineRounded fontSize="small" />
              </Badge>
            </IconButton>
          </Tooltip>

          {activeProjectForTeam && (
            <>
              <Tooltip title={`Equipa (${teamCount})`}>
                <IconButton
                  size="small"
                  onClick={() => onOpenTeam(activeProjectForTeam)}
                  sx={{
                    display: { xs: 'inline-flex', sm: 'none' },
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 2,
                    height: 32,
                    width: 32,
                  }}
                >
                  <Badge badgeContent={teamCount} color="primary" max={99}>
                    <GroupAddRounded fontSize="small" />
                  </Badge>
                </IconButton>
              </Tooltip>
              <Button
                size="small"
                variant="outlined"
                startIcon={<GroupAddRounded />}
                onClick={() => onOpenTeam(activeProjectForTeam)}
                sx={{ height: 34, fontSize: 12, display: { xs: 'none', sm: 'inline-flex' } }}
              >
                Equipa ({teamCount})
              </Button>
            </>
          )}

          {isReadOnlyViewer ? (
            <Chip
              size="small"
              icon={<VisibilityRounded sx={{ fontSize: 15 }} />}
              label="Leitura"
              variant="outlined"
              color="primary"
              sx={{ height: 30 }}
            />
          ) : (
            <Button
              variant="contained"
              size="small"
              startIcon={<AddRounded />}
              disabled={!canCreateIssue}
              onClick={onOpenCreate}
              sx={{ height: { xs: 32, sm: 34 }, px: { xs: 1.15, sm: 1.75 }, fontSize: 12.5, minWidth: 'auto' }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Nova Tarefa
              </Box>
              <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                Nova
              </Box>
              <Box
                component="kbd"
                className="font-mono"
                sx={{
                  ml: 1,
                  px: 0.6,
                  py: 0.1,
                  borderRadius: 1,
                  bgcolor: 'rgba(255,255,255,0.2)',
                  fontSize: 10,
                  display: { xs: 'none', md: 'inline-block' },
                }}
              >
                C
              </Box>
            </Button>
          )}
        </Stack>
      </Toolbar>

      <Collapse in={mobileSearchOpen}>
        <Box sx={{ px: 1.5, pb: 1, display: { xs: 'block', md: 'none' } }}>
          <TextField
            fullWidth
            size="small"
            value={filters.search}
            onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
            placeholder="Procurar chave ou título..."
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ fontSize: 17, color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                endAdornment: filters.search ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => onChangeFilters({ ...filters, search: '' })}>
                      <CloseRounded sx={{ fontSize: 14 }} />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />
        </Box>
      </Collapse>

      {(view === 'board' || view === 'list') && (
        <Box
          sx={{
            px: 2,
            py: 0.85,
            borderTop: 1,
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            overflowX: 'auto',
          }}
        >
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'text.secondary', mr: 0.5, flexShrink: 0 }}>
            <FilterListRounded sx={{ fontSize: 16 }} />
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              Filtros
            </Typography>
          </Stack>

          <FormControl size="small" sx={{ flexShrink: 0 }}>
            <Select<string>
              value={filters.priorities[0] || 'all'}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  priorities: e.target.value === 'all' ? [] : [e.target.value as any],
                })
              }
              sx={{ height: 28, fontSize: 12, borderRadius: 2 }}
            >
              <MenuItem value="all">Prioridade: Todas</MenuItem>
              {PRIORITY_ORDER.map((p) => (
                <MenuItem key={p} value={p}>
                  {PRIORITY_META[p].label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ flexShrink: 0 }}>
            <Select
              value={filters.assigneeId}
              onChange={(e) => onChangeFilters({ ...filters, assigneeId: e.target.value })}
              sx={{ height: 28, fontSize: 12, borderRadius: 2 }}
            >
              <MenuItem value="all">Responsável: Todos</MenuItem>
              <MenuItem value="unassigned">Sem responsável</MenuItem>
              {users.map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  {u.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ flexShrink: 0 }}>
            <Select
              value={filters.sprintFilter}
              onChange={(e) => onChangeFilters({ ...filters, sprintFilter: e.target.value })}
              sx={{ height: 28, fontSize: 12, borderRadius: 2 }}
            >
              <MenuItem value="all">Ciclo: Todos</MenuItem>
              <MenuItem value="active">Ciclo Ativo</MenuItem>
              <MenuItem value="backlog">Apenas Backlog</MenuItem>
              {sprints.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ flexShrink: 0 }}>
            <Select
              value={filters.labelId}
              onChange={(e) => onChangeFilters({ ...filters, labelId: e.target.value })}
              sx={{ height: 28, fontSize: 12, borderRadius: 2 }}
            >
              <MenuItem value="all">Etiqueta: Todas</MenuItem>
              {labels.map((l) => (
                <MenuItem key={l.id} value={l.id}>
                  {l.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {view === 'list' && (
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', ml: 'auto', pl: 1, flexShrink: 0 }}>
              <Typography variant="caption" color="text.secondary">
                Agrupar:
              </Typography>
              <FormControl size="small" sx={{ flexShrink: 0 }}>
                <Select
                  value={groupBy}
                  onChange={(e) => onChangeGroupBy(e.target.value as GroupByMode)}
                  sx={{ height: 28, fontSize: 12, borderRadius: 2 }}
                >
                  <MenuItem value="status">Por Estado</MenuItem>
                  <MenuItem value="priority">Por Prioridade</MenuItem>
                  <MenuItem value="sprint">Por Ciclo</MenuItem>
                  <MenuItem value="assignee">Por Responsável</MenuItem>
                </Select>
              </FormControl>
            </Stack>
          )}

          {hasActiveFilters && (
            <Chip
              size="small"
              label="Limpar"
              onDelete={onResetFilters}
              onClick={onResetFilters}
              color="secondary"
              variant="outlined"
              sx={{ height: 26, flexShrink: 0 }}
            />
          )}
        </Box>
      )}
    </AppBar>
  );
}
