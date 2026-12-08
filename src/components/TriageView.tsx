import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  FormControl,
  InputLabel,
  List,
  ListItemButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  ArrowBackRounded,
  ArrowForwardRounded,
  CancelOutlined,
  CheckCircleOutlineRounded,
  InboxRounded,
  LayersRounded,
  PlayArrowRounded,
} from '@mui/icons-material';
import { useMediaQuery } from '@mui/material';
import type { Issue, IssuePriority, Sprint, User } from '../types';
import { PRIORITY_META, PRIORITY_ORDER } from '../types';
import { PriorityIcon, TypeIcon, UserAvatar, formatRelativePt } from './Icons';

interface TriageViewProps {
  triageIssues: Issue[];
  users: User[];
  sprints: Sprint[];
  onUpdateIssue: (id: string, patch: Partial<Issue>) => void;
  onOpenDrawer: (issue: Issue) => void;
}

export function TriageView({
  triageIssues,
  users,
  sprints,
  onUpdateIssue,
  onOpenDrawer,
}: TriageViewProps) {
  const theme = useTheme();
  const isSmall = useMediaQuery(theme.breakpoints.down('md'));
  const [selectedId, setSelectedId] = useState<string | null>(triageIssues[0]?.id || null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  useEffect(() => {
    if (triageIssues.length === 0) {
      setSelectedId(null);
      setMobileShowDetail(false);
      return;
    }
    if (!selectedId || !triageIssues.some((i) => i.id === selectedId)) {
      setSelectedId(triageIssues[0].id);
    }
  }, [triageIssues, selectedId]);

  const activeIssue = triageIssues.find((i) => i.id === selectedId) || null;
  const activeSprint = activeIssue
    ? sprints.find((s) => s.projectId === activeIssue.projectId && s.status === 'active')
    : null;

  function resolveTriage(patch: Partial<Issue>) {
    if (!activeIssue) return;
    const idx = triageIssues.findIndex((i) => i.id === activeIssue.id);
    const nextCandidate = triageIssues[idx + 1] || triageIssues[idx - 1] || null;
    onUpdateIssue(activeIssue.id, patch);
    setSelectedId(nextCandidate?.id || null);
  }

  if (triageIssues.length === 0) {
    return (
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          p: 4,
          textAlign: 'center',
        }}
      >
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: 4,
            bgcolor: alpha('#00e676', 0.14),
            color: '#00e676',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 2,
          }}
        >
          <CheckCircleOutlineRounded fontSize="large" />
        </Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          Caixa de triagem limpa!
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 380, mt: 0.5 }}>
          Todas as novas tarefas e bugs reportados foram revistos e encaminhados para o backlog ou ciclos ativos.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden', bgcolor: 'background.default' }}>
      {(!isSmall || !mobileShowDetail) && (
      <Paper
        elevation={0}
        sx={{
          width: { xs: '100%', md: 310, lg: 360 },
          borderRight: { xs: 0, md: 1 },
          borderColor: 'divider',
          borderRadius: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Box
          sx={{
            px: 2,
            py: 1.25,
            borderBottom: 1,
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <InboxRounded fontSize="small" color="secondary" />
            <Typography variant="caption" sx={{ fontWeight: 700 }}>
              Por rever ({triageIssues.length})
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            1 clique para decidir
          </Typography>
        </Box>

        <List disablePadding sx={{ flex: 1, overflowY: 'auto' }}>
          {triageIssues.map((issue) => {
            const isSelected = issue.id === activeIssue?.id;
            return (
              <ListItemButton
                key={issue.id}
                selected={isSelected}
                onClick={() => {
                  setSelectedId(issue.id);
                  if (isSmall) setMobileShowDetail(true);
                }}
                sx={{
                  py: 1.5,
                  px: 2,
                  borderBottom: 1,
                  borderColor: 'divider',
                  borderLeft: 3,
                  borderLeftColor: isSelected ? 'primary.main' : 'transparent',
                  display: 'block',
                }}
              >
                <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                    <TypeIcon type={issue.type} size={15} />
                    <Typography variant="caption" className="font-mono" color="text.secondary" sx={{ fontWeight: 600 }}>
                      {issue.key}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                    <PriorityIcon priority={issue.priority} size={14} />
                    <Typography variant="caption" color="text.disabled" sx={{ fontSize: 10.5 }}>
                      {formatRelativePt(issue.createdAt)}
                    </Typography>
                  </Stack>
                </Stack>
                <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                  {issue.title}
                </Typography>
              </ListItemButton>
            );
          })}
        </List>
      </Paper>
      )}

      {activeIssue && (!isSmall || mobileShowDetail) && (
        <Box sx={{ flex: 1, overflowY: 'auto', p: { xs: 2, sm: 3, lg: 5 } }}>
          <Stack spacing={3} sx={{ maxWidth: 680 }} className="giro-card-enter" key={activeIssue.id}>
            {isSmall && (
              <Button
                size="small"
                startIcon={<ArrowBackRounded />}
                onClick={() => setMobileShowDetail(false)}
                sx={{ alignSelf: 'flex-start' }}
              >
                Voltar à fila ({triageIssues.length})
              </Button>
            )}
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <TypeIcon type={activeIssue.type} size={18} />
                <Chip label={activeIssue.key} size="small" className="font-mono" />
                <Typography variant="caption" color="text.secondary">
                  Criada {formatRelativePt(activeIssue.createdAt)}
                </Typography>
              </Stack>
              <Button size="small" onClick={() => onOpenDrawer(activeIssue)}>
                Abrir inspetor completo →
              </Button>
            </Stack>

            <Box>
              <Typography variant="h5" gutterBottom sx={{ fontWeight: 700 }}>
                {activeIssue.title}
              </Typography>
              <Paper
                variant="outlined"
                sx={{
                  p: 2.5,
                  borderRadius: 3,
                  bgcolor: alpha(theme.palette.action.hover, 0.25),
                  whiteSpace: 'pre-wrap',
                }}
              >
                <Typography variant="body2" color="text.secondary">
                  {activeIssue.description || 'Sem descrição adicional.'}
                </Typography>
              </Paper>
            </Box>

            <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <FormControl fullWidth size="small">
                  <InputLabel>Prioridade</InputLabel>
                  <Select
                    label="Prioridade"
                    value={activeIssue.priority}
                    onChange={(e) =>
                      onUpdateIssue(activeIssue.id, { priority: e.target.value as IssuePriority })
                    }
                  >
                    {PRIORITY_ORDER.map((pr) => (
                      <MenuItem key={pr} value={pr}>
                        {PRIORITY_META[pr].label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth size="small">
                  <InputLabel>Responsável</InputLabel>
                  <Select
                    label="Responsável"
                    value={activeIssue.assigneeId || ''}
                    onChange={(e) =>
                      onUpdateIssue(activeIssue.id, { assigneeId: e.target.value || null })
                    }
                  >
                    <MenuItem value="">Sem responsável</MenuItem>
                    {users.map((u) => (
                      <MenuItem key={u.id} value={u.id}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <UserAvatar user={u} size={20} />
                          <span>{u.name}</span>
                        </Stack>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>
            </Paper>

            <Box>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>
                Decisão Rápida
              </Typography>
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.25 }}>
                {activeSprint && (
                  <Button
                    variant="contained"
                    startIcon={<PlayArrowRounded />}
                    onClick={() => resolveTriage({ status: 'todo', sprintId: activeSprint.id })}
                  >
                    Aceitar para {activeSprint.name}
                  </Button>
                )}
                <Button
                  variant="outlined"
                  startIcon={<LayersRounded />}
                  endIcon={<ArrowForwardRounded />}
                  onClick={() => resolveTriage({ status: 'todo', sprintId: null })}
                >
                  Aceitar para Backlog
                </Button>
                <Button
                  variant="outlined"
                  color="warning"
                  onClick={() =>
                    resolveTriage({ status: 'in_progress', sprintId: activeSprint?.id || null })
                  }
                >
                  Iniciar Agora
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  startIcon={<CancelOutlined />}
                  onClick={() => resolveTriage({ status: 'canceled' })}
                >
                  Recusar
                </Button>
              </Stack>
            </Box>
          </Stack>
        </Box>
      )}
    </Box>
  );
}
