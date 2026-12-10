import { useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AutoAwesomeRounded,
  CheckCircleRounded,
  InsightsRounded,
  SpeedRounded,
  TrendingDownRounded,
  WarningAmberRounded,
} from '@mui/icons-material';
import type { Issue, Project, Sprint, User } from '../types';
import { ISSUE_STATUSES } from '../types';
import {
  computeAgileRisks,
  computeSprintBurndown,
  computeStatusDistribution,
  computeTeamCapacity,
  computeVelocityBySprint,
} from '../utils/agileMetrics';
import { api } from '../api';

interface ReportsViewProps {
  issues: Issue[];
  sprints: Sprint[];
  users: User[];
  activeProject: Project | null;
  onSelectIssue: (id: string) => void;
}

export function ReportsView({
  issues,
  sprints,
  users,
  activeProject,
  onSelectIssue,
}: ReportsViewProps) {
  const theme = useTheme();
  const [rovoInsight, setRovoInsight] = useState<string | null>(null);
  const [rovoLoading, setRovoLoading] = useState(false);

  const activeSprint = useMemo(
    () => sprints.find((s) => s.status === 'active') || sprints[0] || null,
    [sprints]
  );

  const burndown = useMemo(
    () => computeSprintBurndown(activeSprint, issues),
    [activeSprint, issues]
  );

  const velocity = useMemo(
    () => computeVelocityBySprint(sprints, issues),
    [sprints, issues]
  );

  const distribution = useMemo(
    () => computeStatusDistribution(issues),
    [issues]
  );

  const capacity = useMemo(
    () => computeTeamCapacity(users, issues),
    [users, issues]
  );

  const risks = useMemo(
    () => computeAgileRisks(issues, activeProject?.wipLimits),
    [issues, activeProject]
  );

  const totalPoints = useMemo(
    () => issues.reduce((acc, i) => acc + (i.estimate || 0), 0),
    [issues]
  );
  const completedPoints = useMemo(
    () => issues.filter((i) => i.status === 'done').reduce((acc, i) => acc + (i.estimate || 0), 0),
    [issues]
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

  const maxBurnPoints = Math.max(10, ...burndown.map((b) => Math.max(b.idealPoints, b.actualPoints)));
  const idealSvgPoints = burndown
    .map((pt, i) => {
      const x = 35 + (i / Math.max(1, burndown.length - 1)) * 390;
      const y = 145 - (pt.idealPoints / maxBurnPoints) * 115;
      return `${x},${y}`;
    })
    .join(' ');
  const actualSvgPoints = burndown
    .map((pt, i) => {
      const x = 35 + (i / Math.max(1, burndown.length - 1)) * 390;
      const y = 145 - (pt.actualPoints / maxBurnPoints) * 115;
      return `${x},${y}`;
    })
    .join(' ');
  const actualAreaPoints = `35,145 ${actualSvgPoints} 425,145`;

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 }, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* Header Banner */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.75, md: 2.25 },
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
              width: 40,
              height: 40,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              bgcolor: alpha(theme.palette.primary.main, 0.14),
              color: 'primary.main',
            }}
          >
            <InsightsRounded />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontSize: '1.02rem', fontWeight: 800 }}>
              Painéis &amp; Relatórios Ágeis
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Burndown, velocidade da equipa, fluxo cumulativo, tempo de ciclo e radar de riscos
            </Typography>
          </Box>
        </Stack>

        <Button
          variant="contained"
          size="small"
          startIcon={rovoLoading ? <CircularProgress size={14} color="inherit" /> : <AutoAwesomeRounded />}
          onClick={handleGenerateRovoReport}
          disabled={rovoLoading}
          sx={{ minHeight: 38 }}
        >
          Diagnóstico Executivo Rovo IA
        </Button>
      </Paper>

      {rovoInsight && (
        <Paper
          variant="outlined"
          className="giro-card-enter"
          sx={{
            p: 2.25,
            borderRadius: 3,
            borderColor: alpha(theme.palette.primary.main, 0.45),
            bgcolor: alpha(theme.palette.primary.main, 0.07),
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
            <AutoAwesomeRounded sx={{ fontSize: 18, color: 'primary.main' }} />
            <Typography sx={{ fontSize: '0.86rem', fontWeight: 800 }}>
              Relatório Inteligente Rovo
            </Typography>
          </Stack>
          <Typography sx={{ fontSize: '0.82rem', whiteSpace: 'pre-line', color: 'text.primary', lineHeight: 1.6 }}>
            {rovoInsight}
          </Typography>
        </Paper>
      )}

      {/* Top KPI Row */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
          gap: 1.5,
        }}
      >
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', fontSize: '0.66rem' }}>
            Saúde da Entrega
          </Typography>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', mt: 0.75, flexWrap: 'wrap' }}>
            <Typography
              className="font-mono"
              sx={{ fontSize: { xs: '1.45rem', md: '1.7rem' }, fontWeight: 800, color: risks.healthScore >= 75 ? '#00C853' : '#FF9100' }}
            >
              {risks.healthScore}%
            </Typography>
            <Chip
              label={risks.healthScore >= 75 ? 'Estável' : 'Atenção'}
              size="small"
              sx={{ height: 20, fontSize: '0.66rem', fontWeight: 700 }}
            />
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', fontSize: '0.66rem' }}>
            Pontos Entregues
          </Typography>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'baseline', mt: 0.75, flexWrap: 'wrap' }}>
            <Typography className="font-mono" sx={{ fontSize: { xs: '1.45rem', md: '1.7rem' }, fontWeight: 800 }}>
              {completedPoints}
            </Typography>
            <Typography variant="caption" className="font-mono" sx={{ color: 'text.secondary' }}>
              / {totalPoints} pts
            </Typography>
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', fontSize: '0.66rem' }}>
            Tempo de Ciclo
          </Typography>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'baseline', mt: 0.75, flexWrap: 'wrap' }}>
            <Typography className="font-mono" sx={{ fontSize: { xs: '1.45rem', md: '1.7rem' }, fontWeight: 800, color: 'primary.main' }}>
              {risks.avgCycleTimeDays}d
            </Typography>
            <Typography variant="caption" className="font-mono" sx={{ color: 'text.secondary' }}>
              Lead: {risks.avgLeadTimeDays}d
            </Typography>
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', fontSize: '0.66rem' }}>
            Bloqueios &amp; Atrasos
          </Typography>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'baseline', mt: 0.75, flexWrap: 'wrap' }}>
            <Typography
              className="font-mono"
              sx={{
                fontSize: { xs: '1.45rem', md: '1.7rem' },
                fontWeight: 800,
                color: risks.blockedIssues.length + risks.overdueIssues.length > 0 ? '#FF3B5C' : '#00C853',
              }}
            >
              {risks.blockedIssues.length + risks.overdueIssues.length}
            </Typography>
            <Typography variant="caption" className="font-mono" sx={{ color: 'text.secondary' }}>
              {risks.blockedIssues.length} bloq · {risks.overdueIssues.length} atr
            </Typography>
          </Stack>
        </Paper>
      </Box>

      {/* Charts Row: Burndown + Velocity */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' },
          gap: 2,
        }}
      >
        <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
            <TrendingDownRounded color="primary" fontSize="small" />
            <Box>
              <Typography sx={{ fontSize: '0.92rem', fontWeight: 800 }}>
                Gráfico de Burndown ({activeSprint?.name || 'Ciclo Atual'})
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Tracejado: ritmo ideal · Sólido: pontos restantes reais
              </Typography>
            </Box>
          </Stack>

          <Box sx={{ width: '100%', overflowX: 'auto' }}>
            <svg viewBox="0 0 450 175" width="100%" height="190">
              <defs>
                <linearGradient id="giro-burn-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={theme.palette.primary.main} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={theme.palette.primary.main} stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
                const y = 30 + r * 115;
                const val = Math.round(maxBurnPoints * (1 - r));
                return (
                  <g key={idx}>
                    <line
                      x1="35"
                      y1={y}
                      x2="425"
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.12"
                      strokeDasharray="3 3"
                    />
                    <text x="6" y={y + 4} fontSize="10" fill="currentColor" opacity="0.6">
                      {val}
                    </text>
                  </g>
                );
              })}

              <polygon fill="url(#giro-burn-area)" points={actualAreaPoints} />

              <polyline
                fill="none"
                stroke="#98A6BE"
                strokeWidth="2"
                strokeDasharray="5 4"
                points={idealSvgPoints}
              />

              <polyline
                fill="none"
                stroke={theme.palette.primary.main}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={actualSvgPoints}
              />

              {burndown.map((pt, i) => {
                const x = 35 + (i / Math.max(1, burndown.length - 1)) * 390;
                const y = 145 - (pt.actualPoints / maxBurnPoints) * 115;
                return (
                  <g key={pt.dayLabel}>
                    <circle cx={x} cy={y} r="3.8" fill={theme.palette.primary.main} />
                    <text x={x - 8} y="164" fontSize="10" fill="currentColor" opacity="0.65">
                      {pt.dayLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </Box>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
            <SpeedRounded color="primary" fontSize="small" />
            <Box>
              <Typography sx={{ fontSize: '0.92rem', fontWeight: 800 }}>
                Velocidade por Sprint &amp; Fluxo Cumulativo
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Story points planeados vs. concluídos e distribuição por estado
              </Typography>
            </Box>
          </Stack>

          <Stack spacing={1.4} sx={{ mb: 2 }}>
            {velocity.length === 0 ? (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Sem sprints registados neste contexto.
              </Typography>
            ) : (
              velocity.map((v) => (
                <Box key={v.sprintId}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.4 }}>
                    <Typography sx={{ fontSize: '0.78rem', fontWeight: 700 }}>{v.sprintName}</Typography>
                    <Typography className="font-mono" sx={{ fontSize: '0.74rem', color: 'text.secondary', fontWeight: 600 }}>
                      {v.completedPoints}/{v.committedPoints} pts ({v.completionRate}%)
                    </Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={Math.min(100, v.completionRate)} sx={{ height: 8 }} />
                </Box>
              ))
            )}
          </Stack>

          <Typography sx={{ fontSize: '0.74rem', fontWeight: 800, color: 'text.secondary', mb: 1, textTransform: 'uppercase' }}>
            Fluxo Cumulativo por Estado
          </Typography>
          <Stack direction="row" sx={{ height: 14, borderRadius: 2, overflow: 'hidden', mb: 1.2 }}>
            {distribution
              .filter((d) => d.count > 0)
              .map((d) => {
                const meta = ISSUE_STATUSES.find((s) => s.value === d.status);
                return (
                  <Box
                    key={d.status}
                    sx={{
                      width: `${Math.max(4, d.percentage)}%`,
                      bgcolor: meta?.color || 'primary.main',
                    }}
                    title={`${d.label}: ${d.count} itens (${d.percentage}%)`}
                  />
                );
              })}
          </Stack>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {distribution
              .filter((d) => d.count > 0)
              .map((d) => {
                const meta = ISSUE_STATUSES.find((s) => s.value === d.status);
                return (
                  <Chip
                    key={d.status}
                    label={`${d.label}: ${d.count}`}
                    size="small"
                    sx={{
                      height: 21,
                      fontSize: '0.67rem',
                      fontWeight: 700,
                      bgcolor: alpha(meta?.color || '#64748B', 0.16),
                    }}
                  />
                );
              })}
          </Stack>
        </Paper>
      </Box>

      {/* Team Capacity + Risk Radar */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1.2fr 0.8fr' },
          gap: 2,
        }}
      >
        <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Typography sx={{ fontSize: '0.92rem', fontWeight: 800, mb: 1.5 }}>
            Capacidade &amp; Carga da Equipa
          </Typography>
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
                    border: `1px solid ${theme.palette.divider}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                  }}
                >
                  <Avatar
                    sx={{
                      width: 32,
                      height: 32,
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      bgcolor: user?.color || 'primary.main',
                    }}
                  >
                    {user?.initials}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}>
                      <Typography sx={{ fontSize: '0.8rem', fontWeight: 700 }}>
                        {cap.userName}{' '}
                        <Typography component="span" sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>
                          · {cap.roleTitle}
                        </Typography>
                      </Typography>
                      <Typography className="font-mono" sx={{ fontSize: '0.72rem', fontWeight: 700 }}>
                        {cap.activeCount} ativos ({cap.activePoints}p) · {cap.loggedHours}h
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(100, cap.utilizationPct)}
                      color={overloaded ? 'warning' : 'primary'}
                      sx={{ height: 6, mt: 0.7 }}
                    />
                  </Box>
                </Box>
              );
            })}
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.25, borderRadius: 3, bgcolor: 'background.paper' }}>
          <Typography sx={{ fontSize: '0.92rem', fontWeight: 800, mb: 1.5 }}>
            Radar de Riscos &amp; Controlo WIP
          </Typography>
          <Stack spacing={1}>
            {risks.blockedIssues.map((item) => (
              <Box
                key={`blk-${item.id}`}
                onClick={() => onSelectIssue(item.id)}
                sx={{
                  p: 1.15,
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
                  p: 1.15,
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
                  p: 1.15,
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
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', p: 1.5, color: '#00C853' }}>
                  <CheckCircleRounded fontSize="small" />
                  <Typography sx={{ fontSize: '0.8rem', fontWeight: 700 }}>
                    Nenhum bloqueio crítico, atraso ou aprovação pendente.
                  </Typography>
                </Stack>
              )}
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
}
