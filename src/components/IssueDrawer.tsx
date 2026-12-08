import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
  Drawer,
  FormControl,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  AddRounded,
  ChatBubbleOutlineRounded,
  CheckRounded,
  CloseRounded,
  ContentCopyRounded,
  DeleteOutlineRounded,
  FileCopyRounded,
  LinkRounded,
  SendRounded,
} from '@mui/icons-material';
import type {
  Activity,
  Issue,
  IssuePriority,
  IssueStatus,
  IssueType,
  Label,
  Project,
  Sprint,
  Subtask,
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
import { UserAvatar, formatRelativePt } from './Icons';

interface IssueDrawerProps {
  issue: Issue | null;
  allIssues: Issue[];
  projects: Project[];
  users: User[];
  labels: Label[];
  sprints: Sprint[];
  activities: Activity[];
  currentUser: User;
  confirmDelete: boolean;
  onClose: () => void;
  onUpdateIssue: (id: string, patch: Partial<Issue>) => void;
  onDeleteIssue: (id: string) => void;
  onDuplicateIssue: (issue: Issue) => void;
  onAddComment: (issueId: string, content: string) => Promise<void>;
  onCreateLabel: (name: string, color: string) => Promise<Label>;
}

export function IssueDrawer({
  issue,
  allIssues,
  projects,
  users,
  labels,
  sprints,
  activities,
  currentUser,
  confirmDelete,
  onClose,
  onUpdateIssue,
  onDeleteIssue,
  onDuplicateIssue,
  onAddComment,
  onCreateLabel,
}: IssueDrawerProps) {
  const theme = useTheme();
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [newSubtask, setNewSubtask] = useState('');
  const [commentText, setCommentText] = useState('');
  const [copied, setCopied] = useState(false);
  const [addingLabel, setAddingLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [confirmingDel, setConfirmingDel] = useState(false);

  useEffect(() => {
    if (issue) {
      setTitleDraft(issue.title);
      setDescDraft(issue.description);
      setConfirmingDel(false);
    }
  }, [issue?.id]);

  if (!issue) {
    return <Drawer anchor="right" open={false} onClose={onClose} />;
  }

  const project = projects.find((p) => p.id === issue.projectId);
  const projectSprints = sprints.filter((s) => s.projectId === issue.projectId);
  const issueActivities = activities.filter((a) => a.issueId === issue.id);
  const userMap = new Map(users.map((u) => [u.id, u]));
  const issueMap = new Map(allIssues.map((i) => [i.id, i]));

  const blockers = issue.blockedBy
    .map((id) => issueMap.get(id))
    .filter((b): b is Issue => Boolean(b));
  const openBlockers = blockers.filter((b) => b.status !== 'done' && b.status !== 'canceled');
  const availableBlockers = allIssues.filter(
    (i) => i.id !== issue.id && !issue.blockedBy.includes(i.id) && i.status !== 'done'
  );

  const doneSubtasks = issue.subtasks.filter((s) => s.done).length;

  function saveTitle() {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== issue!.title) {
      onUpdateIssue(issue!.id, { title: trimmed });
    } else {
      setTitleDraft(issue!.title);
    }
  }

  function saveDesc() {
    if (descDraft !== issue!.description) {
      onUpdateIssue(issue!.id, { description: descDraft });
    }
  }

  function handleAddSubtask(e: React.FormEvent) {
    e.preventDefault();
    const title = newSubtask.trim();
    if (!title) return;
    const next: Subtask[] = [
      ...issue!.subtasks,
      { id: crypto.randomUUID(), title, done: false },
    ];
    onUpdateIssue(issue!.id, { subtasks: next });
    setNewSubtask('');
  }

  function toggleSubtask(subId: string) {
    const next = issue!.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s));
    onUpdateIssue(issue!.id, { subtasks: next });
  }

  function deleteSubtask(subId: string) {
    const next = issue!.subtasks.filter((s) => s.id !== subId);
    onUpdateIssue(issue!.id, { subtasks: next });
  }

  function toggleLabel(labelId: string) {
    const exists = issue!.labels.includes(labelId);
    const next = exists
      ? issue!.labels.filter((id) => id !== labelId)
      : [...issue!.labels, labelId];
    onUpdateIssue(issue!.id, { labels: next });
  }

  async function handleCreateInlineLabel(e: React.FormEvent) {
    e.preventDefault();
    const name = newLabelName.trim();
    if (!name) return;
    const colors = ['#651fff', '#00e676', '#ff9100', '#ff1774', '#00b0ff', '#d500f9'];
    const color = colors[labels.length % colors.length];
    const created = await onCreateLabel(name, color);
    onUpdateIssue(issue!.id, { labels: [...issue!.labels, created.id] });
    setNewLabelName('');
    setAddingLabel(false);
  }

  async function submitComment() {
    const content = commentText.trim();
    if (!content) return;
    setCommentText('');
    await onAddComment(issue!.id, content);
  }

  return (
    <Drawer
      anchor="right"
      open={Boolean(issue)}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100%', sm: 620 },
            bgcolor: 'background.paper',
            display: 'flex',
            flexDirection: 'column',
          },
        },
      }}
    >
      <Box
        sx={{
          px: 2.5,
          py: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          {project && (
            <Box sx={{ width: 10, height: 10, borderRadius: 0.75, bgcolor: project.color }} />
          )}
          <Typography variant="subtitle2" className="font-mono" sx={{ fontWeight: 700 }}>
            {issue.key}
          </Typography>
          <Tooltip title="Copiar chave">
            <IconButton
              size="small"
              onClick={() => {
                navigator.clipboard?.writeText(issue.key);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <CheckRounded fontSize="small" color="success" /> : <ContentCopyRounded sx={{ fontSize: 16 }} />}
            </IconButton>
          </Tooltip>
          <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'inline' } }}>
            Atualizada {formatRelativePt(issue.updatedAt)}
          </Typography>
        </Stack>

        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <Tooltip title="Duplicar tarefa">
            <IconButton size="small" onClick={() => onDuplicateIssue(issue)}>
              <FileCopyRounded sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
          {confirmDelete && !confirmingDel ? (
            <Tooltip title="Eliminar tarefa">
              <IconButton size="small" color="error" onClick={() => setConfirmingDel(true)}>
                <DeleteOutlineRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : (
            <Button
              size="small"
              color="error"
              variant="contained"
              onClick={() => {
                onDeleteIssue(issue.id);
                onClose();
              }}
            >
              {confirmingDel ? 'Confirmar' : 'Eliminar'}
            </Button>
          )}
          <Tooltip title="Fechar (Esc)">
            <IconButton size="small" onClick={onClose}>
              <CloseRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', p: 3 }}>
        <Stack spacing={3}>
          {openBlockers.length > 0 && (
            <Alert severity="error" variant="outlined" sx={{ borderRadius: 2.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                Tarefa bloqueada
              </Typography>
              <Typography variant="caption">
                Aguarda conclusão de: {openBlockers.map((b) => `${b.key} (${b.title})`).join(', ')}
              </Typography>
            </Alert>
          )}

          <TextField
            fullWidth
            variant="standard"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            slotProps={{
              input: {
                disableUnderline: true,
                sx: { fontSize: 20, fontWeight: 700 },
              },
            }}
          />

          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              bgcolor: alpha(theme.palette.action.hover, 0.25),
              display: 'grid',
              gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr' },
              gap: 1.75,
            }}
          >
            <FormControl size="small" fullWidth>
              <InputLabel>Estado</InputLabel>
              <Select
                label="Estado"
                value={issue.status}
                onChange={(e) => onUpdateIssue(issue.id, { status: e.target.value as IssueStatus })}
              >
                {STATUS_ORDER.map((st) => (
                  <MenuItem key={st} value={st}>
                    {STATUS_META[st].label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" fullWidth>
              <InputLabel>Prioridade</InputLabel>
              <Select
                label="Prioridade"
                value={issue.priority}
                onChange={(e) =>
                  onUpdateIssue(issue.id, { priority: e.target.value as IssuePriority })
                }
              >
                {PRIORITY_ORDER.map((pr) => (
                  <MenuItem key={pr} value={pr}>
                    {PRIORITY_META[pr].label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" fullWidth>
              <InputLabel>Tipo</InputLabel>
              <Select
                label="Tipo"
                value={issue.type}
                onChange={(e) => onUpdateIssue(issue.id, { type: e.target.value as IssueType })}
              >
                {Object.entries(TYPE_META).map(([k, v]) => (
                  <MenuItem key={k} value={k}>
                    {v.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" fullWidth>
              <InputLabel>Responsável</InputLabel>
              <Select
                label="Responsável"
                value={issue.assigneeId || ''}
                onChange={(e) =>
                  onUpdateIssue(issue.id, { assigneeId: e.target.value || null })
                }
              >
                <MenuItem value="">Sem responsável</MenuItem>
                {users.map((u) => (
                  <MenuItem key={u.id} value={u.id}>
                    {u.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" fullWidth>
              <InputLabel>Ciclo</InputLabel>
              <Select
                label="Ciclo"
                value={issue.sprintId || ''}
                onChange={(e) =>
                  onUpdateIssue(issue.id, { sprintId: e.target.value || null })
                }
              >
                <MenuItem value="">Backlog</MenuItem>
                {projectSprints.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" fullWidth>
              <InputLabel>Pontos</InputLabel>
              <Select
                label="Pontos"
                value={issue.estimate ?? ''}
                onChange={(e) =>
                  onUpdateIssue(issue.id, {
                    estimate: e.target.value ? Number(e.target.value) : null,
                  })
                }
              >
                <MenuItem value="">—</MenuItem>
                {ESTIMATE_OPTIONS.map((pt) => (
                  <MenuItem key={pt} value={pt}>
                    {pt} pontos
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              size="small"
              fullWidth
              type="date"
              label="Prazo"
              slotProps={{ inputLabel: { shrink: true } }}
              value={issue.dueDate || ''}
              onChange={(e) =>
                onUpdateIssue(issue.id, { dueDate: e.target.value || null })
              }
            />
          </Paper>

          <Box>
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                Etiquetas
              </Typography>
              <Button size="small" startIcon={<AddRounded />} onClick={() => setAddingLabel((v) => !v)}>
                Nova etiqueta
              </Button>
            </Stack>
            <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
              {labels.map((lbl) => {
                const active = issue.labels.includes(lbl.id);
                return (
                  <Chip
                    key={lbl.id}
                    size="small"
                    label={lbl.name}
                    onClick={() => toggleLabel(lbl.id)}
                    sx={{
                      cursor: 'pointer',
                      bgcolor: active ? lbl.color : alpha(lbl.color, 0.14),
                      color: active ? '#fff' : lbl.color,
                      border: `1px solid ${alpha(lbl.color, 0.4)}`,
                    }}
                  />
                );
              })}
            </Stack>
            {addingLabel && (
              <Box component="form" onSubmit={handleCreateInlineLabel} sx={{ display: 'flex', gap: 1, mt: 1.25 }}>
                <TextField
                  autoFocus
                  size="small"
                  fullWidth
                  value={newLabelName}
                  onChange={(e) => setNewLabelName(e.target.value)}
                  placeholder="Nome da etiqueta..."
                />
                <Button type="submit" variant="contained" size="small">
                  Adicionar
                </Button>
              </Box>
            )}
          </Box>

          <TextField
            fullWidth
            multiline
            minRows={3}
            label="Descrição"
            value={descDraft}
            onChange={(e) => setDescDraft(e.target.value)}
            onBlur={saveDesc}
            placeholder="Contexto, critérios de aceitação ou notas rápidas..."
          />

          <Box>
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                Subtarefas ({doneSubtasks}/{issue.subtasks.length})
              </Typography>
              {issue.subtasks.length > 0 && (
                <LinearProgress
                  variant="determinate"
                  value={Math.round((doneSubtasks / issue.subtasks.length) * 100)}
                  sx={{ width: 120, height: 6, borderRadius: 3 }}
                />
              )}
            </Stack>

            <Stack spacing={0.5} sx={{ mb: 1 }}>
              {issue.subtasks.map((st) => (
                <Box
                  key={st.id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.75,
                    px: 1,
                    py: 0.25,
                    borderRadius: 1.5,
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <Checkbox
                    size="small"
                    checked={st.done}
                    onChange={() => toggleSubtask(st.id)}
                    sx={{ p: 0.5 }}
                  />
                  <Typography
                    variant="body2"
                    sx={{
                      flex: 1,
                      fontSize: 13,
                      textDecoration: st.done ? 'line-through' : 'none',
                      color: st.done ? 'text.disabled' : 'text.primary',
                    }}
                  >
                    {st.title}
                  </Typography>
                  <IconButton size="small" onClick={() => deleteSubtask(st.id)}>
                    <CloseRounded sx={{ fontSize: 15 }} />
                  </IconButton>
                </Box>
              ))}
            </Stack>

            <Box component="form" onSubmit={handleAddSubtask}>
              <TextField
                fullWidth
                size="small"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="+ Adicionar subtarefa e premir Enter..."
              />
            </Box>
          </Box>

          <Box>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 1 }}>
              <LinkRounded fontSize="small" color="action" />
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                Bloqueada por ({blockers.length})
              </Typography>
            </Stack>
            {blockers.length > 0 && (
              <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75, mb: 1 }}>
                {blockers.map((b) => (
                  <Chip
                    key={b.id}
                    size="small"
                    label={`${b.key} · ${b.title}`}
                    onDelete={() =>
                      onUpdateIssue(issue.id, {
                        blockedBy: issue.blockedBy.filter((id) => id !== b.id),
                      })
                    }
                  />
                ))}
              </Stack>
            )}
            <FormControl fullWidth size="small">
              <Select
                displayEmpty
                value=""
                onChange={(e) => {
                  if (e.target.value) {
                    onUpdateIssue(issue.id, {
                      blockedBy: [...issue.blockedBy, e.target.value],
                    });
                  }
                }}
              >
                <MenuItem value="">+ Associar tarefa bloqueadora...</MenuItem>
                {availableBlockers.map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    {b.key} · {b.title}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          <Divider />

          <Box>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 1.5 }}>
              <ChatBubbleOutlineRounded fontSize="small" color="action" />
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                Atividade &amp; Comentários ({issueActivities.length})
              </Typography>
            </Stack>

            <Stack spacing={1.25} sx={{ mb: 2 }}>
              {issueActivities.map((act) => {
                const author = userMap.get(act.userId);
                if (act.kind === 'system') {
                  return (
                    <Stack key={act.id} direction="row" spacing={1} sx={{ alignItems: 'center', px: 1 }}>
                      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main' }} />
                      <Typography variant="caption" sx={{ fontWeight: 700 }}>
                        {author?.name || 'Sistema'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
                        {act.content}
                      </Typography>
                      <Typography variant="caption" color="text.disabled" sx={{ fontSize: 10.5 }}>
                        {formatRelativePt(act.createdAt)}
                      </Typography>
                    </Stack>
                  );
                }

                return (
                  <Paper
                    key={act.id}
                    variant="outlined"
                    sx={{ p: 1.5, borderRadius: 2.5, bgcolor: alpha(theme.palette.action.hover, 0.25) }}
                  >
                    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <UserAvatar user={author} size={22} />
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          {author?.name || 'Membro'}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.disabled" sx={{ fontSize: 10.5 }}>
                        {formatRelativePt(act.createdAt)}
                      </Typography>
                    </Stack>
                    <Typography variant="body2" sx={{ pl: 3.75, fontSize: 13, whiteSpace: 'pre-wrap' }}>
                      {act.content}
                    </Typography>
                  </Paper>
                );
              })}
            </Stack>

            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
              <UserAvatar user={currentUser} size={28} />
              <Box sx={{ flex: 1 }}>
                <TextField
                  fullWidth
                  multiline
                  minRows={2}
                  size="small"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      submitComment();
                    }
                  }}
                  placeholder="Escreve um comentário... (Ctrl+Enter para enviar)"
                />
                <Stack direction="row" sx={{ justifyContent: 'flex-end', mt: 1 }}>
                  <Button
                    size="small"
                    variant="contained"
                    endIcon={<SendRounded />}
                    disabled={!commentText.trim()}
                    onClick={submitComment}
                  >
                    Comentar
                  </Button>
                </Stack>
              </Box>
            </Stack>
          </Box>
        </Stack>
      </Box>
    </Drawer>
  );
}
