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
  const rowPy = density === 'compact' ? 0.65 : 1.05;

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 }, pb: 10 }}>
      {issues.length === 0 ? (
        <Paper
          sx={{
            p: 6,
            textAlign: 'center',
            borderRadius: 3,
            bgcolor: alpha(theme.palette.text.primary, 0.015),
          }}
        >
          <Typography variant="h6" sx={{ mb: 0.75, fontWeight: 700 }}>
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
                sx={{
                  borderRadius: 2.5,
                  overflow: 'hidden',
                  bgcolor: 'background.paper',
                }}
              >
                {/* Group Header */}
                <Stack
                  direction="row"
                  onClick={() => toggleGroup(grp.key)}
                  sx={{ alignItems: "center", justifyContent: "space-between",
                    px: 2,
                    py: 1,
                    cursor: 'pointer',
                    bgcolor: alpha(theme.palette.text.primary, 0.025),
                    borderBottom: isCollapsed ? 'none' : `1px solid ${theme.palette.divider}`,
                    userSelect: 'none',
                  }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    {isCollapsed ? (
                      <ChevronRightRounded sx={{ fontSize: 18, color: 'text.secondary' }} />
                    ) : (
                      <ExpandMoreRounded sx={{ fontSize: 18, color: 'text.secondary' }} />
                    )}
                    {grp.icon}
                    <Typography variant="subtitle2" sx={{ fontSize: '0.8rem', fontWeight: 700 }}>
                      {grp.label}
                    </Typography>
                    <Chip
                      label={grp.items.length}
                      size="small"
                      sx={{
                        height: 18,
                        fontSize: '0.67rem',
                        fontFamily: '"JetBrains Mono", monospace',
                        fontWeight: 600,
                      }}
                    />
                  </Stack>

                  {groupPoints > 0 && (
                    <Typography
                      variant="caption"
                      sx={{
                        fontFamily: '"JetBrains Mono", monospace',
                        fontSize: '0.69rem',
                        color: 'text.secondary',
                      }}
                    >
                      {groupPoints} story pts
                    </Typography>
                  )}
                </Stack>

                {/* Group Rows */}
                <Collapse in={!isCollapsed} timeout="auto" unmountOnExit>
                  <Stack divider={<Box sx={{ borderBottom: `1px solid ${theme.palette.divider}` }} />}>
                    {grp.items.map((issue) => {
                      const project = projects.find((p) => p.id === issue.projectId);
                      const assignee = users.find((u) => u.id === issue.assigneeId);
                      const issueLabels = labels.filter((l) => issue.labelIds.includes(l.id));
                      const isSelected = selectedIds.includes(issue.id);
                      const isActive = activeIssueId === issue.id;
                      const isFocused = focusedIssueId === issue.id;
                      const doneSub = issue.subtasks.filter((s) => s.completed).length;

                      return (
                        <Box
                          key={issue.id}
                          onClick={() => {
                            onFocusIssue(issue.id);
                            onSelectIssue(issue.id);
                          }}
                          sx={{
                            px: { xs: 1, md: 2 },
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
                            '&:hover': {
                              bgcolor: alpha(theme.palette.primary.main, 0.05),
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

                          {/* Quick Priority Button */}
                          <Tooltip title="Alterar prioridade">
                            <IconButton
                              size="small"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPriorityAnchor({ el: e.currentTarget, issueId: issue.id });
                              }}
                              sx={{ p: 0.4 }}
                            >
                              <PriorityIcon priority={issue.priority} size={14} />
                            </IconButton>
                          </Tooltip>

                          {/* Identifier */}
                          <Typography
                            sx={{
                              fontFamily: '"JetBrains Mono", monospace',
                              fontSize: '0.73rem',
                              fontWeight: 600,
                              color: 'text.secondary',
                              minWidth: 66,
                              display: { xs: 'none', sm: 'block' },
                            }}
                          >
                            {issue.identifier}
                          </Typography>

                          {/* Quick Status Button */}
                          <Tooltip title="Alterar estado">
                            <IconButton
                              size="small"
                              onClick={(e) => {
                                e.stopPropagation();
                                setStatusAnchor({ el: e.currentTarget, issueId: issue.id });
                              }}
                              sx={{ p: 0.4 }}
                            >
                              <StatusIcon status={issue.status} size={15} />
                            </IconButton>
                          </Tooltip>

                          <TypeIcon type={issue.type} size={13} />

                          {/* Title */}
                          <Typography
                            variant="body2"
                            noWrap
                            sx={{
                              flex: 1,
                              fontWeight: 500,
                              fontSize: density === 'compact' ? '0.81rem' : '0.86rem',
                              color:
                                issue.status === 'canceled' ? 'text.secondary' : 'text.primary',
                              textDecoration:
                                issue.status === 'canceled' ? 'line-through' : 'none',
                            }}
                          >
                            {issue.title}
                          </Typography>

                          {/* Right Metadata Pills */}
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{ alignItems: "center", flexShrink: 0 }}
                          >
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
                                sx={{
                                  display: { xs: 'none', md: 'inline-flex' },
                                  height: 19,
                                  fontSize: '0.65rem',
                                  fontFamily: '"JetBrains Mono", monospace',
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
                                sx={{ alignItems: "center",
                                  display: { xs: 'none', sm: 'flex' },
                                  color:
                                    doneSub === issue.subtasks.length
                                      ? 'success.main'
                                      : 'text.secondary',
                                }}
                              >
                                <CheckBoxOutlined sx={{ fontSize: 13 }} />
                                <Typography
                                  sx={{
                                    fontFamily: '"JetBrains Mono", monospace',
                                    fontSize: '0.68rem',
                                    fontWeight: 600,
                                  }}
                                >
                                  {doneSub}/{issue.subtasks.length}
                                </Typography>
                              </Stack>
                            )}

                            {issue.estimate !== null && (
                              <Chip
                                label={`${issue.estimate}p`}
                                size="small"
                                sx={{
                                  height: 19,
                                  fontFamily: '"JetBrains Mono", monospace',
                                  fontSize: '0.66rem',
                                  fontWeight: 700,
                                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                                  color: 'primary.main',
                                }}
                              />
                            )}

                            {issue.dueDate && (
                              <Stack
                                direction="row"
                                spacing={0.4}
                                sx={{ alignItems: "center",
                                  color: 'text.secondary',
                                  display: { xs: 'none', md: 'flex' },
                                }}
                              >
                                <CalendarTodayRounded sx={{ fontSize: 12 }} />
                                <Typography sx={{ fontSize: '0.69rem' }}>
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
                                    fontWeight: 700,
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
      <Menu
        anchorEl={statusAnchor?.el}
        open={Boolean(statusAnchor)}
        onClose={() => setStatusAnchor(null)}
      >
        {ISSUE_STATUSES.map((s) => (
          <MenuItem
            key={s.value}
            onClick={() => {
              if (statusAnchor) {
                onUpdateIssue(statusAnchor.issueId, { status: s.value });
              }
              setStatusAnchor(null);
            }}
            sx={{ fontSize: '0.8rem', gap: 1 }}
          >
            <StatusIcon status={s.value} size={14} />
            {s.label}
          </MenuItem>
        ))}
      </Menu>

      {/* Inline Priority Menu */}
      <Menu
        anchorEl={priorityAnchor?.el}
        open={Boolean(priorityAnchor)}
        onClose={() => setPriorityAnchor(null)}
      >
        {ISSUE_PRIORITIES.map((p) => (
          <MenuItem
            key={p.value}
            onClick={() => {
              if (priorityAnchor) {
                onUpdateIssue(priorityAnchor.issueId, { priority: p.value });
              }
              setPriorityAnchor(null);
            }}
            sx={{ fontSize: '0.8rem', gap: 1 }}
          >
            <PriorityIcon priority={p.value} size={14} />
            {p.label}
          </MenuItem>
        ))}
      </Menu>

      {/* Floating Bulk Actions Toolbar */}
      {selectedIds.length > 0 && (
        <Paper
          elevation={8}
          sx={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 50,
            px: 2.5,
            py: 1.1,
            borderRadius: 3,
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            bgcolor: 'background.paper',
            border: `1px solid ${theme.palette.primary.main}`,
            boxShadow: `0 16px 40px ${alpha('#000000', 0.55)}`,
          }}
        >
          <Chip
            label={`${selectedIds.length} selecionado(s)`}
            color="primary"
            size="small"
            sx={{ fontWeight: 700 }}
          />
          <Button
            size="small"
            variant="outlined"
            onClick={(e) => setBulkStatusAnchor(e.currentTarget)}
          >
            Mudar Estado
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={(e) => setBulkPriorityAnchor(e.currentTarget)}
          >
            Mudar Prioridade
          </Button>
          <IconButton
            size="small"
            color="error"
            onClick={() => onBulkDelete(selectedIds)}
          >
            <DeleteOutlineRounded fontSize="small" />
          </IconButton>
          <Button size="small" onClick={onClearSelection} sx={{ color: 'text.secondary' }}>
            Cancelar
          </Button>
        </Paper>
      )}

      {/* Bulk Status Menu */}
      <Menu
        anchorEl={bulkStatusAnchor}
        open={Boolean(bulkStatusAnchor)}
        onClose={() => setBulkStatusAnchor(null)}
      >
        {ISSUE_STATUSES.map((s) => (
          <MenuItem
            key={s.value}
            onClick={() => {
              onBulkUpdate(selectedIds, { status: s.value });
              setBulkStatusAnchor(null);
            }}
            sx={{ fontSize: '0.8rem', gap: 1 }}
          >
            <StatusIcon status={s.value} size={14} />
            {s.label}
          </MenuItem>
        ))}
      </Menu>

      {/* Bulk Priority Menu */}
      <Menu
        anchorEl={bulkPriorityAnchor}
        open={Boolean(bulkPriorityAnchor)}
        onClose={() => setBulkPriorityAnchor(null)}
      >
        {ISSUE_PRIORITIES.map((p) => (
          <MenuItem
            key={p.value}
            onClick={() => {
              onBulkUpdate(selectedIds, { priority: p.value });
              setBulkPriorityAnchor(null);
            }}
            sx={{ fontSize: '0.8rem', gap: 1 }}
          >
            <PriorityIcon priority={p.value} size={14} />
            {p.label}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
