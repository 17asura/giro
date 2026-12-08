import { useState } from 'react';
import {
  Box,
  Checkbox,
  Chip,
  Collapse,
  FormControl,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Slide,
  Stack,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  CheckBoxOutlined,
  CloseRounded,
  DeleteOutlineRounded,
  ExpandLessRounded,
  ExpandMoreRounded,
  WarningAmberRounded,
} from '@mui/icons-material';
import type {
  DensityMode,
  GroupByMode,
  Issue,
  IssuePriority,
  IssueStatus,
  Label,
  Sprint,
  User,
} from '../types';
import {
  ESTIMATE_OPTIONS,
  PRIORITY_META,
  PRIORITY_ORDER,
  STATUS_META,
  STATUS_ORDER,
} from '../types';
import {
  PriorityIcon,
  StatusIcon,
  TypeIcon,
  UserAvatar,
  formatShortDate,
  isOverdue,
} from './Icons';

interface ListViewProps {
  issues: Issue[];
  allIssues: Issue[];
  users: User[];
  labels: Label[];
  sprints: Sprint[];
  density: DensityMode;
  groupBy: GroupByMode;
  activeIssueId: string | null;
  focusedIssueId: string | null;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onClearSelection: () => void;
  onSelectIssue: (issue: Issue) => void;
  onUpdateIssue: (id: string, patch: Partial<Issue>) => void;
  onBulkUpdate: (patch: Partial<Issue>) => void;
  onBulkDelete: () => void;
}

export function ListView({
  issues,
  allIssues,
  users,
  labels,
  sprints,
  density,
  groupBy,
  activeIssueId,
  focusedIssueId,
  selectedIds,
  onToggleSelect,
  onClearSelection,
  onSelectIssue,
  onUpdateIssue,
  onBulkUpdate,
  onBulkDelete,
}: ListViewProps) {
  const theme = useTheme();
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const userMap = new Map(users.map((u) => [u.id, u]));
  const labelMap = new Map(labels.map((l) => [l.id, l]));
  const sprintMap = new Map(sprints.map((s) => [s.id, s]));
  const issueMap = new Map(allIssues.map((i) => [i.id, i]));
  const selectedSet = new Set(selectedIds);

  function buildGroups(): { key: string; title: string; items: Issue[]; icon?: React.ReactNode }[] {
    if (groupBy === 'status') {
      return STATUS_ORDER.map((st) => ({
        key: st,
        title: STATUS_META[st].label,
        icon: <StatusIcon status={st} size={17} />,
        items: issues.filter((i) => i.status === st),
      })).filter((g) => g.items.length > 0);
    }

    if (groupBy === 'priority') {
      return PRIORITY_ORDER.map((pr) => ({
        key: pr,
        title: PRIORITY_META[pr].label,
        icon: <PriorityIcon priority={pr} size={16} />,
        items: issues.filter((i) => i.priority === pr),
      })).filter((g) => g.items.length > 0);
    }

    if (groupBy === 'assignee') {
      const groups = users.map((u) => ({
        key: u.id,
        title: u.name,
        icon: <UserAvatar user={u} size={20} />,
        items: issues.filter((i) => i.assigneeId === u.id),
      }));
      groups.push({
        key: 'unassigned',
        title: 'Sem responsável',
        icon: <UserAvatar user={null} size={20} />,
        items: issues.filter((i) => !i.assigneeId),
      });
      return groups.filter((g) => g.items.length > 0);
    }

    const sprintGroups = sprints.map((s) => ({
      key: s.id,
      title: `${s.name}${s.status === 'active' ? ' · Ativo' : ''}`,
      items: issues.filter((i) => i.sprintId === s.id),
    }));
    sprintGroups.push({
      key: 'backlog',
      title: 'Backlog (Sem ciclo)',
      items: issues.filter((i) => !i.sprintId),
    });
    return sprintGroups.filter((g) => g.items.length > 0);
  }

  const groups = buildGroups();

  function cycleStatus(issue: Issue, e: React.MouseEvent) {
    e.stopPropagation();
    const order: IssueStatus[] = ['todo', 'in_progress', 'in_review', 'done'];
    const idx = order.indexOf(issue.status);
    onUpdateIssue(issue.id, { status: order[(idx + 1) % order.length] });
  }

  function cyclePriority(issue: Issue, e: React.MouseEvent) {
    e.stopPropagation();
    const idx = PRIORITY_ORDER.indexOf(issue.priority);
    onUpdateIssue(issue.id, { priority: PRIORITY_ORDER[(idx + 1) % PRIORITY_ORDER.length] });
  }

  function cycleEstimate(issue: Issue, e: React.MouseEvent) {
    e.stopPropagation();
    if (issue.estimate === null) {
      onUpdateIssue(issue.id, { estimate: ESTIMATE_OPTIONS[0] });
    } else {
      const idx = ESTIMATE_OPTIONS.indexOf(issue.estimate);
      const next = idx === -1 || idx === ESTIMATE_OPTIONS.length - 1 ? null : ESTIMATE_OPTIONS[idx + 1];
      onUpdateIssue(issue.id, { estimate: next });
    }
  }

  return (
    <Box sx={{ position: 'relative', flex: 1, overflowY: 'auto', bgcolor: 'background.default', pb: 12 }}>
      {groups.length === 0 ? (
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', p: 4 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
            Nenhuma tarefa corresponde aos filtros atuais.
          </Typography>
          <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5 }}>
            Pressiona C para criar uma nova tarefa.
          </Typography>
        </Box>
      ) : (
        groups.map((group) => {
          const collapsed = !!collapsedGroups[group.key];
          return (
            <Box key={group.key} sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Box
                onClick={() =>
                  setCollapsedGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                }
                sx={{
                  px: 2,
                  py: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  position: 'sticky',
                  top: 0,
                  zIndex: 5,
                  bgcolor: alpha(theme.palette.background.paper, 0.92),
                  backdropFilter: 'blur(8px)',
                  borderBottom: 1,
                  borderColor: 'divider',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  {collapsed ? <ExpandMoreRounded fontSize="small" /> : <ExpandLessRounded fontSize="small" />}
                  {group.icon}
                  <Typography variant="caption" sx={{ fontWeight: 700, fontSize: 12.5 }}>
                    {group.title}
                  </Typography>
                  <Chip size="small" label={group.items.length} className="font-mono" sx={{ height: 20, fontSize: 11 }} />
                </Stack>
                <Typography variant="caption" className="font-mono" color="text.secondary">
                  {group.items.reduce((acc, i) => acc + (i.estimate || 0), 0)} pts
                </Typography>
              </Box>

              <Collapse in={!collapsed}>
                {group.items.map((issue, idx) => {
                  const assignee = issue.assigneeId ? userMap.get(issue.assigneeId) : null;
                  const sprint = issue.sprintId ? sprintMap.get(issue.sprintId) : null;
                  const isChecked = selectedSet.has(issue.id);
                  const isActive = activeIssueId === issue.id || focusedIssueId === issue.id;
                  const doneSubtasks = issue.subtasks.filter((s) => s.done).length;
                  const overdue = isOverdue(issue.dueDate, issue.status);
                  const openBlockers = issue.blockedBy
                    .map((id) => issueMap.get(id))
                    .filter((b) => b && b.status !== 'done' && b.status !== 'canceled');

                  return (
                    <Box
                      key={issue.id}
                      className="giro-card-enter"
                      style={{ animationDelay: `${Math.min(idx * 20, 180)}ms` }}
                      onClick={() => onSelectIssue(issue)}
                      sx={{
                        px: { xs: 1.25, sm: 2 },
                        py: density === 'compact' ? 0.55 : 1.05,
                        display: 'flex',
                        alignItems: 'center',
                        gap: { xs: 0.75, sm: 1.25 },
                        cursor: 'pointer',
                        borderBottom: 1,
                        borderColor: 'divider',
                        bgcolor: isChecked
                          ? alpha(theme.palette.primary.main, 0.14)
                          : isActive
                          ? alpha(theme.palette.primary.main, 0.08)
                          : 'background.paper',
                        transition: 'background-color 140ms ease',
                        '&:hover': {
                          bgcolor: isChecked
                            ? alpha(theme.palette.primary.main, 0.18)
                            : 'action.hover',
                        },
                      }}
                    >
                      <Checkbox
                        size="small"
                        checked={isChecked}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSelect(issue.id);
                        }}
                        sx={{ p: 0.25 }}
                      />

                      <Tooltip title={`Prioridade: ${PRIORITY_META[issue.priority].label}`}>
                        <IconButton size="small" onClick={(e) => cyclePriority(issue, e)} sx={{ p: 0.4 }}>
                          <PriorityIcon priority={issue.priority} size={15} />
                        </IconButton>
                      </Tooltip>

                      <Typography
                        variant="caption"
                        className="font-mono"
                        color="text.secondary"
                        sx={{ width: { xs: 48, sm: 58 }, flexShrink: 0, fontWeight: 600 }}
                      >
                        {issue.key}
                      </Typography>

                      <Tooltip title={`Estado: ${STATUS_META[issue.status].label} (clique para avançar)`}>
                        <IconButton size="small" onClick={(e) => cycleStatus(issue, e)} sx={{ p: 0.4 }}>
                          <StatusIcon status={issue.status} size={17} />
                        </IconButton>
                      </Tooltip>

                      <Box sx={{ display: { xs: 'none', sm: 'flex' } }}>
                        <TypeIcon type={issue.type} size={15} />
                      </Box>

                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flex: 1, minWidth: 0 }}>
                        <Typography
                          variant="body2"
                          noWrap
                          sx={{
                            fontWeight: 600,
                            fontSize: density === 'compact' ? 12.5 : 13.5,
                            textDecoration:
                              issue.status === 'done' || issue.status === 'canceled'
                                ? 'line-through'
                                : 'none',
                            color:
                              issue.status === 'done' || issue.status === 'canceled'
                                ? 'text.disabled'
                                : 'text.primary',
                          }}
                        >
                          {issue.title}
                        </Typography>
                        {openBlockers.length > 0 && (
                          <Chip
                            size="small"
                            icon={<WarningAmberRounded sx={{ fontSize: 12 }} />}
                            label="Bloqueada"
                            color="error"
                            sx={{ height: 19, fontSize: 10 }}
                          />
                        )}
                      </Stack>

                      <Stack direction="row" spacing={0.5} sx={{ display: { xs: 'none', lg: 'flex' } }}>
                        {issue.labels.slice(0, 2).map((lid) => {
                          const lbl = labelMap.get(lid);
                          if (!lbl) return null;
                          return (
                            <Chip
                              key={lid}
                              size="small"
                              label={lbl.name}
                              sx={{
                                height: 20,
                                fontSize: 10.5,
                                bgcolor: alpha(lbl.color, 0.16),
                                color: lbl.color,
                              }}
                            />
                          );
                        })}
                      </Stack>

                      {issue.subtasks.length > 0 && (
                        <Stack
                          direction="row"
                          spacing={0.4}
                          sx={{ alignItems: 'center', color: 'text.secondary', display: { xs: 'none', md: 'flex' } }}
                        >
                          <CheckBoxOutlined sx={{ fontSize: 13 }} />
                          <Typography variant="caption" className="font-mono">
                            {doneSubtasks}/{issue.subtasks.length}
                          </Typography>
                        </Stack>
                      )}

                      {sprint && (
                        <Chip
                          size="small"
                          label={sprint.name}
                          variant="outlined"
                          sx={{
                            display: { xs: 'none', xl: 'flex' },
                            maxWidth: 135,
                            height: 21,
                            fontSize: 10.5,
                          }}
                        />
                      )}

                      {issue.dueDate && (
                        <Typography
                          variant="caption"
                          className="font-mono"
                          sx={{
                            display: { xs: 'none', sm: 'block' },
                            color: overdue ? 'error.main' : 'text.secondary',
                            fontWeight: overdue ? 700 : 500,
                          }}
                        >
                          {formatShortDate(issue.dueDate)}
                        </Typography>
                      )}

                      <Chip
                        size="small"
                        label={issue.estimate ? `${issue.estimate}p` : '—'}
                        onClick={(e) => cycleEstimate(issue, e)}
                        className="font-mono"
                        sx={{ display: { xs: 'none', sm: 'inline-flex' }, width: 42, height: 22, fontSize: 11, cursor: 'pointer' }}
                      />

                      <Box onClick={(e) => e.stopPropagation()}>
                        <UserAvatar user={assignee} size={24} />
                      </Box>
                    </Box>
                  );
                })}
              </Collapse>
            </Box>
          );
        })
      )}

      <Slide direction="up" in={selectedIds.length > 0} mountOnEnter unmountOnExit>
        <Paper
          elevation={10}
          sx={{
            position: 'fixed',
            bottom: { xs: 70, sm: 22 },
            left: '50%',
            transform: 'translateX(-50%) !important',
            zIndex: 30,
            maxWidth: 'calc(100vw - 20px)',
            px: { xs: 1.25, sm: 2 },
            py: 1,
            borderRadius: 3,
            border: 1,
            borderColor: 'primary.main',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 1,
          }}
        >
          <Chip
            size="small"
            color="primary"
            label={`${selectedIds.length} selecionada${selectedIds.length > 1 ? 's' : ''}`}
            className="font-mono"
          />

          <FormControl size="small">
            <Select
              displayEmpty
              value=""
              onChange={(e) => {
                if (e.target.value) onBulkUpdate({ status: e.target.value as IssueStatus });
              }}
              sx={{ height: 30, fontSize: 12 }}
            >
              <MenuItem value="">Estado...</MenuItem>
              {STATUS_ORDER.map((st) => (
                <MenuItem key={st} value={st}>
                  {STATUS_META[st].label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small">
            <Select
              displayEmpty
              value=""
              onChange={(e) => {
                if (e.target.value) onBulkUpdate({ priority: e.target.value as IssuePriority });
              }}
              sx={{ height: 30, fontSize: 12 }}
            >
              <MenuItem value="">Prioridade...</MenuItem>
              {PRIORITY_ORDER.map((pr) => (
                <MenuItem key={pr} value={pr}>
                  {PRIORITY_META[pr].label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small">
            <Select<string>
              displayEmpty
              value=""
              onChange={(e) => {
                if (e.target.value === '__none__') onBulkUpdate({ sprintId: null });
                else if (e.target.value) onBulkUpdate({ sprintId: e.target.value });
              }}
              sx={{ height: 30, fontSize: 12, maxWidth: 150 }}
            >
              <MenuItem value="">Ciclo...</MenuItem>
              <MenuItem value="__none__">Backlog</MenuItem>
              {sprints.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small">
            <Select<string>
              displayEmpty
              value=""
              onChange={(e) => {
                if (e.target.value === '__none__') onBulkUpdate({ assigneeId: null });
                else if (e.target.value) onBulkUpdate({ assigneeId: e.target.value });
              }}
              sx={{ height: 30, fontSize: 12 }}
            >
              <MenuItem value="">Atribuir...</MenuItem>
              <MenuItem value="__none__">Sem responsável</MenuItem>
              {users.map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  {u.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Tooltip title="Eliminar selecionadas">
            <IconButton size="small" color="error" onClick={onBulkDelete}>
              <DeleteOutlineRounded fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title="Limpar seleção">
            <IconButton size="small" onClick={onClearSelection}>
              <CloseRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </Paper>
      </Slide>
    </Box>
  );
}
