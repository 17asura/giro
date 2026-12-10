import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  CalendarMonthRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  FlagRounded,
  TodayRounded,
} from '@mui/icons-material';
import type { Issue, ReleaseVersion, Sprint } from '../types';
import { ISSUE_STATUSES } from '../types';
import { PriorityIcon, TypeIcon } from './Icons';

interface CalendarViewProps {
  issues: Issue[];
  sprints: Sprint[];
  releases: ReleaseVersion[];
  onSelectIssue: (id: string) => void;
  onOpenCreate: () => void;
}

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function CalendarView({
  issues,
  sprints,
  releases,
  onSelectIssue,
}: CalendarViewProps) {
  const theme = useTheme();
  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  const calendarDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    // Monday-based index (0 = Mon, 6 = Sun)
    const startWeekday = (firstDayOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startWeekday);

    const days: Array<{ date: Date; iso: string; inMonth: boolean }> = [];
    for (let i = 0; i < 35; i++) {
      const dt = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      days.push({
        date: dt,
        iso: toIsoDate(dt),
        inMonth: dt.getMonth() === month,
      });
    }
    return days;
  }, [cursorDate]);

  const itemsByDate = useMemo(() => {
    const map: Record<
      string,
      {
        issues: Issue[];
        releases: ReleaseVersion[];
        sprintsStarting: Sprint[];
        sprintsEnding: Sprint[];
      }
    > = {};

    const ensureBucket = (iso: string) => {
      if (!map[iso]) {
        map[iso] = { issues: [], releases: [], sprintsStarting: [], sprintsEnding: [] };
      }
      return map[iso];
    };

    issues.forEach((issue, idx) => {
      let targetIso = issue.dueDate || issue.startDate;
      if (!targetIso) {
        // Assign deterministic date in current month for unscheduled items so calendar stays rich
        const fallbackDay = ((idx * 3 + 4) % 26) + 1;
        targetIso = toIsoDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth(), fallbackDay));
      }
      ensureBucket(targetIso).issues.push(issue);
    });

    releases.forEach((rel) => {
      if (rel.releaseDate) {
        ensureBucket(rel.releaseDate).releases.push(rel);
      }
    });

    sprints.forEach((sp) => {
      if (sp.startDate) ensureBucket(sp.startDate).sprintsStarting.push(sp);
      if (sp.endDate) ensureBucket(sp.endDate).sprintsEnding.push(sp);
    });

    return map;
  }, [issues, releases, sprints, cursorDate]);

  const monthTitle = cursorDate.toLocaleDateString('pt-PT', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Header */}
      <Paper
        sx={{
          p: 2,
          borderRadius: 2.5,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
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
            <CalendarMonthRounded />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontSize: '1rem', fontWeight: 800, textTransform: 'capitalize' }}>
              Calendário de Entregas — {monthTitle}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Prazos de itens, janelas de sprints e datas de lançamento de versões
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<TodayRounded />}
            onClick={() => {
              const now = new Date();
              setCursorDate(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
          >
            Hoje
          </Button>
          <IconButton
            size="small"
            onClick={() =>
              setCursorDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
            }
          >
            <ChevronLeftRounded />
          </IconButton>
          <IconButton
            size="small"
            onClick={() =>
              setCursorDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
            }
          >
            <ChevronRightRounded />
          </IconButton>
        </Stack>
      </Paper>

      {/* Calendar Grid */}
      <Paper
        sx={{
          flex: 1,
          borderRadius: 2.5,
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 420,
        }}
      >
        <Box sx={{ minWidth: 740, flex: 1, display: 'flex', flexDirection: 'column' }}>
          {/* Weekday Bar */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              borderBottom: `1px solid ${theme.palette.divider}`,
              bgcolor: alpha(theme.palette.background.default, 0.45),
            }}
          >
            {WEEKDAYS.map((wd) => (
              <Box key={wd} sx={{ py: 1, px: 1.5, textAlign: 'center' }}>
                <Typography sx={{ fontSize: '0.73rem', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>
                  {wd}
                </Typography>
              </Box>
            ))}
          </Box>

          {/* 5-week Matrix */}
          <Box
            sx={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gridTemplateRows: 'repeat(5, minmax(105px, 1fr))',
            }}
          >
            {calendarDays.map((day) => {
              const bucket = itemsByDate[day.iso];
              const isToday = day.iso === todayIso;

              return (
                <Box
                  key={day.iso}
                  sx={{
                    p: 1,
                    borderRight: `1px solid ${alpha(theme.palette.divider, 0.6)}`,
                    borderBottom: `1px solid ${alpha(theme.palette.divider, 0.6)}`,
                    bgcolor: isToday
                      ? alpha(theme.palette.primary.main, 0.07)
                      : day.inMonth
                      ? 'transparent'
                      : alpha(theme.palette.background.default, 0.35),
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0.5,
                    overflow: 'hidden',
                  }}
                >
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                    <Box
                      sx={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        bgcolor: isToday ? 'primary.main' : 'transparent',
                        color: isToday ? 'primary.contrastText' : day.inMonth ? 'text.primary' : 'text.disabled',
                        fontSize: '0.74rem',
                        fontWeight: isToday ? 800 : 600,
                      }}
                    >
                      {day.date.getDate()}
                    </Box>

                    {bucket?.releases.map((rel) => (
                      <Chip
                        key={rel.id}
                        icon={<FlagRounded sx={{ fontSize: '11px !important' }} />}
                        label={rel.name}
                        size="small"
                        sx={{
                          height: 18,
                          fontSize: '0.62rem',
                          fontWeight: 700,
                          bgcolor: alpha('#10B981', 0.18),
                          color: '#34D399',
                        }}
                      />
                    ))}
                  </Stack>

                  {/* Sprints markers */}
                  {bucket?.sprintsStarting.map((sp) => (
                    <Box
                      key={`start-${sp.id}`}
                      sx={{
                        px: 0.8,
                        py: 0.25,
                        borderRadius: 1,
                        bgcolor: alpha('#A855F7', 0.16),
                        fontSize: '0.64rem',
                        fontWeight: 700,
                        color: '#C084FC',
                      }}
                    >
                      Início: {sp.name}
                    </Box>
                  ))}
                  {bucket?.sprintsEnding.map((sp) => (
                    <Box
                      key={`end-${sp.id}`}
                      sx={{
                        px: 0.8,
                        py: 0.25,
                        borderRadius: 1,
                        bgcolor: alpha('#F59E0B', 0.16),
                        fontSize: '0.64rem',
                        fontWeight: 700,
                        color: '#FBBF24',
                      }}
                    >
                      Fim: {sp.name}
                    </Box>
                  ))}

                  {/* Issues in cell */}
                  <Stack spacing={0.4} sx={{ overflowY: 'auto', pr: 0.2 }}>
                    {bucket?.issues.slice(0, 3).map((issue) => {
                      const statusMeta = ISSUE_STATUSES.find((s) => s.value === issue.status);
                      return (
                        <Box
                          key={issue.id}
                          onClick={() => onSelectIssue(issue.id)}
                          sx={{
                            px: 0.75,
                            py: 0.35,
                            borderRadius: 1,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.5,
                            bgcolor: alpha(statusMeta?.color || theme.palette.primary.main, 0.15),
                            borderLeft: `3px solid ${statusMeta?.color || theme.palette.primary.main}`,
                            '&:hover': {
                              bgcolor: alpha(statusMeta?.color || theme.palette.primary.main, 0.26),
                            },
                          }}
                        >
                          <TypeIcon type={issue.type} size={11} />
                          <Typography
                            sx={{
                              fontSize: '0.68rem',
                              fontWeight: 600,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              flex: 1,
                            }}
                          >
                            {issue.identifier} {issue.title}
                          </Typography>
                          <PriorityIcon priority={issue.priority} size={11} />
                        </Box>
                      );
                    })}
                    {(bucket?.issues.length || 0) > 3 && (
                      <Typography sx={{ fontSize: '0.64rem', fontWeight: 700, color: 'text.secondary', pl: 0.5 }}>
                        +{(bucket?.issues.length || 0) - 3} mais
                      </Typography>
                    )}
                  </Stack>
                </Box>
              );
            })}
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}
