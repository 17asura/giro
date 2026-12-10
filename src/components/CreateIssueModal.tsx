import { useEffect, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { AutoAwesomeRounded } from '@mui/icons-material';
import type {
  Issue,
  IssuePriority,
  IssueStatus,
  IssueType,
  Label,
  Project,
  ReleaseVersion,
  Sprint,
  User,
} from '../types';
import {
  ESTIMATE_OPTIONS,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  ISSUE_TYPES,
} from '../types';
import { PriorityIcon, StatusIcon, TypeIcon } from './Icons';
import { api } from '../api';

interface CreateIssueModalProps {
  open: boolean;
  defaultStatus?: IssueStatus;
  defaultProjectId?: string;
  projects: Project[];
  users: User[];
  labels: Label[];
  sprints: Sprint[];
  releases?: ReleaseVersion[];
  epics?: Issue[];
  onClose: () => void;
  onCreate: (payload: Partial<Issue>) => Promise<void>;
}

export function CreateIssueModal({
  open,
  defaultStatus = 'todo',
  defaultProjectId,
  projects,
  users,
  labels,
  sprints,
  releases = [],
  epics = [],
  onClose,
  onCreate,
}: CreateIssueModalProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<IssueStatus>(defaultStatus);
  const [priority, setPriority] = useState<IssuePriority>('medium');
  const [type, setType] = useState<IssueType>('story');
  const [projectId, setProjectId] = useState<string>('');
  const [epicId, setEpicId] = useState<string>('none');
  const [releaseId, setReleaseId] = useState<string>('none');
  const [assigneeId, setAssigneeId] = useState<string>('unassigned');
  const [sprintId, setSprintId] = useState<string>('none');
  const [estimate, setEstimate] = useState<number | 'none'>('none');
  const [dueDate, setDueDate] = useState('');
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [rovoGenerating, setRovoGenerating] = useState(false);

  useEffect(() => {
    if (open) {
      setStatus(defaultStatus);
      setProjectId(defaultProjectId || projects[0]?.id || '');
      const activeSprint = sprints.find((s) => s.status === 'active');
      setSprintId(activeSprint?.id || 'none');
    }
  }, [open, defaultStatus, defaultProjectId, projects, sprints]);

  const toggleLabel = (id: string) => {
    setSelectedLabels((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRovoFormat = async () => {
    if (!title.trim()) return;
    setRovoGenerating(true);
    try {
      const res = await api.rovoAssist({
        action: 'format_description',
        title: title.trim(),
        description,
      });
      setDescription(res.result);
    } finally {
      setRovoGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        type,
        projectId: projectId || projects[0]?.id,
        epicId: epicId === 'none' ? null : epicId,
        releaseId: releaseId === 'none' ? null : releaseId,
        assigneeId: assigneeId === 'unassigned' ? null : assigneeId,
        sprintId: sprintId === 'none' ? null : sprintId,
        estimate: estimate === 'none' ? null : Number(estimate),
        dueDate: dueDate || null,
        labelIds: selectedLabels,
      });
      setTitle('');
      setDescription('');
      setSelectedLabels([]);
      setDueDate('');
      setEpicId('none');
      setReleaseId('none');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={isMobile}
      fullWidth
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <DialogTitle sx={{ pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6" sx={{ fontSize: '1rem', fontWeight: 700 }}>
            Criar Novo Item / Ticket
          </Typography>
          <Chip
            label="Atalho: C"
            size="small"
            sx={{
              height: 20,
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: '0.67rem',
            }}
          />
        </DialogTitle>

        <DialogContent sx={{ pt: 1 }}>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField
              autoFocus
              required
              fullWidth
              placeholder="Título claro e acionável do item (Épico, História, Tarefa, Bug, Incidente...)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <Box>
              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.4 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Descrição & Critérios
                </Typography>
                <Button
                  size="small"
                  startIcon={rovoGenerating ? <CircularProgress size={12} /> : <AutoAwesomeRounded fontSize="small" />}
                  onClick={handleRovoFormat}
                  disabled={!title.trim() || rovoGenerating}
                  sx={{ fontSize: '0.72rem', py: 0.2 }}
                >
                  Gerar com Rovo IA
                </Button>
              </Stack>
              <TextField
                fullWidth
                multiline
                minRows={3}
                placeholder="Contexto técnico, passos para reproduzir ou critérios de aceitação..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Box>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 1.5,
              }}
            >
              {/* Project */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Projeto
                </Typography>
                <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                  {projects.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name} ({p.key})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Type */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Tipo de Item
                </Typography>
                <Select value={type} onChange={(e) => setType(e.target.value as IssueType)}>
                  {ISSUE_TYPES.map((t) => (
                    <MenuItem key={t.value} value={t.value} sx={{ gap: 1 }}>
                      <TypeIcon type={t.value} size={14} />
                      {t.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Status */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Estado Inicial
                </Typography>
                <Select value={status} onChange={(e) => setStatus(e.target.value as IssueStatus)}>
                  {ISSUE_STATUSES.map((s) => (
                    <MenuItem key={s.value} value={s.value} sx={{ gap: 1 }}>
                      <StatusIcon status={s.value} size={14} />
                      {s.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Priority */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Prioridade
                </Typography>
                <Select value={priority} onChange={(e) => setPriority(e.target.value as IssuePriority)}>
                  {ISSUE_PRIORITIES.map((p) => (
                    <MenuItem key={p.value} value={p.value} sx={{ gap: 1 }}>
                      <PriorityIcon priority={p.value} size={14} />
                      {p.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Epic Parent */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Épico Associado
                </Typography>
                <Select value={epicId} onChange={(e) => setEpicId(e.target.value)}>
                  <MenuItem value="none">Sem Épico</MenuItem>
                  {epics.map((ep) => (
                    <MenuItem key={ep.id} value={ep.id}>
                      {ep.identifier} · {ep.title}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Assignee */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Responsável
                </Typography>
                <Select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                  <MenuItem value="unassigned">Sem responsável</MenuItem>
                  {users.map((u) => (
                    <MenuItem key={u.id} value={u.id} sx={{ gap: 1 }}>
                      <Avatar sx={{ width: 18, height: 18, fontSize: '0.6rem', bgcolor: u.color }}>
                        {u.initials}
                      </Avatar>
                      {u.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Sprint */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Sprint / Ciclo
                </Typography>
                <Select value={sprintId} onChange={(e) => setSprintId(e.target.value)}>
                  <MenuItem value="none">Sem Sprint</MenuItem>
                  {sprints.map((s) => (
                    <MenuItem key={s.id} value={s.id}>
                      {s.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Release */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Versão / Release
                </Typography>
                <Select value={releaseId} onChange={(e) => setReleaseId(e.target.value)}>
                  <MenuItem value="none">Sem Versão</MenuItem>
                  {releases.map((r) => (
                    <MenuItem key={r.id} value={r.id}>
                      {r.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Estimate */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Estimativa (Story Points)
                </Typography>
                <Select
                  value={estimate}
                  onChange={(e) =>
                    setEstimate(e.target.value === 'none' ? 'none' : Number(e.target.value))
                  }
                >
                  <MenuItem value="none">Não estimado</MenuItem>
                  {ESTIMATE_OPTIONS.map((pt) => (
                    <MenuItem key={pt} value={pt}>
                      {pt} pontos
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Due Date */}
              <FormControl size="small" fullWidth>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                  Prazo (Data Limite)
                </Typography>
                <TextField
                  size="small"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </FormControl>
            </Box>

            {/* Labels */}
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75 }}>
                Etiquetas
              </Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75 }}>
                {labels.map((l) => {
                  const active = selectedLabels.includes(l.id);
                  return (
                    <Chip
                      key={l.id}
                      label={l.name}
                      size="small"
                      clickable
                      onClick={() => toggleLabel(l.id)}
                      sx={{
                        height: 24,
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        bgcolor: active ? alpha(l.color, 0.2) : 'transparent',
                        color: active ? l.color : 'text.secondary',
                        border: `1px solid ${active ? l.color : theme.palette.divider}`,
                      }}
                    />
                  );
                })}
              </Stack>
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${theme.palette.divider}` }}>
          <Button onClick={onClose} color="inherit" sx={{ minHeight: 40 }}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={submitting || !title.trim()} sx={{ minHeight: 40 }}>
            {submitting ? 'A criar...' : 'Criar Item'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
