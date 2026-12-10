import { useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AddRounded,
  CalendarTodayRounded,
  ExpandLessRounded,
  ExpandMoreRounded,
  FlagRounded,
  LinkRounded,
  TimelineRounded,
} from '@mui/icons-material';
import type { Issue, Project, ReleaseVersion, Sprint, User } from '../types';
import { ISSUE_STATUSES } from '../types';
import { PriorityIcon, StatusIcon, TypeIcon } from './Icons';

interface RoadmapViewProps {
  issues: Issue[];
  projects: Project[];
  users: User[];
  sprints: Sprint[];
  releases: ReleaseVersion[];
  onSelectIssue: (id: string) => void;
  onUpdateIssue: (id: string, patch: Partial<Issue>) => void;
  onOpenCreate: () => void;
}

type ZoomScale = 'weeks' | 'months' | 'quarters';

interface TimeColumn {
  key: string;
  label: string;
  subLabel: string;
  startMs: number;
  endMs: number;
}

function buildColumns(scale: ZoomScale): { columns: TimeColumn[]; rangeStartMs: number; rangeEndMs: number } {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const columns: TimeColumn[] = [];

  if (scale === 'weeks') {
    const startOffsetDays = -14;
    const base = new Date(now.getTime() + startOffsetDays * 86400000);
    for (let i = 0; i < 10; i++) {
      const colStart = new Date(base.getTime() + i * 7 * 86400000);
      const colEnd = new Date(colStart.getTime() + 7 * 86400000 - 1);
      columns.push({
        key: `w-${i}`,
        label: `Sem ${i + 1}`,
        subLabel: colStart.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' }),
        startMs: colStart.getTime(),
        endMs: colEnd.getTime(),
      });
    }
  } else if (scale === 'months') {
    const baseMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    for (let i = 0; i < 6; i++) {
      const colStart = new Date(baseMonth.getFullYear(), baseMonth.getMonth() + i, 1);
      const colEnd = new Date(baseMonth.getFullYear(), baseMonth.getMonth() + i + 1, 0, 23, 59, 59);
      columns.push({
        key: `m-${i}`,
        label: colStart.toLocaleDateString('pt-PT', { month: 'short' }).toUpperCase(),
        subLabel: String(colStart.getFullYear()),
        startMs: colStart.getTime(),
        endMs: colEnd.getTime(),
      });
    }
  } else {
    const currentQuarter = Math.floor(now.getMonth() / 3);
    const baseQuarterStart = new Date(now.getFullYear(), (currentQuarter - 1) * 3, 1);
    for (let i = 0; i < 4; i++) {
      const colStart = new Date(baseQuarterStart.getFullYear(), baseQuarterStart.getMonth() + i * 3, 1);
      const colEnd = new Date(baseQuarterStart.getFullYear(), baseQuarterStart.getMonth() + (i + 1) * 3, 0, 23, 59, 59);
      const qNum = Math.floor(colStart.getMonth() / 3) + 1;
      columns.push({
        key: `q-${i}`,
        label: `T${qNum}`,
        subLabel: String(colStart.getFullYear()),
        startMs: colStart.getTime(),
        endMs: colEnd.getTime(),
      });
    }
  }

  const rangeStartMs = columns[0].startMs;
  const rangeEndMs = columns[columns.length - 1].endMs;
  return { columns, rangeStartMs, rangeEndMs };
}

function getIssueDateSpan(issue: Issue, index: number): { startMs: number; endMs: number } {
  const nowMs = Date.now();
  const parsedStart = issue.startDate ? Date.parse(issue.startDate) : NaN;
  const parsedDue = issue.dueDate ? Date.parse(issue.dueDate) : NaN;

  if (!Number.isNaN(parsedStart) && !Number.isNaN(parsedDue) && parsedDue >= parsedStart) {
    return { startMs: parsedStart, endMs: parsedDue + 86400000 };
  }
  if (!Number.isNaN(parsedDue)) {
    const durationDays = issue.type === 'epic' ? 21 : Math.max(4, (issue.estimate || 3) * 2);
    return { startMs: parsedDue - durationDays * 86400000, endMs: parsedDue + 86400000 };
  }
  if (!Number.isNaN(parsedStart)) {
    const durationDays = issue.type === 'epic' ? 21 : Math.max(4, (issue.estimate || 3) * 2);
    return { startMs: parsedStart, endMs: parsedStart + durationDays * 86400000 };
  }

  const offsetDays = ((index % 5) - 1) * 4;
  const durationDays = issue.type === 'epic' ? 24 : Math.max(5, (issue.estimate || 3) * 2);
  const start = nowMs + offsetDays * 86400000;
  return { startMs: start, endMs: start + durationDays * 86400000 };
}

export function RoadmapView({
  issues,
  users,
  releases,
  onSelectIssue,
  onOpenCreate,
}: RoadmapViewProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [scale, setScale] = useState<ZoomScale>('weeks');
  const [showDependenciesOnly, setShowDependenciesOnly] = useState(false);
  const [collapsedEpics, setCollapsedEpics] = useState<Record<string, boolean>>({});

  const { columns, rangeStartMs, rangeEndMs } = useMemo(() => buildColumns(scale), [scale]);
  const totalSpanMs = Math.max(1, rangeEndMs - rangeStartMs);
  const nowPct = Math.max(0, Math.min(100, ((Date.now() - rangeStartMs) / totalSpanMs) * 100));

  const epicsAndGroups = useMemo(() => {
    const filtered = showDependenciesOnly
      ? issues.filter((i) => i.type === 'epic' || Boolean(i.blockedBy) || (i.links && i.links.length > 0))
      : issues;

    const epics = filtered.filter((i) => i.type === 'epic');
    const nonEpics = filtered.filter((i) => i.type !== 'epic');

    const groups = epics.map((epic) => ({
      epic,
      children: nonEpics.filter((child) => child.epicId === epic.id),
    }));

    const orphanChildren = nonEpics.filter(
      (child) => !child.epicId || !epics.some((e) => e.id === child.epicId)
    );

    return { groups, orphanChildren };
  }, [issues, showDependenciesOnly]);

  const toggleEpic = (epicId: string) => {
    setCollapsedEpics((prev) => ({ ...prev, [epicId]: !prev[epicId] }));
  };

  const renderTimelineBar = (issue: Issue, idx: number, isEpic: boolean) => {
    const { startMs, endMs } = getIssueDateSpan(issue, idx);
    const leftPct = Math.max(0, Math.min(94, ((startMs - rangeStartMs) / totalSpanMs) * 100));
    const rightPct = Math.max(leftPct + 5, Math.min(100, ((endMs - rangeStartMs) / totalSpanMs) * 100));
    const widthPct = Math.max(5, rightPct - leftPct);

    const statusMeta = ISSUE_STATUSES.find((s) => s.value === issue.status);
    const barColor = isEpic ? theme.palette.primary.main : statusMeta?.color || theme.palette.primary.main;
    const hasDependency = Boolean(issue.blockedBy) || (issue.links && issue.links.length > 0);

    return (
      <Tooltip
        title={`${issue.identifier} · ${issue.title} (${new Date(startMs).toLocaleDateString('pt-PT')} → ${new Date(endMs).toLocaleDateString('pt-PT')})`}
      >
        <Box
          onClick={() => onSelectIssue(issue.id)}
          sx={{
            position: 'absolute',
            left: `${leftPct}%`,
            width: `${widthPct}%`,
            top: isEpic ? 9 : 10,
            height: isEpic ? 24 : 20,
            borderRadius: isEpic ? 1.5 : 1,
            px: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
            cursor: 'pointer',
            bgcolor: alpha(barColor, isEpic ? 0.25 : 0.18),
            border: `1px solid ${alpha(barColor, 0.68)}`,
            boxShadow: isEpic ? `0 4px 12px ${alpha(barColor, 0.2)}` : 'none',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            transition: 'transform 140ms ease, background-color 140ms ease',
            '@media (hover: hover) and (pointer: fine)': {
              '&:hover': {
                transform: 'translateY(-1px)',
                bgcolor: alpha(barColor, 0.34),
              },
            },
          }}
        >
          <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: barColor, flexShrink: 0 }} />
          <Typography
            sx={{
              fontSize: '0.7rem',
              fontWeight: isEpic ? 700 : 600,
              color: 'text.primary',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {issue.identifier} {issue.title}
          </Typography>
          {hasDependency && (
            <Chip
              icon={<LinkRounded sx={{ fontSize: '11px !important' }} />}
              label={issue.blockedBy ? `Bloq: ${issue.blockedBy}` : 'Dep'}
              size="small"
              sx={{
                height: 15,
                fontSize: '0.6rem',
                fontWeight: 700,
                bgcolor: alpha('#FF3B5C', 0.2),
                color: '#FF3B5C',
                ml: 'auto',
              }}
            />
          )}
        </Box>
      </Tooltip>
    );
  };

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Header Toolbar */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.75, md: 2 },
          borderRadius: 3,
          bgcolor: 'background.paper',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              bgcolor: alpha(theme.palette.primary.main, 0.14),
              color: 'primary.main',
            }}
          >
            <TimelineRounded />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontSize: '1rem', fontWeight: 800 }}>
              Cronograma &amp; Roadmap Estratégico
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Planeamento de épicos, entregas de versões e mapeamento de dependências
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Chip
            label={showDependenciesOnly ? 'Filtro: Com Dependências' : 'Mostrar Dependências'}
            icon={<LinkRounded sx={{ fontSize: '15px !important' }} />}
            onClick={() => setShowDependenciesOnly((v) => !v)}
            color={showDependenciesOnly ? 'primary' : 'default'}
            variant={showDependenciesOnly ? 'filled' : 'outlined'}
            size="small"
            sx={{ fontWeight: 600 }}
          />

          {!isMobile && (
            <ToggleButtonGroup
              size="small"
              exclusive
              value={scale}
              onChange={(_, val) => val && setScale(val)}
              sx={{
                '& .MuiToggleButton-root': {
                  px: 1.4,
                  py: 0.4,
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  textTransform: 'none',
                },
              }}
            >
              <ToggleButton value="weeks">Semanas</ToggleButton>
              <ToggleButton value="months">Meses</ToggleButton>
              <ToggleButton value="quarters">Trimestres</ToggleButton>
            </ToggleButtonGroup>
          )}

          <Button size="small" variant="contained" startIcon={<AddRounded />} onClick={onOpenCreate}>
            Novo Épico / Item
          </Button>
        </Stack>
      </Paper>

      {/* Releases Milestone Strip */}
      {releases.length > 0 && (
        <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5, flexShrink: 0 }}>
          {releases.map((rel) => (
            <Chip
              key={rel.id}
              icon={<FlagRounded sx={{ fontSize: '14px !important' }} />}
              label={`${rel.name} · ${rel.releaseDate || 'Sem data'} (${rel.status === 'released' ? 'Lançada' : 'Planeada'})`}
              size="small"
              sx={{
                fontWeight: 600,
                bgcolor:
                  rel.status === 'released'
                    ? alpha('#00C853', 0.14)
                    : alpha(theme.palette.primary.main, 0.12),
                border: `1px solid ${alpha(theme.palette.primary.main, 0.25)}`,
              }}
            />
          ))}
        </Stack>
      )}

      {/* Mobile Native Strategic Roadmap Cards */}
      {isMobile ? (
        <Stack spacing={1.5} sx={{ pb: 3 }}>
          {epicsAndGroups.groups.map(({ epic, children }, gIdx) => {
            const isCollapsed = Boolean(collapsedEpics[epic.id]);
            const doneChildren = children.filter((c) => c.status === 'done').length;
            const pct = children.length > 0 ? Math.round((doneChildren / children.length) * 100) : 0;
            const span = getIssueDateSpan(epic, gIdx);

            return (
              <Paper key={epic.id} variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', bgcolor: 'background.paper' }}>
                <Box
                  sx={{
                    p: 1.5,
                    bgcolor: alpha(theme.palette.primary.main, 0.06),
                    borderBottom: isCollapsed ? 'none' : `1px solid ${theme.palette.divider}`,
                  }}
                >
                  <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Stack direction="row" spacing={0.85} onClick={() => onSelectIssue(epic.id)} sx={{ alignItems: 'center', minWidth: 0, flex: 1, cursor: 'pointer' }}>
                      <TypeIcon type="epic" size={16} />
                      <Typography sx={{ fontSize: '0.86rem', fontWeight: 800 }} noWrap>
                        {epic.title}
                      </Typography>
                    </Stack>
                    <Chip label={`${pct}%`} size="small" color="primary" className="font-mono" sx={{ height: 20, fontSize: '0.67rem' }} />
                    <IconButton size="small" onClick={() => toggleEpic(epic.id)} aria-label="Expandir épico">
                      {isCollapsed ? <ExpandMoreRounded fontSize="small" /> : <ExpandLessRounded fontSize="small" />}
                    </IconButton>
                  </Stack>

                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1 }}>
                    <CalendarTodayRounded sx={{ fontSize: 12, color: 'text.secondary' }} />
                    <Typography variant="caption" className="font-mono" color="text.secondary">
                      {new Date(span.startMs).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })} →{' '}
                      {new Date(span.endMs).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}
                    </Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={pct} sx={{ height: 5, mt: 1 }} />
                </Box>

                {!isCollapsed && children.length > 0 && (
                  <Stack divider={<Box sx={{ borderBottom: `1px solid ${theme.palette.divider}` }} />}>
                    {children.map((child, cIdx) => {
                      const childSpan = getIssueDateSpan(child, gIdx * 5 + cIdx + 1);
                      return (
                        <Box
                          key={child.id}
                          onClick={() => onSelectIssue(child.id)}
                          sx={{ p: 1.35, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1 }}
                        >
                          <StatusIcon status={child.status} size={14} />
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ fontSize: '0.8rem', fontWeight: 600 }} noWrap>
                              {child.title}
                            </Typography>
                            <Typography variant="caption" className="font-mono" color="text.secondary" sx={{ fontSize: '0.67rem' }}>
                              {child.identifier} · {new Date(childSpan.endMs).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}
                            </Typography>
                          </Box>
                          <PriorityIcon priority={child.priority} size={13} />
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </Paper>
            );
          })}

          {epicsAndGroups.orphanChildren.length > 0 && (
            <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', bgcolor: 'background.paper' }}>
              <Box sx={{ px: 1.5, py: 1, borderBottom: `1px solid ${theme.palette.divider}` }}>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, color: 'text.secondary' }}>
                  Itens sem Épico ({epicsAndGroups.orphanChildren.length})
                </Typography>
              </Box>
              <Stack divider={<Box sx={{ borderBottom: `1px solid ${theme.palette.divider}` }} />}>
                {epicsAndGroups.orphanChildren.map((child, idx) => {
                  const span = getIssueDateSpan(child, idx + 3);
                  return (
                    <Box
                      key={child.id}
                      onClick={() => onSelectIssue(child.id)}
                      sx={{ p: 1.35, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1 }}
                    >
                      <TypeIcon type={child.type} size={14} />
                      <StatusIcon status={child.status} size={14} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.8rem', fontWeight: 600 }} noWrap>
                          {child.title}
                        </Typography>
                        <Typography variant="caption" className="font-mono" color="text.secondary" sx={{ fontSize: '0.67rem' }}>
                          {child.identifier} · {new Date(span.endMs).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}
                        </Typography>
                      </Box>
                      <PriorityIcon priority={child.priority} size={13} />
                    </Box>
                  );
                })}
              </Stack>
            </Paper>
          )}
        </Stack>
      ) : (
        /* Desktop Gantt Matrix */
        <Paper
          variant="outlined"
          sx={{
            flex: 1,
            borderRadius: 3,
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 380,
            bgcolor: 'background.paper',
          }}
        >
          <Box sx={{ minWidth: 860, flex: 1, display: 'flex', flexDirection: 'column' }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: '310px 1fr',
                borderBottom: `1px solid ${theme.palette.divider}`,
                bgcolor: alpha(theme.palette.background.default, 0.55),
                position: 'sticky',
                top: 0,
                zIndex: 4,
              }}
            >
              <Box sx={{ p: 1.5, borderRight: `1px solid ${theme.palette.divider}` }}>
                <Typography sx={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'text.secondary' }}>
                  Hierarquia (Épicos → Histórias &amp; Tarefas)
                </Typography>
              </Box>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${columns.length}, 1fr)`,
                  position: 'relative',
                }}
              >
                {columns.map((col) => (
                  <Box
                    key={col.key}
                    sx={{
                      p: 1,
                      textAlign: 'center',
                      borderRight: `1px solid ${alpha(theme.palette.divider, 0.6)}`,
                    }}
                  >
                    <Typography sx={{ fontSize: '0.73rem', fontWeight: 800 }}>{col.label}</Typography>
                    <Typography className="font-mono" sx={{ fontSize: '0.64rem', color: 'text.secondary' }}>{col.subLabel}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>

            <Box sx={{ flex: 1, position: 'relative' }}>
              {epicsAndGroups.groups.map(({ epic, children }, gIdx) => {
                const isCollapsed = Boolean(collapsedEpics[epic.id]);
                const doneChildren = children.filter((c) => c.status === 'done').length;
                const pct = children.length > 0 ? Math.round((doneChildren / children.length) * 100) : 0;

                return (
                  <Box key={epic.id}>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: '310px 1fr',
                        minHeight: 44,
                        borderBottom: `1px solid ${theme.palette.divider}`,
                        bgcolor: alpha(theme.palette.primary.main, 0.06),
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={0.8}
                        sx={{
                          alignItems: 'center',
                          px: 1.2,
                          borderRight: `1px solid ${theme.palette.divider}`,
                          overflow: 'hidden',
                        }}
                      >
                        <IconButton size="small" onClick={() => toggleEpic(epic.id)} sx={{ p: 0.3 }} aria-label="Expandir épico">
                          {isCollapsed ? <ExpandMoreRounded fontSize="small" /> : <ExpandLessRounded fontSize="small" />}
                        </IconButton>
                        <TypeIcon type="epic" size={15} />
                        <Typography
                          onClick={() => onSelectIssue(epic.id)}
                          sx={{
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            flex: 1,
                          }}
                        >
                          {epic.title}
                        </Typography>
                        <Chip
                          label={`${pct}%`}
                          size="small"
                          className="font-mono"
                          sx={{
                            height: 18,
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            bgcolor: alpha(theme.palette.primary.main, 0.16),
                            color: 'primary.main',
                          }}
                        />
                      </Stack>

                      <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}>
                        {columns.map((c) => (
                          <Box key={c.key} sx={{ borderRight: `1px dashed ${alpha(theme.palette.divider, 0.45)}` }} />
                        ))}
                        <Box
                          sx={{
                            position: 'absolute',
                            left: `${nowPct}%`,
                            top: 0,
                            bottom: 0,
                            width: 2,
                            bgcolor: 'primary.main',
                            zIndex: 2,
                            pointerEvents: 'none',
                          }}
                        />
                        {renderTimelineBar(epic, gIdx, true)}
                      </Box>
                    </Box>

                    {!isCollapsed &&
                      children.map((child, cIdx) => {
                        const assignee = users.find((u) => u.id === child.assigneeId);
                        return (
                          <Box
                            key={child.id}
                            sx={{
                              display: 'grid',
                              gridTemplateColumns: '310px 1fr',
                              minHeight: 40,
                              borderBottom: `1px solid ${alpha(theme.palette.divider, 0.6)}`,
                              '@media (hover: hover) and (pointer: fine)': {
                                '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.04) },
                              },
                            }}
                          >
                            <Stack
                              direction="row"
                              spacing={1}
                              onClick={() => onSelectIssue(child.id)}
                              sx={{
                                alignItems: 'center',
                                pl: 4,
                                pr: 1.2,
                                cursor: 'pointer',
                                borderRight: `1px solid ${theme.palette.divider}`,
                                overflow: 'hidden',
                              }}
                            >
                              <TypeIcon type={child.type} size={13} />
                              <StatusIcon status={child.status} size={13} />
                              <Typography
                                sx={{
                                  fontSize: '0.76rem',
                                  fontWeight: 500,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  flex: 1,
                                }}
                              >
                                {child.title}
                              </Typography>
                              <PriorityIcon priority={child.priority} size={12} />
                              {assignee && (
                                <Avatar
                                  sx={{
                                    width: 18,
                                    height: 18,
                                    fontSize: '0.58rem',
                                    fontWeight: 700,
                                    bgcolor: assignee.color,
                                  }}
                                >
                                  {assignee.initials}
                                </Avatar>
                              )}
                            </Stack>

                            <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}>
                              {columns.map((c) => (
                                <Box key={c.key} sx={{ borderRight: `1px dashed ${alpha(theme.palette.divider, 0.35)}` }} />
                              ))}
                              <Box
                                sx={{
                                  position: 'absolute',
                                  left: `${nowPct}%`,
                                  top: 0,
                                  bottom: 0,
                                  width: 2,
                                  bgcolor: alpha(theme.palette.primary.main, 0.45),
                                  pointerEvents: 'none',
                                }}
                              />
                              {renderTimelineBar(child, gIdx * 5 + cIdx + 1, false)}
                            </Box>
                          </Box>
                        );
                      })}
                  </Box>
                );
              })}

              {epicsAndGroups.orphanChildren.length > 0 && (
                <Box>
                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.85,
                      bgcolor: alpha(theme.palette.text.secondary, 0.06),
                      borderBottom: `1px solid ${theme.palette.divider}`,
                    }}
                  >
                    <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary' }}>
                      Itens sem Épico Associado ({epicsAndGroups.orphanChildren.length})
                    </Typography>
                  </Box>
                  {epicsAndGroups.orphanChildren.map((child, idx) => (
                    <Box
                      key={child.id}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: '310px 1fr',
                        minHeight: 40,
                        borderBottom: `1px solid ${alpha(theme.palette.divider, 0.6)}`,
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1}
                        onClick={() => onSelectIssue(child.id)}
                        sx={{
                          alignItems: 'center',
                          px: 1.5,
                          cursor: 'pointer',
                          borderRight: `1px solid ${theme.palette.divider}`,
                          overflow: 'hidden',
                        }}
                      >
                        <TypeIcon type={child.type} size={13} />
                        <StatusIcon status={child.status} size={13} />
                        <Typography
                          sx={{
                            fontSize: '0.76rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            flex: 1,
                          }}
                        >
                          {child.title}
                        </Typography>
                      </Stack>
                      <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}>
                        {columns.map((c) => (
                          <Box key={c.key} sx={{ borderRight: `1px dashed ${alpha(theme.palette.divider, 0.35)}` }} />
                        ))}
                        {renderTimelineBar(child, idx + 3, false)}
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          </Box>
        </Paper>
      )}
    </Box>
  );
}
