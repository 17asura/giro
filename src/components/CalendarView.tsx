import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  Typography,
  useMediaQuery,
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
import { PriorityIcon, StatusIcon, TypeIcon } from './Icons';

interface CalendarViewProps {
  issues: Issue[];
  sprints: Sprint[];
  releases: ReleaseVersion[];
  onSelectIssue: (id: string) => void;
  onOpenCreate: () => void;
  onScheduleIssue?: (issueId: string, dueDate: string) => Promise<void>;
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
  onScheduleIssue,
}: CalendarViewProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const calendarDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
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

    const unscheduled: Issue[] = [];

    issues.forEach((issue) => {
      const targetIso = issue.dueDate || issue.startDate;
      if (!targetIso) {
        unscheduled.push(issue);
        return;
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
  }, [issues, releases, sprints]);

  const unscheduledIssues = useMemo(
    () => issues.filter((i) => !i.dueDate && !i.startDate),
    [issues]
  );

  const monthTitle = cursorDate.toLocaleDateString('pt-PT', {
    month: 'long',
    year: 'numeric',
  });

  const activeMobileBucket = itemsByDate[selectedIso];

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Header */}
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
            <CalendarMonthRounded />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontSize: '1rem', fontWeight: 800, textTransform: 'capitalize' }}>
              Calendário — {monthTitle}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Prazos de itens, janelas de sprints e lançamentos
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<TodayRounded />}
            onClick={() => {
              const now = new Date();
              setCursorDate(new Date(now.getFullYear(), now.getMonth(), 1));
              setSelectedIso(todayIso);
            }}
          >
            Hoje
          </Button>
          <IconButton
            size="small"
            aria-label="Mês anterior"
            onClick={() => setCursorDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
          >
            <ChevronLeftRounded />
          </IconButton>
          <IconButton
            size="small"
            aria-label="Próximo mês"
            onClick={() => setCursorDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
          >
            <ChevronRightRounded />
          </IconButton>
        </Stack>
      </Paper>

      {/* Mobile Native Compact Grid + Selected Day Agenda */}
      {isMobile ? (
        <Stack spacing={2} sx={{ pb: 3 }}>
          <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 3, bgcolor: 'background.paper' }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', mb: 0.75 }}>
              {WEEKDAYS.map((wd) => (
                <Typography key={wd} align="center" sx={{ fontSize: '0.67rem', fontWeight: 800, color: 'text.secondary' }}>
                  {wd}
                </Typography>
              ))}
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
              {calendarDays.map((day) => {
                const bucket = itemsByDate[day.iso];
                const hasEvents =
                  Boolean(bucket?.issues.length) ||
                  Boolean(bucket?.releases.length) ||
                  Boolean(bucket?.sprintsStarting.length) ||
                  Boolean(bucket?.sprintsEnding.length);
                const selected = day.iso === selectedIso;
                const isToday = day.iso === todayIso;
                return (
                  <Box
                    key={day.iso}
                    onClick={() => setSelectedIso(day.iso)}
                    sx={{
                      height: 44,
                      borderRadius: 2,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 0.35,
                      bgcolor: selected
                        ? 'primary.main'
                        : isToday
                        ? alpha(theme.palette.primary.main, 0.14)
                        : 'transparent',
                      color: selected ? '#FFFFFF' : day.inMonth ? 'text.primary' : 'text.disabled',
                      border: `1px solid ${selected ? theme.palette.primary.main : 'transparent'}`,
                    }}
                  >
                    <Typography className="font-mono" sx={{ fontSize: '0.75rem', fontWeight: selected || isToday ? 800 : 600 }}>
                      {day.date.getDate()}
                    </Typography>
                    {hasEvents && (
                      <Box
                        sx={{
                          width: 5,
                          height: 5,
                          borderRadius: '50%',
                          bgcolor: selected ? '#FFFFFF' : 'primary.main',
                        }}
                      />
                    )}
                  </Box>
                );
              })}
            </Box>
          </Paper>

          <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3, bgcolor: 'background.paper' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.25 }}>
              Agenda de {new Date(selectedIso).toLocaleDateString('pt-PT', { day: '2-digit', month: 'long' })}
            </Typography>

            {!activeMobileBucket ||
            (activeMobileBucket.issues.length === 0 &&
              activeMobileBucket.releases.length === 0 &&
              activeMobileBucket.sprintsStarting.length === 0 &&
              activeMobileBucket.sprintsEnding.length === 0) ? (
              <Typography variant="caption" color="text.secondary">
                Sem entregas, sprints ou releases agendadas para este dia.
              </Typography>
            ) : (
              <Stack spacing={1}>
                {activeMobileBucket.releases.map((rel) => (
                  <Chip
                    key={rel.id}
                    icon={<FlagRounded sx={{ fontSize: '14px !important' }} />}
                    label={`Release ${rel.name}`}
                    sx={{ alignSelf: 'flex-start', bgcolor: alpha('#00C853', 0.16), color: '#00C853', fontWeight: 700 }}
                  />
                ))}
                {activeMobileBucket.sprintsStarting.map((sp) => (
                  <Chip
                    key={`ms-${sp.id}`}
                    label={`Início do ciclo: ${sp.name}`}
                    sx={{ alignSelf: 'flex-start', bgcolor: alpha('#007CFF', 0.16), color: 'primary.main', fontWeight: 700 }}
                  />
                ))}
                {activeMobileBucket.sprintsEnding.map((sp) => (
                  <Chip
                    key={`me-${sp.id}`}
                    label={`Fim do ciclo: ${sp.name}`}
                    sx={{ alignSelf: 'flex-start', bgcolor: alpha('#FF9100', 0.16), color: '#FF9100', fontWeight: 700 }}
                  />
                ))}
                {activeMobileBucket.issues.map((issue) => (
                  <Box
                    key={issue.id}
                    onClick={() => onSelectIssue(issue.id)}
                    sx={{
                      p: 1.25,
                      borderRadius: 2,
                      cursor: 'pointer',
                      border: `1px solid ${theme.palette.divider}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <TypeIcon type={issue.type} size={14} />
                    <StatusIcon status={issue.status} size={14} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: '0.82rem', fontWeight: 700 }} noWrap>
                        {issue.title}
                      </Typography>
                      <Typography variant="caption" className="font-mono" color="text.secondary">
                        {issue.identifier}
                      </Typography>
                    </Box>
                    <PriorityIcon priority={issue.priority} size={13} />
                  </Box>
                ))}
              </Stack>
            )}
          </Paper>
        </Stack>
      ) : (
        /* Desktop 7-Column Calendar Matrix */
        <Paper
          variant="outlined"
          sx={{
            flex: 1,
            borderRadius: 3,
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 420,
            bgcolor: 'background.paper',
          }}
        >
          <Box sx={{ minWidth: 740, flex: 1, display: 'flex', flexDirection: 'column' }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                borderBottom: `1px solid ${theme.palette.divider}`,
                bgcolor: alpha(theme.palette.background.default, 0.5),
              }}
            >
              {WEEKDAYS.map((wd) => (
                <Box key={wd} sx={{ py: 1, px: 1.5, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '0.73rem', fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase' }}>
                    {wd}
                  </Typography>
                </Box>
              ))}
            </Box>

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
                        ? alpha(theme.palette.primary.main, 0.08)
                        : day.inMonth
                        ? 'transparent'
                        : alpha(theme.palette.background.default, 0.35),
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 0.5,
                      overflow: 'hidden',
                    }}
                  >
                    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box
                        className="font-mono"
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
                            bgcolor: alpha('#00C853', 0.16),
                            color: '#00C853',
                          }}
                        />
                      ))}
                    </Stack>

                    {bucket?.sprintsStarting.map((sp) => (
                      <Box
                        key={`start-${sp.id}`}
                        sx={{
                          px: 0.8,
                          py: 0.25,
                          borderRadius: 1,
                          bgcolor: alpha('#007CFF', 0.16),
                          fontSize: '0.64rem',
                          fontWeight: 700,
                          color: 'primary.main',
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
                          bgcolor: alpha('#FF9100', 0.16),
                          fontSize: '0.64rem',
                          fontWeight: 700,
                          color: '#FF9100',
                        }}
                      >
                        Fim: {sp.name}
                      </Box>
                    ))}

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
                              bgcolor: alpha(statusMeta?.color || theme.palette.primary.main, 0.14),
                              borderLeft: `3px solid ${statusMeta?.color || theme.palette.primary.main}`,
                              '@media (hover: hover) and (pointer: fine)': {
                                '&:hover': {
                                  bgcolor: alpha(statusMeta?.color || theme.palette.primary.main, 0.25),
                                },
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
      )}

      {/* Unscheduled Items Drawer / Strip */}
      {unscheduledIssues.length > 0 && (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.5, md: 2 },
            borderRadius: 3,
            bgcolor: 'background.paper',
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            sx={{ alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', mb: 1.25, gap: 0.75 }}
          >
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                Por agendar ({unscheduledIssues.length})
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Itens sem data de início ou prazo definido
              </Typography>
            </Stack>
            <Typography variant="caption" className="font-mono" color="primary.main" sx={{ fontWeight: 700 }}>
              Dia selecionado: {new Date(selectedIso).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}
            </Typography>
          </Stack>

          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.85 }}>
            {unscheduledIssues.slice(0, 12).map((issue) => (
              <Paper
                key={issue.id}
                variant="outlined"
                sx={{
                  px: 1.2,
                  py: 0.7,
                  borderRadius: 2,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.8,
                  maxWidth: 320,
                }}
              >
                <TypeIcon type={issue.type} size={13} />
                <Box
                  onClick={() => onSelectIssue(issue.id)}
                  sx={{ minWidth: 0, cursor: 'pointer' }}
                >
                  <Typography variant="caption" noWrap sx={{ fontWeight: 700, display: 'block', maxWidth: 165 }}>
                    {issue.identifier} · {issue.title}
                  </Typography>
                </Box>
                {onScheduleIssue && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onScheduleIssue(issue.id, selectedIso)}
                    sx={{ fontSize: '0.66rem', py: 0.2, px: 0.85, minWidth: 0, flexShrink: 0 }}
                  >
                    Agendar
                  </Button>
                )}
              </Paper>
            ))}
            {unscheduledIssues.length > 12 && (
              <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center', pl: 0.5 }}>
                +{unscheduledIssues.length - 12} outros itens sem data
              </Typography>
            )}
          </Stack>
        </Paper>
      )}
    </Box>
  );
}
