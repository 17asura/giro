import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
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
  Tab,
  Tabs,
  TextField,
  Typography,
  Zoom,
  alpha,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  AutoAwesomeRounded,
  CheckCircleRounded,
  CloseRounded,
  CreateNewFolderRounded,
  DeleteOutlineRounded,
  DevicesRounded,
  DownloadRounded,
  KeyboardRounded,
  PaletteRounded,
  PlayCircleOutlineRounded,
  SecurityRounded,
  SettingsRounded,
  TuneRounded,
} from '@mui/icons-material';
import { api } from '../api';
import type {
  BootstrapPayload,
  DensityMode,
  MotionLevel,
  Project,
  ProjectGroup,
  ProjectManagementStyle,
  ProjectTemplate,
  SessionInfo,
  User,
  UserPreferences,
  ViewMode,
  WorkflowConfig,
} from '../types';
import { DEFAULT_WORKFLOW_CONFIG, TEMPLATE_META } from '../types';
import { CUSTOM_ACCENT_SWATCHES, SELECTABLE_PALETTES, THEME_PALETTES, resolveActivePalette } from '../theme';

const VIVID_COLORS = ['#007CFF', '#38A3FF', '#0052CC', '#0091EA', '#00B8D9', '#2962FF'];

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const groups = [
    {
      title: 'Navegação & Geral',
      items: [
        ['Ctrl + K', 'Abrir Paleta de Comandos'],
        ['C', 'Criar novo item / ticket'],
        ['/', 'Focar pesquisa rápida'],
        ['Q', 'Alternar barra de consulta JQL'],
        ['[', 'Mostrar / ocultar barra lateral'],
        ['?', 'Abrir esta ajuda de atalhos'],
        ['Esc', 'Fechar painel ou limpar seleção'],
      ],
    },
    {
      title: 'Alternar Vistas',
      items: [
        ['G depois T', 'Ir para Triagem'],
        ['G depois B', 'Ir para Quadro Kanban'],
        ['G depois L', 'Ir para Lista'],
        ['G depois R', 'Ir para Cronograma (Roadmap)'],
        ['G depois C', 'Ir para Calendário'],
        ['G depois S', 'Ir para Sprints & Backlog'],
        ['G depois P', 'Ir para Painéis & Relatórios'],
        ['G depois A', 'Ir para Operações, Automações & Rovo IA'],
        ['G depois H', 'Ir para Histórico de Alterações'],
      ],
    },
    {
      title: 'Ações na Lista / Quadro',
      items: [
        ['J / ↓', 'Próximo item'],
        ['K / ↑', 'Item anterior'],
        ['Enter', 'Abrir inspetor do item focado'],
        ['X', 'Selecionar item para lote'],
      ],
    },
  ];

  return (
    <Dialog open={open} onClose={onClose} slots={{ transition: Zoom }} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <KeyboardRounded color="primary" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Atalhos de Velocidade
          </Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5}>
          {groups.map((g) => (
            <Box key={g.title}>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                {g.title}
              </Typography>
              <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden', mt: 0.5 }}>
                {g.items.map(([keys, desc]) => (
                  <Box
                    key={keys}
                    sx={{
                      px: 2,
                      py: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: 1,
                      borderColor: 'divider',
                      '&:last-child': { borderBottom: 0 },
                    }}
                  >
                    <Typography variant="body2" sx={{ fontSize: 13 }}>
                      {desc}
                    </Typography>
                    <Chip size="small" label={keys} className="font-mono" sx={{ fontSize: 11 }} />
                  </Box>
                ))}
              </Paper>
            </Box>
          ))}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

export function GroupModal({
  open,
  editingGroup,
  defaultParentId,
  groups,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  editingGroup: ProjectGroup | null;
  defaultParentId: string | null;
  groups: ProjectGroup[];
  onClose: () => void;
  onSave: (data: {
    id?: string;
    name: string;
    description: string;
    color: string;
    parentId: string | null;
  }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#007CFF');
  const [parentId, setParentId] = useState<string>('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      if (editingGroup) {
        setName(editingGroup.name);
        setDescription(editingGroup.description);
        setColor(editingGroup.color);
        setParentId(editingGroup.parentId || '');
      } else {
        setName('');
        setDescription('');
        setColor('#007CFF');
        setParentId(defaultParentId || '');
      }
    }
  }, [open, editingGroup, defaultParentId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await onSave({
        id: editingGroup?.id,
        name: name.trim(),
        description: description.trim(),
        color,
        parentId: parentId || null,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Erro ao guardar grupo');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      slots={{ transition: Zoom }}
      maxWidth="xs"
      fullWidth
      slotProps={{ paper: { component: 'form', onSubmit: handleSubmit } as any }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <CreateNewFolderRounded color="primary" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {editingGroup ? 'Editar Grupo' : 'Novo Grupo de Projetos'}
          </Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}

          <TextField
            autoFocus
            required
            fullWidth
            size="small"
            label="Nome do grupo"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Engenharia / Mobile"
          />

          <FormControl fullWidth size="small">
            <InputLabel>Grupo Pai (Hierarquia)</InputLabel>
            <Select
              label="Grupo Pai (Hierarquia)"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
            >
              <MenuItem value="">Raiz (Grupo Principal)</MenuItem>
              {groups
                .filter((g) => g.id !== editingGroup?.id)
                .map((g) => (
                  <MenuItem key={g.id} value={g.id}>
                    {g.name}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>

          <TextField
            fullWidth
            size="small"
            label="Descrição"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Cor viva do grupo
            </Typography>
            <Stack direction="row" spacing={1}>
              {VIVID_COLORS.map((c) => (
                <Box
                  key={c}
                  onClick={() => setColor(c)}
                  sx={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    bgcolor: c,
                    cursor: 'pointer',
                    border: color === c ? '3px solid #fff' : '2px solid transparent',
                    boxShadow: color === c ? `0 0 0 2px ${c}` : 'none',
                    transform: color === c ? 'scale(1.12)' : 'scale(1)',
                    transition: 'transform 140ms ease',
                  }}
                />
              ))}
            </Stack>
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'space-between', px: 2.5 }}>
        {editingGroup && onDelete ? (
          <Button
            color="error"
            size="small"
            startIcon={<DeleteOutlineRounded />}
            onClick={async () => {
              await onDelete(editingGroup.id);
              onClose();
            }}
          >
            Eliminar Grupo
          </Button>
        ) : (
          <Box />
        )}
        <Stack direction="row" spacing={1}>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="contained">
            Guardar
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

export function ProjectModal({
  open,
  editingProject,
  defaultGroupId,
  groups,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  editingProject: Project | null;
  defaultGroupId: string | null;
  groups: ProjectGroup[];
  onClose: () => void;
  onSave: (data: {
    id?: string;
    groupId: string | null;
    key: string;
    name: string;
    description: string;
    color: string;
    template: ProjectTemplate;
    managementStyle: ProjectManagementStyle;
    wipInProgress: number;
    wipInReview: number;
    workflowConfig: WorkflowConfig;
  }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}) {
  const [groupId, setGroupId] = useState<string>('');
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#007CFF');
  const [template, setTemplate] = useState<ProjectTemplate>('scrum');
  const [managementStyle, setManagementStyle] = useState<ProjectManagementStyle>('team_managed');
  const [wipInProgress, setWipInProgress] = useState(4);
  const [wipInReview, setWipInReview] = useState(3);
  const [workflowConfig, setWorkflowConfig] = useState<WorkflowConfig>(DEFAULT_WORKFLOW_CONFIG);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      if (editingProject) {
        setGroupId(editingProject.groupId || '');
        setKey(editingProject.key);
        setName(editingProject.name);
        setDescription(editingProject.description);
        setColor(editingProject.color);
        setTemplate(editingProject.template || 'scrum');
        setManagementStyle(editingProject.managementStyle || 'team_managed');
        setWipInProgress(editingProject.wipInProgress);
        setWipInReview(editingProject.wipInReview);
        setWorkflowConfig(editingProject.workflowConfig || DEFAULT_WORKFLOW_CONFIG);
      } else {
        setGroupId(defaultGroupId || '');
        setKey('');
        setName('');
        setDescription('');
        setColor('#007CFF');
        setTemplate('scrum');
        setManagementStyle('team_managed');
        setWipInProgress(4);
        setWipInReview(3);
        setWorkflowConfig(DEFAULT_WORKFLOW_CONFIG);
      }
    }
  }, [open, editingProject, defaultGroupId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await onSave({
        id: editingProject?.id,
        groupId: groupId || null,
        key: key.toUpperCase().replace(/[^A-Z0-9]/g, ''),
        name: name.trim(),
        description: description.trim(),
        color,
        template,
        managementStyle,
        wipInProgress,
        wipInReview,
        workflowConfig,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Erro ao guardar projeto');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      slots={{ transition: Zoom }}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { component: 'form', onSubmit: handleSubmit } as any }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <TuneRounded color="primary" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {editingProject ? `Configurar ${editingProject.key} & Workflow` : 'Novo Espaço / Projeto Ágil'}
          </Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <FormControl fullWidth size="small">
              <InputLabel>Modelo / Metodologia</InputLabel>
              <Select
                label="Modelo / Metodologia"
                value={template}
                onChange={(e) => setTemplate(e.target.value as ProjectTemplate)}
              >
                {(Object.keys(TEMPLATE_META) as ProjectTemplate[]).map((t) => (
                  <MenuItem key={t} value={t}>
                    {TEMPLATE_META[t].label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel>Tipo de Gestão</InputLabel>
              <Select
                label="Tipo de Gestão"
                value={managementStyle}
                onChange={(e) => setManagementStyle(e.target.value as ProjectManagementStyle)}
              >
                <MenuItem value="team_managed">Gerido pela Equipa (Autónomo)</MenuItem>
                <MenuItem value="company_managed">Gerido pela Empresa (Padronizado)</MenuItem>
              </Select>
            </FormControl>
          </Stack>

          <Typography variant="caption" color="text.secondary" sx={{ mt: '-8px !important' }}>
            {TEMPLATE_META[template].subtitle}
          </Typography>

          <FormControl fullWidth size="small">
            <InputLabel>Grupo de Projeto</InputLabel>
            <Select
              label="Grupo de Projeto"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
            >
              <MenuItem value="">Sem grupo (Raiz)</MenuItem>
              {groups.map((g) => (
                <MenuItem key={g.id} value={g.id}>
                  {g.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Stack direction="row" spacing={1.5}>
            <TextField
              required
              size="small"
              disabled={Boolean(editingProject)}
              label="Prefixo"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase().slice(0, 5))}
              placeholder="WEB"
              sx={{ width: 110 }}
              slotProps={{ htmlInput: { className: 'font-mono' } }}
            />
            <TextField
              required
              fullWidth
              size="small"
              label="Nome do projeto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Portal Web"
            />
          </Stack>

          <TextField
            fullWidth
            size="small"
            label="Descrição"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Cor do projeto
            </Typography>
            <Stack direction="row" spacing={1}>
              {VIVID_COLORS.map((c) => (
                <Box
                  key={c}
                  onClick={() => setColor(c)}
                  sx={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    bgcolor: c,
                    cursor: 'pointer',
                    border: color === c ? '3px solid #fff' : '2px solid transparent',
                    boxShadow: color === c ? `0 0 0 2px ${c}` : 'none',
                  }}
                />
              ))}
            </Stack>
          </Box>

          <Stack direction="row" spacing={1.5}>
            <TextField
              type="number"
              size="small"
              fullWidth
              label="Limite WIP · Em Curso"
              slotProps={{ htmlInput: { min: 1, max: 30 } }}
              value={wipInProgress}
              onChange={(e) => setWipInProgress(Number(e.target.value))}
            />
            <TextField
              type="number"
              size="small"
              fullWidth
              label="Limite WIP · Revisão"
              slotProps={{ htmlInput: { min: 1, max: 30 } }}
              value={wipInReview}
              onChange={(e) => setWipInReview(Number(e.target.value))}
            />
          </Stack>

          <Divider />

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 0.75 }}>
              REGRAS DO FLUXO DE TRABALHO (WORKFLOW)
            </Typography>
            <Stack spacing={0.5}>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={Boolean(workflowConfig.requireApprovalOnReview)}
                    onChange={(e) =>
                      setWorkflowConfig((wc) => ({
                        ...wc,
                        requireApprovalOnReview: e.target.checked,
                      }))
                    }
                  />
                }
                label={
                  <Typography variant="caption">
                    Exigir aprovação formal ao mover para Em Revisão
                  </Typography>
                }
              />
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={Boolean(workflowConfig.autoAssignCreatorOnInProgress)}
                    onChange={(e) =>
                      setWorkflowConfig((wc) => ({
                        ...wc,
                        autoAssignCreatorOnInProgress: e.target.checked,
                      }))
                    }
                  />
                }
                label={
                  <Typography variant="caption">
                    Atribuir automaticamente ao autor ao iniciar trabalho (Em Curso)
                  </Typography>
                }
              />
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={Boolean(workflowConfig.lockDoneIssues)}
                    onChange={(e) =>
                      setWorkflowConfig((wc) => ({
                        ...wc,
                        lockDoneIssues: e.target.checked,
                      }))
                    }
                  />
                }
                label={
                  <Typography variant="caption">
                    Bloquear edições em tarefas Concluídas (reabertura restrita a Admin)
                  </Typography>
                }
              />
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={Boolean(workflowConfig.strictTransitions)}
                    onChange={(e) =>
                      setWorkflowConfig((wc) => ({
                        ...wc,
                        strictTransitions: e.target.checked,
                      }))
                    }
                  />
                }
                label={
                  <Typography variant="caption">
                    Impor transições estritas de estado do fluxo (Triagem → Por Fazer → Curso → Revisão → Concluído)
                  </Typography>
                }
              />
            </Stack>
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'space-between', px: 2.5 }}>
        {editingProject && onDelete ? (
          <Button
            color="error"
            size="small"
            startIcon={<DeleteOutlineRounded />}
            onClick={async () => {
              await onDelete(editingProject.id);
              onClose();
            }}
          >
            Eliminar
          </Button>
        ) : (
          <Box />
        )}
        <Stack direction="row" spacing={1}>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="contained">
            Guardar
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

export function SettingsModal({
  open,
  onClose,
  currentUser,
  preferences,
  onUpdatePreferences,
  onUpdateProfile,
  snapshot,
  onLoadSample,
  onOpenTour,
  onNotify,
}: {
  open: boolean;
  onClose: () => void;
  currentUser: User;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  onUpdateProfile: (name: string, role: string) => Promise<void>;
  snapshot: BootstrapPayload;
  onLoadSample: () => Promise<void>;
  onOpenTour: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [tab, setTab] = useState<'themes' | 'account' | 'data'>('themes');
  const [nameDraft, setNameDraft] = useState(currentUser.name);
  const [roleDraft, setRoleDraft] = useState(currentUser.role || currentUser.roleTitle);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setNameDraft(currentUser.name);
      setRoleDraft(currentUser.role || currentUser.roleTitle);
      setCurPw('');
      setNewPw('');
      setPwMsg(null);
      setSessionsLoading(true);
      api
        .sessions()
        .then((res) => setSessions(res.sessions))
        .catch(() => {})
        .finally(() => setSessionsLoading(false));
    }
  }, [open, currentUser]);

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `giro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    try {
      await api.changePassword({ currentPassword: curPw, newPassword: newPw });
      setCurPw('');
      setNewPw('');
      setPwMsg({ text: 'Palavra-passe atualizada com sucesso!', type: 'success' });
    } catch (err: any) {
      setPwMsg({ text: err?.message || 'Erro ao atualizar palavra-passe', type: 'error' });
    }
  }

  if (!open) return null;

  return (
    <Dialog open={open} onClose={onClose} fullScreen={isMobile} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <SettingsRounded color="primary" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Definições, Temas &amp; Governação
          </Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>

      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab value="themes" icon={<PaletteRounded fontSize="small" />} iconPosition="start" label="Temas & Fluxo" />
        <Tab value="account" icon={<SecurityRounded fontSize="small" />} iconPosition="start" label="Conta & Segurança" />
        <Tab value="data" icon={<DownloadRounded fontSize="small" />} iconPosition="start" label="Dados & Governação" />
      </Tabs>

      <DialogContent sx={{ pt: 2.5 }}>
        {tab === 'themes' && (
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>
                Paletas Coerentes do Estúdio
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 1.15 }}>
                {SELECTABLE_PALETTES.map((pid) => {
                  const p = THEME_PALETTES[pid];
                  const active = !preferences.customAccent && preferences.themePalette === pid;
                  const grad = preferences.themeMode === 'dark' ? p.gradientDark : p.gradientLight;
                  return (
                    <Paper
                      key={pid}
                      role="button"
                      tabIndex={0}
                      onClick={() => onUpdatePreferences({ themePalette: pid, customAccent: null })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onUpdatePreferences({ themePalette: pid, customAccent: null });
                        }
                      }}
                      variant="outlined"
                      sx={{
                        p: 1.35,
                        borderRadius: 2.5,
                        cursor: 'pointer',
                        userSelect: 'none',
                        borderWidth: active ? 2 : 1,
                        borderColor: active ? p.primary : 'divider',
                        bgcolor: active ? alpha(p.primary, 0.1) : 'background.paper',
                        transition: 'all 160ms ease',
                      }}
                    >
                      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                          <Box sx={{ width: 42, height: 12, borderRadius: 2, background: grad }} />
                          <Box sx={{ width: 10, height: 12, borderRadius: 1, bgcolor: p.darkPaper, border: `1px solid ${alpha(p.primary, 0.35)}` }} />
                        </Stack>
                        {active && <CheckCircleRounded sx={{ fontSize: 17, color: p.primary }} />}
                      </Stack>
                      <Typography variant="body2" sx={{ fontWeight: 700, fontSize: 12.5 }}>
                        {p.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5, lineHeight: 1.3, display: 'block' }}>
                        {p.description}
                      </Typography>
                    </Paper>
                  );
                })}
              </Box>
            </Box>

            {/* Custom Accent Color Harmonizer */}
            <Paper
              variant="outlined"
              sx={{
                p: 1.5,
                borderRadius: 2.5,
                bgcolor: alpha(theme.palette.primary.main, 0.04),
                borderColor: alpha(theme.palette.primary.main, 0.25),
              }}
            >
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                sx={{ alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: 1.25 }}
              >
                <Box>
                  <Typography variant="caption" sx={{ fontWeight: 800, display: 'block', letterSpacing: '0.02em' }}>
                    Cor de Destaque Personalizada
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11 }}>
                    Ajusta botões, gráficos, bordas e fundos mantendo o contraste e estilo Giro
                  </Typography>
                </Box>

                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  {CUSTOM_ACCENT_SWATCHES.map((hex) => {
                    const currentResolved = resolveActivePalette(
                      preferences.themePalette,
                      preferences.customAccent
                    ).primary;
                    const selected = currentResolved.toUpperCase() === hex.toUpperCase();
                    return (
                      <Box
                        key={hex}
                        component="button"
                        type="button"
                        aria-label={`Selecionar cor ${hex}`}
                        onClick={() => onUpdatePreferences({ customAccent: hex })}
                        sx={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          border: selected ? '2px solid #FFFFFF' : '1px solid rgba(255,255,255,0.2)',
                          boxShadow: selected ? `0 0 0 2px ${hex}` : 'none',
                          bgcolor: hex,
                          cursor: 'pointer',
                          p: 0,
                          transition: 'transform 140ms ease',
                          '&:hover': { transform: 'scale(1.12)' },
                        }}
                      />
                    );
                  })}

                  <Box
                    component="label"
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.5,
                      px: 0.9,
                      py: 0.3,
                      borderRadius: 1.5,
                      border: `1px solid ${theme.palette.divider}`,
                      cursor: 'pointer',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                    }}
                  >
                    <input
                      type="color"
                      aria-label="Escolher cor personalizada"
                      value={
                        resolveActivePalette(preferences.themePalette, preferences.customAccent).primary
                      }
                      onChange={(e) => onUpdatePreferences({ customAccent: e.target.value.toUpperCase() })}
                      style={{
                        width: 18,
                        height: 18,
                        padding: 0,
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                      }}
                    />
                    <span className="font-mono">
                      {resolveActivePalette(preferences.themePalette, preferences.customAccent).primary}
                    </span>
                  </Box>

                  {preferences.customAccent && (
                    <Button
                      size="small"
                      onClick={() => onUpdatePreferences({ customAccent: null })}
                      sx={{ fontSize: '0.68rem', minWidth: 0, px: 0.8 }}
                    >
                      Repor
                    </Button>
                  )}
                </Stack>
              </Stack>
            </Paper>

            <Divider />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <FormControl fullWidth size="small">
                <InputLabel>Modo de Cor</InputLabel>
                <Select
                  label="Modo de Cor"
                  value={preferences.themeMode}
                  onChange={(e) =>
                    onUpdatePreferences({ themeMode: e.target.value as 'dark' | 'light' })
                  }
                >
                  <MenuItem value="dark">Escuro (Obsidiana + Acento Vivo)</MenuItem>
                  <MenuItem value="light">Claro (Limpo + Acento Vivo)</MenuItem>
                </Select>
              </FormControl>

              <FormControl fullWidth size="small">
                <InputLabel>Animações Dinâmicas</InputLabel>
                <Select
                  label="Animações Dinâmicas"
                  value={preferences.motionLevel}
                  onChange={(e) =>
                    onUpdatePreferences({ motionLevel: e.target.value as MotionLevel })
                  }
                >
                  <MenuItem value="dynamic">Dinâmicas (Completas)</MenuItem>
                  <MenuItem value="subtle">Suaves</MenuItem>
                  <MenuItem value="reduced">Reduzidas (Instantâneo)</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <FormControl fullWidth size="small">
                <InputLabel>Densidade da Interface</InputLabel>
                <Select
                  label="Densidade da Interface"
                  value={preferences.density}
                  onChange={(e) =>
                    onUpdatePreferences({ density: e.target.value as DensityMode })
                  }
                >
                  <MenuItem value="comfortable">Confortável</MenuItem>
                  <MenuItem value="compact">Compacto (Alta Densidade)</MenuItem>
                </Select>
              </FormControl>

              <FormControl fullWidth size="small">
                <InputLabel>Vista Inicial Padrão</InputLabel>
                <Select
                  label="Vista Inicial Padrão"
                  value={preferences.defaultView}
                  onChange={(e) =>
                    onUpdatePreferences({ defaultView: e.target.value as ViewMode })
                  }
                >
                  <MenuItem value="board">Quadro Kanban</MenuItem>
                  <MenuItem value="list">Lista de Itens</MenuItem>
                  <MenuItem value="roadmap">Cronograma (Roadmap)</MenuItem>
                  <MenuItem value="calendar">Calendário</MenuItem>
                  <MenuItem value="triage">Triagem Rápida</MenuItem>
                  <MenuItem value="sprints">Sprints &amp; Backlog</MenuItem>
                  <MenuItem value="reports">Relatórios Ágeis</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <Stack spacing={0.5}>
              <FormControlLabel
                control={
                  <Switch
                    checked={preferences.showTriageOnBoard}
                    onChange={(e) => onUpdatePreferences({ showTriageOnBoard: e.target.checked })}
                  />
                }
                label={<Typography variant="body2">Mostrar coluna de Triagem no Quadro Kanban</Typography>}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={preferences.confirmDelete}
                    onChange={(e) => onUpdatePreferences({ confirmDelete: e.target.checked })}
                  />
                }
                label={<Typography variant="body2">Pedir confirmação antes de eliminar itens</Typography>}
              />
            </Stack>
          </Stack>
        )}

        {tab === 'account' && (
          <Stack spacing={3}>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 1.5 }}>
                Perfil ({currentUser.email})
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField
                  fullWidth
                  size="small"
                  label="Nome"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Função"
                  value={roleDraft}
                  onChange={(e) => setRoleDraft(e.target.value)}
                />
              </Stack>
              <Stack direction="row" sx={{ justifyContent: 'flex-end', mt: 1.25 }}>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={async () => {
                    await onUpdateProfile(nameDraft, roleDraft);
                    onNotify('Perfil atualizado', 'success');
                  }}
                >
                  Guardar Perfil
                </Button>
              </Stack>
            </Box>

            <Divider />

            <Box component="form" onSubmit={handlePasswordSave}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 1.5 }}>
                Alterar Palavra-passe (Scrypt Seguro)
              </Typography>
              {pwMsg && (
                <Alert severity={pwMsg.type} sx={{ mb: 1.5 }}>
                  {pwMsg.text}
                </Alert>
              )}
              <Stack spacing={1.5}>
                <TextField
                  required
                  fullWidth
                  size="small"
                  type="password"
                  label="Palavra-passe atual"
                  value={curPw}
                  onChange={(e) => setCurPw(e.target.value)}
                />
                <TextField
                  required
                  fullWidth
                  size="small"
                  type="password"
                  label="Nova palavra-passe (mín. 8 caracteres)"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                />
                <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                  <Button type="submit" size="small" variant="contained">
                    Atualizar Palavra-passe
                  </Button>
                </Stack>
              </Stack>
            </Box>

            <Divider />

            <Box>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 1.25 }}>
                <DevicesRounded fontSize="small" color="primary" />
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  SESSÕES ATIVAS &amp; DISPOSITIVOS ({sessions.length})
                </Typography>
              </Stack>
              <Stack spacing={0.85}>
                {sessionsLoading && sessions.length === 0 ? (
                  <Typography variant="caption" color="text.secondary">
                    A carregar sessões...
                  </Typography>
                ) : (
                  sessions.map((s) => (
                    <Paper
                      key={s.id}
                      variant="outlined"
                      sx={{
                        p: 1.2,
                        borderRadius: 2,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                        bgcolor: s.isCurrent ? alpha(theme.palette.primary.main, 0.06) : undefined,
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                          <Typography variant="caption" noWrap sx={{ fontWeight: 700, maxWidth: 260 }}>
                            {s.userAgent}
                          </Typography>
                          {s.isCurrent && (
                            <Chip label="Atual" size="small" color="success" sx={{ height: 17, fontSize: '0.6rem', fontWeight: 700 }} />
                          )}
                        </Stack>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.67rem', display: 'block' }}>
                          Última atividade: {new Date(s.lastActiveAt).toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </Typography>
                      </Box>
                      {!s.isCurrent && (
                        <Button
                          size="small"
                          color="error"
                          variant="outlined"
                          onClick={async () => {
                            try {
                              const res = await api.revokeSession(s.id);
                              setSessions(res.sessions);
                              onNotify('Sessão terminada com sucesso.', 'success');
                            } catch (err: any) {
                              onNotify(err?.message || 'Erro ao terminar sessão.', 'error');
                            }
                          }}
                          sx={{ flexShrink: 0, fontSize: '0.7rem', py: 0.25 }}
                        >
                          Terminar
                        </Button>
                      )}
                    </Paper>
                  ))
                )}
              </Stack>
            </Box>
          </Stack>
        )}

        {tab === 'data' && (
          <Stack spacing={2}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: alpha(theme.palette.action.hover, 0.25) }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Base de Dados SQLite Local (WAL)
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {snapshot.groups.length} grupos hierárquicos · {snapshot.projects.length} projetos ·{' '}
                {snapshot.sprints.length} sprints · {snapshot.issues.length} itens guardados em disco com sincronização SSE em tempo real.
              </Typography>
            </Paper>

            <Divider />

            <Button
              fullWidth
              variant="outlined"
              startIcon={<DownloadRounded />}
              onClick={handleExportJson}
              sx={{ justifyContent: 'flex-start', py: 1.25 }}
            >
              Exportar Backup Completo em JSON
            </Button>

            <Button
              fullWidth
              variant="outlined"
              color="primary"
              startIcon={<AutoAwesomeRounded />}
              onClick={async () => {
                await onLoadSample();
                onClose();
              }}
              sx={{ justifyContent: 'flex-start', py: 1.25 }}
            >
              Carregar Projeto de Exemplo (Opcional)
            </Button>

            <Button
              fullWidth
              variant="outlined"
              startIcon={<PlayCircleOutlineRounded />}
              onClick={() => {
                onClose();
                onOpenTour();
              }}
              sx={{ justifyContent: 'flex-start', py: 1.25 }}
            >
              Rever Tour Guiado do Giro
            </Button>
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
}
