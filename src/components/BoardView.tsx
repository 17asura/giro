import { useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Chip,
  Collapse,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AddRounded,
  CalendarTodayRounded,
  ChatBubbleOutlineRounded,
  CheckBoxOutlined,
  ExpandLessRounded,
  ExpandMoreRounded,
  LinkRounded,
  SwapHorizRounded,
  VerifiedUserRounded,
  WarningAmberRounded,
} from '@mui/icons-material';
import type {
  Issue,
  IssueStatus,
  Label,
  Project,
  ReleaseVersion,
  SwimlaneMode,
  User,
} from '../types';
import { ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES } from '../types';
import { PriorityIcon, StatusIcon, TypeIcon } from './Icons';

interface BoardViewProps {
  issues: Issue[];
  allIssues: Issue[];
  projects: Project[];
  users: User[];
  labels: Label[];
  releases: ReleaseVersion[];
  activeProject: Project | null;
  activeIssueId: string | null;
  focusedIssueId: string | null;
  showTriageColumn: boolean;
  density: 'compact' | 'comfortable';
  swimlaneBy: SwimlaneMode;
  onSelectIssue: (id: string) => void;
  onFocusIssue: (id: string) => void;
  onMoveIssueStatus: (issueId: string, newStatus: IssueStatus) => void;
  onOpenCreateWithStatus: (status: IssueStatus) => void;
}

export function BoardView({
  issues,
  allIssues,
  projects,
  users,
  labels,
  releases,
  activeProject,
  activeIssueId,
  focusedIssueId,
  showTriageColumn,
  density,
  swimlaneBy,
  onSelectIssue,
  onFocusIssue,
  onMoveIssueStatus,
  onOpenCreateWithStatus,
}: BoardViewProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<IssueStatus | null>(null);
  const [mobileStatusTab, setMobileStatusTab] = useState<IssueStatus>('todo');
  const [quickMoveMenu, setQuickMoveMenu] = useState<{ el: HTMLElement; issue: Issue } | null>(null);
  const [collapsedLanes, setCollapsedLanes] = useState<Record<string, boolean>>({});

  const columns = ISSUE_STATUSES.filter((s) =>
    showTriageColumn ? true : s.value !== 'triage'
  );

  const visibleColumns = useMemo(() => {
    if (!isMobile) return columns;
    const matched = columns.filter((c) => c.value === mobileStatusTab);
    return matched.length > 0 ? matched : [columns[0]];
  }, [columns, isMobile, mobileStatusTab]);

  const epicsById = useMemo(() => {
    const map: Record<string, Issue> = {};
    allIssues.forEach((i) => {
      if (i.type === 'epic') map[i.id] = i;
    });
    return map;
  }, [allIssues]);

  const swimlanes = useMemo(() => {
    if (swimlaneBy === 'none') {
      return [{ id: 'all', title: 'Todos os Itens', badge: '', items: issues }];
    }
    if (swimlaneBy === 'epic') {
      const lanes: Array<{ id: string; title: string; badge: string; items: Issue[] }> = [];
      const epics = allIssues.filter((i) => i.type === 'epic');
      for (const ep of epics) {
        const children = issues.filter((i) => i.epicId === ep.id || i.id === ep.id);
        if (children.length > 0) {
          lanes.push({
            id: ep.id,
            title: `${ep.identifier} · ${ep.title}`,
            badge: 'ÉPICO',
            items: children,
          });
        }
      }
      const unlinked = issues.filter((i) => !i.epicId && i.type !== 'epic');
      if (unlinked.length > 0) {
        lanes.push({
          id: 'no-epic',
          title: 'Itens sem Épico Associado',
          badge: `${unlinked.length}`,
          items: unlinked,
        });
      }
      return lanes.length > 0 ? lanes : [{ id: 'all', title: 'Todos os Itens', badge: '', items: issues }];
    }
    if (swimlaneBy === 'priority') {
      return ISSUE_PRIORITIES.map((p) => ({
        id: p.value,
        title: `Prioridade: ${p.label}`,
        badge: p.short,
        items: issues.filter((i) => i.priority === p.value),
      })).filter((l) => l.items.length > 0);
    }
    if (swimlaneBy === 'assignee') {
      const lanes = users
        .map((u) => ({
          id: u.id,
          title: `${u.name} (${u.roleTitle})`,
          badge: u.initials,
          items: issues.filter((i) => i.assigneeId === u.id),
        }))
        .filter((l) => l.items.length > 0);
      const unassigned = issues.filter((i) => !i.assigneeId);
      if (unassigned.length > 0) {
        lanes.push({
          id: 'unassigned',
          title: 'Sem Responsável Atribuído',
          badge: '—',
          items: unassigned,
        });
      }
      return lanes;
    }
    if (swimlaneBy === 'type') {
      return ISSUE_TYPES.map((t) => ({
        id: t.value,
        title: `Tipo: ${t.label}`,
        badge: t.value.toUpperCase(),
        items: issues.filter((i) => i.type === t.value),
      })).filter((l) => l.items.length > 0);
    }
    return [{ id: 'all', title: 'Todos os Itens', badge: '', items: issues }];
  }, [swimlaneBy, issues, allIssues, users]);

  const handleDragStart = (e: React.DragEvent, issueId: string) => {
    e.dataTransfer.setData('text/plain', issueId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedId(issueId);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverStatus(null);
  };

  const handleDrop = (e: React.DragEvent, targetStatus: IssueStatus) => {
    e.preventDefault();
    const issueId = e.dataTransfer.getData('text/plain') || draggedId;
    if (issueId) {
      onMoveIssueStatus(issueId, targetStatus);
    }
    setDraggedId(null);
    setDragOverStatus(null);
  };

  const renderIssueCard = (issue: Issue) => {
    const project = projects.find((p) => p.id === issue.projectId);
    const assignee = users.find((u) => u.id === issue.assigneeId);
    const issueLabels = labels.filter((l) => issue.labelIds.includes(l.id));
    const epicParent = issue.epicId ? epicsById[issue.epicId] : null;
    const release = issue.releaseId ? releases.find((r) => r.id === issue.releaseId) : null;
    const isSelected = activeIssueId === issue.id;
    const isFocused = focusedIssueId === issue.id;
    const isDragging = draggedId === issue.id;
    const doneSubtasks = issue.subtasks.filter((st) => st.completed).length;

    return (
      <Paper
        key={issue.id}
        draggable={!isMobile}
        onDragStart={(e) => handleDragStart(e, issue.id)}
        onDragEnd={handleDragEnd}
        onClick={() => {
          onFocusIssue(issue.id);
          onSelectIssue(issue.id);
        }}
        sx={{
          p: density === 'compact' ? 1.1 : 1.5,
          borderRadius: 2,
          cursor: 'pointer',
          opacity: isDragging ? 0.45 : 1,
          position: 'relative',
          bgcolor: 'background.paper',
          border: `1px solid ${
            isSelected || isFocused
              ? theme.palette.primary.main
              : theme.palette.divider
          }`,
          boxShadow:
            isSelected || isFocused
              ? `0 0 0 1px ${theme.palette.primary.main}, 0 8px 20px ${alpha(
                  theme.palette.primary.main,
                  0.16
                )}`
              : 'none',
          transition:
            'transform 140ms cubic-bezier(0.22, 1, 0.36, 1), border-color 140ms ease, box-shadow 140ms ease',
          '&:hover': {
            transform: 'translateY(-1.5px)',
            borderColor: alpha(theme.palette.primary.main, 0.55),
          },
        }}
      >
        {/* Top Metadata Row */}
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
            <TypeIcon type={issue.type} size={13} />
            <Typography
              sx={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: '0.68rem',
                fontWeight: 600,
                color: 'text.secondary',
              }}
            >
              {issue.identifier}
            </Typography>
            {project && (
              <Box
                sx={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  bgcolor: project.color,
                }}
              />
            )}
          </Stack>

          <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
            {issue.approvalStatus === 'pending' && (
              <Tooltip title="Aguarda aprovação de workflow">
                <VerifiedUserRounded sx={{ fontSize: 13, color: '#F59E0B' }} />
              </Tooltip>
            )}
            {issue.blockedBy && (
              <Tooltip title={`Bloqueado por ${issue.blockedBy}`}>
                <Chip
                  icon={<LinkRounded sx={{ fontSize: '11px !important' }} />}
                  label={issue.blockedBy}
                  size="small"
                  sx={{
                    height: 17,
                    fontSize: '0.6rem',
                    fontWeight: 700,
                    bgcolor: alpha('#EF4444', 0.16),
                    color: '#F87171',
                  }}
                />
              </Tooltip>
            )}
            {issue.estimate !== null && (
              <Chip
                label={`${issue.estimate}p`}
                size="small"
                sx={{
                  height: 18,
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                  color: 'primary.main',
                }}
              />
            )}
            {/* Quick touch move button (always accessible on mobile or hover) */}
            <Tooltip title="Mover para outra coluna">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuickMoveMenu({ el: e.currentTarget, issue });
                }}
                sx={{ p: 0.3, color: 'text.secondary' }}
              >
                <SwapHorizRounded sx={{ fontSize: 15 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        {/* Epic Badge if linked */}
        {epicParent && (
          <Box sx={{ mb: 0.6 }}>
            <Chip
              label={epicParent.title}
              size="small"
              sx={{
                height: 17,
                maxWidth: '100%',
                fontSize: '0.62rem',
                fontWeight: 700,
                bgcolor: alpha('#A855F7', 0.16),
                color: '#C084FC',
              }}
            />
          </Box>
        )}

        {/* Issue Title */}
        <Typography
          variant="body2"
          sx={{
            fontWeight: 600,
            fontSize: density === 'compact' ? '0.79rem' : '0.84rem',
            lineHeight: 1.38,
            mb: 1.1,
            color: issue.status === 'canceled' ? 'text.secondary' : 'text.primary',
            textDecoration: issue.status === 'canceled' ? 'line-through' : 'none',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {issue.title}
        </Typography>

        {/* Labels & Release Row */}
        {(issueLabels.length > 0 || release) && (
          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mb: 1.1 }}>
            {release && (
              <Chip
                label={release.name}
                size="small"
                sx={{
                  height: 18,
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  bgcolor: alpha('#10B981', 0.14),
                  color: '#34D399',
                }}
              />
            )}
            {issueLabels.slice(0, 3).map((l) => (
              <Chip
                key={l.id}
                label={l.name}
                size="small"
                sx={{
                  height: 18,
                  fontSize: '0.64rem',
                  fontWeight: 600,
                  bgcolor: alpha(l.color, 0.12),
                  color: l.color,
                  border: `1px solid ${alpha(l.color, 0.28)}`,
                }}
              />
            ))}
          </Stack>
        )}

        {/* Card Footer: Priority, Subtasks, Comments, DueDate, Assignee */}
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Tooltip title={`Prioridade: ${issue.priority}`}>
              <Box sx={{ display: 'inline-flex' }}>
                <PriorityIcon priority={issue.priority} size={13} />
              </Box>
            </Tooltip>

            {issue.subtasks.length > 0 && (
              <Stack
                direction="row"
                spacing={0.35}
                sx={{ alignItems: "center",
                  color:
                    doneSubtasks === issue.subtasks.length
                      ? 'success.main'
                      : 'text.secondary',
                }}
              >
                <CheckBoxOutlined sx={{ fontSize: 13 }} />
                <Typography
                  sx={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: '0.66rem',
                    fontWeight: 600,
                  }}
                >
                  {doneSubtasks}/{issue.subtasks.length}
                </Typography>
              </Stack>
            )}

            {issue.comments.length > 0 && (
              <Stack direction="row" spacing={0.3} sx={{ alignItems: "center", color: 'text.secondary' }}>
                <ChatBubbleOutlineRounded sx={{ fontSize: 12 }} />
                <Typography sx={{ fontSize: '0.66rem', fontWeight: 600 }}>
                  {issue.comments.length}
                </Typography>
              </Stack>
            )}

            {issue.dueDate && (
              <Stack direction="row" spacing={0.3} sx={{ alignItems: "center", color: 'text.secondary' }}>
                <CalendarTodayRounded sx={{ fontSize: 11 }} />
                <Typography sx={{ fontSize: '0.65rem', fontWeight: 500 }}>
                  {new Date(issue.dueDate).toLocaleDateString('pt-PT', {
                    day: '2-digit',
                    month: 'short',
                  })}
                </Typography>
              </Stack>
            )}
          </Stack>

          {assignee ? (
            <Tooltip title={`${assignee.name} · ${assignee.roleTitle}`}>
              <Avatar
                sx={{
                  width: 21,
                  height: 21,
                  fontSize: '0.6rem',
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
                width: 21,
                height: 21,
                borderRadius: '50%',
                border: `1px dashed ${theme.palette.divider}`,
              }}
            />
          )}
        </Stack>
      </Paper>
    );
  };

  const renderColumnsGrid = (laneIssues: Issue[]) => (
    <Box
      sx={{
        display: 'flex',
        gap: 1.75,
        overflowX: isMobile ? 'hidden' : 'auto',
        alignItems: 'stretch',
        minHeight: swimlaneBy === 'none' ? 'calc(100vh - 165px)' : 220,
      }}
    >
      {visibleColumns.map((col) => {
        const colIssues = laneIssues
          .filter((i) => i.status === col.value)
          .sort((a, b) => a.order - b.order);

        const totalPoints = colIssues.reduce((acc, i) => acc + (i.estimate || 0), 0);
        const isDragOver = dragOverStatus === col.value;

        const wipLimit =
          activeProject?.wipLimits?.[col.value] ||
          (col.value === 'in_progress' ? 5 : col.value === 'in_review' ? 4 : undefined);
        const isOverWip = Boolean(wipLimit && colIssues.length > wipLimit);

        return (
          <Box
            key={col.value}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverStatus !== col.value) setDragOverStatus(col.value);
            }}
            onDragLeave={() => setDragOverStatus(null)}
            onDrop={(e) => handleDrop(e, col.value)}
            sx={{
              width: isMobile ? '100%' : density === 'compact' ? 276 : 306,
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 2.5,
              bgcolor: isDragOver
                ? alpha(theme.palette.primary.main, 0.08)
                : alpha(theme.palette.text.primary, 0.02),
              border: `1px solid ${
                isOverWip
                  ? alpha('#EF4444', 0.65)
                  : isDragOver
                  ? theme.palette.primary.main
                  : theme.palette.divider
              }`,
              transition: 'border-color 140ms ease, background-color 140ms ease',
              maxHeight: '100%',
            }}
          >
            {/* Column Header */}
            <Stack
              direction="row"
              sx={{ alignItems: "center", justifyContent: "space-between",
                px: 1.5,
                py: 1.15,
                borderBottom: `1px solid ${theme.palette.divider}`,
              }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <StatusIcon status={col.value} size={14} />
                <Typography
                  variant="subtitle2"
                  sx={{ fontSize: '0.79rem', fontWeight: 700, letterSpacing: '-0.01em' }}
                >
                  {col.label}
                </Typography>
                <Chip
                  label={wipLimit ? `${colIssues.length}/${wipLimit}` : colIssues.length}
                  size="small"
                  sx={{
                    height: 19,
                    fontSize: '0.67rem',
                    fontFamily: '"JetBrains Mono", monospace',
                    fontWeight: 700,
                    bgcolor: isOverWip
                      ? alpha('#EF4444', 0.2)
                      : alpha(theme.palette.text.primary, 0.07),
                    color: isOverWip ? '#F87171' : 'text.primary',
                  }}
                />
                {isOverWip && (
                  <Tooltip title={`Limite WIP excedido (${colIssues.length}/${wipLimit})`}>
                    <WarningAmberRounded sx={{ fontSize: 15, color: '#EF4444' }} />
                  </Tooltip>
                )}
              </Stack>

              <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                {totalPoints > 0 && (
                  <Tooltip title="Total de story points na coluna">
                    <Typography
                      variant="caption"
                      sx={{
                        fontFamily: '"JetBrains Mono", monospace',
                        fontSize: '0.67rem',
                        color: 'text.secondary',
                        px: 0.6,
                      }}
                    >
                      {totalPoints} pts
                    </Typography>
                  </Tooltip>
                )}
                <Tooltip title={`Criar item em ${col.label}`}>
                  <IconButton
                    size="small"
                    onClick={() => onOpenCreateWithStatus(col.value)}
                    sx={{ p: 0.4, color: 'text.secondary' }}
                  >
                    <AddRounded sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>

            {/* Cards Stack */}
            <Box
              sx={{
                flex: 1,
                overflowY: 'auto',
                p: 1,
                display: 'flex',
                flexDirection: 'column',
                gap: density === 'compact' ? 0.85 : 1.15,
              }}
            >
              {colIssues.length === 0 ? (
                <Box
                  onClick={() => onOpenCreateWithStatus(col.value)}
                  sx={{
                    py: 3.5,
                    px: 2,
                    borderRadius: 2,
                    border: `1px dashed ${theme.palette.divider}`,
                    textAlign: 'center',
                    cursor: 'pointer',
                    color: 'text.secondary',
                    transition: 'border-color 150ms ease, color 150ms ease',
                    '&:hover': {
                      borderColor: theme.palette.primary.main,
                      color: 'primary.main',
                    },
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 500 }}>
                    + Adicionar item em {col.label}
                  </Typography>
                </Box>
              ) : (
                colIssues.map((issue) => renderIssueCard(issue))
              )}
            </Box>
          </Box>
        );
      })}
    </Box>
  );

  return (
    <Box
      sx={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        p: { xs: 1.25, md: 2.5 },
        gap: 1.5,
        overflowY: 'auto',
      }}
    >
      {/* Mobile Column Switcher Tabs */}
      {isMobile && (
        <Paper
          sx={{
            borderRadius: 2,
            overflow: 'hidden',
            border: `1px solid ${theme.palette.divider}`,
          }}
        >
          <Tabs
            value={mobileStatusTab}
            onChange={(_, v) => setMobileStatusTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              minHeight: 40,
              '& .MuiTab-root': {
                minHeight: 40,
                py: 0.5,
                px: 1.4,
                textTransform: 'none',
                fontSize: '0.76rem',
                fontWeight: 700,
              },
            }}
          >
            {columns.map((c) => {
              const cnt = issues.filter((i) => i.status === c.value).length;
              return (
                <Tab
                  key={c.value}
                  value={c.value}
                  label={`${c.label} (${cnt})`}
                />
              );
            })}
          </Tabs>
        </Paper>
      )}

      {/* Render either single board or Swimlane rows */}
      {swimlaneBy === 'none' ? (
        renderColumnsGrid(issues)
      ) : (
        <Stack spacing={2}>
          {swimlanes.map((lane) => {
            const isCollapsed = Boolean(collapsedLanes[lane.id]);
            return (
              <Paper
                key={lane.id}
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  border: `1px solid ${theme.palette.divider}`,
                }}
              >
                <Stack
                  direction="row"
                  onClick={() =>
                    setCollapsedLanes((prev) => ({ ...prev, [lane.id]: !isCollapsed }))
                  }
                  sx={{ alignItems: "center", justifyContent: "space-between", cursor: 'pointer', mb: isCollapsed ? 0 : 1.25, px: 0.5 }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <IconButton size="small" sx={{ p: 0.3 }}>
                      {isCollapsed ? <ExpandMoreRounded fontSize="small" /> : <ExpandLessRounded fontSize="small" />}
                    </IconButton>
                    <Typography sx={{ fontSize: '0.86rem', fontWeight: 800 }}>
                      {lane.title}
                    </Typography>
                    <Chip
                      label={`${lane.items.length} itens`}
                      size="small"
                      sx={{ height: 19, fontSize: '0.66rem', fontWeight: 700 }}
                    />
                  </Stack>
                </Stack>
                <Collapse in={!isCollapsed} timeout="auto" unmountOnExit>
                  {renderColumnsGrid(lane.items)}
                </Collapse>
              </Paper>
            );
          })}
        </Stack>
      )}

      {/* Quick Move Status Menu (Touch & Mobile friendly) */}
      <Menu
        anchorEl={quickMoveMenu?.el}
        open={Boolean(quickMoveMenu)}
        onClose={() => setQuickMoveMenu(null)}
      >
        <Typography variant="caption" sx={{ px: 2, py: 0.5, display: 'block', fontWeight: 700, color: 'text.secondary' }}>
          Mover {quickMoveMenu?.issue.identifier} para:
        </Typography>
        {ISSUE_STATUSES.map((s) => (
          <MenuItem
            key={s.value}
            selected={quickMoveMenu?.issue.status === s.value}
            onClick={() => {
              if (quickMoveMenu) {
                onMoveIssueStatus(quickMoveMenu.issue.id, s.value);
              }
              setQuickMoveMenu(null);
            }}
            sx={{ fontSize: '0.8rem', gap: 1 }}
          >
            <StatusIcon status={s.value} size={13} />
            {s.label}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
