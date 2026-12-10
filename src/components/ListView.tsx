import { useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  Collapse,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AddRounded,
  CalendarTodayRounded,
  CheckBoxOutlined,
  ChevronRightRounded,
  DeleteOutlineRounded,
  ExpandMoreRounded,
} from '@mui/icons-material';
import type {
  GroupByMode,
  Issue,
  Label,
  Project,
  Sprint,
  User,
} from '../types';
import { ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES } from '../types';
import { PriorityIcon, StatusIcon, TypeIcon } from './Icons';

interface ListViewProps {
  issues: Issue[];
  projects: Project[];
  users: User[];
  labels: Label[];
  sprints: Sprint[];
  groupBy: GroupByMode;
  activeIssueId: string | null;
  focusedIssueId: string | null;
  selectedIds: string[];
  density: 'compact' | 'comfortable';
  onSelectIssue: (id: string) => void;
  onFocusIssue: (id: string) => void;
  onToggleSelectId: (id: string) => void;
  onClearSelection: () => void;
  onUpdateIssue: (id: string, patch: Partial<Issue>) => void;
  onBulkUpdate: (ids: string[], patch: Partial<Issue>) => void;
  onBulkDelete: (ids: string[]) => void;
  onOpenCreate: () => void;
}

interface IssueGroup {
  key: string;
  label: string;
  icon?: React.ReactNode;
  items: Issue[];
}

export function ListView({
  issues,
  projects,
  users,
  labels,
  sprints,
  groupBy,
  activeIssueId,
  focusedIssueId,
  selectedIds,
  density,
  onSelectIssue,
  onFocusIssue,
  onToggleSelectId,
  onClearSelection,
  onUpdateIssue,
  onBulkUpdate,
  onBulkDelete,
  onOpenCreate,
}: ListViewProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [statusAnchor, setStatusAnchor] = useState<{ el: HTMLElement; issueId: string } | null>(null);
  const [priorityAnchor, setPriorityAnchor] = useState<{ el: HTMLElement; issueId: string } | null>(null);
  const [bulkStatusAnchor, setBulkStatusAnchor] = useState<null | HTMLElement>(null);
  const [bulkPriorityAnchor, setBulkPriorityAnchor] = useState<null | HTMLElement>(null);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const buildGroups = (): IssueGroup[] => {
    if (groupBy === 'status') {
      return ISSUE_STATUSES.map((s) => ({
        key: s.value,
        label: s.label,
        icon: <StatusIcon status={s.value} size={14} />,
        items: issues.filter((i) => i.status === s.value),
      })).filter((g) => g.items.length > 0);
    }

    if (groupBy === 'epic') {
      const epics = issues.filter((i) => i.type === 'epic');
      const epicGroups: IssueGroup[] = epics.map((ep) => ({
        key: ep.id,
        label: `${ep.identifier} · ${ep.title}`,
        icon: <TypeIcon type="epic" size={14} />,
        items: issues.filter((i) => i.epicId === ep.id || i.id === ep.id),
      }));
      const unlinked = issues.filter((i) => !i.epicId && i.type !== 'epic');
      if (unlinked.length > 0) {
        epicGroups.push({
          key: 'no-epic',
          label: 'Sem Épico Associado',
          items: unlinked,
        });
      }
      return epicGroups.filter((g) => g.items.length > 0);
    }

    if (groupBy === 'type') {
      return ISSUE_TYPES.map((t) => ({
        key: t.value,
        label: t.label,
        icon: <TypeIcon type={t.value} size={14} />,
        items: issues.filter((i) => i.type === t.value),
      })).filter((g) => g.items.length > 0);
    }

    if (groupBy === 'priority') {
      return ISSUE_PRIORITIES.map((p) => ({
        key: p.value,
        label: p.label,
        icon: <PriorityIcon priority={p.value} size={14} />,
        items: issues.filter((i) => i.priority === p.value),
      })).filter((g) => g.items.length > 0);
    }

    if (groupBy === 'sprint') {
      const sprintGroups: IssueGroup[] = sprints.map((sp) => ({
        key: sp.id,
        label: sp.name,
        items: issues.filter((i) => i.sprintId === sp.id),
      }));
      const backlogItems = issues.filter((i) => !i.sprintId);
      if (backlogItems.length > 0) {
        sprintGroups.push({
          key: 'no-sprint',
          label: 'Sem Sprint (Backlog)',
          items: backlogItems,
        });
      }
      return sprintGroups.filter((g) => g.items.length > 0);
    }

    if (groupBy === 'assignee') {
      const userGroups: IssueGroup[] = users.map((u) => ({
        key: u.id,
        label: u.name,
        icon: (
          <Avatar sx={{ width: 16, height: 16, fontSize: '0.55rem', bgcolor: u.color }}>
            {u.initials}
          </Avatar>
        ),
        items: issues.filter((i) => i.assigneeId === u.id),
      }));
      const unassigned = issues.filter((i) => !i.assigneeId);
      if (unassigned.length > 0) {
        userGroups.push({
          key: 'unassigned',
          label: 'Sem responsável',
          items: unassigned,
        });
      }
      return userGroups.filter((g) => g.items.length > 0);
    }

    return [
      {
        key: 'all',
        label: 'Todos os Itens',
        items: issues,
      },
    ];
  };

  const groups = buildGroups();
  const rowPy = density === 'compact' ? 0.7 : 1.05;

  return (
    <Box sx={{ p: { xs: 1.25, md: 2.5 }, pb: { xs: 12, md: 10 } }}>
      {issues.length === 0 ? (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 4, md: 6 },
            textAlign: 'center',
            borderRadius: 3,
            bgcolor: alpha(theme.palette.background.paper, 0.8),
          }}
        >
          <Typography variant="h6" sx={{ mb: 0.75, fontWeight: 800 }}>
            Nenhum item encontrado
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2.5 }}>
            Ajuste os filtros ativos, consulta JQL ou crie um novo item.
          </Typography>
          <Button variant="contained" startIcon={<AddRounded />} onClick={onOpenCreate}>
            Criar Novo Item (C)
          </Button>
        </Paper>
      ) : (
        <Stack spacing={2}>
          {groups.map((grp) => {
            const isCollapsed = Boolean(collapsedGroups[grp.key]);
            const groupPoints = grp.items.reduce((acc, i) => acc + (i.estimate || 0), 0);

            return (
              <Paper
                key={grp.key}
                variant="outlined"
                sx={{
                  borderRadius: 3,
                  overflow: 'hidden',
                  bgcolor: 'background.paper',
                }}
              >
                {/* Group Header */}
                <Stack
                  direction="row"
                  onClick={() => toggleGroup(grp.key)}
                  sx={{
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: { xs: 1.5, md: 2 },
                    py: 1.1,
                    cursor: 'pointer',
                    bgcolor: alpha(theme.palette.background.default, isDark ? 0.35 : 0.45),
                    borderBottom: isCollapsed ? 'none' : `1px solid ${theme.palette.divider}`,
                    userSelect: 'none',
                  }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                    {isCollapsed ? (
                      <ChevronRightRounded sx={{ fontSize: 18, color: 'text.secondary' }} />
                    ) : (
                      <ExpandMoreRounded sx={{ fontSize: 18, color: 'text.secondary' }} />
                    )}
                    {grp.icon}
                    <Typography variant="subtitle2" noWrap sx={{ fontSize: '0.82rem', fontWeight: 800 }}>
                      {grp.label}
                    </Typography>
                    <Chip
                      label={grp.items.length}
                      size="small"
                      className="font-mono"
                      sx={{
                        height: 19,
                        fontSize: '0.67rem',
                        fontWeight: 700,
                        bgcolor: alpha(theme.palette.primary.main, 0.12),
                        color: 'primary.main',
                      }}
                    />
                  </Stack>

                  {groupPoints > 0 && (
                    <Typography
                      variant="caption"
                      className="font-mono"
                      sx={{
                        fontSize: '0.69rem',
                        color: 'text.secondary',
                        fontWeight: 600,
                      }}
                    >
                      {groupPoints} pts
                    </Typography>
                  )}
                </Stack>

                {/* Group Rows */}
                <Collapse in={!isCollapsed} timeout={180} unmountOnExit>
                  <Stack divider={<Box sx={{ borderBottom: `1px solid ${theme.palette.divider}` }} />}>
                    {grp.items.map((issue) => {
                      const project = projects.find((p) => p.id === issue.projectId);
                      const assignee = users.find((u) => u.id === issue.assigneeId);
                      const issueLabels = labels.filter((l) => issue.labelIds.includes(l.id));
                      const isSelected = selectedIds.includes(issue.id);
                      const isActive = activeIssueId === issue.id;
                      const isFocused = focusedIssueId === issue.id;
                      const doneSub = issue.subtasks.filter((s) => s.completed).length;

                      if (isMobile) {
                        // Mobile Native 2-Tier Card Row
                        return (
                          <Box
                            key={issue.id}
                            onClick={() => {
                              onFocusIssue(issue.id);
                              onSelectIssue(issue.id);
                            }}
                            sx={{
                              px: 1.5,
                              py: 1.35,
                              cursor: 'pointer',
                              bgcolor:
                                isActive || isFocused
                                  ? alpha(theme.palette.primary.main, 0.1)
                                  : isSelected
                                  ? alpha(theme.palette.primary.main, 0.05)
                                  : 'transparent',
                              borderLeft:
                                isActive || isFocused
                                  ? `3px solid ${theme.palette.primary.main}`
                                  : '3px solid transparent',
                            }}
                          >
                            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.75, gap: 1 }}>
                              <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
                                <Checkbox
                                  size="small"
                                  checked={isSelected}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleSelectId(issue.id);
                                  }}
                                  sx={{ p: 0.5 }}
                                />
                                <IconButton
                                  size="small"
                                  aria-label="Alterar prioridade"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPriorityAnchor({ el: e.currentTarget, issueId: issue.id });
                                  }}
                                  sx={{ width: 32, height: 32 }}
                                >
                                  <PriorityIcon priority={issue.priority} size={14} />
                                </IconButton>
                                <IconButton
                                  size="small"
                                  aria-label="Alterar estado"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setStatusAnchor({ el: e.currentTarget, issueId: issue.id });
                                  }}
                                  sx={{ width: 32, height: 32 }}
                                >
                                  <StatusIcon status={issue.status} size={15} />
                                </IconButton>
                                <TypeIcon type={issue.type} size={14} />
                                <Typography className="font-mono" sx={{ fontSize: '0.73rem', fontWeight: 700, color: 'text.secondary' }}>
                                  {issue.identifier}
                                </Typography>
                              </Stack>

                              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexShrink: 0 }}>
                                {issue.estimate !== null && (
                                  <Chip
                                    label={`${issue.estimate}p`}
                                    size="small"
                                    className="font-mono"
                                    sx={{
                                      height: 20,
                                      fontSize: '0.66rem',
                                      fontWeight: 700,
                                      bgcolor: alpha(theme.palette.primary.main, 0.14),
                                      color: 'primary.main',
                                    }}
                                  />
                                )}
                                {assignee ? (
                                  <Avatar sx={{ width: 22, height: 22, fontSize: '0.6rem', fontWeight: 800, bgcolor: assignee.color }}>
                                    {assignee.initials}
                                  </Avatar>
                                ) : (
                                  <Box sx={{ width: 22, height: 22, borderRadius: '50%', border: `1px dashed ${theme.palette.divider}` }} />
                                )}
                              </Stack>
                            </Stack>

                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 600,
                                fontSize: '0.88rem',
                                lineHeight: 1.38,
                                pl: 0.75,
                                color: issue.status === 'canceled' ? 'text.secondary' : 'text.primary',
                                textDecoration: issue.status === 'canceled' ? 'line-through' : 'none',
                              }}
                            >
                              {issue.title}
                            </Typography>

                            {(issueLabels.length > 0 || issue.subtasks.length > 0 || issue.dueDate || project) && (
                              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.6, mt: 0.85, pl: 0.75, alignItems: 'center' }}>
                                {project && (
                                  <Chip
                                    label={project.key}
                                    size="small"
                                    className="font-mono"
                                    sx={{ height: 18, fontSize: '0.63rem', bgcolor: alpha(project.color, 0.14), color: project.color }}
                                  />
                                )}
                                {issue.subtasks.length > 0 && (
                                  <Chip
                                    icon={<CheckBoxOutlined sx={{ fontSize: '12px !important' }} />}
                                    label={`${doneSub}/${issue.subtasks.length}`}
                                    size="small"
                                    className="font-mono"
                                    sx={{ height: 18, fontSize: '0.64rem' }}
                                  />
                                )}
                                {issue.dueDate && (
                                  <Chip
                                    icon={<CalendarTodayRounded sx={{ fontSize: '11px !important' }} />}
                                    label={new Date(issue.dueDate).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}
                                    size="small"
                                    className="font-mono"
                                    sx={{ height: 18, fontSize: '0.64rem' }}
                                  />
                                )}
                                {issueLabels.slice(0, 2).map((l) => (
                                  <Chip
                                    key={l.id}
                                    label={l.name}
                                    size="small"
                                    sx={{ height: 18, fontSize: '0.64rem', bgcolor: alpha(l.color, 0.12), color: l.color }}
                                  />
                                ))}
                              </Stack>
                            )}
                          </Box>
                        );
                      }

                      // Desktop Precision Row
                      return (
                        <Box
                          key={issue.id}
                          onClick={() => {
                            onFocusIssue(issue.id);
                            onSelectIssue(issue.id);
                          }}
                          sx={{
                            px: 2,
                            py: rowPy,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.25,
                            cursor: 'pointer',
                            bgcolor:
                              isActive || isFocused
                                ? alpha(theme.palette.primary.main, 0.09)
                                : isSelected
                                ? alpha(theme.palette.primary.main, 0.05)
                                : 'transparent',
                            borderLeft:
                              isActive || isFocused
                                ? `3px solid ${theme.palette.primary.main}`
                                : '3px solid transparent',
                            transition: 'background-color 120ms ease',
                            '@media (hover: hover) and (pointer: fine)': {
                              '&:hover': {
                                bgcolor: alpha(theme.palette.primary.main, 0.05),
                              },
                            },
                          }}
                        >
                          <Checkbox
                            size="small"
                            checked={isSelected}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleSelectId(issue.id);
                            }}
                            sx={{ p: 0.4 }}
                          />

                          <Tooltip title="Alterar prioridade">
                            <IconButton
                              size="small"
                              aria-label="Alterar prioridade"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPriorityAnchor({ el: e.currentTarget, issueId: issue.id });
                              }}
                              sx={{ p: 0.4 }}
                            >
                              <PriorityIcon priority={issue.priority} size={14} />
                            </IconButton>
                          </Tooltip>

                          <Typography
                            className="font-mono"
                            sx={{
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              color: 'text.secondary',
                              minWidth: 68,
                            }}
                          >
                            {issue.identifier}
                          </Typography>

                          <Tooltip title="Alterar estado">
                            <IconButton
                              size="small"
                              aria-label="Alterar estado"
                              onClick={(e) => {
                                e.stopPropagation();
                                setStatusAnchor({ el: e.currentTarget, issueId: issue.id });
                              }}
                              sx={{ p: 0.4 }}
                            >
                              <StatusIcon status={issue.status} size={15} />
                            </IconButton>
                          </Tooltip>

                          <TypeIcon type={issue.type} size={14} />

                          <Typography
                            variant="body2"
                            noWrap
                            sx={{
                              flex: 1,
                              fontWeight: 600,
                              fontSize: density === 'compact' ? '0.81rem' : '0.86rem',
                              color: issue.status === 'canceled' ? 'text.secondary' : 'text.primary',
                              textDecoration: issue.status === 'canceled' ? 'line-through' : 'none',
                            }}
                          >
                            {issue.title}
                          </Typography>

                          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
                            {issueLabels.slice(0, 2).map((l) => (
                              <Chip
                                key={l.id}
                                label={l.name}
                                size="small"
                                sx={{
                                  display: { xs: 'none', lg: 'inline-flex' },
                                  height: 19,
                                  fontSize: '0.66rem',
                                  fontWeight: 600,
                                  bgcolor: alpha(l.color, 0.12),
                                  color: l.color,
                                  border: `1px solid ${alpha(l.color, 0.28)}`,
                                }}
                              />
                            ))}

                            {project && (
                              <Chip
                                label={project.key}
                                size="small"
                                className="font-mono"
                                sx={{
                                  height: 19,
                                  fontSize: '0.65rem',
                                  fontWeight: 700,
                                  bgcolor: alpha(project.color, 0.14),
                                  color: project.color,
                                }}
                              />
                            )}

                            {issue.subtasks.length > 0 && (
                              <Stack
                                direction="row"
                                spacing={0.3}
                                sx={{
                                  alignItems: 'center',
                                  color: doneSub === issue.subtasks.length ? 'success.main' : 'text.secondary',
                                }}
                              >
                                <CheckBoxOutlined sx={{ fontSize: 13 }} />
                                <Typography className="font-mono" sx={{ fontSize: '0.68rem', fontWeight: 600 }}>
                                  {doneSub}/{issue.subtasks.length}
                                </Typography>
                              </Stack>
                            )}

                            {issue.estimate !== null && (
                              <Chip
                                label={`${issue.estimate}p`}
                                size="small"
                                className="font-mono"
                                sx={{
                                  height: 19,
                                  fontSize: '0.66rem',
                                  fontWeight: 700,
                                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                                  color: 'primary.main',
                                }}
                              />
                            )}

                            {issue.dueDate && (
                              <Stack direction="row" spacing={0.4} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                                <CalendarTodayRounded sx={{ fontSize: 12 }} />
                                <Typography className="font-mono" sx={{ fontSize: '0.69rem' }}>
                                  {new Date(issue.dueDate).toLocaleDateString('pt-PT', {
                                    day: '2-digit',
                                    month: 'short',
                                  })}
                                </Typography>
                              </Stack>
                            )}

                            {assignee ? (
                              <Tooltip title={assignee.name}>
                                <Avatar
                                  sx={{
                                    width: 22,
                                    height: 22,
                                    fontSize: '0.62rem',
                                    fontWeight: 800,
                                    bgcolor: assignee.color,
                                    color: '#FFFFFF',
                                  }}
                                >
                                  {assignee.initials}
                                </Avatar>
                              </Tooltip>
                            ) : (
                              <Box
                                sx={{
                                  width: 22,
                                  height: 22,
                                  borderRadius: '50%',
                                  border: `1px dashed ${theme.palette.divider}`,
                                }}
                              />
                            )}
                          </Stack>
                        </Box>
                      );
                    })}
                  </Stack>
                </Collapse>
              </Paper>
            );
          })}
        </Stack>
      )}

      {/* Inline Status Menu */}
      <Menu anchorEl={statusAnchor?.el} open={Boolean(statusAnchor)} onClose={() => setStatusAnchor(null)}>
        {ISSUE_STATUSES.map((s) => (
          <MenuItem
            key={s.value}
            onClick={() => {
              if (statusAnchor) {
                onUpdateIssue(statusAnchor.issueId, { status: s.value });
              }
              setStatusAnchor(null);
            }}
            sx={{ fontSize: '0.82rem', gap: 1, minHeight: 38 }}
          >
            <StatusIcon status={s.value} size={14} />
            {s.label}
          </MenuItem>
        ))}
      </Menu>

      {/* Inline Priority Menu */}
      <Menu anchorEl={priorityAnchor?.el} open={Boolean(priorityAnchor)} onClose={() => setPriorityAnchor(null)}>
        {ISSUE_PRIORITIES.map((p) => (
          <MenuItem
            key={p.value}
            onClick={() => {
              if (priorityAnchor) {
                onUpdateIssue(priorityAnchor.issueId, { priority: p.value });
              }
              setPriorityAnchor(null);
            }}
            sx={{ fontSize: '0.82rem', gap: 1, minHeight: 38 }}
          >
            <PriorityIcon priority={p.value} size={14} />
            {p.label}
          </MenuItem>
        ))}
      </Menu>

      {/* Floating Bulk Actions Bar (Safe above Mobile Bottom Bar) */}
      {selectedIds.length > 0 && (
        <Paper
          elevation={10}
          className="giro-card-enter"
          sx={{
            position: 'fixed',
            bottom: { xs: 72, md: 24 },
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 50,
            maxWidth: 'calc(100vw - 24px)',
            px: { xs: 1.5, md: 2.25 },
            py: 1,
            borderRadius: 3,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            bgcolor: isDark ? '#0B101A' : '#FFFFFF',
            border: `1px solid ${theme.palette.primary.main}`,
            boxShadow: `0 18px 46px ${alpha('#000000', 0.55)}`,
          }}
        >
          <Chip label={`${selectedIds.length} sel.`} color="primary" size="small" sx={{ fontWeight: 700 }} />
          <Button size="small" variant="outlined" onClick={(e) => setBulkStatusAnchor(e.currentTarget)}>
            Estado
          </Button>
          <Button size="small" variant="outlined" onClick={(e) => setBulkPriorityAnchor(e.currentTarget)}>
            Prioridade
          </Button>
          <IconButton size="small" color="error" aria-label="Eliminar selecionados" onClick={() => onBulkDelete(selectedIds)}>
            <DeleteOutlineRounded fontSize="small" />
          </IconButton>
          <Button size="small" onClick={onClearSelection} sx={{ color: 'text.secondary' }}>
            Limpar
          </Button>
        </Paper>
      )}

      {/* Bulk Status Menu */}
      <Menu anchorEl={bulkStatusAnchor} open={Boolean(bulkStatusAnchor)} onClose={() => setBulkStatusAnchor(null)}>
        {ISSUE_STATUSES.map((s) => (
          <MenuItem
            key={s.value}
            onClick={() => {
              onBulkUpdate(selectedIds, { status: s.value });
              setBulkStatusAnchor(null);
            }}
            sx={{ fontSize: '0.82rem', gap: 1 }}
          >
            <StatusIcon status={s.value} size={14} />
            {s.label}
          </MenuItem>
        ))}
      </Menu>

      {/* Bulk Priority Menu */}
      <Menu anchorEl={bulkPriorityAnchor} open={Boolean(bulkPriorityAnchor)} onClose={() => setBulkPriorityAnchor(null)}>
        {ISSUE_PRIORITIES.map((p) => (
          <MenuItem
            key={p.value}
            onClick={() => {
              onBulkUpdate(selectedIds, { priority: p.value });
              setBulkPriorityAnchor(null);
            }}
            sx={{ fontSize: '0.82rem', gap: 1 }}
          >
            <PriorityIcon priority={p.value} size={14} />
            {p.label}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
