import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  ArrowForwardRounded,
  AutoAwesomeRounded,
  BoltRounded,
  CheckCircleRounded,
  DarkModeRounded,
  EmailRounded,
  HelpOutlineRounded,
  HistoryRounded,
  LightModeRounded,
  LockRounded,
  PersonRounded,
  SecurityRounded,
  ViewKanbanRounded,
  VisibilityOffRounded,
  VisibilityRounded,
  WorkOutlineRounded,
} from '@mui/icons-material';
import { api } from '../api';
import type { User } from '../types';
import { THEME_PALETTES } from '../theme';
import { GiroLogo } from './Icons';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
  themeMode?: 'dark' | 'light';
  onToggleTheme?: () => void;
}

type AuthMode = 'login' | 'register';
type ShowcaseMode = 'scrum' | 'kanban' | 'itsm';

function getPasswordStrength(pw: string): {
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
  if (score < 90) return { segments: 3, label: 'Forte', hex: '#007CFF' };
  return { segments: 4, label: 'Excelente', hex: '#00C853' };
}

const SHOWCASE_PRESETS: Record<
  ShowcaseMode,
  {
    badge: string;
    title: string;
    columns: Array<{ label: string; count: number; color: string; items: string[] }>;
  }
> = {
  scrum: {
    badge: 'SCRUM · CICLO ATIVO',
    title: 'Sprint 14 · Motor JQL & Core',
    columns: [
      { label: 'Por Fazer', count: 4, color: '#78909C', items: ['GIR-21 · Parser JQL', 'GIR-24 · Cache SQLite'] },
      { label: 'Em Curso', count: 3, color: '#007CFF', items: ['GIR-18 · Board Mobile', 'GIR-19 · Auth Scrypt'] },
      { label: 'Concluído', count: 7, color: '#00C853', items: ['GIR-12 · Tema Elétrico', 'GIR-15 · Auditoria'] },
    ],
  },
  kanban: {
    badge: 'KANBAN · FLUXO CONTÍNUO',
    title: 'Entrega Contínua · Limites WIP',
    columns: [
      { label: 'Triagem', count: 2, color: '#5BB2FF', items: ['GIR-31 · Novo pedido', 'GIR-32 · Triagem API'] },
      { label: 'Em Revisão', count: 2, color: '#00B8D9', items: ['GIR-27 · Aprovação QA', 'GIR-29 · Release v2.4'] },
      { label: 'Concluído', count: 9, color: '#00C853', items: ['GIR-20 · Rovo IA', 'GIR-22 · Cronograma'] },
    ],
  },
  itsm: {
    badge: 'ITSM · OPERAÇÕES',
    title: 'Gestão de Incidentes & SLA',
    columns: [
      { label: 'Incidentes', count: 1, color: '#FF3B5C', items: ['OPS-09 · Latência EU'] },
      { label: 'Alterações', count: 2, color: '#FF9100', items: ['OPS-11 · SSO SAML'] },
      { label: 'Resolvido', count: 6, color: '#00C853', items: ['OPS-04 · Runbook WAL'] },
    ],
  },
};

export function AuthScreen({
  onAuthenticated,
  themeMode,
  onToggleTheme,
}: AuthScreenProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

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

  const isRegister = tab === 'register';
  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const gradient = isDark ? THEME_PALETTES.azure.gradientDark : THEME_PALETTES.azure.gradientLight;
  const activeShowcase = SHOWCASE_PRESETS[showcase];

  function switchTab(next: AuthMode) {
    if (next === tab) return;
    setTab(next);
    setError('');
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro de autenticação';
      setError(msg || 'Erro de autenticação');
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

  const stageAnimClass = isRegister ? 'giro-auth-stage-register' : 'giro-auth-stage-login';

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        width: '100%',
        position: 'relative',
        overflowX: 'hidden',
        overflowY: 'auto',
        bgcolor: 'background.default',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Architectural Grid + Radial Electric Blue Ambient Backdrop */}
      <Box
        aria-hidden="true"
        sx={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          backgroundImage: `
            linear-gradient(to right, ${alpha('#007CFF', isDark ? 0.065 : 0.055)} 1px, transparent 1px),
            linear-gradient(to bottom, ${alpha('#007CFF', isDark ? 0.065 : 0.055)} 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, #000 35%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, #000 35%, transparent 100%)',
        }}
      />

      <Box
        aria-hidden="true"
        className="giro-float-1"
        sx={{
          position: 'fixed',
          top: '-14%',
          left: '-10%',
          width: { xs: 320, md: 520 },
          height: { xs: 320, md: 520 },
          borderRadius: '50%',
          background: `radial-gradient(circle, ${alpha('#007CFF', isDark ? 0.34 : 0.18)} 0%, transparent 70%)`,
          filter: 'blur(36px)',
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
          width: { xs: 340, md: 560 },
          height: { xs: 340, md: 560 },
          borderRadius: '50%',
          background: `radial-gradient(circle, ${alpha('#0052CC', isDark ? 0.34 : 0.16)} 0%, transparent 70%)`,
          filter: 'blur(40px)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Utility Bar (Mobile + Desktop) */}
      <Box
        component="header"
        sx={{
          position: 'relative',
          zIndex: 2,
          px: { xs: 2, sm: 4, lg: 6 },
          py: { xs: 1.75, sm: 2.25 },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          maxWidth: 1320,
          width: '100%',
          mx: 'auto',
        }}
      >
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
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
                  bgcolor: alpha('#007CFF', 0.14),
                  color: 'primary.main',
                }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', display: 'block' }}>
              Plataforma de Gestão Ágil &amp; ITSM
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Chip
            size="small"
            icon={<SecurityRounded sx={{ fontSize: '14px !important' }} />}
            label="Acesso Seguro"
            variant="outlined"
            sx={{
              display: { xs: 'none', sm: 'inline-flex' },
              height: 28,
              fontSize: '0.72rem',
              fontWeight: 600,
              borderColor: alpha('#007CFF', 0.28),
              color: 'primary.main',
            }}
          />
          {onToggleTheme && (
            <Tooltip title={themeMode === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}>
              <IconButton
                onClick={onToggleTheme}
                aria-label="Alternar tema"
                sx={{
                  width: 38,
                  height: 38,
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
        </Stack>
      </Box>

      {/* Main Split Stage */}
      <Box
        component="main"
        sx={{
          position: 'relative',
          zIndex: 2,
          flex: 1,
          width: '100%',
          maxWidth: 1320,
          mx: 'auto',
          px: { xs: 2, sm: 4, lg: 6 },
          pb: { xs: 4, sm: 5 },
          pt: { xs: 0.5, md: 2 },
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1.12fr 0.88fr' },
          gap: { xs: 3, lg: 6 },
          alignItems: 'center',
        }}
      >
        {/* LEFT: Editorial & Interactive Product Preview (Desktop lg+) */}
        <Box
          sx={{
            display: { xs: 'none', lg: 'flex' },
            flexDirection: 'column',
            gap: 3,
            pr: 2,
          }}
        >
          <Box key={`hero-${tab}`} className={stageAnimClass}>
            <Chip
              size="small"
              icon={<BoltRounded sx={{ fontSize: '15px !important' }} />}
              label={isRegister ? 'NOVO ESPAÇO EM SEGUNDOS' : 'VELOCIDADE & CONTROLO ÁGIL'}
              sx={{
                mb: 2,
                height: 26,
                fontSize: '0.68rem',
                fontWeight: 800,
                letterSpacing: '0.07em',
                bgcolor: alpha('#007CFF', 0.14),
                color: 'primary.main',
                border: `1px solid ${alpha('#007CFF', 0.28)}`,
              }}
            />
            <Typography
              variant="h3"
              sx={{
                fontWeight: 800,
                fontSize: 'clamp(2.15rem, 3.3vw, 2.95rem)',
                lineHeight: 1.08,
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
              sx={{ maxWidth: 520, lineHeight: 1.6, fontSize: '0.98rem' }}
            >
              {isRegister
                ? 'Cada conta arranca limpa e pronta para estruturar equipas, sprints, limites WIP, consultas JQL e automações em tempo real.'
                : 'Quadros Kanban, cronogramas, sprints, pesquisa JQL, assistente Rovo IA e histórico completo num ambiente ultrarrápido.'}
            </Typography>
          </Box>

          {/* Interactive Live Mini-Workspace Card */}
          <Box
            sx={{
              position: 'relative',
              borderRadius: 4,
              p: 2.5,
              bgcolor: alpha(theme.palette.background.paper, isDark ? 0.85 : 0.92),
              border: `1px solid ${theme.palette.divider}`,
              backdropFilter: 'blur(20px)',
              boxShadow: isDark
                ? '0 24px 64px -16px rgba(0, 0, 0, 0.8)'
                : `0 20px 50px -20px ${alpha('#007CFF', 0.18)}`,
              overflow: 'hidden',
            }}
          >
            {/* Subtle corner orbital accent */}
            <Box
              aria-hidden="true"
              className="giro-orbital-spin"
              sx={{
                position: 'absolute',
                top: -70,
                right: -70,
                width: 180,
                height: 180,
                borderRadius: '50%',
                border: `1px dashed ${alpha('#007CFF', 0.25)}`,
                pointerEvents: 'none',
              }}
            />

            <Stack
              direction="row"
              sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 2, gap: 1 }}
            >
              <Box>
                <Typography
                  variant="caption"
                  className="font-mono"
                  sx={{ fontWeight: 700, color: 'primary.main', letterSpacing: '0.05em', display: 'block' }}
                >
                  {activeShowcase.badge}
                </Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.9rem' }}>
                  {activeShowcase.title}
                </Typography>
              </Box>

              {/* Interactive mode switcher */}
              <Stack
                direction="row"
                spacing={0.5}
                sx={{
                  p: 0.4,
                  borderRadius: 2,
                  bgcolor: alpha(theme.palette.background.default, isDark ? 0.6 : 0.7),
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
                        minWidth: 0,
                        px: 1.25,
                        py: 0.35,
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        borderRadius: 1.5,
                        textTransform: 'uppercase',
                        bgcolor: active ? 'primary.main' : 'transparent',
                        color: active ? '#FFFFFF' : 'text.secondary',
                        '&:hover': {
                          bgcolor: active ? 'primary.main' : alpha('#007CFF', 0.1),
                        },
                      }}
                    >
                      {modeKey}
                    </Button>
                  );
                })}
              </Stack>
            </Stack>

            <Box
              key={showcase}
              className="giro-view-enter"
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 1.25,
              }}
            >
              {activeShowcase.columns.map((col) => (
                <Box
                  key={col.label}
                  sx={{
                    p: 1.25,
                    borderRadius: 2.5,
                    bgcolor: alpha(theme.palette.background.default, isDark ? 0.58 : 0.85),
                    border: `1px solid ${alpha(col.color, 0.24)}`,
                  }}
                >
                  <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Stack direction="row" spacing={0.6} sx={{ alignItems: 'center' }}>
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: col.color }} />
                      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700 }}>
                        {col.label}
                      </Typography>
                    </Stack>
                    <Typography
                      className="font-mono"
                      sx={{ fontSize: '0.66rem', fontWeight: 700, color: 'text.secondary' }}
                    >
                      {col.count}
                    </Typography>
                  </Stack>
                  <Stack spacing={0.75}>
                    {col.items.map((item) => (
                      <Box
                        key={item}
                        sx={{
                          px: 1,
                          py: 0.7,
                          borderRadius: 1.5,
                          bgcolor: alpha(theme.palette.background.paper, isDark ? 0.9 : 1),
                          border: `1px solid ${theme.palette.divider}`,
                        }}
                      >
                        <Typography sx={{ fontSize: '0.69rem', fontWeight: 600 }} noWrap>
                          {item}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              ))}
            </Box>
          </Box>

          {/* 3 Clean Engineering Pillars */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}>
            {[
              { icon: <ViewKanbanRounded sx={{ fontSize: 17 }} />, title: '9 Vistas Nativas', desc: 'Quadro, Lista, Gantt & mais' },
              { icon: <AutoAwesomeRounded sx={{ fontSize: 17 }} />, title: 'Motor JQL & Rovo', desc: 'Pesquisa natural instantânea' },
              { icon: <HistoryRounded sx={{ fontSize: 17 }} />, title: 'Auditoria & RBAC', desc: 'Registo total em SQLite WAL' },
            ].map((feat) => (
              <Box
                key={feat.title}
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  bgcolor: alpha(theme.palette.background.paper, 0.55),
                  border: `1px solid ${theme.palette.divider}`,
                }}
              >
                <Box sx={{ color: 'primary.main', mb: 0.6 }}>{feat.icon}</Box>
                <Typography sx={{ fontSize: '0.79rem', fontWeight: 700 }}>{feat.title}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                  {feat.desc}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>

        {/* RIGHT: Elevated Auth Panel with Choreographed Login <-> Register Morph */}
        <Box
          className="giro-auth-panel-enter"
          sx={{
            width: '100%',
            maxWidth: { xs: '100%', sm: 460 },
            mx: 'auto',
            borderRadius: 4,
            overflow: 'hidden',
            position: 'relative',
            bgcolor: alpha(theme.palette.background.paper, isDark ? 0.9 : 0.96),
            border: `1px solid ${isDark ? alpha('#007CFF', 0.24) : alpha('#007CFF', 0.18)}`,
            backdropFilter: 'blur(24px)',
            boxShadow: isDark
              ? `0 28px 80px -16px rgba(0, 0, 0, 0.9), 0 0 0 1px ${alpha('#007CFF', 0.1)}`
              : `0 24px 64px -20px ${alpha('#007CFF', 0.22)}`,
          }}
        >
          {/* Top Electric-Blue Kinetic Beam */}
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

          <Box sx={{ p: { xs: 2.5, sm: 4 } }}>
            <Stack spacing={2.5}>
              {/* Sliding Segmented Pill Switcher (GPU translateX) */}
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
                {/* Sliding Indicator */}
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
                    boxShadow: `0 6px 18px -4px ${alpha('#007CFF', 0.55)}`,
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
                        color: selected ? '#FFFFFF' : 'text.secondary',
                        transition: 'color 180ms ease, transform 140ms var(--giro-ease-out)',
                        '&:active': {
                          transform: 'scale(0.97)',
                        },
                        '&:focus-visible': {
                          outline: `2px solid ${theme.palette.primary.main}`,
                          outlineOffset: 2,
                        },
                      }}
                    >
                      {mode === 'login' ? 'Iniciar Sessão' : 'Criar Conta'}
                    </Box>
                  );
                })}
              </Box>

              {/* Dynamic Directional Morphing Heading */}
              <Box key={`heading-${tab}`} className={stageAnimClass}>
                <Typography
                  variant="h5"
                  sx={{ fontWeight: 800, fontSize: { xs: '1.3rem', sm: '1.45rem' }, mb: 0.4 }}
                >
                  {isRegister ? 'Criar conta no Giro' : 'Bem-vindo de volta'}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
                  {isRegister
                    ? 'Espaço limpo, seguro e pronto para a sua equipa em menos de 1 minuto.'
                    : 'Aceda aos seus quadros Kanban, sprints e operações em tempo real.'}
                </Typography>
              </Box>

              {error && (
                <Alert
                  severity="error"
                  variant="filled"
                  className="giro-card-enter"
                  sx={{ borderRadius: 2.5, fontWeight: 600 }}
                >
                  {error}
                </Alert>
              )}

              {/* Auth Form */}
              <Box
                component="form"
                onSubmit={handleSubmit}
                sx={{
                  '& .MuiInputLabel-root': {
                    fontWeight: 600,
                  },
                  '& input::placeholder': {
                    opacity: 0.45,
                    fontWeight: 400,
                  },
                }}
              >
                <Stack spacing={1.75}>
                  {/* Smooth Height-Morphing Register Extra Fields */}
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateRows: isRegister ? '1fr' : '0fr',
                      opacity: isRegister ? 1 : 0,
                      transition:
                        'grid-template-rows 240ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms ease',
                      pointerEvents: isRegister ? 'auto' : 'none',
                    }}
                  >
                    <Box sx={{ overflow: 'hidden', minHeight: 0 }}>
                      {isRegister && (
                        <Stack spacing={1.75} sx={{ pt: 1.25, pb: 0.25 }}>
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
                                {showPw ? (
                                  <VisibilityOffRounded fontSize="small" />
                                ) : (
                                  <VisibilityRounded fontSize="small" />
                                )}
                              </IconButton>
                            </InputAdornment>
                          ),
                        },
                      }}
                    />

                    {/* Forgot Password honest inline guidance (Login only) */}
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
                          <Alert
                            severity="info"
                            variant="outlined"
                            sx={{ mt: 0.85, py: 0.5, fontSize: '0.74rem', borderRadius: 2 }}
                          >
                            Em instâncias Giro self-hosted, contacta o Administrador do teu espaço para repor o acesso ou altera a tua palavra-passe após entrar em <strong>Definições → Conta &amp; Segurança</strong>.
                          </Alert>
                        )}
                      </Box>
                    )}

                    {/* 4-Segment Password Strength Meter */}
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
                        <Typography
                          variant="caption"
                          sx={{
                            mt: 0.6,
                            display: 'block',
                            fontWeight: 600,
                            color: strength.hex,
                          }}
                        >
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
                    endIcon={
                      loading ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <ArrowForwardRounded sx={{ fontSize: 18 }} />
                      )
                    }
                    sx={{
                      mt: 0.5,
                      minHeight: 46,
                      fontSize: '0.9rem',
                      fontWeight: 700,
                      borderRadius: 2.5,
                      '& .MuiButton-endIcon': {
                        transition: 'transform 160ms var(--giro-ease-out)',
                      },
                      '@media (hover: hover) and (pointer: fine)': {
                        '&:hover .MuiButton-endIcon': {
                          transform: 'translateX(3px)',
                        },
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

              {/* Demo Quick-Fill Card (Smooth Show/Hide) */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateRows: !isRegister ? '1fr' : '0fr',
                  opacity: !isRegister ? 1 : 0,
                  transition:
                    'grid-template-rows 220ms cubic-bezier(0.23, 1, 0.32, 1), opacity 160ms ease',
                  pointerEvents: !isRegister ? 'auto' : 'none',
                }}
              >
                <Box sx={{ overflow: 'hidden', minHeight: 0 }}>
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: 2.5,
                      bgcolor: demoFlash
                        ? alpha('#00C853', 0.14)
                        : alpha('#007CFF', isDark ? 0.09 : 0.06),
                      border: `1px dashed ${
                        demoFlash ? alpha('#00C853', 0.55) : alpha('#007CFF', 0.32)
                      }`,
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
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={fillDemo}
                      sx={{ flexShrink: 0, minHeight: 34, px: 1.5, fontWeight: 700 }}
                    >
                      Preencher
                    </Button>
                  </Box>
                </Box>
              </Box>

              {/* Cross-switch footer helper */}
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ justifyContent: 'center', alignItems: 'center', pt: 0.5 }}
              >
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

        {/* Compact Mobile Highlights Strip (xs..md only) */}
        <Box
          sx={{
            display: { xs: 'grid', lg: 'none' },
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
            gap: 1.25,
            maxWidth: { xs: '100%', sm: 560 },
            width: '100%',
            mx: 'auto',
          }}
        >
          {[
            { icon: <ViewKanbanRounded sx={{ fontSize: 16 }} />, title: '9 Vistas Ágeis', desc: 'Kanban, Lista, Gantt & Sprints' },
            { icon: <AutoAwesomeRounded sx={{ fontSize: 16 }} />, title: 'JQL & Rovo IA', desc: 'Consultas naturais num toque' },
            { icon: <SecurityRounded sx={{ fontSize: 16 }} />, title: 'Scrypt + SQLite', desc: 'Sessões seguras & Auditoria' },
          ].map((item) => (
            <Box
              key={item.title}
              sx={{
                p: 1.25,
                borderRadius: 2.5,
                bgcolor: alpha(theme.palette.background.paper, 0.72),
                border: `1px solid ${theme.palette.divider}`,
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
              }}
            >
              <Box
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: 2,
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: alpha('#007CFF', 0.12),
                  color: 'primary.main',
                  flexShrink: 0,
                }}
              >
                {item.icon}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: '0.78rem', fontWeight: 700 }} noWrap>
                  {item.title}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.69rem' }}>
                  {item.desc}
                </Typography>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
