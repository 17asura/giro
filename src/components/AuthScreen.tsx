import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  ArrowForwardRounded,
  ArrowUpwardRounded,
  AutoAwesomeRounded,
  BoltRounded,
  CheckCircleRounded,
  CodeRounded,
  DarkModeRounded,
  EmailRounded,
  HelpOutlineRounded,
  HistoryRounded,
  InsightsRounded,
  LightModeRounded,
  LockRounded,
  NotificationsActiveRounded,
  PersonRounded,
  RocketLaunchRounded,
  SecurityRounded,
  VerifiedUserRounded,
  ViewKanbanRounded,
  VisibilityOffRounded,
  VisibilityRounded,
  WebhookRounded,
  WorkOutlineRounded,
} from '@mui/icons-material';
import { api } from '../api';
import type { ThemePaletteId, User } from '../types';
import {
  SELECTABLE_PALETTES,
  THEME_PALETTES,
  resolveActivePalette,
} from '../theme';
import { GiroLogo } from './Icons';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
  themeMode?: 'dark' | 'light';
  onToggleTheme?: () => void;
  paletteId?: ThemePaletteId;
  customAccent?: string | null;
  onChangePalette?: (id: ThemePaletteId) => void;
}

type AuthMode = 'login' | 'register';
type ShowcaseMode = 'scrum' | 'kanban' | 'itsm';

function getPasswordStrength(pw: string, primaryHex: string): {
  segments: number;
  label: string;
  hex: string;
} {
  let score = 0;
  if (pw.length >= 8) score += 35;
  if (/[A-Z]/.test(pw)) score += 20;
  if (/[0-9]/.test(pw)) score += 20;
  if (/[^A-Za-z0-9]/.test(pw)) score += 25;

  if (score < 40) return { segments: 1, label: 'Fraca (mín. 8 caracteres)', hex: '#FF3B5C' };
  if (score < 70) return { segments: 2, label: 'Razoável', hex: '#FF9100' };
  if (score < 90) return { segments: 3, label: 'Forte', hex: primaryHex };
  return { segments: 4, label: 'Excelente', hex: '#00C853' };
}

const SHOWCASE_PRESETS: Record<
  ShowcaseMode,
  {
    badge: string;
    title: string;
    subtitle: string;
    metricLabel: string;
    metricVal: string;
    curvePoints: string;
    columns: Array<{
      label: string;
      count: number;
      color: string;
      items: Array<{ key: string; title: string; tag: string }>;
    }>;
  }
> = {
  scrum: {
    badge: 'SCRUM · SPRINT 14',
    title: 'Entrega Previsível por Sprints',
    subtitle: 'Burndown em tempo real, limites WIP e reordenação instantânea.',
    metricLabel: 'Velocidade',
    metricVal: '42 pts/ciclo',
    curvePoints: '8,16 32,20 56,28 80,40 104,46 132,62',
    columns: [
      {
        label: 'Por Fazer',
        count: 5,
        color: '#98A6BE',
        items: [
          { key: 'ENG-112', title: 'Cache distribuída SSE', tag: '5 pts' },
          { key: 'ENG-118', title: 'Exportação PDF executiva', tag: '3 pts' },
        ],
      },
      {
        label: 'Em Curso',
        count: 3,
        color: 'var(--giro-primary, #007CFF)',
        items: [
          { key: 'ENG-104', title: 'Motor JQL & vistas guardadas', tag: '8 pts' },
          { key: 'ENG-109', title: 'Notificações @menções', tag: '3 pts' },
        ],
      },
      {
        label: 'Concluído',
        count: 11,
        color: '#00C853',
        items: [
          { key: 'ENG-098', title: 'Sessões ativas Scrypt', tag: '5 pts' },
          { key: 'ENG-101', title: 'Webhooks Slack & Discord', tag: '5 pts' },
        ],
      },
    ],
  },
  kanban: {
    badge: 'KANBAN · FLUXO CONTÍNUO',
    title: 'Controlo WIP & Fluxo Cumulativo',
    subtitle: 'Evite gargalos antes da revisão com alertas visuais e regras de transição.',
    metricLabel: 'Cycle Time P50',
    metricVal: '1.8 dias',
    curvePoints: '8,58 32,48 56,42 80,30 104,22 132,12',
    columns: [
      {
        label: 'Triagem',
        count: 2,
        color: '#FF9100',
        items: [
          { key: 'OPS-41', title: 'Latência cluster EU-West', tag: 'Urgente' },
          { key: 'OPS-43', title: 'Rotação certificados TLS', tag: 'Alta' },
        ],
      },
      {
        label: 'Em Revisão',
        count: 2,
        color: '#00B8D9',
        items: [
          { key: 'OPS-37', title: 'Aprovação release v2.8', tag: 'Revisão' },
          { key: 'OPS-39', title: 'Auditoria RBAC projetos', tag: 'Aprovado' },
        ],
      },
      {
        label: 'Publicado',
        count: 18,
        color: '#00C853',
        items: [
          { key: 'OPS-31', title: 'Pipeline zero-downtime', tag: 'Entregue' },
          { key: 'OPS-34', title: 'Anexos seguros em disco', tag: 'Entregue' },
        ],
      },
    ],
  },
  itsm: {
    badge: 'ITSM · SERVIÇO & SLA',
    title: 'Triagem Assistida por Rovo IA',
    subtitle: 'Formulários de entrada, matriz de risco e histórico imutável de auditoria.',
    metricLabel: 'SLA Cumprido',
    metricVal: '99.2%',
    curvePoints: '8,48 32,42 56,36 80,26 104,18 132,14',
    columns: [
      {
        label: 'Incidentes',
        count: 1,
        color: '#FF3B5C',
        items: [
          { key: 'INC-204', title: 'Falha webhook faturas', tag: 'SLA 15m' },
          { key: 'REQ-510', title: 'Acesso sandbox QA', tag: 'Pedido' },
        ],
      },
      {
        label: 'Em Curso',
        count: 4,
        color: 'var(--giro-primary, #007CFF)',
        items: [
          { key: 'CHG-88', title: 'Upgrade SQLite WAL', tag: 'Alteração' },
          { key: 'REQ-502', title: 'Novo grupo Engenharia', tag: 'Equipa' },
        ],
      },
      {
        label: 'Resolvido',
        count: 14,
        color: '#00C853',
        items: [
          { key: 'INC-199', title: 'Post-mortem API Auth', tag: 'KB Link' },
          { key: 'CHG-82', title: 'Política workflow estrito', tag: 'Auditado' },
        ],
      },
    ],
  },
};

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Captura & Triagem',
    desc: 'Formulários ITSM, criação rápida inline e priorização instantânea em fila.',
  },
  {
    step: '02',
    title: 'Execução & JQL',
    desc: 'Quadros Kanban drag-and-drop, filtros JQL guardados e limites WIP por coluna.',
  },
  {
    step: '03',
    title: 'Workflow & @Menções',
    desc: 'Transições estritas no servidor, aprovações formais, anexos reais e notificações SSE.',
  },
  {
    step: '04',
    title: 'Painéis & Release',
    desc: 'Burndown/Burnup, CFD, matriz de risco, diagnóstico Rovo IA e webhooks externos.',
  },
];

const FEATURE_CARDS = [
  {
    icon: <ViewKanbanRounded fontSize="small" />,
    title: 'Quadros & Drag-and-Drop Fluido',
    desc: 'Reordenação intra e inter-coluna persistida, swimlanes por épico/pessoa e criação rápida inline.',
    tag: 'Kanban · Scrum',
  },
  {
    icon: <CodeRounded fontSize="small" />,
    title: 'Motor JQL & Vistas Guardadas',
    desc: 'Consultas JQL com validação ao vivo, tradução em português via Rovo IA e atalhos na barra lateral.',
    tag: 'Filtros JQL',
  },
  {
    icon: <InsightsRounded fontSize="small" />,
    title: 'Painéis & Relatórios Executivos',
    desc: 'Burndown, Burnup, Velocidade, Fluxo Cumulativo (CFD), Donut interativo, Heatmap e exportação CSV.',
    tag: 'Analytics',
  },
  {
    icon: <VerifiedUserRounded fontSize="small" />,
    title: 'Workflow Estrito & Governação',
    desc: 'Bloqueio automático de itens concluídos, matriz de transições válidas e histórico de auditoria completo.',
    tag: 'Compliance',
  },
  {
    icon: <NotificationsActiveRounded fontSize="small" />,
    title: 'Tempo Real SSE & @Menções',
    desc: 'Atualizações ao vivo por Server-Sent Events, autocomplete de @colegas e centro de notificações.',
    tag: 'Tempo Real',
  },
  {
    icon: <WebhookRounded fontSize="small" />,
    title: 'Webhooks, Anexos & Mobile Ready',
    desc: 'Envio real de ficheiros em disco, integração com Slack/Discord/HTTP e navegação tátil no telemóvel.',
    tag: 'Ecossistema',
  },
];

export function AuthScreen({
  onAuthenticated,
  themeMode = 'dark',
  onToggleTheme,
  paletteId = 'azure',
  customAccent = null,
  onChangePalette,
}: AuthScreenProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const activePalette = resolveActivePalette(paletteId, customAccent);
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;
  const gradient = isDark ? activePalette.gradientDark : activePalette.gradientLight;

  const [tab, setTab] = useState<AuthMode>('login');
  const [showcase, setShowcase] = useState<ShowcaseMode>('scrum');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [demoFlash, setDemoFlash] = useState(false);

  // Interactive 3D Pointer Tilt on Desktop Hero Stage
  const [tilt, setTilt] = useState<{ rx: number; ry: number; active: boolean }>({
    rx: 5,
    ry: -7,
    active: false,
  });

  const authCardRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const isRegister = tab === 'register';
  const strength = useMemo(() => getPasswordStrength(password, primary), [password, primary]);
  const activeShowcase = SHOWCASE_PRESETS[showcase];
  const stageAnimClass = isRegister ? 'giro-auth-stage-register' : 'giro-auth-stage-login';

  // Scroll-triggered reveal animations for below-the-fold landing sections
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.giro-reveal'));
    if (els.length === 0) return;

    const revealAllVisible = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      for (const el of els) {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.98) {
          el.classList.add('is-visible');
        }
      }
    };

    if (typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    revealAllVisible();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px -24px 0px' }
    );
    els.forEach((el) => {
      if (!el.classList.contains('is-visible')) {
        observer.observe(el);
      }
    });
    return () => observer.disconnect();
  }, []);

  function switchTab(next: AuthMode) {
    if (next === tab) return;
    setTab(next);
    setError('');
  }

  function scrollToAuth(mode?: AuthMode) {
    if (mode) switchTab(mode);
    authCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      emailInputRef.current?.focus({ preventScroll: true });
    }, 320);
  }

  function scrollToSection(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('is-visible');
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = isRegister
        ? await api.register({ name, email, password, role })
        : await api.login({ email, password });
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível autenticar.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo() {
    setTab('login');
    setEmail('ines@giro.app');
    setPassword('Giro2026!');
    setError('');
    setDemoFlash(true);
    setTimeout(() => setDemoFlash(false), 750);
  }

  const handle3DMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Math.round((-ny * 13) * 10) / 10,
      ry: Math.round((nx * 16) * 10) / 10,
      active: true,
    });
  };

  const reset3DTilt = () => setTilt({ rx: 5, ry: -7, active: false });

  // Reusable Interactive 3D Workspace Stage (rendered cleanly in Desktop Hero & Mobile Showcase)
  const render3DWorkspaceStage = (compact = false) => (
    <Box
      onMouseMove={compact ? undefined : handle3DMove}
      onMouseLeave={compact ? undefined : reset3DTilt}
      sx={{
        position: 'relative',
        perspective: '1300px',
        py: compact ? 1.5 : 2,
        px: compact ? 0.5 : 1,
        maxWidth: '100%',
      }}
    >
      <Box
        className={!tilt.active ? 'giro-3d-idle' : undefined}
        sx={{
          position: 'relative',
          transformStyle: 'preserve-3d',
          transform: tilt.active
            ? `perspective(1300px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : undefined,
          transition: tilt.active ? 'transform 110ms ease-out' : 'transform 450ms var(--giro-ease-out)',
          borderRadius: 4,
          p: compact ? 1.75 : 2.5,
          bgcolor: alpha(theme.palette.background.paper, isDark ? 0.88 : 0.94),
          border: `1px solid ${alpha(primary, 0.28)}`,
          backdropFilter: 'blur(22px)',
          boxShadow: isDark
            ? `0 30px 70px -18px rgba(0,0,0,0.9), 0 0 36px -12px ${alpha(primary, 0.35)}`
            : `0 26px 60px -18px ${alpha(primary, 0.24)}`,
        }}
      >
        {/* Subtle top animated orbital halo */}
        <Box
          aria-hidden="true"
          className="giro-orbital-spin"
          sx={{
            position: 'absolute',
            top: -55,
            right: -55,
            width: 150,
            height: 150,
            borderRadius: '50%',
            border: `1px dashed ${alpha(primary, 0.28)}`,
            pointerEvents: 'none',
          }}
        />

        {/* Window Top Chrome */}
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.75 }}>
          <Stack direction="row" spacing={0.65} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#FF3B5C' }} />
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#FF9100' }} />
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#00C853' }} />
            <Typography className="font-mono" sx={{ fontSize: '0.67rem', fontWeight: 700, color: 'text.secondary', pl: 0.75 }}>
              {activeShowcase.badge}
            </Typography>
          </Stack>
          <Chip
            size="small"
            label={activeShowcase.metricVal}
            className="font-mono"
            sx={{
              height: 20,
              fontSize: '0.64rem',
              fontWeight: 800,
              bgcolor: alpha(primary, 0.16),
              color: 'primary.main',
            }}
          />
        </Stack>

        {/* 3 Columns inside 3D Frame */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: compact ? 0.75 : 1.15,
            transform: 'translateZ(16px)',
          }}
        >
          {activeShowcase.columns.map((col) => (
            <Box
              key={col.label}
              sx={{
                p: compact ? 0.85 : 1.1,
                borderRadius: 2.25,
                bgcolor: alpha(theme.palette.background.default, isDark ? 0.65 : 0.88),
                border: `1px solid ${alpha(primary, 0.16)}`,
              }}
            >
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.85 }}>
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: col.color, flexShrink: 0 }} />
                  <Typography noWrap sx={{ fontSize: compact ? '0.64rem' : '0.7rem', fontWeight: 700 }}>
                    {col.label}
                  </Typography>
                </Stack>
                <Typography className="font-mono" sx={{ fontSize: '0.62rem', color: 'text.secondary', fontWeight: 700 }}>
                  {col.count}
                </Typography>
              </Stack>
              <Stack spacing={0.65}>
                {col.items.map((item) => (
                  <Box
                    key={item.key}
                    sx={{
                      px: 0.85,
                      py: 0.6,
                      borderRadius: 1.5,
                      bgcolor: alpha(theme.palette.background.paper, isDark ? 0.92 : 1),
                      border: `1px solid ${theme.palette.divider}`,
                    }}
                  >
                    <Typography className="font-mono" sx={{ fontSize: '0.58rem', color: 'text.secondary', fontWeight: 700 }}>
                      {item.key}
                    </Typography>
                    <Typography noWrap sx={{ fontSize: compact ? '0.62rem' : '0.68rem', fontWeight: 600 }}>
                      {item.title}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Box>
          ))}
        </Box>

        {/* Elevated 3D Depth Floating Telemetry Bar */}
        <Box
          className="giro-3d-layer-front"
          sx={{
            mt: 1.5,
            p: compact ? 1.1 : 1.35,
            borderRadius: 2.5,
            bgcolor: isDark ? alpha('#0C1322', 0.95) : alpha('#FFFFFF', 0.98),
            border: `1px solid ${alpha(primary, 0.32)}`,
            boxShadow: isDark
              ? `0 18px 36px rgba(0,0,0,0.75)`
              : `0 14px 32px ${alpha(primary, 0.18)}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
            <Box
              sx={{
                width: 28,
                height: 28,
                borderRadius: 1.75,
                display: 'grid',
                placeItems: 'center',
                background: gradient,
                color: theme.palette.primary.contrastText,
                flexShrink: 0,
              }}
            >
              <AutoAwesomeRounded sx={{ fontSize: 15 }} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.6} sx={{ alignItems: 'center' }}>
                <Box
                  className="giro-pulse-urgent"
                  sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#00C853', flexShrink: 0 }}
                />
                <Typography noWrap sx={{ fontSize: '0.73rem', fontWeight: 800 }}>
                  Rovo IA &amp; Sync SSE
                </Typography>
              </Stack>
              <Typography variant="caption" noWrap color="text.secondary" sx={{ fontSize: '0.66rem', display: 'block' }}>
                Fluxo em tempo real · Saúde 94%
              </Typography>
            </Box>
          </Stack>

          {/* Animated 2D Sparkline */}
          <svg width="110" height="36" viewBox="0 0 140 68" aria-hidden="true" style={{ flexShrink: 0 }}>
            <polyline
              className="giro-chart-line-draw"
              fill="none"
              stroke={primary}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={activeShowcase.curvePoints}
            />
          </svg>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        width: '100%',
        position: 'relative',
        overflowX: 'clip',
        bgcolor: 'background.default',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Fixed Architectural Blueprint Grid + Animated Gradient Orbs */}
      <Box
        aria-hidden="true"
        sx={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          backgroundImage: `
            linear-gradient(to right, ${alpha(primary, isDark ? 0.065 : 0.05)} 1px, transparent 1px),
            linear-gradient(to bottom, ${alpha(primary, isDark ? 0.065 : 0.05)} 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 85% 75% at 50% 35%, #000 35%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 85% 75% at 50% 35%, #000 35%, transparent 100%)',
        }}
      />

      <Box
        aria-hidden="true"
        className="giro-float-1"
        sx={{
          position: 'fixed',
          top: '-14%',
          left: '-10%',
          width: { xs: 300, md: 520 },
          height: { xs: 300, md: 520 },
          borderRadius: '50%',
          background: `radial-gradient(circle, ${alpha(primary, isDark ? 0.34 : 0.18)} 0%, transparent 70%)`,
          filter: 'blur(38px)',
          pointerEvents: 'none',
        }}
      />
      <Box
        aria-hidden="true"
        className="giro-float-2"
        sx={{
          position: 'fixed',
          bottom: '-18%',
          right: '-8%',
          width: { xs: 320, md: 560 },
          height: { xs: 320, md: 560 },
          borderRadius: '50%',
          background: `radial-gradient(circle, ${alpha(secondary, isDark ? 0.28 : 0.15)} 0%, transparent 70%)`,
          filter: 'blur(42px)',
          pointerEvents: 'none',
        }}
      />

      {/* Sticky Glassy Navbar */}
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          backdropFilter: 'blur(18px)',
          bgcolor: alpha(theme.palette.background.default, isDark ? 0.78 : 0.85),
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Box
          sx={{
            px: { xs: 2, sm: 4, lg: 6 },
            py: { xs: 1.25, sm: 1.5 },
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            maxWidth: 1320,
            mx: 'auto',
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1.2} sx={{ alignItems: 'center', minWidth: 0 }}>
            <GiroLogo size={30} />
            <Box>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <Typography
                  variant="subtitle1"
                  sx={{ fontWeight: 800, fontSize: '1.02rem', letterSpacing: '-0.03em', lineHeight: 1 }}
                >
                  GIRO
                </Typography>
                <Chip
                  size="small"
                  label="ENTERPRISE"
                  sx={{
                    height: 18,
                    fontSize: '0.6rem',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    bgcolor: alpha(primary, 0.14),
                    color: 'primary.main',
                  }}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.68rem', display: 'block' }}>
                Plataforma de Gestão Ágil &amp; ITSM
              </Typography>
            </Box>
          </Stack>

          {/* Desktop Navigation Anchors */}
          <Stack direction="row" spacing={0.5} sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center' }}>
            {[
              { id: 'produto', label: 'Produto' },
              { id: 'arquitetura', label: 'Fluxo 2D' },
              { id: 'capacidades', label: 'Funcionalidades' },
              { id: 'seguranca', label: 'Segurança' },
            ].map((nav) => (
              <Button
                key={nav.id}
                size="small"
                onClick={() => scrollToSection(nav.id)}
                sx={{
                  color: 'text.secondary',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  px: 1.4,
                  '&:hover': { color: 'primary.main', bgcolor: alpha(primary, 0.08) },
                }}
              >
                {nav.label}
              </Button>
            ))}
          </Stack>

          {/* Right Controls: Live Accent Preview Dots + Theme Toggle + Access CTA */}
          <Stack direction="row" spacing={0.85} sx={{ alignItems: 'center', flexShrink: 0 }}>
            {onChangePalette && (
              <Stack
                direction="row"
                spacing={0.55}
                sx={{
                  display: { xs: 'none', sm: 'flex' },
                  px: 1,
                  py: 0.55,
                  borderRadius: 99,
                  border: `1px solid ${theme.palette.divider}`,
                  bgcolor: alpha(theme.palette.background.paper, 0.65),
                }}
              >
                {SELECTABLE_PALETTES.map((pid) => {
                  const p = THEME_PALETTES[pid];
                  const active = !customAccent && paletteId === pid;
                  return (
                    <Tooltip key={pid} title={`Tema: ${p.name}`}>
                      <Box
                        component="button"
                        type="button"
                        aria-label={`Pré-visualizar tema ${p.name}`}
                        onClick={() => onChangePalette(pid)}
                        sx={{
                          width: 14,
                          height: 14,
                          borderRadius: '50%',
                          border: active ? '2px solid #FFFFFF' : 'none',
                          boxShadow: active ? `0 0 0 1.5px ${p.primary}` : 'none',
                          bgcolor: p.primary,
                          cursor: 'pointer',
                          p: 0,
                          transition: 'transform 140ms ease',
                          '&:hover': { transform: 'scale(1.2)' },
                        }}
                      />
                    </Tooltip>
                  );
                })}
              </Stack>
            )}

            <Chip
              size="small"
              icon={<SecurityRounded sx={{ fontSize: '14px !important' }} />}
              label="Acesso Seguro"
              variant="outlined"
              sx={{
                display: { xs: 'none', lg: 'inline-flex' },
                height: 28,
                fontSize: '0.72rem',
                fontWeight: 600,
                borderColor: alpha(primary, 0.28),
                color: 'primary.main',
              }}
            />

            {onToggleTheme && (
              <Tooltip title={themeMode === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}>
                <IconButton
                  onClick={onToggleTheme}
                  aria-label="Alternar tema"
                  sx={{
                    width: 36,
                    height: 36,
                    border: `1px solid ${theme.palette.divider}`,
                    bgcolor: alpha(theme.palette.background.paper, 0.8),
                  }}
                >
                  {themeMode === 'dark' ? (
                    <LightModeRounded sx={{ fontSize: 18 }} />
                  ) : (
                    <DarkModeRounded sx={{ fontSize: 18 }} />
                  )}
                </IconButton>
              </Tooltip>
            )}

            <Button
              size="small"
              variant="contained"
              onClick={() => scrollToAuth('register')}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                px: 1.6,
                height: 36,
                fontSize: '0.78rem',
              }}
            >
              Começar
            </Button>
          </Stack>
        </Box>
      </Box>

      {/* HERO + AUTH PORTAL STAGE */}
      <Box
        component="section"
        sx={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 1320,
          mx: 'auto',
          px: { xs: 2, sm: 4, lg: 6 },
          pt: { xs: 3, md: 5 },
          pb: { xs: 4, md: 7 },
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1.14fr 0.86fr' },
          gap: { xs: 3.5, lg: 6 },
          alignItems: 'center',
        }}
      >
        {/* HERO LEFT: Headline + Interactive 3D Workspace Stage */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, md: 3 } }}>
          <Box key={`hero-${tab}`} className={stageAnimClass}>
            <Chip
              size="small"
              icon={<BoltRounded sx={{ fontSize: '15px !important' }} />}
              label={isRegister ? 'NOVO ESPAÇO EM SEGUNDOS' : 'VELOCIDADE & CONTROLO ÁGIL'}
              sx={{
                mb: 1.75,
                height: 26,
                fontSize: '0.68rem',
                fontWeight: 800,
                letterSpacing: '0.07em',
                bgcolor: alpha(primary, 0.14),
                color: 'primary.main',
                border: `1px solid ${alpha(primary, 0.28)}`,
              }}
            />

            <Typography
              variant="h2"
              sx={{
                fontWeight: 800,
                fontSize: { xs: 'clamp(1.85rem, 6vw, 2.3rem)', lg: 'clamp(2.35rem, 3.4vw, 3.1rem)' },
                lineHeight: 1.07,
                letterSpacing: '-0.035em',
                mb: 1.5,
              }}
            >
              {isRegister ? (
                <>
                  Construa fluxos claros{' '}
                  <Box component="span" sx={{ color: 'primary.main' }}>
                    sem fricção.
                  </Box>
                </>
              ) : (
                <>
                  Execução ágil em{' '}
                  <Box component="span" sx={{ color: 'primary.main' }}>
                    alta precisão.
                  </Box>
                </>
              )}
            </Typography>

            <Typography
              variant="body1"
              color="text.secondary"
              sx={{ maxWidth: 540, lineHeight: 1.62, fontSize: { xs: '0.92rem', md: '1rem' } }}
            >
              {isRegister
                ? 'Crie o seu espaço limpo em segundos para estruturar equipas, sprints, limites WIP, consultas JQL guardadas e automações em tempo real.'
                : 'Quadros Kanban fluidos, relatórios avançados com Burndown e Fluxo Cumulativo, consultas JQL, Rovo IA e sincronização SSE numa única plataforma.'}
            </Typography>

            {/* Hero Action Links + Mobile Auth Jump */}
            <Stack direction="row" spacing={1.25} sx={{ mt: 2.25, flexWrap: 'wrap' }} useFlexGap>
              <Button
                variant="outlined"
                size="medium"
                endIcon={<ArrowForwardRounded sx={{ fontSize: 16 }} />}
                onClick={() => scrollToSection('produto')}
                sx={{ borderRadius: 2.5, px: 2 }}
              >
                Explorar Plataforma
              </Button>
              <Button
                variant="contained"
                size="medium"
                onClick={() => scrollToAuth('login')}
                sx={{ display: { xs: 'inline-flex', lg: 'none' }, borderRadius: 2.5, px: 2 }}
              >
                Iniciar Sessão ↓
              </Button>
            </Stack>
          </Box>

          {/* Desktop Interactive 3D Stage */}
          <Box sx={{ display: { xs: 'none', lg: 'block' } }}>{render3DWorkspaceStage(false)}</Box>
        </Box>

        {/* AUTH PORTAL RIGHT */}
        <Box
          id="auth-portal"
          ref={authCardRef}
          className="giro-auth-panel-enter"
          sx={{
            width: '100%',
            maxWidth: { xs: '100%', sm: 465 },
            mx: 'auto',
            borderRadius: 4,
            overflow: 'hidden',
            position: 'relative',
            bgcolor: alpha(theme.palette.background.paper, isDark ? 0.92 : 0.97),
            border: `1px solid ${isDark ? alpha(primary, 0.26) : alpha(primary, 0.2)}`,
            backdropFilter: 'blur(24px)',
            boxShadow: isDark
              ? `0 28px 80px -16px rgba(0, 0, 0, 0.9), 0 0 0 1px ${alpha(primary, 0.12)}`
              : `0 24px 64px -20px ${alpha(primary, 0.22)}`,
          }}
        >
          {/* Seamless Top Kinetic Beam */}
          <Box
            className={loading ? 'giro-auth-beam' : undefined}
            sx={{
              height: 3.5,
              width: '100%',
              borderTopLeftRadius: 'inherit',
              borderTopRightRadius: 'inherit',
              background: gradient,
              boxShadow: `inset 0 1px 0 ${alpha('#FFFFFF', 0.25)}`,
            }}
          />

          <Box sx={{ p: { xs: 2.5, sm: 3.75 } }}>
            <Stack spacing={2.35}>
              {/* Sliding Segmented Switcher */}
              <Box
                role="tablist"
                aria-label="Modo de autenticação"
                sx={{
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  p: 0.5,
                  borderRadius: 2.5,
                  bgcolor: alpha(theme.palette.background.default, isDark ? 0.72 : 0.9),
                  border: `1px solid ${theme.palette.divider}`,
                }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    position: 'absolute',
                    top: 4,
                    bottom: 4,
                    left: 4,
                    width: 'calc(50% - 4px)',
                    borderRadius: 2,
                    background: gradient,
                    boxShadow: `0 6px 18px -4px ${alpha(primary, 0.55)}`,
                    transform: isRegister ? 'translate3d(100%, 0, 0)' : 'translate3d(0%, 0, 0)',
                    transition: 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1)',
                    willChange: 'transform',
                  }}
                />

                {(['login', 'register'] as AuthMode[]).map((mode) => {
                  const selected = tab === mode;
                  return (
                    <Box
                      key={mode}
                      component="button"
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => switchTab(mode)}
                      sx={{
                        position: 'relative',
                        zIndex: 1,
                        minHeight: 40,
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        borderRadius: 2,
                        fontFamily: 'inherit',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        color: selected ? theme.palette.primary.contrastText : 'text.secondary',
                        transition: 'color 180ms ease, transform 140ms var(--giro-ease-out)',
                        '&:active': { transform: 'scale(0.97)' },
                      }}
                    >
                      {mode === 'login' ? 'Iniciar Sessão' : 'Criar Conta'}
                    </Box>
                  );
                })}
              </Box>

              <Box key={`title-${tab}`} className={stageAnimClass}>
                <Typography variant="h5" sx={{ fontWeight: 800, fontSize: { xs: '1.32rem', sm: '1.46rem' }, mb: 0.4 }}>
                  {isRegister ? 'Criar conta na equipa' : 'Bem-vindo de volta'}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem', lineHeight: 1.5 }}>
                  {isRegister
                    ? 'Inicie o seu espaço Giro limpo sem dados artificiais.'
                    : 'Aceda aos seus quadros, relatórios e fluxos em tempo real.'}
                </Typography>
              </Box>

              {error && (
                <Alert severity="error" variant="filled" className="giro-card-enter" sx={{ borderRadius: 2.5, fontWeight: 600 }}>
                  {error}
                </Alert>
              )}

              <Box
                component="form"
                onSubmit={handleSubmit}
                sx={{
                  '& .MuiInputLabel-root': { fontWeight: 600 },
                  '& input::placeholder': { opacity: 0.45, fontWeight: 400 },
                }}
              >
                <Stack spacing={1.75}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateRows: isRegister ? '1fr' : '0fr',
                      opacity: isRegister ? 1 : 0,
                      transition: 'grid-template-rows 240ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms ease',
                      pointerEvents: isRegister ? 'auto' : 'none',
                    }}
                  >
                    <Box sx={{ overflow: 'hidden', minHeight: 0 }}>
                      {isRegister && (
                        <Stack spacing={1.75} sx={{ pt: 1.15, pb: 0.25 }}>
                          <TextField
                            required
                            fullWidth
                            className="giro-auth-field-1"
                            label="Nome completo"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Ex: Beatriz Almeida"
                            slotProps={{
                              input: {
                                startAdornment: (
                                  <InputAdornment position="start">
                                    <PersonRounded fontSize="small" color="action" />
                                  </InputAdornment>
                                ),
                              },
                            }}
                          />
                          <TextField
                            fullWidth
                            className="giro-auth-field-2"
                            label="Função na equipa (opcional)"
                            value={role}
                            onChange={(e) => setRole(e.target.value)}
                            placeholder="Ex: Product Engineer"
                            slotProps={{
                              input: {
                                startAdornment: (
                                  <InputAdornment position="start">
                                    <WorkOutlineRounded fontSize="small" color="action" />
                                  </InputAdornment>
                                ),
                              },
                            }}
                          />
                        </Stack>
                      )}
                    </Box>
                  </Box>

                  <TextField
                    required
                    fullWidth
                    inputRef={emailInputRef}
                    type="email"
                    autoComplete="email"
                    label="Email profissional"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@empresa.com"
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <EmailRounded fontSize="small" color="action" />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />

                  <Box>
                    <TextField
                      required
                      fullWidth
                      type={showPw ? 'text' : 'password'}
                      autoComplete={isRegister ? 'new-password' : 'current-password'}
                      label="Palavra-passe"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 8 caracteres"
                      slotProps={{
                        input: {
                          startAdornment: (
                            <InputAdornment position="start">
                              <LockRounded fontSize="small" color="action" />
                            </InputAdornment>
                          ),
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton
                                aria-label={showPw ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                                onClick={() => setShowPw((v) => !v)}
                                edge="end"
                                size="small"
                              >
                                {showPw ? <VisibilityOffRounded fontSize="small" /> : <VisibilityRounded fontSize="small" />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        },
                      }}
                    />

                    {!isRegister && (
                      <Box sx={{ mt: 0.75 }}>
                        <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                          <Box
                            component="button"
                            type="button"
                            onClick={() => setShowForgotHelp((v) => !v)}
                            sx={{
                              border: 'none',
                              background: 'transparent',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 0.5,
                              p: 0.25,
                              fontFamily: 'inherit',
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              color: 'text.secondary',
                              '&:hover': { color: 'primary.main' },
                            }}
                          >
                            <HelpOutlineRounded sx={{ fontSize: 13 }} />
                            <span>Esqueci a palavra-passe</span>
                          </Box>
                        </Stack>
                        {showForgotHelp && (
                          <Alert severity="info" variant="outlined" sx={{ mt: 0.85, py: 0.5, fontSize: '0.74rem', borderRadius: 2 }}>
                            Em instâncias Giro self-hosted, contacta o Administrador do espaço para repor o acesso ou altera após entrar em{' '}
                            <strong>Definições → Conta &amp; Segurança</strong>.
                          </Alert>
                        )}
                      </Box>
                    )}

                    {isRegister && password.length > 0 && (
                      <Box className="giro-auth-field-3" sx={{ mt: 1.25 }}>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0.75 }}>
                          {[1, 2, 3, 4].map((stepIdx) => {
                            const active = stepIdx <= strength.segments;
                            return (
                              <Box
                                key={stepIdx}
                                sx={{
                                  height: 5,
                                  borderRadius: 99,
                                  bgcolor: active ? strength.hex : alpha(theme.palette.text.primary, 0.12),
                                  transition: 'background-color 200ms ease, transform 200ms var(--giro-ease-out)',
                                  transform: active ? 'scaleY(1.05)' : 'scaleY(1)',
                                }}
                              />
                            );
                          })}
                        </Box>
                        <Typography variant="caption" sx={{ mt: 0.6, display: 'block', fontWeight: 600, color: strength.hex }}>
                          Segurança: {strength.label}
                        </Typography>
                      </Box>
                    )}
                  </Box>

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={loading}
                    fullWidth
                    endIcon={loading ? <CircularProgress size={16} color="inherit" /> : <ArrowForwardRounded sx={{ fontSize: 18 }} />}
                    sx={{
                      mt: 0.5,
                      minHeight: 46,
                      fontSize: '0.9rem',
                      fontWeight: 700,
                      borderRadius: 2.5,
                      '& .MuiButton-endIcon': { transition: 'transform 160ms var(--giro-ease-out)' },
                      '@media (hover: hover) and (pointer: fine)': {
                        '&:hover .MuiButton-endIcon': { transform: 'translateX(3px)' },
                      },
                    }}
                  >
                    {loading
                      ? isRegister
                        ? 'A criar espaço seguro...'
                        : 'A validar sessão...'
                      : isRegister
                      ? 'Criar Conta Segura'
                      : 'Entrar no Giro'}
                  </Button>
                </Stack>
              </Box>

              {/* Demo Quick-Fill Box */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateRows: !isRegister ? '1fr' : '0fr',
                  opacity: !isRegister ? 1 : 0,
                  transition: 'grid-template-rows 220ms cubic-bezier(0.23, 1, 0.32, 1), opacity 160ms ease',
                  pointerEvents: !isRegister ? 'auto' : 'none',
                }}
              >
                <Box sx={{ overflow: 'hidden', minHeight: 0 }}>
                  <Box
                    sx={{
                      p: 1.4,
                      borderRadius: 2.5,
                      bgcolor: demoFlash ? alpha('#00C853', 0.14) : alpha(primary, isDark ? 0.09 : 0.06),
                      border: `1px dashed ${demoFlash ? alpha('#00C853', 0.55) : alpha(primary, 0.32)}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1.25,
                      transition: 'background-color 220ms ease, border-color 220ms ease',
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={0.6} sx={{ alignItems: 'center' }}>
                        {demoFlash && <CheckCircleRounded sx={{ fontSize: 14, color: 'success.main' }} />}
                        <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                          {demoFlash ? 'Credenciais preenchidas!' : 'Conta de demonstração pronta'}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary" className="font-mono" noWrap sx={{ display: 'block' }}>
                        ines@giro.app · Giro2026!
                      </Typography>
                    </Box>
                    <Button size="small" variant="outlined" onClick={fillDemo} sx={{ flexShrink: 0, minHeight: 34, px: 1.5, fontWeight: 700 }}>
                      Preencher
                    </Button>
                  </Box>
                </Box>
              </Box>

              <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'center', alignItems: 'center', pt: 0.25 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
                  {isRegister ? 'Já tem uma conta Giro?' : 'Primeira vez no Giro?'}
                </Typography>
                <Box
                  component="button"
                  type="button"
                  onClick={() => switchTab(isRegister ? 'login' : 'register')}
                  sx={{
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    p: 0.5,
                    fontFamily: 'inherit',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: 'primary.main',
                    '&:hover': { textDecoration: 'underline' },
                  }}
                >
                  {isRegister ? 'Iniciar sessão' : 'Criar conta grátis'}
                </Box>
              </Stack>
            </Stack>
          </Box>
        </Box>
      </Box>

      {/* MOBILE ONLY: 3D Showcase directly under Auth Portal */}
      <Box
        sx={{
          display: { xs: 'block', lg: 'none' },
          px: 2,
          pb: 4,
          position: 'relative',
          zIndex: 2,
          overflow: 'hidden',
        }}
      >
        {render3DWorkspaceStage(true)}
      </Box>

      {/* LANDING SECTION 1: INTERACTIVE PRODUCT SHOWCASE */}
      <Box
        id="produto"
        component="section"
        className="giro-reveal"
        sx={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 1320,
          mx: 'auto',
          px: { xs: 2, sm: 4, lg: 6 },
          py: { xs: 4, md: 7 },
          scrollMarginTop: { xs: '72px', md: '80px' },
        }}
      >
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 2, sm: 3.5 },
            borderRadius: 4,
            bgcolor: alpha(theme.palette.background.paper, isDark ? 0.78 : 0.9),
            borderColor: alpha(primary, 0.22),
            backdropFilter: 'blur(20px)',
          }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, gap: 2, mb: 3 }}
          >
            <Box>
              <Typography
                variant="caption"
                className="font-mono"
                sx={{ fontWeight: 800, color: 'primary.main', letterSpacing: '0.07em', display: 'block', mb: 0.5 }}
              >
                WORKSPACES ADAPTÁVEIS
              </Typography>
              <Typography variant="h4" sx={{ fontSize: { xs: '1.35rem', md: '1.75rem' }, fontWeight: 800 }}>
                {activeShowcase.title}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
                {activeShowcase.subtitle}
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={0.5}
              sx={{
                p: 0.5,
                borderRadius: 2.5,
                bgcolor: alpha(theme.palette.background.default, isDark ? 0.7 : 0.85),
                border: `1px solid ${theme.palette.divider}`,
              }}
            >
              {(['scrum', 'kanban', 'itsm'] as ShowcaseMode[]).map((modeKey) => {
                const active = showcase === modeKey;
                return (
                  <Button
                    key={modeKey}
                    size="small"
                    onClick={() => setShowcase(modeKey)}
                    sx={{
                      px: 1.75,
                      py: 0.55,
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      borderRadius: 2,
                      textTransform: 'uppercase',
                      bgcolor: active ? 'primary.main' : 'transparent',
                      color: active ? theme.palette.primary.contrastText : 'text.secondary',
                      '&:hover': { bgcolor: active ? 'primary.main' : alpha(primary, 0.1) },
                    }}
                  >
                    {modeKey}
                  </Button>
                );
              })}
            </Stack>
          </Stack>

          <Box
            key={`prod-${showcase}`}
            className="giro-view-enter"
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: '1.35fr 0.65fr' },
              gap: 2,
              alignItems: 'stretch',
            }}
          >
            {/* Interactive Kanban Mock Columns */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5 }}>
              {activeShowcase.columns.map((col) => (
                <Paper
                  key={col.label}
                  variant="outlined"
                  className="giro-3d-card"
                  sx={{
                    p: 1.5,
                    borderRadius: 3,
                    bgcolor: alpha(theme.palette.background.default, isDark ? 0.65 : 0.92),
                    borderColor: alpha(primary, 0.18),
                  }}
                >
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: col.color }} />
                      <Typography sx={{ fontSize: '0.78rem', fontWeight: 800 }}>{col.label}</Typography>
                    </Stack>
                    <Chip
                      label={col.count}
                      size="small"
                      className="font-mono"
                      sx={{ height: 18, fontSize: '0.64rem', fontWeight: 700 }}
                    />
                  </Stack>
                  <Stack spacing={0.85}>
                    {col.items.map((item) => (
                      <Box
                        key={item.key}
                        sx={{
                          p: 1,
                          borderRadius: 2,
                          bgcolor: theme.palette.background.paper,
                          border: `1px solid ${theme.palette.divider}`,
                        }}
                      >
                        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.35 }}>
                          <Typography className="font-mono" sx={{ fontSize: '0.64rem', fontWeight: 700, color: 'text.secondary' }}>
                            {item.key}
                          </Typography>
                          <Typography className="font-mono" sx={{ fontSize: '0.62rem', fontWeight: 700, color: 'primary.main' }}>
                            {item.tag}
                          </Typography>
                        </Stack>
                        <Typography sx={{ fontSize: '0.76rem', fontWeight: 600 }}>{item.title}</Typography>
                      </Box>
                    ))}
                  </Stack>
                </Paper>
              ))}
            </Box>

            {/* Animated 2D Analytics Preview Side Card */}
            <Paper
              variant="outlined"
              className="giro-3d-card"
              sx={{
                p: 2,
                borderRadius: 3,
                bgcolor: alpha(theme.palette.background.default, isDark ? 0.72 : 0.95),
                borderColor: alpha(primary, 0.24),
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 1.5,
              }}
            >
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  {activeShowcase.metricLabel}
                </Typography>
                <Typography className="font-mono" sx={{ fontSize: '1.6rem', fontWeight: 800, color: 'primary.main' }}>
                  {activeShowcase.metricVal}
                </Typography>
              </Box>
              <svg viewBox="0 0 140 68" width="100%" height="90" aria-hidden="true">
                <defs>
                  <linearGradient id="auth-stage-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={primary} stopOpacity="0.32" />
                    <stop offset="100%" stopColor={primary} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <polygon
                  fill="url(#auth-stage-grad)"
                  points={`8,66 ${activeShowcase.curvePoints} 132,66`}
                />
                <polyline
                  className="giro-chart-line-draw"
                  fill="none"
                  stroke={primary}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={activeShowcase.curvePoints}
                />
              </svg>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <CheckCircleRounded sx={{ fontSize: 16, color: '#00C853' }} />
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  Sincronizado em tempo real via SSE
                </Typography>
              </Stack>
            </Paper>
          </Box>
        </Paper>
      </Box>

      {/* LANDING SECTION 2: 2D ANIMATED WORKFLOW PIPELINE */}
      <Box
        id="arquitetura"
        component="section"
        className="giro-reveal"
        sx={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 1320,
          mx: 'auto',
          px: { xs: 2, sm: 4, lg: 6 },
          py: { xs: 3, md: 6 },
          scrollMarginTop: { xs: '72px', md: '80px' },
        }}
      >
        <Box sx={{ textAlign: { xs: 'left', md: 'center' }, mb: 3.5 }}>
          <Typography
            variant="caption"
            className="font-mono"
            sx={{ fontWeight: 800, color: 'primary.main', letterSpacing: '0.07em', display: 'block', mb: 0.5 }}
          >
            ARQUITETURA DE ENTREGA 2D
          </Typography>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.35rem', md: '1.85rem' }, fontWeight: 800 }}>
            Do pedido inicial ao lançamento em produção
          </Typography>
        </Box>

        <Box sx={{ position: 'relative' }}>
          {/* Desktop 2D Animated SVG Flow Connector behind cards */}
          <Box
            aria-hidden="true"
            sx={{
              display: { xs: 'none', lg: 'block' },
              position: 'absolute',
              top: 44,
              left: '12%',
              right: '12%',
              height: 40,
              pointerEvents: 'none',
              zIndex: 0,
            }}
          >
            <svg width="100%" height="40" viewBox="0 0 900 40" preserveAspectRatio="none">
              <path
                d="M 20 20 C 160 4, 240 36, 320 20 C 420 4, 500 36, 600 20 C 700 4, 780 36, 880 20"
                fill="none"
                stroke={alpha(primary, 0.22)}
                strokeWidth="2.5"
              />
              <path
                className="giro-flow-stream"
                d="M 20 20 C 160 4, 240 36, 320 20 C 420 4, 500 36, 600 20 C 700 4, 780 36, 880 20"
                fill="none"
                stroke={primary}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </Box>

          <Box
            sx={{
              position: 'relative',
              zIndex: 1,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' },
              gap: 1.75,
            }}
          >
            {PIPELINE_STEPS.map((st) => (
              <Paper
                key={st.step}
                variant="outlined"
                className="giro-3d-card"
                sx={{
                  p: 2.25,
                  borderRadius: 3,
                  bgcolor: alpha(theme.palette.background.paper, isDark ? 0.88 : 0.96),
                  borderColor: alpha(primary, 0.22),
                }}
              >
                <Chip
                  label={st.step}
                  size="small"
                  className="font-mono"
                  sx={{
                    height: 22,
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    mb: 1.25,
                    background: gradient,
                    color: theme.palette.primary.contrastText,
                  }}
                />
                <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: '0.94rem', mb: 0.6 }}>
                  {st.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem', lineHeight: 1.55 }}>
                  {st.desc}
                </Typography>
              </Paper>
            ))}
          </Box>
        </Box>
      </Box>

      {/* LANDING SECTION 3: 3D BENTO GRID FEATURES */}
      <Box
        id="capacidades"
        component="section"
        className="giro-reveal"
        sx={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 1320,
          mx: 'auto',
          px: { xs: 2, sm: 4, lg: 6 },
          py: { xs: 3, md: 6 },
          scrollMarginTop: { xs: '72px', md: '80px' },
        }}
      >
        <Box sx={{ textAlign: { xs: 'left', md: 'center' }, mb: 3.5 }}>
          <Typography
            variant="caption"
            className="font-mono"
            sx={{ fontWeight: 800, color: 'primary.main', letterSpacing: '0.07em', display: 'block', mb: 0.5 }}
          >
            FUNCIONALIDADES CORE
          </Typography>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.35rem', md: '1.85rem' }, fontWeight: 800 }}>
            Construído para equipas exigentes de engenharia &amp; produto
          </Typography>
        </Box>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(3, 1fr)' },
            gap: 1.75,
          }}
        >
          {FEATURE_CARDS.map((card) => (
            <Paper
              key={card.title}
              variant="outlined"
              className="giro-3d-card"
              sx={{
                p: 2.35,
                borderRadius: 3,
                bgcolor: alpha(theme.palette.background.paper, isDark ? 0.84 : 0.94),
                borderColor: theme.palette.divider,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 1.5,
                '&:hover': {
                  borderColor: alpha(primary, 0.5),
                  boxShadow: isDark
                    ? `0 20px 44px -14px rgba(0,0,0,0.85), 0 0 0 1px ${alpha(primary, 0.2)}`
                    : `0 18px 40px -16px ${alpha(primary, 0.2)}`,
                },
              }}
            >
              <Box>
                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.4 }}>
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: 2,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: alpha(primary, 0.14),
                      color: 'primary.main',
                    }}
                  >
                    {card.icon}
                  </Box>
                  <Chip
                    label={card.tag}
                    size="small"
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.64rem', fontWeight: 700 }}
                  />
                </Stack>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: '0.94rem', mb: 0.65 }}>
                  {card.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.81rem', lineHeight: 1.55 }}>
                  {card.desc}
                </Typography>
              </Box>
            </Paper>
          ))}
        </Box>
      </Box>

      {/* LANDING SECTION 4: SECURITY TRUST & CTA FOOTER */}
      <Box
        id="seguranca"
        component="footer"
        className="giro-reveal"
        sx={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 1320,
          mx: 'auto',
          px: { xs: 2, sm: 4, lg: 6 },
          pt: { xs: 3, md: 5 },
          pb: { xs: 5, md: 7 },
          scrollMarginTop: { xs: '72px', md: '80px' },
        }}
      >
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 2.25, sm: 3.5 },
            borderRadius: 4,
            bgcolor: alpha(primary, isDark ? 0.08 : 0.05),
            borderColor: alpha(primary, 0.28),
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { xs: 'flex-start', md: 'center' },
            justifyContent: 'space-between',
            gap: 2.5,
          }}
        >
          <Box sx={{ maxWidth: 680 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
              <HistoryRounded color="primary" fontSize="small" />
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                Pronto para acelerar a entrega da equipa?
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, lineHeight: 1.55 }}>
              Autenticação reforçada com Scrypt, sessões HttpOnly com controlo de dispositivos, persistência SQLite WAL em disco e sincronização em tempo real sem dependências externas pesadas.
            </Typography>
            <Stack direction="row" spacing={0.85} sx={{ flexWrap: 'wrap' }} useFlexGap>
              {['Scrypt + Salt', 'Sessões Ativas', 'SQLite WAL', 'SSE Tempo Real', 'Auditoria Completa'].map((tag) => (
                <Chip
                  key={tag}
                  size="small"
                  label={tag}
                  sx={{
                    height: 22,
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    bgcolor: alpha(theme.palette.background.paper, 0.8),
                  }}
                />
              ))}
            </Stack>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ flexShrink: 0, width: { xs: '100%', md: 'auto' } }}>
            <Button
              variant="outlined"
              size="large"
              startIcon={<ArrowUpwardRounded />}
              onClick={() => scrollToAuth('login')}
              sx={{ minHeight: 44 }}
            >
              Iniciar Sessão
            </Button>
            <Button
              variant="contained"
              size="large"
              startIcon={<RocketLaunchRounded />}
              onClick={() => scrollToAuth('register')}
              sx={{ minHeight: 44 }}
            >
              Criar Espaço Grátis
            </Button>
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
}
