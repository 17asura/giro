import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Fade,
  Grow,
  IconButton,
  InputAdornment,
  LinearProgress,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  BoltRounded,
  EmailRounded,
  LockRounded,
  PersonRounded,
  SecurityRounded,
  VisibilityOffRounded,
  VisibilityRounded,
  WorkOutlineRounded,
} from '@mui/icons-material';
import { api } from '../api';
import type { User } from '../types';
import { THEME_PALETTES } from '../theme';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
}

function getPasswordStrength(pw: string): { score: number; label: string; color: 'error' | 'warning' | 'info' | 'success' } {
  let score = 0;
  if (pw.length >= 8) score += 35;
  if (/[A-Z]/.test(pw)) score += 20;
  if (/[0-9]/.test(pw)) score += 20;
  if (/[^A-Za-z0-9]/.test(pw)) score += 25;
  if (score < 40) return { score: Math.max(15, score), label: 'Fraca (mín. 8 caracteres)', color: 'error' };
  if (score < 70) return { score, label: 'Razoável', color: 'warning' };
  if (score < 90) return { score, label: 'Forte', color: 'info' };
  return { score: 100, label: 'Excelente', color: 'success' };
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const theme = useTheme();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const gradient = THEME_PALETTES.azure.gradientDark;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        tab === 'login'
          ? await api.login({ email, password })
          : await api.register({ name, email, password, role });
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err?.message || 'Erro de autenticação');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo() {
    setTab('login');
    setEmail('ines@giro.app');
    setPassword('Giro2026!');
    setError('');
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
        position: 'relative',
        overflow: 'hidden',
        bgcolor: 'background.default',
      }}
    >
      <Box
        className="giro-float-1"
        sx={{
          position: 'absolute',
          top: '-12%',
          left: '-8%',
          width: 460,
          height: 460,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(0,124,255,0.42) 0%, rgba(0,124,255,0) 70%)',
          filter: 'blur(30px)',
          pointerEvents: 'none',
        }}
      />
      <Box
        className="giro-float-2"
        sx={{
          position: 'absolute',
          bottom: '-14%',
          right: '-8%',
          width: 520,
          height: 520,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(0,82,204,0.36) 0%, rgba(0,124,255,0) 70%)',
          filter: 'blur(36px)',
          pointerEvents: 'none',
        }}
      />

      <Grow in timeout={420}>
        <Card
          elevation={12}
          sx={{
            width: '100%',
            maxWidth: 440,
            position: 'relative',
            zIndex: 1,
            borderRadius: 4,
            border: `1px solid ${alpha(theme.palette.common.white, 0.12)}`,
            backdropFilter: 'blur(20px)',
            bgcolor: alpha(theme.palette.background.paper, 0.9),
          }}
        >
          <Box sx={{ height: 5, background: gradient }} />

          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Stack spacing={2.5}>
              <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: 2.5,
                      background: gradient,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      boxShadow: '0 8px 20px rgba(101,31,255,0.4)',
                    }}
                  >
                    <BoltRounded />
                  </Box>
                  <Box>
                    <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.1 }}>
                      Giro
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Velocidade, Controlo &amp; Fluxos Ágeis
                    </Typography>
                  </Box>
                </Stack>
                <Chip
                  size="small"
                  icon={<SecurityRounded sx={{ fontSize: 14 }} />}
                  label="Scrypt + HttpOnly"
                  color="primary"
                  variant="outlined"
                />
              </Stack>

              <Tabs
                value={tab}
                onChange={(_, v) => {
                  setTab(v);
                  setError('');
                }}
                variant="fullWidth"
                sx={{
                  bgcolor: alpha(theme.palette.action.hover, 0.5),
                  borderRadius: 2.5,
                  p: 0.5,
                  minHeight: 40,
                  '& .MuiTabs-indicator': {
                    height: '100%',
                    borderRadius: 2,
                    bgcolor: 'background.paper',
                    zIndex: 0,
                    boxShadow: 2,
                  },
                  '& .MuiTab-root': {
                    minHeight: 36,
                    zIndex: 1,
                    fontWeight: 600,
                    fontSize: 13,
                    color: 'text.secondary',
                    '&.Mui-selected': {
                      color: theme.palette.mode === 'dark' ? '#ffffff' : 'primary.main',
                    },
                  },
                }}
              >
                <Tab value="login" label="Iniciar Sessão" />
                <Tab value="register" label="Criar Conta" />
              </Tabs>

              {error && (
                <Fade in>
                  <Alert severity="error" variant="filled" sx={{ borderRadius: 2.5 }}>
                    {error}
                  </Alert>
                </Fade>
              )}

              <Box component="form" onSubmit={handleSubmit}>
                <Stack spacing={2}>
                  {tab === 'register' && (
                    <Fade in>
                      <Stack spacing={2}>
                        <TextField
                          required
                          fullWidth
                          size="small"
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
                          size="small"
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
                    </Fade>
                  )}

                  <TextField
                    required
                    fullWidth
                    size="small"
                    type="email"
                    label="Email"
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
                      size="small"
                      type={showPw ? 'text' : 'password'}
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
                              <IconButton size="small" onClick={() => setShowPw((v) => !v)} edge="end">
                                {showPw ? <VisibilityOffRounded fontSize="small" /> : <VisibilityRounded fontSize="small" />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        },
                      }}
                    />

                    {tab === 'register' && password.length > 0 && (
                      <Box sx={{ mt: 1 }}>
                        <LinearProgress
                          variant="determinate"
                          value={strength.score}
                          color={strength.color}
                          sx={{ height: 5, borderRadius: 4 }}
                        />
                        <Typography variant="caption" color={`${strength.color}.main`} sx={{ mt: 0.5, display: 'block' }}>
                          Força da palavra-passe: {strength.label}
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
                    sx={{ py: 1.2, fontSize: 14 }}
                  >
                    {loading
                      ? 'A validar...'
                      : tab === 'login'
                      ? 'Entrar no Giro'
                      : 'Criar Conta Segura'}
                  </Button>
                </Stack>
              </Box>

              {tab === 'login' && (
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: 2.5,
                    bgcolor: alpha(theme.palette.primary.main, 0.08),
                    border: `1px dashed ${alpha(theme.palette.primary.main, 0.3)}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                  }}
                >
                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 600, display: 'block' }}>
                      Conta de demonstração pronta
                    </Typography>
                    <Typography variant="caption" color="text.secondary" className="font-mono">
                      ines@giro.app · Giro2026!
                    </Typography>
                  </Box>
                  <Button size="small" variant="outlined" onClick={fillDemo}>
                    Preencher
                  </Button>
                </Box>
              )}
            </Stack>
          </CardContent>
        </Card>
      </Grow>
    </Box>
  );
}
