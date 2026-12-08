import { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  AddRounded,
  CalendarTodayRounded,
  CheckCircleOutlineRounded,
  FlagRounded,
  LayersRounded,
  PlayArrowRounded,
  RefreshRounded,
} from '@mui/icons-material';
import type { Issue, Project, Sprint, User } from '../types';
import { STATUS_META } from '../types';
import { PriorityIcon, StatusIcon, UserAvatar, formatShortDate } from './Icons';

interface SprintsViewProps {
  projects: Project[];
  selectedProjectId: string | null;
  sprints: Sprint[];
  issues: Issue[];
  users: User[];
  onSelectIssue: (issue: Issue) => void;
  onUpdateIssue: (id: string, patch: Partial<Issue>) => void;
  onCreateSprint: (data: {
    projectId: string;
    name: string;
    goal: string;
    startDate: string | null;
    endDate: string | null;
    status: Sprint['status'];
  }) => Promise<void>;
  onUpdateSprint: (id: string, patch: Partial<Sprint> & { moveUnfinishedTo?: string | null }) => Promise<void>;
}

export function SprintsView({
  projects,
  selectedProjectId,
  sprints,
  issues,
  users,
  onSelectIssue,
  onUpdateIssue,
  onCreateSprint,
  onUpdateSprint,
}: SprintsViewProps) {
  const theme = useTheme();
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGoal, setNewGoal] = useState('');
  const [newProjectId, setNewProjectId] = useState(selectedProjectId || projects[0]?.id || '');
  const [newStart, setNewStart] = useState(new Date().toISOString().slice(0, 10));
  const [newEnd, setNewEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });

  const [completingSprint, setCompletingSprint] = useState<Sprint | null>(null);
  const [moveTarget, setMoveTarget] = useState<string>('backlog');

  const userMap = new Map(users.map((u) => [u.id, u]));
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const scopedProjectIds = new Set(projects.map((p) => p.id));

  const visibleSprints = sprints.filter((s) => scopedProjectIds.has(s.projectId));
  const activeSprints = visibleSprints.filter((s) => s.status === 'active');
  const plannedSprints = visibleSprints.filter((s) => s.status === 'planned');
  const completedSprints = visibleSprints.filter((s) => s.status === 'completed');

  const backlogIssues = issues.filter(
    (i) => !i.sprintId && i.status !== 'canceled' && i.status !== 'done'
  );

  async function handleCreateSprint(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newProjectId) return;
    await onCreateSprint({
      projectId: newProjectId,
      name: newName.trim(),
      goal: newGoal.trim(),
      startDate: newStart || null,
      endDate: newEnd || null,
      status: 'planned',
    });
    setNewName('');
    setNewGoal('');
    setShowNewForm(false);
  }

  function renderSprintCard(sprint: Sprint) {
    const spIssues = issues.filter((i) => i.sprintId === sprint.id);
    const doneIssues = spIssues.filter((i) => i.status === 'done');
    const totalPoints = spIssues.reduce((acc, i) => acc + (i.estimate || 0), 0);
    const donePoints = doneIssues.reduce((acc, i) => acc + (i.estimate || 0), 0);
    const pct =
      totalPoints > 0
        ? Math.round((donePoints / totalPoints) * 100)
        : spIssues.length > 0
        ? Math.round((doneIssues.length / spIssues.length) * 100)
        : 0;

    const proj = projectMap.get(sprint.projectId);
    const unfinishedCount = spIssues.filter((i) => i.status !== 'done' && i.status !== 'canceled').length;

    let daysLeftLabel = '';
    if (sprint.endDate && sprint.status === 'active') {
      const diff = Math.ceil((new Date(sprint.endDate).getTime() - Date.now()) / 86_400_000);
      daysLeftLabel = diff >= 0 ? `${diff}d restantes` : `Expirado há ${Math.abs(diff)}d`;
    }

    return (
      <Paper
        key={sprint.id}
        elevation={sprint.status === 'active' ? 3 : 0}
        className="giro-card-enter"
        sx={{
          p: 2.5,
          borderRadius: 3,
          border: 1,
          borderColor: sprint.status === 'active' ? 'primary.main' : 'divider',
          bgcolor:
            sprint.status === 'active'
              ? alpha(theme.palette.primary.main, 0.05)
              : 'background.paper',
        }}
      >
        <Stack spacing={2}>
          <Stack direction="row" sx={{ alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
            <Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                {proj && (
                  <Chip
                    size="small"
                    label={proj.key}
                    className="font-mono"
                    sx={{ height: 22, bgcolor: alpha(proj.color, 0.18), color: proj.color }}
                  />
                )}
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {sprint.name}
                </Typography>
                <Chip
                  size="small"
                  label={
                    sprint.status === 'active'
                      ? 'Ativo'
                      : sprint.status === 'planned'
                      ? 'Planeado'
                      : 'Concluído'
                  }
                  color={
                    sprint.status === 'active'
                      ? 'success'
                      : sprint.status === 'completed'
                      ? 'info'
                      : 'default'
                  }
                  sx={{ height: 21, fontSize: 11 }}
                />
              </Stack>

              {sprint.goal && (
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 0.75, color: 'text.secondary' }}>
                  <FlagRounded sx={{ fontSize: 15, color: 'primary.main' }} />
                  <Typography variant="caption">{sprint.goal}</Typography>
                </Stack>
              )}

              {(sprint.startDate || sprint.endDate) && (
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 0.5, color: 'text.secondary' }}>
                  <CalendarTodayRounded sx={{ fontSize: 13 }} />
                  <Typography variant="caption" className="font-mono">
                    {formatShortDate(sprint.startDate)} → {formatShortDate(sprint.endDate)}
                  </Typography>
                  {daysLeftLabel && (
                    <Typography variant="caption" color="primary.main" sx={{ fontWeight: 700 }}>
                      ({daysLeftLabel})
                    </Typography>
                  )}
                </Stack>
              )}
            </Box>

            <Box>
              {sprint.status === 'planned' && (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<PlayArrowRounded />}
                  onClick={() => onUpdateSprint(sprint.id, { status: 'active' })}
                >
                  Iniciar Ciclo
                </Button>
              )}
              {sprint.status === 'active' && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<CheckCircleOutlineRounded />}
                  onClick={() => {
                    const nextPlanned = plannedSprints.find((p) => p.projectId === sprint.projectId);
                    setMoveTarget(nextPlanned?.id || 'backlog');
                    setCompletingSprint(sprint);
                  }}
                >
                  Concluir Ciclo ({unfinishedCount} abertas)
                </Button>
              )}
            </Box>
          </Stack>

          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="caption" className="font-mono" color="text.secondary">
                {doneIssues.length}/{spIssues.length} tarefas concluídas
              </Typography>
              <Typography variant="caption" className="font-mono" sx={{ fontWeight: 700 }}>
                {donePoints}/{totalPoints} pts ({pct}%)
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={pct}
              color="primary"
              sx={{ height: 8, borderRadius: 4 }}
            />
          </Box>

          {spIssues.length === 0 ? (
            <Typography
              variant="caption"
              color="text.disabled"
              align="center"
              sx={{ py: 2, border: '1px dashed', borderColor: 'divider', borderRadius: 2 }}
            >
              Nenhuma tarefa neste ciclo. Move tarefas do Backlog abaixo.
            </Typography>
          ) : (
            <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
              {spIssues.map((issue) => {
                const assignee = issue.assigneeId ? userMap.get(issue.assigneeId) : null;
                return (
                  <Box
                    key={issue.id}
                    onClick={() => onSelectIssue(issue)}
                    sx={{
                      px: 1.75,
                      py: 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.25,
                      borderBottom: 1,
                      borderColor: 'divider',
                      cursor: 'pointer',
                      '&:last-child': { borderBottom: 0 },
                      '&:hover': { bgcolor: 'action.hover' },
                    }}
                  >
                    <PriorityIcon priority={issue.priority} size={15} />
                    <Typography variant="caption" className="font-mono" color="text.secondary" sx={{ width: 54 }}>
                      {issue.key}
                    </Typography>
                    <StatusIcon status={issue.status} size={16} />
                    <Typography
                      variant="body2"
                      noWrap
                      sx={{
                        flex: 1,
                        fontWeight: 500,
                        fontSize: 13,
                        textDecoration: issue.status === 'done' ? 'line-through' : 'none',
                        color: issue.status === 'done' ? 'text.disabled' : 'text.primary',
                      }}
                    >
                      {issue.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
                      {STATUS_META[issue.status].short}
                    </Typography>
                    {issue.estimate && (
                      <Chip size="small" label={`${issue.estimate}p`} className="font-mono" sx={{ height: 20, fontSize: 10.5 }} />
                    )}
                    <UserAvatar user={assignee} size={22} />
                    {sprint.status !== 'completed' && (
                      <Button
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateIssue(issue.id, { sprintId: null });
                        }}
                        sx={{ fontSize: 11, minWidth: 'auto', px: 1 }}
                      >
                        Backlog
                      </Button>
                    )}
                  </Box>
                );
              })}
            </Paper>
          )}
        </Stack>
      </Paper>
    );
  }

  return (
    <Box sx={{ flex: 1, overflowY: 'auto', p: { xs: 2, lg: 3.5 }, bgcolor: 'background.default' }}>
      <Stack spacing={3} sx={{ maxWidth: 1020, mx: 'auto' }}>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <RefreshRounded color="primary" />
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Ciclos de Execução &amp; Backlog
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Planeia ciclos curtos, acompanha a velocidade por pontos e mantém o backlog organizado.
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => setShowNewForm((v) => !v)}
          >
            Novo Ciclo
          </Button>
        </Stack>

        <Collapse in={showNewForm}>
          <Paper
            component="form"
            onSubmit={handleCreateSprint}
            elevation={3}
            sx={{ p: 2.5, borderRadius: 3, border: 1, borderColor: 'primary.main' }}
          >
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <FormControl size="small" sx={{ minWidth: 200 }}>
                  <InputLabel>Projeto</InputLabel>
                  <Select
                    label="Projeto"
                    value={newProjectId}
                    onChange={(e) => setNewProjectId(e.target.value)}
                  >
                    {projects.map((p) => (
                      <MenuItem key={p.id} value={p.id}>
                        {p.key} · {p.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  required
                  fullWidth
                  size="small"
                  label="Nome do Ciclo"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex: Ciclo 16 · Polimento"
                />
              </Stack>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  fullWidth
                  size="small"
                  label="Objetivo"
                  value={newGoal}
                  onChange={(e) => setNewGoal(e.target.value)}
                />
                <TextField
                  size="small"
                  type="date"
                  label="Início"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                />
                <TextField
                  size="small"
                  type="date"
                  label="Fim"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={newEnd}
                  onChange={(e) => setNewEnd(e.target.value)}
                />
              </Stack>

              <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                <Button onClick={() => setShowNewForm(false)}>Cancelar</Button>
                <Button type="submit" variant="contained">
                  Criar Ciclo
                </Button>
              </Stack>
            </Stack>
          </Paper>
        </Collapse>

        {activeSprints.length > 0 && (
          <Stack spacing={1.5}>
            <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
              Em Execução
            </Typography>
            {activeSprints.map(renderSprintCard)}
          </Stack>
        )}

        {plannedSprints.length > 0 && (
          <Stack spacing={1.5}>
            <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
              Próximos Ciclos
            </Typography>
            {plannedSprints.map(renderSprintCard)}
          </Stack>
        )}

        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <LayersRounded fontSize="small" color="action" />
            <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
              Backlog ({backlogIssues.length})
            </Typography>
          </Stack>
          <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
            {backlogIssues.length === 0 ? (
              <Typography variant="caption" color="text.disabled" align="center" sx={{ display: 'block', p: 3 }}>
                Backlog vazio — todas as tarefas abertas estão atribuídas a ciclos.
              </Typography>
            ) : (
              backlogIssues.map((issue) => {
                const projSprints = sprints.filter(
                  (s) => s.projectId === issue.projectId && s.status !== 'completed'
                );
                const assignee = issue.assigneeId ? userMap.get(issue.assigneeId) : null;
                return (
                  <Box
                    key={issue.id}
                    onClick={() => onSelectIssue(issue)}
                    sx={{
                      px: { xs: 1.25, sm: 2 },
                      py: 1.25,
                      display: 'flex',
                      flexWrap: { xs: 'wrap', sm: 'nowrap' },
                      alignItems: 'center',
                      gap: { xs: 1, sm: 1.25 },
                      borderBottom: 1,
                      borderColor: 'divider',
                      cursor: 'pointer',
                      '&:last-child': { borderBottom: 0 },
                      '&:hover': { bgcolor: 'action.hover' },
                    }}
                  >
                    <PriorityIcon priority={issue.priority} size={15} />
                    <Typography variant="caption" className="font-mono" color="text.secondary" sx={{ width: 54 }}>
                      {issue.key}
                    </Typography>
                    <StatusIcon status={issue.status} size={16} />
                    <Typography variant="body2" noWrap sx={{ flex: 1, fontWeight: 600, fontSize: 13 }}>
                      {issue.title}
                    </Typography>
                    {issue.estimate && (
                      <Chip size="small" label={`${issue.estimate}p`} className="font-mono" sx={{ height: 20, fontSize: 10.5 }} />
                    )}
                    <UserAvatar user={assignee} size={22} />

                    {projSprints.length > 0 && (
                      <FormControl size="small" onClick={(e) => e.stopPropagation()} sx={{ ml: { xs: 'auto', sm: 0 } }}>
                        <Select
                          displayEmpty
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              onUpdateIssue(issue.id, {
                                sprintId: e.target.value,
                                status: issue.status === 'triage' ? 'todo' : issue.status,
                              });
                            }
                          }}
                          sx={{ height: 28, fontSize: 11.5, minWidth: { xs: 120, sm: 140 } }}
                        >
                          <MenuItem value="">+ Mover p/ ciclo</MenuItem>
                          {projSprints.map((sp) => (
                            <MenuItem key={sp.id} value={sp.id}>
                              {sp.name}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    )}
                  </Box>
                );
              })
            )}
          </Paper>
        </Stack>

        {completedSprints.length > 0 && (
          <Stack spacing={1.5} sx={{ opacity: 0.8 }}>
            <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
              Ciclos Concluídos
            </Typography>
            {completedSprints.map(renderSprintCard)}
          </Stack>
        )}
      </Stack>

      <Dialog open={Boolean(completingSprint)} onClose={() => setCompletingSprint(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Concluir {completingSprint?.name}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Escolhe para onde devem ir as tarefas ainda não concluídas deste ciclo:
          </Typography>
          <FormControl fullWidth size="small">
            <Select value={moveTarget} onChange={(e) => setMoveTarget(e.target.value)}>
              <MenuItem value="backlog">Backlog (Sem ciclo)</MenuItem>
              {plannedSprints
                .filter((p) => p.projectId === completingSprint?.projectId)
                .map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCompletingSprint(null)}>Cancelar</Button>
          <Button
            variant="contained"
            onClick={async () => {
              if (!completingSprint) return;
              await onUpdateSprint(completingSprint.id, {
                status: 'completed',
                moveUnfinishedTo: moveTarget === 'backlog' ? null : moveTarget,
              });
              setCompletingSprint(null);
            }}
          >
            Confirmar Conclusão
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
