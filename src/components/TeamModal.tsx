import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
  Zoom,
  alpha,
} from '@mui/material';
import {
  CheckRounded,
  CloseRounded,
  ContentCopyRounded,
  DeleteOutlineRounded,
  GroupAddRounded,
  MailOutlineRounded,
  PersonRemoveRounded,
  SendRounded,
  ShieldRounded,
} from '@mui/icons-material';
import type {
  Project,
  ProjectInvitation,
  ProjectMember,
  ProjectRole,
  User,
} from '../types';
import { ROLE_META } from '../types';
import { GradientIcon, UserAvatar } from './Icons';

interface TeamModalProps {
  open: boolean;
  onClose: () => void;
  project: Project | null;
  members: ProjectMember[];
  sentInvitations: ProjectInvitation[];
  currentUser: User;
  onInvite: (
    projectId: string,
    data: { email: string; role: Exclude<ProjectRole, 'owner'>; canInvite: boolean }
  ) => Promise<void>;
  onUpdateMember: (
    projectId: string,
    memberId: string,
    patch: { role?: Exclude<ProjectRole, 'owner'>; canInvite?: boolean }
  ) => Promise<void>;
  onRemoveMember: (projectId: string, memberId: string) => Promise<void>;
  onRevokeInvitation: (invId: string) => Promise<void>;
}

export function TeamModal({
  open,
  onClose,
  project,
  members,
  sentInvitations,
  currentUser,
  onInvite,
  onUpdateMember,
  onRemoveMember,
  onRevokeInvitation,
}: TeamModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Exclude<ProjectRole, 'owner'>>('editor');
  const [canInvite, setCanInvite] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open || !project) return null;

  const projectMembers = members.filter((m) => m.projectId === project.id);
  const myMembership = projectMembers.find((m) => m.userId === currentUser.id);
  const isOwnerOrAdmin = myMembership?.role === 'owner' || myMembership?.role === 'admin';
  const iCanInvite = isOwnerOrAdmin || Boolean(myMembership?.canInvite);
  const projectInvites = sentInvitations.filter((i) => i.projectId === project.id);

  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onInvite(project!.id, { email, role, canInvite });
      setEmail('');
      setCanInvite(false);
    } catch (err: any) {
      setError(err?.message || 'Erro ao enviar convite');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} slots={{ transition: Zoom }} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1.5 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          <GradientIcon>
            <GroupAddRounded />
          </GradientIcon>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.15 }}>
              Equipa &amp; Permissões · {project.key}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              O teu papel: {myMembership ? ROLE_META[myMembership.role].label : 'Membro'}
              {myMembership?.canInvite ? ' · Pode convidar' : ''}
            </Typography>
          </Box>
        </Stack>
        <IconButton size="small" onClick={onClose}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={3}>
          {iCanInvite ? (
            <Paper
              component="form"
              onSubmit={handleSendInvite}
              variant="outlined"
              sx={{ p: 2, borderRadius: 3, bgcolor: alpha('#007CFF', 0.05) }}
            >
              <Typography variant="caption" color="primary" sx={{ fontWeight: 700, display: 'block', mb: 1.5 }}>
                Convidar utilizador para {project.name}
              </Typography>
              {error && (
                <Alert severity="error" sx={{ mb: 1.5 }}>
                  {error}
                </Alert>
              )}
              <Stack spacing={1.5}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                  <TextField
                    required
                    fullWidth
                    size="small"
                    type="email"
                    label="Email do colega"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="colega@empresa.com"
                  />
                  <FormControl size="small" sx={{ minWidth: 155 }}>
                    <InputLabel>Permissão</InputLabel>
                    <Select
                      label="Permissão"
                      value={role}
                      onChange={(e) => setRole(e.target.value as Exclude<ProjectRole, 'owner'>)}
                    >
                      {isOwnerOrAdmin && <MenuItem value="admin">Administrador</MenuItem>}
                      <MenuItem value="editor">Editor</MenuItem>
                      <MenuItem value="viewer">Observador</MenuItem>
                    </Select>
                  </FormControl>
                </Stack>

                <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={role === 'admin' ? true : canInvite}
                        disabled={role === 'admin'}
                        onChange={(e) => setCanInvite(e.target.checked)}
                      />
                    }
                    label={<Typography variant="caption">Permitir também enviar convites</Typography>}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    size="small"
                    disabled={submitting}
                    endIcon={<SendRounded />}
                  >
                    Enviar Convite
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          ) : (
            <Alert severity="info" icon={<ShieldRounded fontSize="small" />}>
              Não tens permissão de convite neste projeto. Pede a um Administrador ou Proprietário.
            </Alert>
          )}

          {/* Active Members */}
          <Box>
            <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
              Membros do Projeto ({projectMembers.length})
            </Typography>
            <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden', mt: 0.75 }}>
              {projectMembers.map((m) => (
                <Box
                  key={m.id}
                  sx={{
                    px: { xs: 1.5, sm: 2 },
                    py: 1.25,
                    display: 'flex',
                    flexWrap: { xs: 'wrap', sm: 'nowrap' },
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.25,
                    borderBottom: 1,
                    borderColor: 'divider',
                    '&:last-child': { borderBottom: 0 },
                  }}
                >
                  <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <UserAvatar
                      user={{
                        id: m.userId,
                        name: m.name,
                        email: m.email,
                        role: m.userRole,
                        roleTitle: m.userRole,
                        initials: m.initials,
                        avatarColor: m.avatarColor,
                        color: m.avatarColor,
                      }}
                      size={30}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 700, fontSize: 13 }}>
                        {m.name} {m.userId === currentUser.id ? '(Tu)' : ''}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                        {m.email}
                      </Typography>
                    </Box>
                  </Stack>

                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
                    {m.role === 'owner' ? (
                      <Chip size="small" label="Proprietário" color="primary" />
                    ) : isOwnerOrAdmin ? (
                      <>
                        <FormControl size="small">
                          <Select
                            value={m.role}
                            onChange={(e) =>
                              onUpdateMember(project.id, m.id, {
                                role: e.target.value as Exclude<ProjectRole, 'owner'>,
                              })
                            }
                            sx={{ height: 28, fontSize: 11.5 }}
                          >
                            <MenuItem value="admin">Administrador</MenuItem>
                            <MenuItem value="editor">Editor</MenuItem>
                            <MenuItem value="viewer">Observador</MenuItem>
                          </Select>
                        </FormControl>

                        <Tooltip title="Pode convidar outros">
                          <Switch
                            size="small"
                            checked={m.role === 'admin' ? true : m.canInvite}
                            disabled={m.role === 'admin'}
                            onChange={(e) =>
                              onUpdateMember(project.id, m.id, { canInvite: e.target.checked })
                            }
                          />
                        </Tooltip>

                        <Tooltip title="Remover do projeto">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => onRemoveMember(project.id, m.id)}
                          >
                            <PersonRemoveRounded fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </>
                    ) : (
                      <Chip
                        size="small"
                        label={`${ROLE_META[m.role].label}${m.canInvite ? ' · Convida' : ''}`}
                        variant="outlined"
                      />
                    )}
                  </Stack>
                </Box>
              ))}
            </Paper>
          </Box>

          {/* Pending Sent Invitations */}
          {projectInvites.length > 0 && (
            <Box>
              <Divider sx={{ mb: 2 }} />
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                Convites Pendentes ({projectInvites.length})
              </Typography>
              <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden', mt: 0.75 }}>
                {projectInvites.map((inv) => (
                  <Box
                    key={inv.id}
                    sx={{
                      px: 2,
                      py: 1.1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      borderBottom: 1,
                      borderColor: 'divider',
                      '&:last-child': { borderBottom: 0 },
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: 12.5 }}>
                        {inv.inviteeEmail}
                      </Typography>
                      <Typography variant="caption" className="font-mono" color="primary">
                        {inv.token} · {ROLE_META[inv.role].label}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="Copiar código do convite">
                        <IconButton
                          size="small"
                          onClick={() => {
                            navigator.clipboard?.writeText(inv.token);
                            setCopiedId(inv.id);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                        >
                          {copiedId === inv.id ? (
                            <CheckRounded fontSize="small" color="success" />
                          ) : (
                            <ContentCopyRounded sx={{ fontSize: 16 }} />
                          )}
                        </IconButton>
                      </Tooltip>
                      {iCanInvite && (
                        <Tooltip title="Revogar convite">
                          <IconButton size="small" color="error" onClick={() => onRevokeInvitation(inv.id)}>
                            <DeleteOutlineRounded fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  </Box>
                ))}
              </Paper>
            </Box>
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

interface InvitationsInboxModalProps {
  open: boolean;
  onClose: () => void;
  pendingInvitations: ProjectInvitation[];
  onAccept: (id: string) => Promise<void>;
  onDecline: (id: string) => Promise<void>;
  onAcceptToken: (token: string) => Promise<void>;
}

export function InvitationsInboxModal({
  open,
  onClose,
  pendingInvitations,
  onAccept,
  onDecline,
  onAcceptToken,
}: InvitationsInboxModalProps) {
  const [token, setToken] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  async function submitToken(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await onAcceptToken(token);
      setToken('');
    } catch (err: any) {
      setError(err?.message || 'Código inválido');
    }
  }

  return (
    <Dialog open={open} onClose={onClose} slots={{ transition: Zoom }} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <GradientIcon>
            <MailOutlineRounded />
          </GradientIcon>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Convites de Projetos
          </Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2.5}>
          <Box component="form" onSubmit={submitToken}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>
              Entrar com código de convite
            </Typography>
            {error && (
              <Alert severity="error" sx={{ mb: 1 }}>
                {error}
              </Alert>
            )}
            <Stack direction="row" spacing={1}>
              <TextField
                fullWidth
                size="small"
                value={token}
                onChange={(e) => setToken(e.target.value.toUpperCase())}
                placeholder="GIRO-XXXXXXXXXXXX"
                slotProps={{ htmlInput: { className: 'font-mono' } }}
              />
              <Button type="submit" variant="contained" disabled={!token.trim()}>
                Entrar
              </Button>
            </Stack>
          </Box>

          <Divider />

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>
              Convites recebidos ({pendingInvitations.length})
            </Typography>
            {pendingInvitations.length === 0 ? (
              <Typography variant="caption" color="text.disabled">
                Não tens convites pendentes neste momento.
              </Typography>
            ) : (
              <Stack spacing={1}>
                {pendingInvitations.map((inv) => (
                  <Paper key={inv.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {inv.projectKey} · {inv.projectName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                      Por {inv.inviterName} · Papel: {ROLE_META[inv.role].label}
                    </Typography>
                    <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                      <Button size="small" color="inherit" onClick={() => onDecline(inv.id)}>
                        Recusar
                      </Button>
                      <Button size="small" variant="contained" onClick={() => onAccept(inv.id)}>
                        Aceitar
                      </Button>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            )}
          </Box>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
