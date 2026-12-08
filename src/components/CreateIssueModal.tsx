import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
  Zoom,
  alpha,
} from '@mui/material';
import { BoltRounded, CloseRounded } from '@mui/icons-material';
import type {
  Issue,
  IssuePriority,
  IssueStatus,
  IssueType,
  Label,
  Project,
  Sprint,
  User,
} from '../types';
import {
  ESTIMATE_OPTIONS,
  PRIORITY_META,
  PRIORITY_ORDER,
  STATUS_META,
  STATUS_ORDER,
  TYPE_META,
} from '../types';

interface CreateIssueModalProps {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  defaultProjectId?: string;
  users: User[];
  labels: Label[];
  sprints: Sprint[];
  defaultStatus?: IssueStatus;
  onCreate: (data: Partial<Issue> & { title: string }) => Promise<void>;
}

export function CreateIssueModal({
  open,
  onClose,
  projects,
  defaultProjectId,
  users,
  labels,
  sprints,
  defaultStatus = 'todo',
  onCreate,
}: CreateIssueModalProps) {
  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<IssueStatus>(defaultStatus);
  const [priority, setPriority] = useState<IssuePriority>('medium');
  const [type, setType] = useState<IssueType>('feature');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [sprintId, setSprintId] = useState<string>('');
  const [estimate, setEstimate] = useState<string>('');
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [createMore, setCreateMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      const pId = defaultProjectId || projects[0]?.id || '';
      setProjectId(pId);
      setStatus(defaultStatus);
      const activeSp = sprints.find((s) => s.projectId === pId && s.status === 'active');
      setSprintId(activeSp?.id || '');
    }
  }, [open, defaultProjectId, projects, defaultStatus]);

  const projectSprints = sprints.filter((s) => s.projectId === projectId);

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreate({
        projectId,
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        type,
        assigneeId: assigneeId || null,
        sprintId: sprintId || null,
        estimate: estimate ? Number(estimate) : null,
        labels: selectedLabels,
      });
      setTitle('');
      setDescription('');
      setSelectedLabels([]);
      if (!createMore) onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      slots={{ transition: Zoom }}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          component: 'form',
          onSubmit: handleSubmit,
          onKeyDown: (e: React.KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              handleSubmit();
            }
          },
        } as any,
      }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <BoltRounded color="primary" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Nova Tarefa
          </Typography>
          <FormControl size="small">
            <Select
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                const sp = sprints.find((s) => s.projectId === e.target.value && s.status === 'active');
                setSprintId(sp?.id || '');
              }}
              sx={{ height: 28, fontSize: 12 }}
              className="font-mono"
            >
              {projects.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.key} · {p.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
        <IconButton size="small" onClick={onClose}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          <TextField
            autoFocus
            required
            fullWidth
            label="Título da tarefa"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: Otimizar pesquisa da lista"
          />

          <TextField
            fullWidth
            multiline
            minRows={2}
            label="Descrição (opcional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr' }, gap: 1.5 }}>
            <FormControl size="small">
              <InputLabel>Estado</InputLabel>
              <Select
                label="Estado"
                value={status}
                onChange={(e) => setStatus(e.target.value as IssueStatus)}
              >
                {STATUS_ORDER.map((st) => (
                  <MenuItem key={st} value={st}>
                    {STATUS_META[st].label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small">
              <InputLabel>Prioridade</InputLabel>
              <Select
                label="Prioridade"
                value={priority}
                onChange={(e) => setPriority(e.target.value as IssuePriority)}
              >
                {PRIORITY_ORDER.map((pr) => (
                  <MenuItem key={pr} value={pr}>
                    {PRIORITY_META[pr].label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small">
              <InputLabel>Tipo</InputLabel>
              <Select label="Tipo" value={type} onChange={(e) => setType(e.target.value as IssueType)}>
                {Object.entries(TYPE_META).map(([k, v]) => (
                  <MenuItem key={k} value={k}>
                    {v.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small">
              <InputLabel>Responsável</InputLabel>
              <Select
                label="Responsável"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
              >
                <MenuItem value="">Sem responsável</MenuItem>
                {users.map((u) => (
                  <MenuItem key={u.id} value={u.id}>
                    {u.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small">
              <InputLabel>Ciclo</InputLabel>
              <Select label="Ciclo" value={sprintId} onChange={(e) => setSprintId(e.target.value)}>
                <MenuItem value="">Backlog</MenuItem>
                {projectSprints.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small">
              <InputLabel>Pontos</InputLabel>
              <Select label="Pontos" value={estimate} onChange={(e) => setEstimate(e.target.value)}>
                <MenuItem value="">—</MenuItem>
                {ESTIMATE_OPTIONS.map((pt) => (
                  <MenuItem key={pt} value={pt}>
                    {pt} pontos
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          {labels.length > 0 && (
            <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
              {labels.map((lbl) => {
                const active = selectedLabels.includes(lbl.id);
                return (
                  <Chip
                    key={lbl.id}
                    size="small"
                    label={lbl.name}
                    onClick={() =>
                      setSelectedLabels((prev) =>
                        prev.includes(lbl.id) ? prev.filter((id) => id !== lbl.id) : [...prev, lbl.id]
                      )
                    }
                    sx={{
                      cursor: 'pointer',
                      bgcolor: active ? lbl.color : alpha(lbl.color, 0.14),
                      color: active ? '#fff' : lbl.color,
                    }}
                  />
                );
              })}
            </Stack>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'space-between', px: 2.5, py: 1.5 }}>
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={createMore}
              onChange={(e) => setCreateMore(e.target.checked)}
            />
          }
          label={<Typography variant="caption">Criar outra de seguida</Typography>}
        />
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Typography variant="caption" color="text.disabled" className="font-mono">
            Ctrl+Enter
          </Typography>
          <Button type="submit" variant="contained" disabled={!title.trim() || submitting}>
            {submitting ? 'A criar...' : 'Criar Tarefa'}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
