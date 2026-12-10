import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  FormControl,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AddRounded,
  AttachFileRounded,
  AutoAwesomeRounded,
  CloseRounded,
  ContentCopyRounded,
  DeleteOutlineRounded,
  LinkRounded,
  LockRounded,
  OpenInNewRounded,
  SendRounded,
  UploadFileRounded,
  VerifiedUserRounded,
} from '@mui/icons-material';
import type {
  ApprovalStatus,
  Issue,
  IssueLink,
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
import { api, getAuthenticatedMediaUrl } from '../api';

interface IssueDrawerProps {
  issue: Issue | null;
  allIssues: Issue[];
  projects: Project[];
  users: User[];
  labels: Label[];
  sprints: Sprint[];
  releases: ReleaseVersion[];
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<Issue>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onDuplicate: (issue: Issue) => Promise<void>;
  onAddSubtask: (issueId: string, title: string) => Promise<void>;
  onToggleSubtask: (issueId: string, subtaskId: string) => Promise<void>;
  onDeleteSubtask: (issueId: string, subtaskId: string) => Promise<void>;
  onAddComment: (issueId: string, body: string) => Promise<void>;
  onAddAttachment?: (
    issueId: string,
    payload: { name: string; url?: string; dataBase64?: string; mimeType?: string }
  ) => Promise<void>;
  onRemoveAttachment?: (issueId: string, attId: string) => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function IssueDrawer({
  issue,
  allIssues,
  projects,
  users,
  labels,
  sprints,
  releases,
  onClose,
  onUpdate,
  onDelete,
  onDuplicate,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onAddComment,
  onAddAttachment,
  onRemoveAttachment,
  notify,
}: IssueDrawerProps) {
  const theme = useTheme();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [subtaskText, setSubtaskText] = useState('');
  const [commentText, setCommentText] = useState('');
  const [rovoBusy, setRovoBusy] = useState(false);

  // Links & Attachments draft
  const [linkType, setLinkType] = useState<IssueLink['type']>('blocks');
  const [linkTargetKey, setLinkTargetKey] = useState('');
  const [attachName, setAttachName] = useState('');
  const [attachUrl, setAttachUrl] = useState('');
  const [attBusy, setAttBusy] = useState(false);

  const mentionMatch = commentText.match(/(?:^|\s)@([^\s@]{0,20})$/);
  const mentionQuery = mentionMatch ? mentionMatch[1].toLowerCase() : null;
  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    return users
      .filter(
        (u) =>
          u.name.toLowerCase().includes(mentionQuery) ||
          u.email.toLowerCase().includes(mentionQuery)
      )
      .slice(0, 5);
  }, [mentionQuery, users]);

  useEffect(() => {
    if (issue) {
      setTitleDraft(issue.title);
      setDescDraft(issue.description || '');
    }
  }, [issue?.id, issue?.title, issue?.description]);

  if (!issue) return null;

  const currentProject = projects.find((p) => p.id === issue.projectId) || null;
  const wf = currentProject?.workflowConfig;
  const isLockedDone = Boolean(wf?.lockDoneIssues && issue.status === 'done');
  const canReopenDone = ['owner', 'admin'].includes(currentProject?.myRole || 'editor');
  const strictTransitions = Boolean(wf?.strictTransitions);
  const allowedTargets = strictTransitions ? wf?.allowedTransitions?.[issue.status] || null : null;

  const doneSubtasks = issue.subtasks.filter((s) => s.completed).length;
  const subtaskProgress =
    issue.subtasks.length > 0
      ? Math.round((doneSubtasks / issue.subtasks.length) * 100)
      : 0;

  const availableEpics = allIssues.filter(
    (i) => i.type === 'epic' && i.id !== issue.id
  );

  const toggleLabel = (labelId: string) => {
    const exists = issue.labelIds.includes(labelId);
    const next = exists
      ? issue.labelIds.filter((id) => id !== labelId)
      : [...issue.labelIds, labelId];
    onUpdate(issue.id, { labelIds: next });
  };

  const handleRovoFormat = async () => {
    setRovoBusy(true);
    try {
      const res = await api.rovoAssist({
        action: 'format_description',
        issueId: issue.id,
        title: titleDraft || issue.title,
        description: descDraft,
      });
      setDescDraft(res.result);
      await onUpdate(issue.id, { description: res.result });
      notify('Descrição estruturada com Rovo IA');
    } finally {
      setRovoBusy(false);
    }
  };

  const handleRovoAutoAssign = async () => {
    setRovoBusy(true);
    try {
      const res = await api.rovoAssist({
        action: 'auto_assign',
        projectId: issue.projectId,
        issueId: issue.id,
      });
      if (res.recommendedAssigneeId) {
        await onUpdate(issue.id, { assigneeId: res.recommendedAssigneeId });
      }
      notify(res.result);
    } finally {
      setRovoBusy(false);
    }
  };

  const handleAddLink = async () => {
    if (!linkTargetKey.trim()) return;
    const targetIssue = allIssues.find(
      (i) => i.identifier.toLowerCase() === linkTargetKey.trim().toLowerCase()
    );
    const newLink: IssueLink = {
      id: `lnk-${Date.now()}`,
      type: linkType,
      targetIssueId: targetIssue?.id || linkTargetKey.trim(),
      targetIdentifier: targetIssue?.identifier || linkTargetKey.trim().toUpperCase(),
      targetTitle: targetIssue?.title || 'Item externo',
    };
    const nextLinks = [...(issue.links || []), newLink];
    const patch: Partial<Issue> = { links: nextLinks };
    if (linkType === 'is_blocked_by') {
      patch.blockedBy = newLink.targetIdentifier;
    }
    await onUpdate(issue.id, patch);
    setLinkTargetKey('');
  };

  const handleRemoveLink = async (linkId: string) => {
    const nextLinks = (issue.links || []).filter((l) => l.id !== linkId);
    await onUpdate(issue.id, { links: nextLinks, blockedBy: null });
  };

  const handleAddAttachmentLink = async () => {
    const cleanUrl = attachUrl.trim();
    if (!cleanUrl || !onAddAttachment) return;
    setAttBusy(true);
    try {
      await onAddAttachment(issue.id, {
        name: attachName.trim() || cleanUrl,
        url: cleanUrl,
      });
      setAttachName('');
      setAttachUrl('');
    } finally {
      setAttBusy(false);
    }
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onAddAttachment) return;
    if (file.size > 4 * 1024 * 1024) {
      notify('Ficheiro excede o limite de 4 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setAttBusy(true);
      try {
        await onAddAttachment(issue.id, {
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          dataBase64: reader.result,
        });
      } finally {
        setAttBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAttachment = async (attId: string) => {
    if (onRemoveAttachment) {
      await onRemoveAttachment(issue.id, attId);
    } else {
      const nextAtt = (issue.attachments || []).filter((a) => a.id !== attId);
      await onUpdate(issue.id, { attachments: nextAtt });
    }
  };

  const insertMention = (user: User) => {
    if (mentionMatch === null) return;
    const prefix = commentText.slice(0, commentText.length - mentionMatch[1].length - 1);
    setCommentText(`${prefix}@${user.name.split(' ')[0]} `);
  };

  return (
    <Drawer
      anchor="right"
      open={Boolean(issue)}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100%', sm: 600 },
            bgcolor: 'background.paper',
            backgroundImage: 'none',
            display: 'flex',
            flexDirection: 'column',
            borderLeft: { xs: 'none', sm: `1px solid ${theme.palette.divider}` },
          },
        },
      }}
    >
      {/* Top Bar */}
      <Stack
        direction="row"
        sx={{ alignItems: "center", justifyContent: "space-between",
          px: 2.5,
          py: 1.5,
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <TypeIcon type={issue.type} size={15} />
          <Chip
            label={issue.identifier}
            size="small"
            onClick={() => {
              navigator.clipboard?.writeText(issue.identifier);
              notify(`ID ${issue.identifier} copiado`);
            }}
            sx={{
              fontFamily: '"JetBrains Mono", monospace',
              fontWeight: 700,
              fontSize: '0.73rem',
              bgcolor: alpha(theme.palette.primary.main, 0.14),
              color: 'primary.main',
            }}
          />
          {issue.approvalStatus && issue.approvalStatus !== 'none' && (
            <Chip
              icon={<VerifiedUserRounded sx={{ fontSize: '13px !important' }} />}
              label={
                issue.approvalStatus === 'approved'
                  ? 'Aprovado'
                  : issue.approvalStatus === 'rejected'
                  ? 'Rejeitado'
                  : 'Aprovação Pendente'
              }
              size="small"
              color={
                issue.approvalStatus === 'approved'
                  ? 'success'
                  : issue.approvalStatus === 'rejected'
                  ? 'error'
                  : 'warning'
              }
              sx={{ height: 21, fontSize: '0.66rem', fontWeight: 700 }}
            />
          )}
        </Stack>

        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Atribuir automaticamente pela carga da equipa (Rovo IA)">
            <IconButton size="small" onClick={handleRovoAutoAssign} disabled={rovoBusy}>
              <AutoAwesomeRounded fontSize="small" color="primary" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Duplicar item">
            <IconButton size="small" onClick={() => onDuplicate(issue)}>
              <ContentCopyRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Eliminar item">
            <IconButton
              size="small"
              color="error"
              onClick={() => {
                onDelete(issue.id);
                onClose();
              }}
            >
              <DeleteOutlineRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Fechar (Esc)">
            <IconButton size="small" onClick={onClose}>
              <CloseRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      {/* Main Content */}
      <Box sx={{ flex: 1, overflowY: 'auto', p: 2.5 }}>
        <Stack spacing={2.25}>
          {isLockedDone && (
            <Alert
              severity="warning"
              variant="outlined"
              icon={<LockRounded fontSize="small" />}
              sx={{ borderRadius: 2, fontSize: '0.78rem', fontWeight: 600 }}
            >
              Esta tarefa está Concluída e protegida pelo workflow.{' '}
              {canReopenDone
                ? 'Reabre o Estado abaixo antes de editar campos.'
                : 'Apenas Administradores podem reabri-la.'}
            </Alert>
          )}

          {/* Editable Title */}
          <TextField
            fullWidth
            multiline
            variant="standard"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => {
              if (titleDraft.trim() && titleDraft !== issue.title) {
                onUpdate(issue.id, { title: titleDraft.trim() });
              }
            }}
            slotProps={{
              input: {
                disableUnderline: true,
                sx: {
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.35,
                },
              },
            }}
          />

          {/* Description + Rovo AI Bar */}
          <Box>
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.6 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>
                Descrição & Critérios de Aceitação
              </Typography>
              <Button
                size="small"
                variant="text"
                startIcon={rovoBusy ? <CircularProgress size={12} /> : <AutoAwesomeRounded fontSize="small" />}
                onClick={handleRovoFormat}
                disabled={rovoBusy}
                sx={{ fontSize: '0.72rem', py: 0.2 }}
              >
                Formatar com Rovo IA
              </Button>
            </Stack>
            <TextField
              fullWidth
              multiline
              minRows={3}
              placeholder="Adicionar descrição detalhada, contexto técnico ou critérios de aceitação..."
              value={descDraft}
              onChange={(e) => setDescDraft(e.target.value)}
              onBlur={() => {
                if (descDraft !== issue.description) {
                  onUpdate(issue.id, { description: descDraft });
                }
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  fontSize: '0.84rem',
                  lineHeight: 1.55,
                  bgcolor: alpha(theme.palette.text.primary, 0.02),
                },
              }}
            />
          </Box>

          {/* Properties Grid (Jira Complete Hierarchy & Fields) */}
          <Box
            sx={{
              p: 1.75,
              borderRadius: 2.5,
              bgcolor: alpha(theme.palette.text.primary, 0.02),
              border: `1px solid ${theme.palette.divider}`,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 1.4,
            }}
          >
            {/* Status */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Estado (Workflow)
              </Typography>
              <Select
                value={issue.status}
                disabled={isLockedDone && !canReopenDone}
                onChange={(e) => onUpdate(issue.id, { status: e.target.value as IssueStatus })}
                sx={{ fontSize: '0.8rem' }}
              >
                {ISSUE_STATUSES.map((s) => {
                  const disallowed =
                    Boolean(allowedTargets) &&
                    s.value !== issue.status &&
                    !allowedTargets!.includes(s.value);
                  return (
                    <MenuItem
                      key={s.value}
                      value={s.value}
                      disabled={disallowed}
                      sx={{ gap: 1, fontSize: '0.8rem' }}
                    >
                      <StatusIcon status={s.value} size={14} />
                      {s.label}
                      {disallowed ? ' (Restrito)' : ''}
                    </MenuItem>
                  );
                })}
              </Select>
            </FormControl>

            {/* Priority */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Prioridade
              </Typography>
              <Select
                value={issue.priority}
                onChange={(e) => onUpdate(issue.id, { priority: e.target.value as IssuePriority })}
                sx={{ fontSize: '0.8rem' }}
              >
                {ISSUE_PRIORITIES.map((p) => (
                  <MenuItem key={p.value} value={p.value} sx={{ gap: 1, fontSize: '0.8rem' }}>
                    <PriorityIcon priority={p.value} size={14} />
                    {p.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Type */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Tipo de Item
              </Typography>
              <Select
                value={issue.type}
                onChange={(e) => onUpdate(issue.id, { type: e.target.value as IssueType })}
                sx={{ fontSize: '0.8rem' }}
              >
                {ISSUE_TYPES.map((t) => (
                  <MenuItem key={t.value} value={t.value} sx={{ gap: 1, fontSize: '0.8rem' }}>
                    <TypeIcon type={t.value} size={14} />
                    {t.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Epic Parent */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Épico Associado (Hierarquia)
              </Typography>
              <Select
                value={issue.epicId || 'none'}
                onChange={(e) =>
                  onUpdate(issue.id, {
                    epicId: e.target.value === 'none' ? null : e.target.value,
                  })
                }
                sx={{ fontSize: '0.8rem' }}
              >
                <MenuItem value="none">Sem Épico</MenuItem>
                {availableEpics.map((ep) => (
                  <MenuItem key={ep.id} value={ep.id} sx={{ fontSize: '0.8rem' }}>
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
              <Select
                value={issue.assigneeId || 'unassigned'}
                onChange={(e) =>
                  onUpdate(issue.id, {
                    assigneeId: e.target.value === 'unassigned' ? null : e.target.value,
                  })
                }
                sx={{ fontSize: '0.8rem' }}
              >
                <MenuItem value="unassigned">Sem responsável</MenuItem>
                {users.map((u) => (
                  <MenuItem key={u.id} value={u.id} sx={{ gap: 1, fontSize: '0.8rem' }}>
                    <Avatar sx={{ width: 18, height: 18, fontSize: '0.6rem', bgcolor: u.color }}>
                      {u.initials}
                    </Avatar>
                    {u.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Project */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Espaço / Projeto
              </Typography>
              <Select
                value={issue.projectId}
                onChange={(e) => onUpdate(issue.id, { projectId: e.target.value })}
                sx={{ fontSize: '0.8rem' }}
              >
                {projects.map((p) => (
                  <MenuItem key={p.id} value={p.id} sx={{ fontSize: '0.8rem' }}>
                    {p.name} ({p.key})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Sprint */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Sprint / Ciclo
              </Typography>
              <Select
                value={issue.sprintId || 'none'}
                onChange={(e) =>
                  onUpdate(issue.id, {
                    sprintId: e.target.value === 'none' ? null : e.target.value,
                  })
                }
                sx={{ fontSize: '0.8rem' }}
              >
                <MenuItem value="none">Backlog (Sem Sprint)</MenuItem>
                {sprints.map((s) => (
                  <MenuItem key={s.id} value={s.id} sx={{ fontSize: '0.8rem' }}>
                    {s.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Release / Fix Version */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Versão / Release
              </Typography>
              <Select
                value={issue.releaseId || 'none'}
                onChange={(e) =>
                  onUpdate(issue.id, {
                    releaseId: e.target.value === 'none' ? null : e.target.value,
                  })
                }
                sx={{ fontSize: '0.8rem' }}
              >
                <MenuItem value="none">Sem Versão</MenuItem>
                {releases.map((r) => (
                  <MenuItem key={r.id} value={r.id} sx={{ fontSize: '0.8rem' }}>
                    {r.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Story Points Estimate */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Estimativa (Story Points)
              </Typography>
              <Select
                value={issue.estimate ?? 'none'}
                onChange={(e) =>
                  onUpdate(issue.id, {
                    estimate: e.target.value === 'none' ? null : Number(e.target.value),
                  })
                }
                sx={{ fontSize: '0.8rem' }}
              >
                <MenuItem value="none">Não estimado</MenuItem>
                {ESTIMATE_OPTIONS.map((pt) => (
                  <MenuItem key={pt} value={pt} sx={{ fontSize: '0.8rem' }}>
                    {pt} pontos
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Time Tracking (Hours) */}
            <Stack direction="row" spacing={1}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4, display: 'block' }}>
                  Horas Registadas
                </Typography>
                <TextField
                  size="small"
                  type="number"
                  value={issue.timeSpentHours ?? 0}
                  onChange={(e) =>
                    onUpdate(issue.id, { timeSpentHours: Math.max(0, Number(e.target.value)) })
                  }
                  sx={{ '& .MuiInputBase-input': { fontSize: '0.8rem' } }}
                />
              </Box>
              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4, display: 'block' }}>
                  Horas Estimadas
                </Typography>
                <TextField
                  size="small"
                  type="number"
                  value={issue.timeEstimateHours ?? 0}
                  onChange={(e) =>
                    onUpdate(issue.id, { timeEstimateHours: Math.max(0, Number(e.target.value)) })
                  }
                  sx={{ '& .MuiInputBase-input': { fontSize: '0.8rem' } }}
                />
              </Box>
            </Stack>

            {/* Start Date */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Data de Início (Cronograma)
              </Typography>
              <TextField
                size="small"
                type="date"
                value={issue.startDate || ''}
                onChange={(e) =>
                  onUpdate(issue.id, { startDate: e.target.value || null })
                }
                sx={{ '& .MuiInputBase-input': { fontSize: '0.8rem' } }}
              />
            </FormControl>

            {/* Due Date */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Data Limite (Prazo)
              </Typography>
              <TextField
                size="small"
                type="date"
                value={issue.dueDate || ''}
                onChange={(e) =>
                  onUpdate(issue.id, { dueDate: e.target.value || null })
                }
                sx={{ '& .MuiInputBase-input': { fontSize: '0.8rem' } }}
              />
            </FormControl>

            {/* Workflow Approval */}
            <FormControl size="small" fullWidth>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4 }}>
                Aprovação de Workflow
              </Typography>
              <Select
                value={issue.approvalStatus || 'none'}
                onChange={(e) =>
                  onUpdate(issue.id, { approvalStatus: e.target.value as ApprovalStatus })
                }
                sx={{ fontSize: '0.8rem' }}
              >
                <MenuItem value="none">Não requer aprovação</MenuItem>
                <MenuItem value="pending">Aguarda aprovação</MenuItem>
                <MenuItem value="approved">Aprovado</MenuItem>
                <MenuItem value="rejected">Rejeitado</MenuItem>
              </Select>
            </FormControl>

            {/* Component & Environment */}
            <Stack direction="row" spacing={1}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4, display: 'block' }}>
                  Componente
                </Typography>
                <TextField
                  size="small"
                  placeholder="Ex: Core API"
                  value={issue.component || ''}
                  onChange={(e) => onUpdate(issue.id, { component: e.target.value || null })}
                  sx={{ '& .MuiInputBase-input': { fontSize: '0.8rem' } }}
                />
              </Box>
              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.4, display: 'block' }}>
                  Ambiente
                </Typography>
                <TextField
                  size="small"
                  placeholder="Ex: Produção"
                  value={issue.environment || ''}
                  onChange={(e) => onUpdate(issue.id, { environment: e.target.value || null })}
                  sx={{ '& .MuiInputBase-input': { fontSize: '0.8rem' } }}
                />
              </Box>
            </Stack>
          </Box>

          {/* Labels Multi-Select */}
          <Box>
            <Typography
              variant="caption"
              sx={{ color: 'text.secondary', fontWeight: 700, display: 'block', mb: 0.75 }}
            >
              ETIQUETAS
            </Typography>
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75 }}>
              {labels.map((l) => {
                const active = issue.labelIds.includes(l.id);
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

          <Divider />

          {/* Issue Links & Dependencies */}
          <Box>
            <Stack direction="row" spacing={0.8} sx={{ alignItems: "center", mb: 1 }}>
              <LinkRounded fontSize="small" color="primary" />
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700 }}>
                LIGAÇÕES ENTRE ITENS & DEPENDÊNCIAS ({(issue.links || []).length})
              </Typography>
            </Stack>

            <Stack spacing={0.6} sx={{ mb: 1.2 }}>
              {(issue.links || []).map((lnk) => (
                <Stack
                  key={lnk.id}
                  direction="row"
                  sx={{ justifyContent: "space-between", alignItems: "center",
                    px: 1.2,
                    py: 0.6,
                    borderRadius: 1.5,
                    bgcolor: alpha(theme.palette.text.primary, 0.03),
                  }}
                >
                  <Typography sx={{ fontSize: '0.77rem', fontWeight: 600 }}>
                    <Chip
                      label={
                        lnk.type === 'blocks'
                          ? 'Bloqueia'
                          : lnk.type === 'is_blocked_by'
                          ? 'Bloqueado por'
                          : lnk.type === 'duplicates'
                          ? 'Duplica'
                          : 'Relacionado com'
                      }
                      size="small"
                      sx={{ height: 18, fontSize: '0.62rem', mr: 1 }}
                    />
                    <strong>{lnk.targetIdentifier}</strong> · {lnk.targetTitle}
                  </Typography>
                  <IconButton size="small" onClick={() => handleRemoveLink(lnk.id)}>
                    <CloseRounded sx={{ fontSize: 14 }} />
                  </IconButton>
                </Stack>
              ))}
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Select
                size="small"
                value={linkType}
                onChange={(e) => setLinkType(e.target.value as IssueLink['type'])}
                sx={{ fontSize: '0.78rem', minWidth: { xs: '100%', sm: 145 } }}
              >
                <MenuItem value="blocks">Bloqueia</MenuItem>
                <MenuItem value="is_blocked_by">Bloqueado por</MenuItem>
                <MenuItem value="relates_to">Relacionado com</MenuItem>
                <MenuItem value="duplicates">Duplica</MenuItem>
              </Select>
              <Stack direction="row" spacing={1} sx={{ flex: 1 }}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Chave (ex: ENG-101)"
                  value={linkTargetKey}
                  onChange={(e) => setLinkTargetKey(e.target.value)}
                />
                <Button variant="outlined" size="small" onClick={handleAddLink} sx={{ flexShrink: 0 }}>
                  Ligar
                </Button>
              </Stack>
            </Stack>
          </Box>

          <Divider />

          {/* Subtasks Checklist */}
          <Box>
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700 }}>
                SUBTAREFAS ({doneSubtasks}/{issue.subtasks.length})
              </Typography>
              {issue.subtasks.length > 0 && (
                <Typography
                  variant="caption"
                  sx={{ fontFamily: '"JetBrains Mono", monospace', color: 'primary.main', fontWeight: 700 }}
                >
                  {subtaskProgress}%
                </Typography>
              )}
            </Stack>

            {issue.subtasks.length > 0 && (
              <LinearProgress
                variant="determinate"
                value={subtaskProgress}
                sx={{ mb: 1.5, height: 5, borderRadius: 3 }}
              />
            )}

            <Stack spacing={0.5} sx={{ mb: 1.5 }}>
              {issue.subtasks.map((st) => (
                <Stack
                  key={st.id}
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: "center",
                    px: 1,
                    py: 0.4,
                    borderRadius: 1.5,
                    '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.03) },
                  }}
                >
                  <Checkbox
                    size="small"
                    checked={st.completed}
                    onChange={() => onToggleSubtask(issue.id, st.id)}
                    sx={{ p: 0.4 }}
                  />
                  <Typography
                    variant="body2"
                    sx={{
                      flex: 1,
                      fontSize: '0.81rem',
                      textDecoration: st.completed ? 'line-through' : 'none',
                      color: st.completed ? 'text.secondary' : 'text.primary',
                    }}
                  >
                    {st.title}
                  </Typography>
                  <IconButton
                    size="small"
                    onClick={() => onDeleteSubtask(issue.id, st.id)}
                    sx={{ opacity: 0.6 }}
                  >
                    <CloseRounded sx={{ fontSize: 14 }} />
                  </IconButton>
                </Stack>
              ))}
            </Stack>

            <Stack direction="row" spacing={1}>
              <TextField
                fullWidth
                size="small"
                placeholder="Adicionar subtarefa..."
                value={subtaskText}
                onChange={(e) => setSubtaskText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && subtaskText.trim()) {
                    onAddSubtask(issue.id, subtaskText.trim());
                    setSubtaskText('');
                  }
                }}
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<AddRounded />}
                onClick={() => {
                  if (subtaskText.trim()) {
                    onAddSubtask(issue.id, subtaskText.trim());
                    setSubtaskText('');
                  }
                }}
              >
                Adicionar
              </Button>
            </Stack>
          </Box>

          <Divider />

          {/* Attachments Section */}
          <Box>
            <Stack direction="row" spacing={0.8} sx={{ alignItems: "center", mb: 1 }}>
              <AttachFileRounded fontSize="small" color="primary" />
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700 }}>
                ANEXOS & FICHEIROS ({(issue.attachments || []).length})
              </Typography>
            </Stack>

            <Stack spacing={0.6} sx={{ mb: 1.2 }}>
              {(issue.attachments || []).map((att) => (
                <Stack
                  key={att.id}
                  direction="row"
                  sx={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    px: 1.2,
                    py: 0.55,
                    borderRadius: 1.5,
                    bgcolor: alpha(theme.palette.text.primary, 0.03),
                  }}
                >
                  <Box
                    component="a"
                    href={att.url === '#' ? undefined : getAuthenticatedMediaUrl(att.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.75,
                      color: att.url === '#' ? 'text.primary' : 'primary.main',
                      textDecoration: 'none',
                      minWidth: 0,
                      '&:hover': att.url !== '#' ? { textDecoration: 'underline' } : undefined,
                    }}
                  >
                    <Typography noWrap sx={{ fontSize: '0.76rem', fontWeight: 600 }}>
                      {att.name}
                    </Typography>
                    <Typography component="span" variant="caption" sx={{ color: 'text.secondary', flexShrink: 0 }}>
                      ({att.sizeLabel})
                    </Typography>
                    {att.url && att.url !== '#' && <OpenInNewRounded sx={{ fontSize: 12, flexShrink: 0 }} />}
                  </Box>
                  <IconButton size="small" onClick={() => handleRemoveAttachment(att.id)}>
                    <CloseRounded sx={{ fontSize: 14 }} />
                  </IconButton>
                </Stack>
              ))}
            </Stack>

            <input
              ref={fileInputRef}
              type="file"
              hidden
              onChange={handleFilePicked}
            />
            <Stack spacing={0.85}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={0.85}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="https://... (Figma, Docs, PR)"
                  value={attachUrl}
                  onChange={(e) => setAttachUrl(e.target.value)}
                />
                <TextField
                  size="small"
                  placeholder="Título (opcional)"
                  value={attachName}
                  onChange={(e) => setAttachName(e.target.value)}
                  sx={{ width: { xs: '100%', sm: 155 } }}
                />
                <Button
                  variant="outlined"
                  size="small"
                  disabled={!attachUrl.trim() || attBusy}
                  onClick={handleAddAttachmentLink}
                  sx={{ flexShrink: 0, minHeight: 38 }}
                >
                  Ligar URL
                </Button>
              </Stack>
              <Button
                variant="outlined"
                size="small"
                disabled={attBusy}
                startIcon={<UploadFileRounded fontSize="small" />}
                onClick={() => fileInputRef.current?.click()}
                sx={{ alignSelf: 'flex-start', fontSize: '0.74rem' }}
              >
                {attBusy ? 'A carregar...' : 'Carregar ficheiro (máx. 4 MB)'}
              </Button>
            </Stack>
          </Box>

          <Divider />

          {/* Comments & Mentions Section */}
          <Box>
            <Typography
              variant="caption"
              sx={{ color: 'text.secondary', fontWeight: 700, display: 'block', mb: 1.25 }}
            >
              ATIVIDADE, COMENTÁRIOS & MENÇÕES ({issue.comments.length})
            </Typography>

            <Stack spacing={1.25} sx={{ mb: 2 }}>
              {issue.comments.map((c) => {
                const author = users.find((u) => u.id === c.authorId);
                return (
                  <Box
                    key={c.id}
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      bgcolor: alpha(theme.palette.text.primary, 0.025),
                      border: `1px solid ${theme.palette.divider}`,
                    }}
                  >
                    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.6 }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Avatar
                          sx={{
                            width: 20,
                            height: 20,
                            fontSize: '0.6rem',
                            bgcolor: author?.color || theme.palette.primary.main,
                          }}
                        >
                          {author?.initials || 'G'}
                        </Avatar>
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          {author?.name || 'Utilizador'}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.67rem' }}>
                        {new Date(c.createdAt).toLocaleString('pt-PT', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Typography>
                    </Stack>
                    <Typography variant="body2" sx={{ fontSize: '0.81rem', whiteSpace: 'pre-wrap' }}>
                      {c.body}
                    </Typography>
                  </Box>
                );
              })}
            </Stack>

            <Box sx={{ position: 'relative' }}>
              {mentionCandidates.length > 0 && (
                <Paper
                  elevation={4}
                  sx={{
                    position: 'absolute',
                    bottom: '100%',
                    left: 0,
                    right: 60,
                    mb: 0.75,
                    p: 0.5,
                    borderRadius: 2,
                    zIndex: 10,
                    border: `1px solid ${theme.palette.divider}`,
                  }}
                >
                  <Typography variant="caption" sx={{ px: 1, py: 0.35, display: 'block', fontWeight: 700, color: 'text.secondary' }}>
                    Mencionar membro
                  </Typography>
                  {mentionCandidates.map((u) => (
                    <Box
                      key={u.id}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        insertMention(u);
                      }}
                      sx={{
                        px: 1,
                        py: 0.6,
                        borderRadius: 1.5,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        cursor: 'pointer',
                        '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1) },
                      }}
                    >
                      <Avatar sx={{ width: 20, height: 20, fontSize: '0.6rem', bgcolor: u.color }}>
                        {u.initials}
                      </Avatar>
                      <Typography sx={{ fontSize: '0.77rem', fontWeight: 700 }}>{u.name}</Typography>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {u.roleTitle}
                      </Typography>
                    </Box>
                  ))}
                </Paper>
              )}

              <Stack direction="row" spacing={1}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Escrever comentário ou mencionar @colega..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && mentionCandidates.length > 0) {
                      e.preventDefault();
                      insertMention(mentionCandidates[0]);
                      return;
                    }
                    if (e.key === 'Enter' && !e.shiftKey && commentText.trim()) {
                      e.preventDefault();
                      onAddComment(issue.id, commentText.trim());
                      setCommentText('');
                    }
                  }}
                />
                <Button
                  variant="contained"
                  size="small"
                  endIcon={<SendRounded sx={{ fontSize: 14 }} />}
                  onClick={() => {
                    if (commentText.trim()) {
                      onAddComment(issue.id, commentText.trim());
                      setCommentText('');
                    }
                  }}
                >
                  Enviar
                </Button>
              </Stack>
            </Box>
          </Box>
        </Stack>
      </Box>
    </Drawer>
  );
}
