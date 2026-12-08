import { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Collapse,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  AddRounded,
  CalendarTodayRounded,
  CheckBoxOutlined,
  WarningAmberRounded,
} from '@mui/icons-material';
import type {
  DensityMode,
  Issue,
  IssueStatus,
  Label,
  Project,
  User,
} from '../types';
import { BOARD_COLUMNS, STATUS_META } from '../types';
import {
  PriorityIcon,
  StatusIcon,
  TypeIcon,
  UserAvatar,
  formatShortDate,
  isOverdue,
} from './Icons';

interface BoardViewProps {
  issues: Issue[];
  allIssues: Issue[];
  users: User[];
  labels: Label[];
  selectedProject?: Project;
  showTriageColumn: boolean;
  density: DensityMode;
  activeIssueId: string | null;
  focusedIssueId: string | null;
  onSelectIssue: (issue: Issue) => void;
  onMoveIssue: (issueId: string, targetStatus: IssueStatus) => void;
  onQuickCreate: (title: string, status: IssueStatus) => Promise<void>;
}

export function BoardView({
  issues,
  allIssues,
  users,
  labels,
  selectedProject,
  showTriageColumn,
  density,
  activeIssueId,
  focusedIssueId,
  onSelectIssue,
  onMoveIssue,
  onQuickCreate,
}: BoardViewProps) {
  const theme = useTheme();
  const [dragOverCol, setDragOverCol] = useState<IssueStatus | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [addingCol, setAddingCol] = useState<IssueStatus | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const labelMap = new Map(labels.map((l) => [l.id, l]));
  const issueMap = new Map(allIssues.map((i) => [i.id, i]));

  const columns = showTriageColumn
    ? BOARD_COLUMNS
    : BOARD_COLUMNS.filter((c) => c !== 'triage');

  function getWipLimit(status: IssueStatus): number | null {
    if (!selectedProject) return null;
    if (status === 'in_progress') return selectedProject.wipInProgress;
    if (status === 'in_review') return selectedProject.wipInReview;
    return null;
  }

  async function submitQuick(status: IssueStatus) {
    const trimmed = quickTitle.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onQuickCreate(trimmed, status);
      setQuickTitle('');
      setAddingCol(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Box
      sx={{
        flex: 1,
        overflowX: 'auto',
        overflowY: 'hidden',
        p: { xs: 1.25, sm: 2 },
        bgcolor: 'background.default',
        scrollSnapType: { xs: 'x mandatory', md: 'none' },
      }}
    >
      <Stack direction="row" spacing={{ xs: 1.25, sm: 1.75 }} sx={{ height: '100%', minWidth: 'max-content' }}>
        {columns.map((status) => {
          const meta = STATUS_META[status];
          const colIssues = issues.filter((i) => i.status === status);
          const totalPoints = colIssues.reduce((acc, i) => acc + (i.estimate || 0), 0);
          const wipLimit = getWipLimit(status);
          const overWip = wipLimit !== null && colIssues.length > wipLimit;
          const isDragTarget = dragOverCol === status;

          return (
            <Paper
              key={status}
              elevation={0}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverCol !== status) setDragOverCol(status);
              }}
              onDragLeave={() => {
                if (dragOverCol === status) setDragOverCol(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCol(null);
                const id = e.dataTransfer.getData('text/plain') || draggingId;
                if (id) onMoveIssue(id, status);
                setDraggingId(null);
              }}
              sx={{
                width: { xs: '84vw', sm: 316 },
                maxWidth: 340,
                scrollSnapAlign: { xs: 'start', md: 'none' },
                display: 'flex',
                flexDirection: 'column',
                borderRadius: 3,
                border: 1,
                transition: 'border-color 180ms ease, background-color 180ms ease',
                borderColor: isDragTarget
                  ? 'primary.main'
                  : overWip
                  ? 'warning.main'
                  : 'divider',
                bgcolor: isDragTarget
                  ? alpha(theme.palette.primary.main, 0.08)
                  : overWip
                  ? alpha(theme.palette.warning.main, 0.05)
                  : alpha(theme.palette.background.paper, 0.65),
              }}
            >
              <Box
                sx={{
                  height: 3,
                  borderTopLeftRadius: 12,
                  borderTopRightRadius: 12,
                  bgcolor: meta.color,
                }}
              />

              <Box
                sx={{
                  px: 1.5,
                  py: 1.1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: 1,
                  borderColor: 'divider',
                }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <StatusIcon status={status} size={17} />
                  <Typography variant="caption" sx={{ fontWeight: 700, fontSize: 12.5 }}>
                    {meta.label}
                  </Typography>
                  <Chip
                    size="small"
                    label={wipLimit ? `${colIssues.length}/${wipLimit}` : colIssues.length}
                    color={overWip ? 'warning' : 'default'}
                    className="font-mono"
                    sx={{ height: 20, fontSize: 11 }}
                  />
                  {overWip && (
                    <Tooltip title={`Limite WIP (${wipLimit}) excedido!`}>
                      <WarningAmberRounded sx={{ fontSize: 16, color: 'warning.main' }} />
                    </Tooltip>
                  )}
                </Stack>

                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                  {totalPoints > 0 && (
                    <Typography variant="caption" color="text.secondary" className="font-mono">
                      {totalPoints}p
                    </Typography>
                  )}
                  <Tooltip title={`Nova tarefa em ${meta.label}`}>
                    <IconButton
                      size="small"
                      onClick={() => {
                        setAddingCol(status);
                        setQuickTitle('');
                      }}
                    >
                      <AddRounded fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </Box>

              <Collapse in={addingCol === status}>
                <Box sx={{ p: 1.25, borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
                  <TextField
                    autoFocus
                    fullWidth
                    size="small"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        submitQuick(status);
                      } else if (e.key === 'Escape') {
                        setAddingCol(null);
                      }
                    }}
                    placeholder={`Nova tarefa em ${meta.short}...`}
                  />
                  <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', mt: 1 }}>
                    <Button size="small" onClick={() => setAddingCol(null)}>
                      Cancelar
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      disabled={!quickTitle.trim() || submitting}
                      onClick={() => submitQuick(status)}
                    >
                      Criar
                    </Button>
                  </Stack>
                </Box>
              </Collapse>

              <Box sx={{ flex: 1, overflowY: 'auto', p: 1.25, display: 'flex', flexDirection: 'column', gap: 1.1 }}>
                {colIssues.length === 0 ? (
                  <Typography
                    variant="caption"
                    color="text.disabled"
                    align="center"
                    sx={{ py: 5, userSelect: 'none' }}
                  >
                    Sem tarefas
                  </Typography>
                ) : (
                  colIssues.map((issue, idx) => {
                    const assignee = issue.assigneeId ? userMap.get(issue.assigneeId) : null;
                    const doneSubtasks = issue.subtasks.filter((s) => s.done).length;
                    const openBlockers = issue.blockedBy
                      .map((bid) => issueMap.get(bid))
                      .filter((b) => b && b.status !== 'done' && b.status !== 'canceled');
                    const overdue = isOverdue(issue.dueDate, issue.status);
                    const isSelected = activeIssueId === issue.id || focusedIssueId === issue.id;

                    return (
                      <Card
                        key={issue.id}
                        draggable
                        className={`giro-card-enter ${
                          issue.priority === 'urgent' && issue.status !== 'done' ? 'giro-pulse-urgent' : ''
                        }`}
                        style={{ animationDelay: `${Math.min(idx * 28, 220)}ms` }}
                        onDragStart={(e) => {
                          setDraggingId(issue.id);
                          e.dataTransfer.setData('text/plain', issue.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverCol(null);
                        }}
                        onClick={() => onSelectIssue(issue)}
                        elevation={isSelected ? 4 : 1}
                        sx={{
                          flexShrink: 0,
                          cursor: 'pointer',
                          borderRadius: 2.5,
                          border: 1,
                          borderColor: isSelected ? 'primary.main' : 'divider',
                          opacity: draggingId === issue.id ? 0.45 : 1,
                          transition:
                            'transform 160ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 160ms ease, border-color 160ms ease',
                          '&:hover': {
                            transform: 'translateY(-2px)',
                            borderColor: alpha(theme.palette.primary.main, 0.55),
                            boxShadow: `0 8px 20px -6px ${alpha(theme.palette.primary.main, 0.28)}`,
                          },
                        }}
                      >
                        <CardContent sx={{ p: density === 'compact' ? '10px !important' : '12px !important' }}>
                          <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
                            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                              <TypeIcon type={issue.type} size={15} />
                              <Typography variant="caption" className="font-mono" color="text.secondary" sx={{ fontWeight: 600 }}>
                                {issue.key}
                              </Typography>
                              {openBlockers.length > 0 && (
                                <Chip
                                  size="small"
                                  icon={<WarningAmberRounded sx={{ fontSize: 12 }} />}
                                  label="Bloq."
                                  color="error"
                                  sx={{ height: 18, fontSize: 10 }}
                                />
                              )}
                            </Stack>
                            <PriorityIcon priority={issue.priority} size={15} />
                          </Stack>

                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 600,
                              fontSize: density === 'compact' ? 12.5 : 13.5,
                              lineHeight: 1.35,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {issue.title}
                          </Typography>

                          {density === 'comfortable' && issue.labels.length > 0 && (
                            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                              {issue.labels.slice(0, 3).map((lid) => {
                                const lbl = labelMap.get(lid);
                                if (!lbl) return null;
                                return (
                                  <Chip
                                    key={lid}
                                    size="small"
                                    label={lbl.name}
                                    sx={{
                                      height: 19,
                                      fontSize: 10,
                                      bgcolor: alpha(lbl.color, 0.16),
                                      color: lbl.color,
                                      border: `1px solid ${alpha(lbl.color, 0.3)}`,
                                    }}
                                  />
                                );
                              })}
                            </Stack>
                          )}

                          <Stack
                            direction="row"
                            sx={{
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              mt: 1.25,
                              pt: 1,
                              borderTop: 1,
                              borderColor: 'divider',
                            }}
                          >
                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                              {issue.estimate !== null && (
                                <Chip
                                  size="small"
                                  label={`${issue.estimate}p`}
                                  className="font-mono"
                                  sx={{ height: 19, fontSize: 10 }}
                                />
                              )}
                              {issue.subtasks.length > 0 && (
                                <Stack direction="row" spacing={0.4} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                                  <CheckBoxOutlined sx={{ fontSize: 13 }} />
                                  <Typography variant="caption" className="font-mono" sx={{ fontSize: 10.5 }}>
                                    {doneSubtasks}/{issue.subtasks.length}
                                  </Typography>
                                </Stack>
                              )}
                              {issue.dueDate && (
                                <Stack
                                  direction="row"
                                  spacing={0.4}
                                  sx={{ alignItems: 'center', color: overdue ? 'error.main' : 'text.secondary' }}
                                >
                                  <CalendarTodayRounded sx={{ fontSize: 12 }} />
                                  <Typography variant="caption" sx={{ fontSize: 10.5, fontWeight: overdue ? 700 : 500 }}>
                                    {formatShortDate(issue.dueDate)}
                                  </Typography>
                                </Stack>
                              )}
                            </Stack>

                            <UserAvatar user={assignee} size={22} />
                          </Stack>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </Box>
            </Paper>
          );
        })}
      </Stack>
    </Box>
  );
}
