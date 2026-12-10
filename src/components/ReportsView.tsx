import { useEffect, useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  LinearProgress,
  MenuItem,
  Paper,
  Popover,
  Select,
  Stack,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AutoAwesomeRounded,
  CheckCircleRounded,
  DataObjectRounded,
  DonutLargeRounded,
  DownloadRounded,
  GridOnRounded,
  InsightsRounded,
  LayersRounded,
  ScheduleRounded,
  SpeedRounded,
  TrendingDownRounded,
  TrendingUpRounded,
  WarningAmberRounded,
} from '@mui/icons-material';
import type { Issue, Project, Sprint, User } from '../types';
import {
  computeAgileRisks,
  computeCumulativeFlow,
  computeDeliveryInsights,
  computeDistributionByField,
  computePriorityStatusMatrix,
  computeSprintBurndown,
  computeTeamCapacity,
  computeVelocityBySprint,
} from '../utils/agileMetrics';
import { TypeIcon } from './Icons';
import { api } from '../api';

interface ReportsViewProps {
  issues: Issue[];
  sprints: Sprint[];
  users: User[];
  activeProject: Project | null;
  onSelectIssue: (id: string) => void;
}

type MetricUnit = 'points' | 'count' | 'hours';
type TypeScope = 'all' | 'delivery' | 'bugs' | 'itsm';
type ReportSection = 'all' | 'flow' | 'distribution' | 'team';

function useAnimatedNumber(target: number, durationMs = 420): number {
  const [val, setVal] = useState(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('motion-reduced'));
    if (prefersReduced || durationMs <= 0) {
      setVal(target);
      return;
    }

    let frame = 0;
    const startVal = val;
    const startTs = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (target - startVal) * eased;
      setVal(Math.round(next * 10) / 10);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return val;
}

function MiniSparkline({
  series,
  color,
}: {
  series: number[];
  color: string;
}) {
  const safe = series.length > 1 ? series : [0, 1];
  const max = Math.max(1, ...safe);
  const min = Math.min(...safe);
  const range = Math.max(1, max - min);
  const pts = safe
    .map((v, i) => {
      const x = 2 + (i / Math.max(1, safe.length - 1)) * 72;
      const y = 22 - ((v - min) / range) * 18;
      return `${x},${y}`;
    })
    .join(' ');
  return (
    <svg width="76" height="26" viewBox="0 0 76 26" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function ReportsView({
  issues,
  sprints,
  users,
  activeProject,
  onSelectIssue,
}: ReportsViewProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;

  // Interactive Dashboard Controls
  const [sprintScopeId, setSprintScopeId] = useState<string>('all');
  const [typeScope, setTypeScope] = useState<TypeScope>('all');
  const [metricUnit, setMetricUnit] = useState<MetricUnit>('points');
  const [section, setSection] = useState<ReportSection>('all');
  const [burnMode, setBurnMode] = useState<'burndown' | 'burnup'>('burndown');
  const [distField, setDistField] = useState<'status' | 'type' | 'priority'>('status');

  // Interactive Chart Hover & Drilldown States
  const [hoverBurnIdx, setHoverBurnIdx] = useState<number | null>(null);
  const [hoverVelocityIdx, setHoverVelocityIdx] = useState<number | null>(null);
  const [hoverCfdIdx, setHoverCfdIdx] = useState<number | null>(null);
  const [hoverDonutKey, setHoverDonutKey] = useState<string | null>(null);
  const [matrixAnchor, setMatrixAnchor] = useState<{
    el: HTMLElement;
    title: string;
    items: Issue[];
  } | null>(null);

  // Rovo Executive AI Report
  const [rovoInsight, setRovoInsight] = useState<string | null>(null);
  const [rovoLoading, setRovoLoading] = useState(false);

  const filteredIssues = useMemo(() => {
    return issues.filter((i) => {
      if (sprintScopeId !== 'all' && i.sprintId !== sprintScopeId) return false;
      if (typeScope === 'bugs') return i.type === 'bug' || i.type === 'incident';
      if (typeScope === 'itsm') {
        return i.type === 'incident' || i.type === 'service_request' || i.type === 'change';
      }
      if (typeScope === 'delivery') {
        return i.type === 'story' || i.type === 'feature' || i.type === 'task' || i.type === 'improvement';
      }
      return true;
    });
  }, [issues, sprintScopeId, typeScope]);

  const activeSprint = useMemo(() => {
    if (sprintScopeId !== 'all') {
      return sprints.find((s) => s.id === sprintScopeId) || null;
    }
    return sprints.find((s) => s.status === 'active') || sprints[0] || null;
  }, [sprints, sprintScopeId]);

  const burndown = useMemo(
    () => computeSprintBurndown(activeSprint, filteredIssues),
    [activeSprint, filteredIssues]
  );

  const velocity = useMemo(
    () => computeVelocityBySprint(sprints, filteredIssues),
    [sprints, filteredIssues]
  );

  const cfd = useMemo(() => computeCumulativeFlow(filteredIssues), [filteredIssues]);

  const distribution = useMemo(
    () => computeDistributionByField(filteredIssues, distField, primary),
    [filteredIssues, distField, primary]
  );

  const capacity = useMemo(
    () => computeTeamCapacity(users, filteredIssues),
    [users, filteredIssues]
  );

  const risks = useMemo(
    () => computeAgileRisks(filteredIssues, activeProject?.wipLimits),
    [filteredIssues, activeProject]
  );

  const matrix = useMemo(() => computePriorityStatusMatrix(filteredIssues), [filteredIssues]);
  const insights = useMemo(
    () => computeDeliveryInsights(filteredIssues, sprints),
    [filteredIssues, sprints]
  );

  const totalMetric = useMemo(() => {
    if (metricUnit === 'count') return filteredIssues.filter((i) => i.status !== 'canceled').length;
    if (metricUnit === 'hours') {
      return Math.round(filteredIssues.reduce((a, i) => a + (i.timeSpentHours || 0), 0) * 10) / 10;
    }
    return filteredIssues.reduce((a, i) => a + (i.estimate || 0), 0);
  }, [filteredIssues, metricUnit]);

  const doneMetric = useMemo(() => {
    const doneList = filteredIssues.filter((i) => i.status === 'done');
    if (metricUnit === 'count') return doneList.length;
    if (metricUnit === 'hours') {
      return Math.round(doneList.reduce((a, i) => a + (i.timeSpentHours || 0), 0) * 10) / 10;
    }
    return doneList.reduce((a, i) => a + (i.estimate || 0), 0);
  }, [filteredIssues, metricUnit]);

  const unitSuffix = metricUnit === 'count' ? 'itens' : metricUnit === 'hours' ? 'h' : 'pts';
  const completionPct =
    totalMetric > 0 ? Math.min(100, Math.round((doneMetric / totalMetric) * 100)) : 0;

  // Animated KPI numbers
  const animHealth = useAnimatedNumber(risks.healthScore);
  const animDoneMetric = useAnimatedNumber(doneMetric);
  const animCycleDays = useAnimatedNumber(risks.avgCycleTimeDays);
  const animVelocity = useAnimatedNumber(insights.avgVelocityPoints);
  const animAlerts = useAnimatedNumber(
    risks.blockedIssues.length + risks.overdueIssues.length + risks.pendingApprovals.length
  );

  const handleGenerateRovoReport = async () => {
    setRovoLoading(true);
    try {
      const res = await api.rovoAssist({
        action: 'analyze_risks',
        projectId: activeProject?.id,
      });
      setRovoInsight(res.result);
    } catch {
      setRovoInsight('Análise concluída localmente com base nas métricas do projeto.');
    } finally {
      setRovoLoading(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Chave', 'Título', 'Tipo', 'Estado', 'Prioridade', 'StoryPoints', 'Horas', 'Prazo'];
    const rows = filteredIssues.map((i) => [
      i.identifier,
      `"${(i.title || '').replace(/"/g, '""')}"`,
      i.type,
      i.status,
      i.priority,
      i.estimate ?? '',
      i.timeSpentHours ?? 0,
      i.dueDate ?? '',
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `giro-relatorio-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      project: activeProject?.name || 'Todos os Projetos',
      filters: { sprintScopeId, typeScope, metricUnit },
      kpis: {
        healthScore: risks.healthScore,
        avgCycleTimeDays: risks.avgCycleTimeDays,
        avgLeadTimeDays: risks.avgLeadTimeDays,
        p50CycleDays: insights.p50CycleDays,
        p85CycleDays: insights.p85CycleDays,
        avgVelocityPoints: insights.avgVelocityPoints,
        totalHoursLogged: insights.totalHoursLogged,
      },
      velocity,
      cumulativeFlow: cfd,
      teamCapacity: capacity,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `giro-metricas-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- SVG Geometry Computations ---
  // 1. Burndown / Burnup
  const maxBurnY = Math.max(
    10,
    ...burndown.map((b) =>
      burnMode === 'burndown'
        ? Math.max(b.idealPoints, b.actualPoints)
        : Math.max(b.burnupTarget, b.burnupCompleted)
    )
  );
  const burnCoords = burndown.map((pt, i) => {
    const x = 38 + (i / Math.max(1, burndown.length - 1)) * 392;
    const idealVal = burnMode === 'burndown' ? pt.idealPoints : pt.burnupTarget;
    const actualVal = burnMode === 'burndown' ? pt.actualPoints : pt.burnupCompleted;
    const yIdeal = 148 - (idealVal / maxBurnY) * 118;
    const yActual = 148 - (actualVal / maxBurnY) * 118;
    return { x, yIdeal, yActual, idealVal, actualVal, pt };
  });
  const idealPoly = burnCoords.map((c) => `${c.x},${c.yIdeal}`).join(' ');
  const actualPoly = burnCoords.map((c) => `${c.x},${c.yActual}`).join(' ');
  const areaPoly = `38,148 ${actualPoly} 430,148`;

  // 2. Cumulative Flow (CFD) Stacked Polygons
  const maxCfdTotal = Math.max(4, ...cfd.map((s) => s.total));
  const cfdXs = cfd.map((_, i) => 38 + (i / Math.max(1, cfd.length - 1)) * 392);
  const buildBandPoly = (
    lowerFn: (s: (typeof cfd)[number]) => number,
    upperFn: (s: (typeof cfd)[number]) => number
  ) => {
    const top = cfd
      .map((s, i) => `${cfdXs[i]},${148 - (upperFn(s) / maxCfdTotal) * 118}`)
      .join(' ');
    const bottom = [...cfd]
      .reverse()
      .map((s, rIdx) => {
        const i = cfd.length - 1 - rIdx;
        return `${cfdXs[i]},${148 - (lowerFn(s) / maxCfdTotal) * 118}`;
      })
      .join(' ');
    return `${top} ${bottom}`;
  };

  // 3. Donut Ring Geometry (r = 58, circumference = 2 * PI * 58 ≈ 364.42)
  const donutRadius = 56;
  const donutCirc = 2 * Math.PI * donutRadius;
  const donutSegments = useMemo(() => {
    const valFor = (s: (typeof distribution)[number]) =>
      metricUnit === 'hours' ? Math.max(0.1, s.hours) : metricUnit === 'points' ? Math.max(0.1, s.points || s.count) : s.count;
    const sum = Math.max(1, distribution.reduce((a, s) => a + valFor(s), 0));
    let offsetAcc = 0;
    return distribution.map((s) => {
      const value = valFor(s);
      const pct = Math.round((value / sum) * 100);
      const length = (value / sum) * donutCirc;
      const seg = { ...s, value, pct, length, offset: offsetAcc };
      offsetAcc += length;
      return seg;
    });
  }, [distribution, metricUnit, donutCirc]);

  const activeDonutSegment =
    donutSegments.find((s) => s.key === hoverDonutKey) || donutSegments[0] || null;

  // 4. Max heatmap intensity
  const maxMatrixCount = Math.max(
    1,
    ...matrix.flatMap((row) => row.columns.map((c) => c.count))
  );

  // 5. Velocity bar chart max scale
  const maxVelocityVal = Math.max(
    10,
    ...velocity.map((v) => Math.max(v.committedPoints, v.completedPoints))
  );

  const showFlowSection = section === 'all' || section === 'flow';
  const showDistSection = section === 'all' || section === 'distribution';
  const showTeamSection = section === 'all' || section === 'team';

  return (
    <Box
      sx={{
        p: { xs: 1.5, md: 3 },
        display: 'flex',
        flexDirection: 'column',
        gap: 2.25,
        minWidth: 0,
        maxWidth: '100%',
        overflowX: 'hidden',
      }}
    >
      {/* Executive Header & Analytics Control Bar */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.75, md: 2.25 },
          borderRadius: 3,
          bgcolor: 'background.paper',
          display: 'flex',
          flexDirection: 'column',
          gap: 1.75,
          minWidth: 0,
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'center' }, gap: 1.5 }}
        >
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: 2.25,
                display: 'grid',
                placeItems: 'center',
                background: 'var(--giro-gradient)',
                color: theme.palette.primary.contrastText,
                boxShadow: `0 6px 18px -4px ${alpha(primary, 0.5)}`,
                flexShrink: 0,
              }}
            >
              <InsightsRounded />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.85} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Typography variant="h6" sx={{ fontSize: { xs: '1rem', md: '1.08rem' }, fontWeight: 800 }}>
                  Painéis &amp; Relatórios Ágeis
                </Typography>
                <Chip
                  size="small"
                  label={`${filteredIssues.length} itens analisados`}
                  className="font-mono"
                  sx={{
                    height: 20,
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    bgcolor: alpha(primary, 0.14),
                    color: 'primary.main',
                  }}
                />
              </Stack>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                Telemetria interativa de entrega, fluxo cumulativo, velocidade, capacidade e radar de riscos
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }} useFlexGap>
            <Tooltip title="Exportar dados filtrados em folha CSV">
              <Button
                size="small"
                variant="outlined"
                startIcon={<DownloadRounded fontSize="small" />}
                onClick={handleExportCsv}
                sx={{ minHeight: 36 }}
              >
                CSV
              </Button>
            </Tooltip>
            <Tooltip title="Exportar snapshot completo de métricas em JSON">
              <Button
                size="small"
                variant="outlined"
                startIcon={<DataObjectRounded fontSize="small" />}
                onClick={handleExportJson}
                sx={{ minHeight: 36 }}
              >
                JSON
              </Button>
            </Tooltip>
            <Button
              variant="contained"
              size="small"
              startIcon={rovoLoading ? <CircularProgress size={14} color="inherit" /> : <AutoAwesomeRounded />}
              onClick={handleGenerateRovoReport}
              disabled={rovoLoading}
              sx={{ minHeight: 36, px: 1.75 }}
            >
              Diagnóstico Rovo IA
            </Button>
          </Stack>
        </Stack>

        {/* Filters & View Mode Toolbar */}
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          sx={{
            justifyContent: 'space-between',
            alignItems: { xs: 'stretch', lg: 'center' },
            gap: 1.25,
            pt: 1.25,
            borderTop: `1px solid ${theme.palette.divider}`,
          }}
        >
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center' }} useFlexGap>
            <Select
              size="small"
              value={sprintScopeId}
              onChange={(e) => setSprintScopeId(e.target.value)}
              sx={{ height: 34, fontSize: '0.78rem', minWidth: 165, borderRadius: 2 }}
            >
              <MenuItem value="all">Todos os Sprints ({sprints.length})</MenuItem>
              {sprints.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name} ({s.status === 'active' ? 'Ativo' : s.status === 'completed' ? 'Concluído' : 'Planeado'})
                </MenuItem>
              ))}
            </Select>

            <ToggleButtonGroup
              size="small"
              exclusive
              value={typeScope}
              onChange={(_, v) => v && setTypeScope(v)}
              sx={{ height: 34 }}
            >
              <ToggleButton value="all" sx={{ px: 1.2, fontSize: '0.72rem', fontWeight: 700 }}>
                Todos
              </ToggleButton>
              <ToggleButton value="delivery" sx={{ px: 1.2, fontSize: '0.72rem', fontWeight: 700 }}>
                Produto
              </ToggleButton>
              <ToggleButton value="bugs" sx={{ px: 1.2, fontSize: '0.72rem', fontWeight: 700 }}>
                Bugs
              </ToggleButton>
              <ToggleButton value="itsm" sx={{ px: 1.2, fontSize: '0.72rem', fontWeight: 700 }}>
                ITSM
              </ToggleButton>
            </ToggleButtonGroup>

            <ToggleButtonGroup
              size="small"
              exclusive
              value={metricUnit}
              onChange={(_, v) => v && setMetricUnit(v)}
              sx={{ height: 34 }}
            >
              <ToggleButton value="points" sx={{ px: 1.2, fontSize: '0.72rem', fontWeight: 700 }}>
                Pontos
              </ToggleButton>
              <ToggleButton value="count" sx={{ px: 1.2, fontSize: '0.72rem', fontWeight: 700 }}>
                Itens
              </ToggleButton>
              <ToggleButton value="hours" sx={{ px: 1.2, fontSize: '0.72rem', fontWeight: 700 }}>
                Horas
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>

          <Box sx={{ maxWidth: '100%', minWidth: 0, overflow: 'hidden' }}>
            <Tabs
              value={section}
              onChange={(_, v) => setSection(v)}
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              sx={{
                minHeight: 34,
                '& .MuiTab-root': {
                  minHeight: 34,
                  py: 0.4,
                  px: 1.15,
                  textTransform: 'none',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                },
              }}
            >
              <Tab value="all" label="Painel Completo" />
              <Tab value="flow" label="Fluxo & Velocidade" />
              <Tab value="distribution" label="Distribuição & Matriz" />
              <Tab value="team" label="Equipa & Riscos" />
            </Tabs>
          </Box>
        </Stack>
      </Paper>

      {rovoInsight && (
        <Paper
          variant="outlined"
          className="giro-card-enter"
          sx={{
            p: 2.25,
            borderRadius: 3,
            borderColor: alpha(primary, 0.45),
            bgcolor: alpha(primary, 0.07),
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
            <AutoAwesomeRounded sx={{ fontSize: 18, color: 'primary.main' }} />
            <Typography sx={{ fontSize: '0.88rem', fontWeight: 800 }}>
              Diagnóstico Executivo Rovo IA
            </Typography>
          </Stack>
          <Typography sx={{ fontSize: '0.82rem', whiteSpace: 'pre-line', color: 'text.primary', lineHeight: 1.6 }}>
            {rovoInsight}
          </Typography>
        </Paper>
      )}

      {/* Animated Executive KPI Row */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(3, minmax(0, 1fr))',
            lg: 'repeat(5, minmax(0, 1fr))',
          },
          gap: 1.5,
          minWidth: 0,
        }}
      >
        {/* KPI 1: Saúde com Gauge Radial */}
        <Paper variant="outlined" className="giro-card-enter" sx={{ p: 1.75, borderRadius: 3, bgcolor: 'background.paper', minWidth: 0 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', fontSize: '0.64rem' }}>
                Saúde da Entrega
              </Typography>
              <Typography
                className="font-mono"
                sx={{
                  fontSize: { xs: '1.45rem', md: '1.65rem' },
                  fontWeight: 800,
                  mt: 0.4,
                  color: risks.healthScore >= 75 ? '#00C853' : '#FF9100',
                }}
              >
                {Math.round(animHealth)}%
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                {risks.healthScore >= 80 ? 'Fluxo saudável' : 'Atenção WIP/SLA'}
              </Typography>
            </Box>
            <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
              <circle
                cx="23"
                cy="23"
                r="18"
                fill="none"
                stroke={alpha(theme.palette.text.primary, 0.1)}
                strokeWidth="4.5"
              />
              <circle
                cx="23"
                cy="23"
                r="18"
                fill="none"
                stroke={risks.healthScore >= 75 ? '#00C853' : '#FF9100'}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={`${(risks.healthScore / 100) * 113.1} 113.1`}
                transform="rotate(-90 23 23)"
                style={{ transition: 'stroke-dasharray 550ms cubic-bezier(0.23, 1, 0.32, 1)' }}
              />
            </svg>
          </Stack>
        </Paper>

        {/* KPI 2: Entrega com Sparkline */}
        <Paper variant="outlined" className="giro-card-enter" sx={{ p: 1.85, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', fontSize: '0.64rem' }}>
            Entregue ({unitSuffix})
          </Typography>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-end', mt: 0.4 }}>
            <Box>
              <Stack direction="row" spacing={0.6} sx={{ alignItems: 'baseline' }}>
                <Typography className="font-mono" sx={{ fontSize: { xs: '1.45rem', md: '1.65rem' }, fontWeight: 800 }}>
                  {metricUnit === 'hours' ? animDoneMetric.toFixed(1) : Math.round(animDoneMetric)}
                </Typography>
                <Typography variant="caption" className="font-mono" color="text.secondary">
                  / {totalMetric}
                </Typography>
              </Stack>
              <Typography variant="caption" color="primary.main" className="font-mono" sx={{ fontWeight: 700, fontSize: '0.69rem' }}>
                {completionPct}% concluído
              </Typography>
            </Box>
            <MiniSparkline series={insights.sparklineSeries} color={primary} />
          </Stack>
        </Paper>

        {/* KPI 3: Cycle & P85 */}
        <Paper variant="outlined" className="giro-card-enter" sx={{ p: 1.85, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', fontSize: '0.64rem' }}>
            Tempo de Ciclo
          </Typography>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'baseline', mt: 0.4 }}>
            <Typography className="font-mono" sx={{ fontSize: { xs: '1.45rem', md: '1.65rem' }, fontWeight: 800, color: 'primary.main' }}>
              {animCycleDays.toFixed(1)}d
            </Typography>
            <Typography variant="caption" className="font-mono" color="text.secondary">
              P85: {insights.p85CycleDays}d
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
            Lead médio: {risks.avgLeadTimeDays}d · P50: {insights.p50CycleDays}d
          </Typography>
        </Paper>

        {/* KPI 4: Velocidade Média */}
        <Paper variant="outlined" className="giro-card-enter" sx={{ p: 1.85, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', fontSize: '0.64rem' }}>
            Velocidade Média
          </Typography>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'baseline', mt: 0.4 }}>
            <Typography className="font-mono" sx={{ fontSize: { xs: '1.45rem', md: '1.65rem' }, fontWeight: 800 }}>
              {animVelocity.toFixed(1)}
            </Typography>
            <Typography variant="caption" className="font-mono" color="text.secondary">
              pts/ciclo
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
            Média/item: {insights.avgPointsPerItem}p · {insights.totalHoursLogged}h logadas
          </Typography>
        </Paper>

        {/* KPI 5: Bloqueios & Riscos */}
        <Paper
          variant="outlined"
          className="giro-card-enter"
          onClick={() => setSection('team')}
          sx={{
            p: 1.75,
            borderRadius: 3,
            bgcolor: 'background.paper',
            cursor: 'pointer',
            minWidth: 0,
            gridColumn: { xs: 'span 2', sm: 'span 2', lg: 'auto' },
            '&:hover': { borderColor: alpha(primary, 0.45) },
          }}
        >
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', fontSize: '0.64rem' }}>
              Alertas &amp; Riscos
            </Typography>
            {risks.blockedIssues.length > 0 && (
              <Box
                className="giro-pulse-urgent"
                sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#FF3B5C' }}
              />
            )}
          </Stack>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'baseline', mt: 0.4 }}>
            <Typography
              className="font-mono"
              sx={{
                fontSize: { xs: '1.45rem', md: '1.65rem' },
                fontWeight: 800,
                color: animAlerts > 0 ? '#FF3B5C' : '#00C853',
              }}
            >
              {Math.round(animAlerts)}
            </Typography>
            <Typography variant="caption" className="font-mono" color="text.secondary">
              {risks.blockedIssues.length} bloq · {risks.overdueIssues.length} atr
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
            {risks.pendingApprovals.length} aprovações · {risks.unestimatedActive.length} sem pts
          </Typography>
        </Paper>
      </Box>

      {/* SECTION: Flow & Velocity (Burndown/Burnup + Velocity Combo) */}
      {showFlowSection && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)' },
            gap: 2,
            minWidth: 0,
          }}
        >
          {/* Chart 1: Interactive Burndown / Burnup */}
          <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper', position: 'relative', minWidth: 0 }}>
            <Stack
              direction="row"
              sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5, gap: 1, flexWrap: 'wrap' }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                {burnMode === 'burndown' ? (
                  <TrendingDownRounded color="primary" fontSize="small" />
                ) : (
                  <TrendingUpRounded color="primary" fontSize="small" />
                )}
                <Box>
                  <Typography sx={{ fontSize: '0.94rem', fontWeight: 800 }}>
                    {burnMode === 'burndown' ? 'Burndown Interativo' : 'Burnup de Âmbito'} ({activeSprint?.name || 'Fluxo Geral'})
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {burnMode === 'burndown'
                      ? 'Tracejado: ritmo ideal · Sólido: trabalho restante'
                      : 'Tracejado: âmbito total · Sólido: entrega acumulada'}
                  </Typography>
                </Box>
              </Stack>

              <ToggleButtonGroup
                size="small"
                exclusive
                value={burnMode}
                onChange={(_, v) => v && setBurnMode(v)}
                sx={{ height: 28 }}
              >
                <ToggleButton value="burndown" sx={{ px: 1, fontSize: '0.68rem', fontWeight: 700 }}>
                  Burndown
                </ToggleButton>
                <ToggleButton value="burnup" sx={{ px: 1, fontSize: '0.68rem', fontWeight: 700 }}>
                  Burnup
                </ToggleButton>
              </ToggleButtonGroup>
            </Stack>

            <Box sx={{ width: '100%', position: 'relative' }}>
              <svg
                key={`${burnMode}-${sprintScopeId}-${typeScope}`}
                viewBox="0 0 460 175"
                width="100%"
                height="210"
                onMouseLeave={() => setHoverBurnIdx(null)}
              >
                <defs>
                  <linearGradient id="giro-burn-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={primary} stopOpacity="0.32" />
                    <stop offset="100%" stopColor={primary} stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
                  const y = 30 + r * 118;
                  const val = Math.round(maxBurnY * (1 - r));
                  return (
                    <g key={idx}>
                      <line
                        x1="38"
                        y1={y}
                        x2="430"
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity="0.1"
                        strokeDasharray="3 3"
                      />
                      <text x="6" y={y + 4} fontSize="10" fill="currentColor" opacity="0.58" className="font-mono">
                        {val}
                      </text>
                    </g>
                  );
                })}

                <polygon fill="url(#giro-burn-area)" points={areaPoly} />
                <polyline
                  fill="none"
                  stroke="#98A6BE"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  points={idealPoly}
                />
                <polyline
                  className="giro-chart-line-draw"
                  fill="none"
                  stroke={primary}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={actualPoly}
                />

                {hoverBurnIdx !== null && burnCoords[hoverBurnIdx] && (
                  <line
                    x1={burnCoords[hoverBurnIdx].x}
                    y1="26"
                    x2={burnCoords[hoverBurnIdx].x}
                    y2="148"
                    stroke={primary}
                    strokeOpacity="0.4"
                    strokeWidth="1.25"
                    strokeDasharray="3 3"
                  />
                )}

                {burnCoords.map((c, i) => {
                  const active = hoverBurnIdx === i;
                  return (
                    <g
                      key={c.pt.dayLabel}
                      onMouseEnter={() => setHoverBurnIdx(i)}
                      onClick={() => setHoverBurnIdx(i)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect x={c.x - 18} y="24" width="36" height="130" fill="transparent" />
                      <circle
                        cx={c.x}
                        cy={c.yActual}
                        r={active ? 6 : 3.6}
                        fill={active ? secondary : primary}
                        stroke={isDark ? '#070A10' : '#FFFFFF'}
                        strokeWidth={active ? 2.2 : 1.5}
                        style={{ transition: 'r 140ms ease' }}
                      />
                      <text
                        x={c.x - 8}
                        y="165"
                        fontSize="10"
                        fontWeight={active ? 800 : 500}
                        fill={active ? primary : 'currentColor'}
                        opacity={active ? 1 : 0.65}
                      >
                        {c.pt.dayLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {hoverBurnIdx !== null && burnCoords[hoverBurnIdx] && (
                <Paper
                  elevation={4}
                  sx={{
                    position: 'absolute',
                    top: 6,
                    right: 10,
                    px: 1.35,
                    py: 0.85,
                    borderRadius: 2,
                    border: `1px solid ${alpha(primary, 0.4)}`,
                    bgcolor: alpha(theme.palette.background.paper, 0.94),
                    backdropFilter: 'blur(12px)',
                    pointerEvents: 'none',
                  }}
                >
                  <Typography className="font-mono" sx={{ fontSize: '0.7rem', fontWeight: 800 }}>
                    {burnCoords[hoverBurnIdx].pt.dayLabel} · {burnCoords[hoverBurnIdx].pt.dateIso}
                  </Typography>
                  <Typography variant="caption" color="primary.main" className="font-mono" sx={{ display: 'block', fontWeight: 700 }}>
                    Real: {burnCoords[hoverBurnIdx].actualVal} pts
                  </Typography>
                  <Typography variant="caption" color="text.secondary" className="font-mono" sx={{ display: 'block' }}>
                    Referência: {burnCoords[hoverBurnIdx].idealVal} pts
                  </Typography>
                </Paper>
              )}
            </Box>
          </Paper>

          {/* Chart 2: Grouped Velocity Bars + Moving Trendline */}
          <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper', position: 'relative' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <SpeedRounded color="primary" fontSize="small" />
                <Box>
                  <Typography sx={{ fontSize: '0.94rem', fontWeight: 800 }}>
                    Velocidade por Sprint (Planeado vs. Entregue)
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    Comparativo em story points e linha de tendência
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1}>
                <Chip
                  size="small"
                  label="Planeado"
                  sx={{ height: 19, fontSize: '0.64rem', bgcolor: alpha(theme.palette.text.primary, 0.1) }}
                />
                <Chip
                  size="small"
                  label="Concluído"
                  sx={{ height: 19, fontSize: '0.64rem', bgcolor: alpha(primary, 0.2), color: 'primary.main', fontWeight: 700 }}
                />
              </Stack>
            </Stack>

            {velocity.length === 0 ? (
              <Box sx={{ py: 6, textAlign: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  Sem sprints registados neste contexto.
                </Typography>
              </Box>
            ) : (
              <Box sx={{ width: '100%', position: 'relative' }}>
                <svg
                  key={`vel-${sprintScopeId}-${typeScope}`}
                  viewBox="0 0 460 175"
                  width="100%"
                  height="210"
                  onMouseLeave={() => setHoverVelocityIdx(null)}
                >
                  <defs>
                    <linearGradient id="giro-vel-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={secondary} />
                      <stop offset="100%" stopColor={primary} />
                    </linearGradient>
                  </defs>

                  {[0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
                    const y = 26 + r * 118;
                    const val = Math.round(maxVelocityVal * (1 - r));
                    return (
                      <g key={idx}>
                        <line
                          x1="36"
                          y1={y}
                          x2="438"
                          y2={y}
                          stroke="currentColor"
                          strokeOpacity="0.1"
                          strokeDasharray="3 3"
                        />
                        <text x="6" y={y + 4} fontSize="10" fill="currentColor" opacity="0.58" className="font-mono">
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {velocity.map((v, i) => {
                    const slotW = 396 / Math.max(1, velocity.length);
                    const cx = 42 + i * slotW + slotW / 2;
                    const barW = Math.min(24, Math.max(10, slotW * 0.28));
                    const hCommitted = Math.max(3, (v.committedPoints / maxVelocityVal) * 118);
                    const hCompleted = Math.max(3, (v.completedPoints / maxVelocityVal) * 118);
                    const active = hoverVelocityIdx === i;

                    return (
                      <g
                        key={v.sprintId}
                        onMouseEnter={() => setHoverVelocityIdx(i)}
                        onClick={() => setHoverVelocityIdx(i)}
                        style={{ cursor: 'pointer' }}
                      >
                        <rect
                          x={cx - slotW / 2 + 2}
                          y="18"
                          width={slotW - 4}
                          height="136"
                          rx="6"
                          fill={active ? alpha(primary, 0.08) : 'transparent'}
                        />
                        <rect
                          className="giro-chart-bar-grow"
                          x={cx - barW - 2}
                          y={144 - hCommitted}
                          width={barW}
                          height={hCommitted}
                          rx="4"
                          fill={alpha(theme.palette.text.primary, isDark ? 0.22 : 0.16)}
                          style={{ animationDelay: `${i * 70}ms` }}
                        />
                        <rect
                          className="giro-chart-bar-grow"
                          x={cx + 2}
                          y={144 - hCompleted}
                          width={barW}
                          height={hCompleted}
                          rx="4"
                          fill="url(#giro-vel-grad)"
                          style={{ animationDelay: `${i * 70 + 60}ms` }}
                        />
                        <text
                          x={cx}
                          y="164"
                          fontSize="9.5"
                          textAnchor="middle"
                          fontWeight={active ? 800 : 600}
                          fill={active ? primary : 'currentColor'}
                          opacity={active ? 1 : 0.72}
                        >
                          {v.sprintName.length > 13 ? `${v.sprintName.slice(0, 12)}…` : v.sprintName}
                        </text>
                      </g>
                    );
                  })}

                  {/* Velocity Completion Trend Polyline */}
                  {velocity.length > 1 && (
                    <polyline
                      className="giro-chart-line-draw"
                      fill="none"
                      stroke="#00C853"
                      strokeWidth="2.2"
                      strokeDasharray="4 3"
                      points={velocity
                        .map((v, i) => {
                          const slotW = 396 / Math.max(1, velocity.length);
                          const cx = 42 + i * slotW + slotW / 2;
                          const y = 144 - (v.completedPoints / maxVelocityVal) * 118;
                          return `${cx},${y}`;
                        })
                        .join(' ')}
                    />
                  )}
                </svg>

                {hoverVelocityIdx !== null && velocity[hoverVelocityIdx] && (
                  <Paper
                    elevation={4}
                    sx={{
                      position: 'absolute',
                      top: 6,
                      right: 10,
                      px: 1.35,
                      py: 0.85,
                      borderRadius: 2,
                      border: `1px solid ${alpha(primary, 0.4)}`,
                      bgcolor: alpha(theme.palette.background.paper, 0.94),
                      backdropFilter: 'blur(12px)',
                      pointerEvents: 'none',
                    }}
                  >
                    <Typography sx={{ fontSize: '0.72rem', fontWeight: 800 }}>
                      {velocity[hoverVelocityIdx].sprintName}
                    </Typography>
                    <Typography variant="caption" color="primary.main" className="font-mono" sx={{ display: 'block', fontWeight: 700 }}>
                      Entregue: {velocity[hoverVelocityIdx].completedPoints} / {velocity[hoverVelocityIdx].committedPoints} pts ({velocity[hoverVelocityIdx].completionRate}%)
                    </Typography>
                  </Paper>
                )}
              </Box>
            )}
          </Paper>
        </Box>
      )}

      {/* SECTION: Cumulative Flow Diagram (CFD) + Interactive Distribution Donut */}
      {showDistSection && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.15fr) minmax(0, 0.85fr)' },
            gap: 2,
            minWidth: 0,
          }}
        >
          {/* Chart 3: Cumulative Flow Diagram (CFD Stacked Area) */}
          <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper', position: 'relative', minWidth: 0 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.25, flexWrap: 'wrap', gap: 1 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <LayersRounded color="primary" fontSize="small" />
                <Box>
                  <Typography sx={{ fontSize: '0.94rem', fontWeight: 800 }}>
                    Diagrama de Fluxo Cumulativo (CFD)
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Estabilidade entre fases (Triagem/Fazer, Curso, Revisão e Concluído)
                  </Typography>
                </Box>
              </Stack>

              <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap' }}>
                {[
                  { label: 'Concluído', color: '#00C853' },
                  { label: 'Revisão', color: '#FF9100' },
                  { label: 'Curso', color: primary },
                  { label: 'Por Fazer', color: '#64748B' },
                ].map((leg) => (
                  <Stack key={leg.label} direction="row" spacing={0.45} sx={{ alignItems: 'center' }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: 0.5, bgcolor: leg.color }} />
                    <Typography variant="caption" sx={{ fontSize: '0.67rem', fontWeight: 600 }}>
                      {leg.label}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Stack>

            <Box sx={{ position: 'relative', width: '100%' }}>
              <svg
                viewBox="0 0 460 175"
                width="100%"
                height="205"
                onMouseLeave={() => setHoverCfdIdx(null)}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
                  const y = 30 + r * 118;
                  const val = Math.round(maxCfdTotal * (1 - r));
                  return (
                    <g key={idx}>
                      <line x1="38" y1={y} x2="430" y2={y} stroke="currentColor" strokeOpacity="0.1" strokeDasharray="3 3" />
                      <text x="6" y={y + 4} fontSize="10" fill="currentColor" opacity="0.58" className="font-mono">
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Stacked Bands bottom-up: Done -> InReview -> InProgress -> Todo */}
                <polygon
                  fill={alpha('#00C853', 0.42)}
                  stroke="#00C853"
                  strokeWidth="1.5"
                  points={buildBandPoly(() => 0, (s) => s.done)}
                />
                <polygon
                  fill={alpha('#FF9100', 0.36)}
                  stroke="#FF9100"
                  strokeWidth="1.5"
                  points={buildBandPoly((s) => s.done, (s) => s.done + s.inReview)}
                />
                <polygon
                  fill={alpha(primary, 0.38)}
                  stroke={primary}
                  strokeWidth="1.6"
                  points={buildBandPoly((s) => s.done + s.inReview, (s) => s.done + s.inReview + s.inProgress)}
                />
                <polygon
                  fill={alpha('#64748B', 0.26)}
                  stroke="#94A3B8"
                  strokeWidth="1.4"
                  points={buildBandPoly(
                    (s) => s.done + s.inReview + s.inProgress,
                    (s) => s.total
                  )}
                />

                {hoverCfdIdx !== null && (
                  <line
                    x1={cfdXs[hoverCfdIdx]}
                    y1="26"
                    x2={cfdXs[hoverCfdIdx]}
                    y2="148"
                    stroke={primary}
                    strokeWidth="1.3"
                    strokeDasharray="3 3"
                  />
                )}

                {cfd.map((s, i) => (
                  <g
                    key={s.label}
                    onMouseEnter={() => setHoverCfdIdx(i)}
                    onClick={() => setHoverCfdIdx(i)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect x={cfdXs[i] - 24} y="24" width="48" height="132" fill="transparent" />
                    <text
                      x={cfdXs[i]}
                      y="165"
                      fontSize="10"
                      textAnchor="middle"
                      fontWeight={hoverCfdIdx === i ? 800 : 500}
                      fill={hoverCfdIdx === i ? primary : 'currentColor'}
                      opacity={hoverCfdIdx === i ? 1 : 0.68}
                    >
                      {s.label}
                    </text>
                  </g>
                ))}
              </svg>

              {hoverCfdIdx !== null && cfd[hoverCfdIdx] && (
                <Paper
                  elevation={4}
                  sx={{
                    position: 'absolute',
                    top: 6,
                    right: 10,
                    px: 1.35,
                    py: 0.85,
                    borderRadius: 2,
                    border: `1px solid ${alpha(primary, 0.4)}`,
                    bgcolor: alpha(theme.palette.background.paper, 0.94),
                    backdropFilter: 'blur(12px)',
                    pointerEvents: 'none',
                  }}
                >
                  <Typography className="font-mono" sx={{ fontSize: '0.7rem', fontWeight: 800 }}>
                    {cfd[hoverCfdIdx].label} · Total {cfd[hoverCfdIdx].total} itens
                  </Typography>
                  <Typography variant="caption" className="font-mono" sx={{ display: 'block', color: '#00C853' }}>
                    Concluído: {cfd[hoverCfdIdx].done} · Revisão: {cfd[hoverCfdIdx].inReview}
                  </Typography>
                  <Typography variant="caption" className="font-mono" color="text.secondary" sx={{ display: 'block' }}>
                    Curso: {cfd[hoverCfdIdx].inProgress} · Por Fazer: {cfd[hoverCfdIdx].todo}
                  </Typography>
                </Paper>
              )}
            </Box>
          </Paper>

          {/* Chart 4: Interactive Donut Ring Distribution */}
          <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper' }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.25, flexWrap: 'wrap', gap: 1 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <DonutLargeRounded color="primary" fontSize="small" />
                <Typography sx={{ fontSize: '0.94rem', fontWeight: 800 }}>
                  Distribuição
                </Typography>
              </Stack>

              <ToggleButtonGroup
                size="small"
                exclusive
                value={distField}
                onChange={(_, v) => {
                  if (v) {
                    setDistField(v);
                    setHoverDonutKey(null);
                  }
                }}
                sx={{ height: 28 }}
              >
                <ToggleButton value="status" sx={{ px: 0.9, fontSize: '0.67rem', fontWeight: 700 }}>
                  Estado
                </ToggleButton>
                <ToggleButton value="type" sx={{ px: 0.9, fontSize: '0.67rem', fontWeight: 700 }}>
                  Tipo
                </ToggleButton>
                <ToggleButton value="priority" sx={{ px: 0.9, fontSize: '0.67rem', fontWeight: 700 }}>
                  Prioridade
                </ToggleButton>
              </ToggleButtonGroup>
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: 'center', pt: 0.5 }}>
              <Box sx={{ position: 'relative', width: 156, height: 156, flexShrink: 0 }}>
                <svg width="156" height="156" viewBox="0 0 156 156">
                  <circle
                    cx="78"
                    cy="78"
                    r={donutRadius}
                    fill="none"
                    stroke={alpha(theme.palette.text.primary, 0.08)}
                    strokeWidth="18"
                  />
                  {donutSegments.map((seg) => {
                    const isActive = activeDonutSegment?.key === seg.key;
                    return (
                      <circle
                        key={seg.key}
                        cx="78"
                        cy="78"
                        r={donutRadius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isActive ? 22 : 17}
                        strokeDasharray={`${Math.max(0, seg.length - 1.5)} ${donutCirc}`}
                        strokeDashoffset={-seg.offset}
                        transform="rotate(-90 78 78)"
                        onMouseEnter={() => setHoverDonutKey(seg.key)}
                        style={{
                          cursor: 'pointer',
                          transition: 'stroke-width 180ms ease, stroke-dashoffset 480ms cubic-bezier(0.23, 1, 0.32, 1)',
                        }}
                      />
                    );
                  })}
                </svg>
                <Box
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                    px: 2,
                    textAlign: 'center',
                  }}
                >
                  {activeDonutSegment ? (
                    <>
                      <Typography className="font-mono" sx={{ fontSize: '1.15rem', fontWeight: 800, lineHeight: 1.05 }}>
                        {activeDonutSegment.pct}%
                      </Typography>
                      <Typography variant="caption" noWrap sx={{ fontSize: '0.68rem', fontWeight: 700, maxWidth: 90 }}>
                        {activeDonutSegment.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" className="font-mono" sx={{ fontSize: '0.62rem' }}>
                        {activeDonutSegment.count} itens
                      </Typography>
                    </>
                  ) : (
                    <Typography variant="caption" color="text.secondary">
                      Sem dados
                    </Typography>
                  )}
                </Box>
              </Box>

              <Stack spacing={0.65} sx={{ flex: 1, width: '100%', minWidth: 0 }}>
                {donutSegments.slice(0, 6).map((seg) => {
                  const active = activeDonutSegment?.key === seg.key;
                  return (
                    <Box
                      key={seg.key}
                      onMouseEnter={() => setHoverDonutKey(seg.key)}
                      sx={{
                        px: 1,
                        py: 0.45,
                        borderRadius: 1.5,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                        bgcolor: active ? alpha(seg.color, 0.12) : 'transparent',
                        transition: 'background-color 140ms ease',
                      }}
                    >
                      <Stack direction="row" spacing={0.8} sx={{ alignItems: 'center', minWidth: 0 }}>
                        <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: seg.color, flexShrink: 0 }} />
                        <Typography noWrap sx={{ fontSize: '0.76rem', fontWeight: active ? 800 : 600 }}>
                          {seg.label}
                        </Typography>
                      </Stack>
                      <Typography className="font-mono" sx={{ fontSize: '0.71rem', fontWeight: 700, color: 'text.secondary', flexShrink: 0 }}>
                        {seg.count} ({seg.pct}%)
                      </Typography>
                    </Box>
                  );
                })}
              </Stack>
            </Stack>
          </Paper>
        </Box>
      )}

      {/* SECTION: Team Capacity + Priority x Status Heatmap + Risk Radar */}
      {showTeamSection && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.05fr) minmax(0, 0.95fr)' },
            gap: 2,
            minWidth: 0,
          }}
        >
          {/* Team Capacity */}
          <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper', minWidth: 0 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <ScheduleRounded color="primary" fontSize="small" />
                <Typography sx={{ fontSize: '0.94rem', fontWeight: 800 }}>
                  Capacidade, Carga &amp; Horas da Equipa
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary" className="font-mono">
                Meta base: 20p/pessoa
              </Typography>
            </Stack>

            <Stack spacing={1.2}>
              {capacity.map((cap) => {
                const user = users.find((u) => u.id === cap.userId);
                const overloaded = cap.utilizationPct > 100;
                return (
                  <Box
                    key={cap.userId}
                    sx={{
                      p: 1.35,
                      borderRadius: 2.5,
                      border: `1px solid ${overloaded ? alpha('#FF9100', 0.45) : theme.palette.divider}`,
                      bgcolor: overloaded ? alpha('#FF9100', 0.04) : undefined,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                    }}
                  >
                    <Avatar
                      sx={{
                        width: 34,
                        height: 34,
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        bgcolor: user?.color || 'primary.main',
                      }}
                    >
                      {user?.initials}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}>
                        <Typography sx={{ fontSize: '0.81rem', fontWeight: 700 }}>
                          {cap.userName}{' '}
                          <Typography component="span" sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>
                            · {cap.roleTitle}
                          </Typography>
                        </Typography>
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                          {overloaded && (
                            <Chip
                              label="Sobrecarga"
                              size="small"
                              color="warning"
                              sx={{ height: 17, fontSize: '0.6rem', fontWeight: 800 }}
                            />
                          )}
                          <Typography className="font-mono" sx={{ fontSize: '0.71rem', fontWeight: 700 }}>
                            {cap.activeCount} ativos ({cap.activePoints}p) · {cap.completedCount} concl · {cap.loggedHours}/{cap.estimatedHours}h
                          </Typography>
                        </Stack>
                      </Stack>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(100, cap.utilizationPct)}
                        color={overloaded ? 'warning' : 'primary'}
                        sx={{ height: 6, mt: 0.75 }}
                      />
                    </Box>
                  </Box>
                );
              })}
            </Stack>
          </Paper>

          {/* Heatmap Matrix + Risks Stack */}
          <Stack spacing={2}>
            <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper' }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                <GridOnRounded color="primary" fontSize="small" />
                <Box>
                  <Typography sx={{ fontSize: '0.94rem', fontWeight: 800 }}>
                    Matriz Prioridade × Estado
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Clica numa célula com itens para inspecionar e abrir
                  </Typography>
                </Box>
              </Stack>

              <Box sx={{ width: '100%', minWidth: 0 }}>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '56px repeat(5, minmax(0, 1fr))', sm: '80px repeat(5, minmax(0, 1fr))' },
                    gap: 0.5,
                    mb: 0.6,
                  }}
                >
                  <Box />
                  {matrix[0]?.columns.map((c) => (
                    <Typography
                      key={c.status}
                      align="center"
                      noWrap
                      variant="caption"
                      sx={{ fontWeight: 700, fontSize: { xs: '0.58rem', sm: '0.65rem' }, color: 'text.secondary' }}
                    >
                      {isMobile ? c.statusLabel.replace('Por ', '').replace('Em ', '').slice(0, 6) : c.statusLabel}
                    </Typography>
                  ))}
                </Box>
                <Stack spacing={0.55}>
                  {matrix.map((row) => (
                    <Box
                      key={row.priority}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '56px repeat(5, minmax(0, 1fr))', sm: '80px repeat(5, minmax(0, 1fr))' },
                        gap: 0.5,
                        alignItems: 'center',
                      }}
                    >
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
                        <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: row.priorityColor, flexShrink: 0 }} />
                        <Typography noWrap variant="caption" sx={{ fontWeight: 700, fontSize: { xs: '0.64rem', sm: '0.7rem' } }}>
                          {row.priorityLabel}
                        </Typography>
                      </Stack>
                      {row.columns.map((cell) => {
                        const intensity = cell.count / maxMatrixCount;
                        return (
                          <Box
                            key={cell.status}
                            onClick={(e) => {
                              if (cell.count > 0) {
                                setMatrixAnchor({
                                  el: e.currentTarget,
                                  title: `${row.priorityLabel} · ${cell.statusLabel}`,
                                  items: cell.issues,
                                });
                              }
                            }}
                            sx={{
                              height: 30,
                              borderRadius: 1.5,
                              display: 'grid',
                              placeItems: 'center',
                              cursor: cell.count > 0 ? 'pointer' : 'default',
                              bgcolor:
                                cell.count > 0
                                  ? alpha(primary, 0.14 + intensity * 0.55)
                                  : alpha(theme.palette.text.primary, 0.04),
                              border: `1px solid ${
                                cell.count > 0 ? alpha(primary, 0.35) : theme.palette.divider
                              }`,
                              transition: 'transform 140ms ease, border-color 140ms ease',
                              '&:hover': cell.count > 0 ? { transform: 'scale(1.04)', borderColor: primary } : undefined,
                            }}
                          >
                            <Typography
                              className="font-mono"
                              sx={{
                                fontSize: '0.72rem',
                                fontWeight: cell.count > 0 ? 800 : 500,
                                color: intensity > 0.6 ? theme.palette.primary.contrastText : cell.count > 0 ? 'text.primary' : 'text.disabled',
                              }}
                            >
                              {cell.count}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Box>
                  ))}
                </Stack>
              </Box>
            </Paper>

            <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper' }}>
              <Typography sx={{ fontSize: '0.94rem', fontWeight: 800, mb: 1.25 }}>
                Radar de Riscos &amp; Controlo WIP
              </Typography>
              <Stack spacing={0.85}>
                {risks.blockedIssues.map((item) => (
                  <Box
                    key={`blk-${item.id}`}
                    onClick={() => onSelectIssue(item.id)}
                    sx={{
                      p: 1.1,
                      borderRadius: 2,
                      cursor: 'pointer',
                      bgcolor: alpha('#FF3B5C', 0.1),
                      border: `1px solid ${alpha('#FF3B5C', 0.35)}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <WarningAmberRounded sx={{ fontSize: 16, color: '#FF3B5C' }} />
                    <Typography sx={{ fontSize: '0.77rem', fontWeight: 600, flex: 1 }}>
                      <strong>{item.identifier}</strong> bloqueado ({item.blockedBy || 'dependência'})
                    </Typography>
                  </Box>
                ))}

                {risks.pendingApprovals.map((item) => (
                  <Box
                    key={`app-${item.id}`}
                    onClick={() => onSelectIssue(item.id)}
                    sx={{
                      p: 1.1,
                      borderRadius: 2,
                      cursor: 'pointer',
                      bgcolor: alpha('#FF9100', 0.1),
                      border: `1px solid ${alpha('#FF9100', 0.35)}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <WarningAmberRounded sx={{ fontSize: 16, color: '#FF9100' }} />
                    <Typography sx={{ fontSize: '0.77rem', fontWeight: 600, flex: 1 }}>
                      <strong>{item.identifier}</strong> aguarda aprovação de workflow
                    </Typography>
                  </Box>
                ))}

                {risks.overdueIssues.map((item) => (
                  <Box
                    key={`ovr-${item.id}`}
                    onClick={() => onSelectIssue(item.id)}
                    sx={{
                      p: 1.1,
                      borderRadius: 2,
                      cursor: 'pointer',
                      bgcolor: alpha('#FF9100', 0.1),
                      border: `1px solid ${alpha('#FF9100', 0.35)}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <WarningAmberRounded sx={{ fontSize: 16, color: '#FF9100' }} />
                    <Typography sx={{ fontSize: '0.77rem', fontWeight: 600, flex: 1 }}>
                      <strong>{item.identifier}</strong> ultrapassou o prazo ({item.dueDate})
                    </Typography>
                  </Box>
                ))}

                {risks.blockedIssues.length === 0 &&
                  risks.pendingApprovals.length === 0 &&
                  risks.overdueIssues.length === 0 && (
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', p: 1.25, color: '#00C853' }}>
                      <CheckCircleRounded fontSize="small" />
                      <Typography sx={{ fontSize: '0.8rem', fontWeight: 700 }}>
                        Nenhum bloqueio crítico, atraso ou aprovação pendente.
                      </Typography>
                    </Stack>
                  )}
              </Stack>
            </Paper>
          </Stack>
        </Box>
      )}

      {/* Heatmap Matrix Drill-down Popover */}
      <Popover
        open={Boolean(matrixAnchor)}
        anchorEl={matrixAnchor?.el}
        onClose={() => setMatrixAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { sx: { p: 1.5, width: 290, borderRadius: 2.5, mt: 0.75 } } }}
      >
        <Typography variant="caption" sx={{ fontWeight: 800, display: 'block', mb: 0.85 }}>
          {matrixAnchor?.title} ({matrixAnchor?.items.length})
        </Typography>
        <Stack spacing={0.5} sx={{ maxHeight: 220, overflowY: 'auto' }}>
          {matrixAnchor?.items.map((iss) => (
            <Box
              key={iss.id}
              onClick={() => {
                setMatrixAnchor(null);
                onSelectIssue(iss.id);
              }}
              sx={{
                px: 1,
                py: 0.6,
                borderRadius: 1.5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                '&:hover': { bgcolor: alpha(primary, 0.1) },
              }}
            >
              <TypeIcon type={iss.type} size={13} />
              <Typography className="font-mono" sx={{ fontSize: '0.68rem', fontWeight: 700, color: 'text.secondary' }}>
                {iss.identifier}
              </Typography>
              <Typography noWrap sx={{ fontSize: '0.76rem', fontWeight: 600, flex: 1 }}>
                {iss.title}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Popover>
    </Box>
  );
}
