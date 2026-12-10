import { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AddRounded,
  AutoAwesomeRounded,
  BoltRounded,
  CheckCircleRounded,
  DeleteOutlineRounded,
  DescriptionRounded,
  DynamicFormRounded,
  ExtensionRounded,
  MenuBookRounded,
  RocketLaunchRounded,
  SupportAgentRounded,
} from '@mui/icons-material';
import type {
  AutomationRule,
  IntakeForm,
  Issue,
  IssuePriority,
  IssueType,
  KnowledgeArticle,
  Project,
  ReleaseVersion,
} from '../types';
import { ISSUE_PRIORITIES, ISSUE_TYPES } from '../types';
import { api } from '../api';
import { PriorityIcon, StatusIcon, TypeIcon } from './Icons';

interface OperationsViewProps {
  activeProject: Project | null;
  projects: Project[];
  issues: Issue[];
  releases: ReleaseVersion[];
  automations: AutomationRule[];
  intakeForms: IntakeForm[];
  kbArticles: KnowledgeArticle[];
  onSelectIssue: (id: string) => void;
  onUpdateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  onApplyJql: (jql: string) => void;
  onRefreshData: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function OperationsView({
  activeProject,
  projects,
  issues,
  releases,
  automations,
  intakeForms,
  kbArticles,
  onSelectIssue,
  onUpdateProject,
  onApplyJql,
  onRefreshData,
  notify,
}: OperationsViewProps) {
  const theme = useTheme();
  const [tab, setTab] = useState<'automations' | 'releases' | 'forms' | 'itsm' | 'rovo'>('automations');

  const targetProject = activeProject || projects[0] || null;

  // Automation form state
  const [ruleName, setRuleName] = useState('');
  const [ruleTrigger, setRuleTrigger] = useState<AutomationRule['trigger']>('issue_created');
  const [ruleCondition, setRuleCondition] = useState('priority = urgent');
  const [ruleAction, setRuleAction] = useState<AutomationRule['action']>('move_to_in_progress');

  // Release form state
  const [relName, setRelName] = useState('');
  const [relDesc, setRelDesc] = useState('');
  const [relDate, setRelDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));

  // Intake form submission state
  const [selectedFormId, setSelectedFormId] = useState<string>('');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqPriority, setReqPriority] = useState<IssuePriority>('medium');
  const [newFormTitle, setNewFormTitle] = useState('');
  const [newFormType, setNewFormType] = useState<IssueType>('service_request');

  // KB article state
  const [kbTitle, setKbTitle] = useState('');
  const [kbCategory, setKbCategory] = useState('Operações & SRE');
  const [kbContent, setKbContent] = useState('');

  // Rovo AI state
  const [rovoPrompt, setRovoPrompt] = useState('');
  const [rovoOutput, setRovoOutput] = useState<string>('');
  const [rovoSuggestedJql, setRovoSuggestedJql] = useState<string>('');
  const [rovoBusy, setRovoBusy] = useState(false);

  const handleCreateRule = async () => {
    if (!targetProject || !ruleName.trim()) return;
    try {
      await api.createAutomation({
        projectId: targetProject.id,
        name: ruleName.trim(),
        trigger: ruleTrigger,
        conditionText: ruleCondition.trim() || 'Sempre',
        action: ruleAction,
      });
      setRuleName('');
      await onRefreshData();
      notify('Regra de automação criada com sucesso', 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao criar automação', 'error');
    }
  };

  const handleToggleRule = async (rule: AutomationRule) => {
    try {
      await api.toggleAutomation(rule.id, !rule.enabled);
      await onRefreshData();
      notify(`Automação "${rule.name}" ${!rule.enabled ? 'ativada' : 'pausada'}`, 'info');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao atualizar automação', 'error');
    }
  };

  const handleDeleteRule = async (id: string) => {
    try {
      await api.deleteAutomation(id);
      await onRefreshData();
      notify('Automação removida', 'info');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao remover automação', 'error');
    }
  };

  const handleCreateRelease = async () => {
    if (!targetProject || !relName.trim()) return;
    try {
      await api.createRelease({
        projectId: targetProject.id,
        name: relName.trim(),
        description: relDesc.trim(),
        releaseDate: relDate || null,
        status: 'planned',
      });
      setRelName('');
      setRelDesc('');
      await onRefreshData();
      notify(`Versão ${relName.trim()} criada`, 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao criar versão', 'error');
    }
  };

  const handleReleaseStatusChange = async (rel: ReleaseVersion, nextStatus: ReleaseVersion['status']) => {
    try {
      await api.updateRelease(rel.id, { status: nextStatus });
      await onRefreshData();
      notify(`Versão ${rel.name} atualizada para ${nextStatus === 'released' ? 'Lançada' : 'Em Curso'}`, 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao atualizar versão', 'error');
    }
  };

  const handleDeleteRelease = async (id: string) => {
    try {
      await api.deleteRelease(id);
      await onRefreshData();
      notify('Versão eliminada', 'info');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao eliminar versão', 'error');
    }
  };

  const handleCreateForm = async () => {
    if (!targetProject || !newFormTitle.trim()) return;
    try {
      await api.createForm({
        projectId: targetProject.id,
        title: newFormTitle.trim(),
        description: 'Formulário estruturado de recolha de pedidos',
        targetType: newFormType,
        defaultPriority: 'high',
      });
      setNewFormTitle('');
      await onRefreshData();
      notify('Formulário de recolha criado', 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao criar formulário', 'error');
    }
  };

  const handleSubmitFormRequest = async () => {
    const form = intakeForms.find((f) => f.id === selectedFormId) || intakeForms[0];
    if (!form || !reqTitle.trim()) return;
    try {
      const res = await api.submitForm(form.id, {
        title: reqTitle.trim(),
        description: reqDesc.trim(),
        priority: reqPriority,
      });
      setReqTitle('');
      setReqDesc('');
      await onRefreshData();
      notify(`Pedido submetido: ${res.issue.identifier}`, 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao submeter pedido', 'error');
    }
  };

  const handleCreateKb = async () => {
    if (!targetProject || !kbTitle.trim() || !kbContent.trim()) return;
    try {
      await api.createKbArticle({
        projectId: targetProject.id,
        title: kbTitle.trim(),
        category: kbCategory.trim() || 'Geral',
        content: kbContent.trim(),
        tags: ['ITSM', 'Runbook'],
      });
      setKbTitle('');
      setKbContent('');
      await onRefreshData();
      notify('Artigo adicionado à Base de Conhecimento', 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao criar artigo', 'error');
    }
  };

  const handleDeleteKb = async (id: string) => {
    try {
      await api.deleteKbArticle(id);
      await onRefreshData();
      notify('Artigo removido', 'info');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao remover artigo', 'error');
    }
  };

  const handleRunRovoAction = async (
    action: 'format_description' | 'analyze_risks' | 'status_update' | 'jql_translate' | 'auto_assign'
  ) => {
    setRovoBusy(true);
    setRovoSuggestedJql('');
    try {
      const res = await api.rovoAssist({
        action,
        projectId: targetProject?.id,
        title: rovoPrompt || targetProject?.name,
        prompt: rovoPrompt,
      });
      setRovoOutput(res.result);
      if (res.suggestedJql) {
        setRovoSuggestedJql(res.suggestedJql);
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Erro ao contactar Rovo IA', 'error');
    } finally {
      setRovoBusy(false);
    }
  };

  const itsmIssues = issues.filter((i) =>
    ['incident', 'service_request', 'change', 'bug'].includes(i.type)
  );

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 }, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* Top Hub Header with Tabs */}
      <Paper sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
        <Box sx={{ p: 2, pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                display: 'grid',
                placeItems: 'center',
                bgcolor: alpha(theme.palette.primary.main, 0.14),
                color: 'primary.main',
              }}
            >
              <BoltRounded />
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontSize: '1.02rem', fontWeight: 800 }}>
                Centro de Operações Jira, Automações, ITSM & Rovo IA
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Regras sem código, gestão de lançamentos, formulários de pedidos, Service Management e inteligência artificial
              </Typography>
            </Box>
          </Stack>
        </Box>

        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            px: 2,
            borderTop: `1px solid ${theme.palette.divider}`,
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '0.82rem',
              minHeight: 46,
            },
          }}
        >
          <Tab value="automations" icon={<BoltRounded fontSize="small" />} iconPosition="start" label={`Automações (${automations.length})`} />
          <Tab value="releases" icon={<RocketLaunchRounded fontSize="small" />} iconPosition="start" label={`Lançamentos & Versões (${releases.length})`} />
          <Tab value="forms" icon={<DynamicFormRounded fontSize="small" />} iconPosition="start" label={`Formulários (${intakeForms.length})`} />
          <Tab value="itsm" icon={<SupportAgentRounded fontSize="small" />} iconPosition="start" label={`ITSM & Base de Conhecimento (${kbArticles.length})`} />
          <Tab value="rovo" icon={<AutoAwesomeRounded fontSize="small" />} iconPosition="start" label="Rovo IA & Ecossistema" />
        </Tabs>
      </Paper>

      {/* TAB 1: AUTOMATIONS */}
      {tab === 'automations' && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.3fr 0.9fr' }, gap: 2 }}>
          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Typography sx={{ fontSize: '0.92rem', fontWeight: 800, mb: 1.5 }}>
              Regras de Automação Sem Código Ativas
            </Typography>
            <Stack spacing={1.2}>
              {automations.length === 0 ? (
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Nenhuma regra criada neste espaço. Crie uma regra ao lado para automatizar fluxos.
                </Typography>
              ) : (
                automations.map((rule) => (
                  <Box
                    key={rule.id}
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      border: `1px solid ${theme.palette.divider}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1.5,
                    }}
                  >
                    <Box sx={{ flex: 1 }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Typography sx={{ fontSize: '0.84rem', fontWeight: 700 }}>{rule.name}</Typography>
                        <Chip
                          label={`${rule.runCount} execuções`}
                          size="small"
                          sx={{ height: 19, fontSize: '0.64rem', fontWeight: 700 }}
                        />
                      </Stack>
                      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.4 }}>
                        <strong>QUANDO:</strong> {rule.trigger} · <strong>SE:</strong> {rule.conditionText} · <strong>ENTÃO:</strong> {rule.action}
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                      <Switch
                        size="small"
                        checked={rule.enabled}
                        onChange={() => handleToggleRule(rule)}
                      />
                      <IconButton size="small" onClick={() => handleDeleteRule(rule.id)}>
                        <DeleteOutlineRounded fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Box>
                ))
              )}
            </Stack>
          </Paper>

          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Typography sx={{ fontSize: '0.92rem', fontWeight: 800, mb: 1.5 }}>
              Criar Nova Regra (Gatilho → Condição → Ação)
            </Typography>
            <Stack spacing={1.5}>
              <TextField
                size="small"
                label="Nome da Regra"
                placeholder="Ex: Escalar incidentes urgentes"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                fullWidth
              />
              <FormControl size="small" fullWidth>
                <InputLabel>Gatilho (Trigger)</InputLabel>
                <Select
                  label="Gatilho (Trigger)"
                  value={ruleTrigger}
                  onChange={(e) => setRuleTrigger(e.target.value as AutomationRule['trigger'])}
                >
                  <MenuItem value="issue_created">Quando um item é criado</MenuItem>
                  <MenuItem value="status_changed">Quando o estado muda</MenuItem>
                  <MenuItem value="priority_urgent">Quando a prioridade passa a Urgente</MenuItem>
                  <MenuItem value="sprint_started">Quando um sprint é iniciado</MenuItem>
                </Select>
              </FormControl>

              <TextField
                size="small"
                label="Condição (Filtro)"
                value={ruleCondition}
                onChange={(e) => setRuleCondition(e.target.value)}
                fullWidth
              />

              <FormControl size="small" fullWidth>
                <InputLabel>Ação Automática</InputLabel>
                <Select
                  label="Ação Automática"
                  value={ruleAction}
                  onChange={(e) => setRuleAction(e.target.value as AutomationRule['action'])}
                >
                  <MenuItem value="move_to_in_progress">Mover estado para Em Curso</MenuItem>
                  <MenuItem value="assign_lead">Atribuir automaticamente ao responsável do projeto</MenuItem>
                  <MenuItem value="require_approval">Exigir aprovação formal de workflow</MenuItem>
                  <MenuItem value="add_comment">Publicar comentário automático de SLA</MenuItem>
                </Select>
              </FormControl>

              <Button
                variant="contained"
                startIcon={<AddRounded />}
                onClick={handleCreateRule}
                disabled={!ruleName.trim() || !targetProject}
              >
                Ativar Regra de Automação
              </Button>
            </Stack>
          </Paper>
        </Box>
      )}

      {/* TAB 2: RELEASES */}
      {tab === 'releases' && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.3fr 0.9fr' }, gap: 2 }}>
          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Typography sx={{ fontSize: '0.92rem', fontWeight: 800, mb: 1.5 }}>
              Coordenação de Versões & Entregas (Releases)
            </Typography>
            <Stack spacing={1.5}>
              {releases.length === 0 ? (
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Sem versões registadas. Crie uma release para agrupar entregas.
                </Typography>
              ) : (
                releases.map((rel) => {
                  const relIssues = issues.filter((i) => i.releaseId === rel.id);
                  const doneCount = relIssues.filter((i) => i.status === 'done').length;
                  const pct = relIssues.length > 0 ? Math.round((doneCount / relIssues.length) * 100) : 0;

                  return (
                    <Box
                      key={rel.id}
                      sx={{
                        p: 1.6,
                        borderRadius: 2,
                        border: `1px solid ${theme.palette.divider}`,
                      }}
                    >
                      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                          <Typography sx={{ fontSize: '0.88rem', fontWeight: 800 }}>{rel.name}</Typography>
                          <Chip
                            label={
                              rel.status === 'released'
                                ? 'Lançada'
                                : rel.status === 'in_progress'
                                ? 'Em Curso'
                                : 'Planeada'
                            }
                            size="small"
                            color={rel.status === 'released' ? 'success' : 'primary'}
                            sx={{ height: 20, fontSize: '0.66rem', fontWeight: 700 }}
                          />
                          {rel.releaseDate && (
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                              Data alvo: {rel.releaseDate}
                            </Typography>
                          )}
                        </Stack>

                        <Stack direction="row" spacing={0.8}>
                          {rel.status !== 'released' && (
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => handleReleaseStatusChange(rel, 'released')}
                            >
                              Lançar Versão
                            </Button>
                          )}
                          <IconButton size="small" onClick={() => handleDeleteRelease(rel.id)}>
                            <DeleteOutlineRounded fontSize="small" />
                          </IconButton>
                        </Stack>
                      </Stack>

                      {rel.description && (
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>
                          {rel.description}
                        </Typography>
                      )}

                      <Stack direction="row" sx={{ justifyContent: "space-between", mt: 1, mb: 0.4 }}>
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                          {doneCount} de {relIssues.length} itens concluídos
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          {pct}%
                        </Typography>
                      </Stack>
                      <LinearProgress variant="determinate" value={pct} sx={{ height: 6, borderRadius: 3 }} />
                    </Box>
                  );
                })
              )}
            </Stack>
          </Paper>

          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Typography sx={{ fontSize: '0.92rem', fontWeight: 800, mb: 1.5 }}>
              Planear Nova Versão / Release
            </Typography>
            <Stack spacing={1.5}>
              <TextField
                size="small"
                label="Nome da Versão"
                placeholder="Ex: v2.5.0 — Enterprise Q2"
                value={relName}
                onChange={(e) => setRelName(e.target.value)}
                fullWidth
              />
              <TextField
                size="small"
                label="Data de Lançamento"
                type="date"
                value={relDate}
                onChange={(e) => setRelDate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                fullWidth
              />
              <TextField
                size="small"
                label="Notas da Release"
                multiline
                rows={3}
                value={relDesc}
                onChange={(e) => setRelDesc(e.target.value)}
                fullWidth
              />
              <Button
                variant="contained"
                startIcon={<RocketLaunchRounded />}
                onClick={handleCreateRelease}
                disabled={!relName.trim() || !targetProject}
              >
                Criar Versão
              </Button>
            </Stack>
          </Paper>
        </Box>
      )}

      {/* TAB 3: INTAKE FORMS */}
      {tab === 'forms' && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.1fr 0.9fr' }, gap: 2 }}>
          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Typography sx={{ fontSize: '0.92rem', fontWeight: 800, mb: 0.5 }}>
              Submeter Pedido Estruturado através de Formulário
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 2 }}>
              Os pedidos submetidos entram diretamente na fila de Triagem do projeto com todos os campos estruturados.
            </Typography>

            <Stack spacing={1.5}>
              <FormControl size="small" fullWidth>
                <InputLabel>Formulário de Destino</InputLabel>
                <Select
                  label="Formulário de Destino"
                  value={selectedFormId || intakeForms[0]?.id || ''}
                  onChange={(e) => setSelectedFormId(e.target.value)}
                >
                  {intakeForms.map((f) => (
                    <MenuItem key={f.id} value={f.id}>
                      {f.title} ({f.submissionsCount} submissões)
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField
                size="small"
                label="Resumo do Pedido / Incidente"
                placeholder="Ex: Acesso SSO para nova equipa de segurança"
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                fullWidth
              />

              <FormControl size="small" fullWidth>
                <InputLabel>Impacto / Prioridade</InputLabel>
                <Select
                  label="Impacto / Prioridade"
                  value={reqPriority}
                  onChange={(e) => setReqPriority(e.target.value as IssuePriority)}
                >
                  {ISSUE_PRIORITIES.map((p) => (
                    <MenuItem key={p.value} value={p.value}>
                      {p.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField
                size="small"
                label="Contexto Detalhado & Critérios"
                multiline
                rows={3}
                value={reqDesc}
                onChange={(e) => setReqDesc(e.target.value)}
                fullWidth
              />

              <Button
                variant="contained"
                onClick={handleSubmitFormRequest}
                disabled={!reqTitle.trim() || intakeForms.length === 0}
              >
                Submeter Pedido para Triagem
              </Button>
            </Stack>
          </Paper>

          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Typography sx={{ fontSize: '0.92rem', fontWeight: 800, mb: 1.5 }}>
              Criar Novo Modelo de Formulário
            </Typography>
            <Stack spacing={1.5}>
              <TextField
                size="small"
                label="Título do Formulário"
                placeholder="Ex: Pedido de Alteração de Infraestrutura"
                value={newFormTitle}
                onChange={(e) => setNewFormTitle(e.target.value)}
                fullWidth
              />
              <FormControl size="small" fullWidth>
                <InputLabel>Tipo de Item Gerado</InputLabel>
                <Select
                  label="Tipo de Item Gerado"
                  value={newFormType}
                  onChange={(e) => setNewFormType(e.target.value as IssueType)}
                >
                  {ISSUE_TYPES.map((t) => (
                    <MenuItem key={t.value} value={t.value}>
                      {t.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Button
                variant="outlined"
                startIcon={<AddRounded />}
                onClick={handleCreateForm}
                disabled={!newFormTitle.trim() || !targetProject}
              >
                Publicar Formulário
              </Button>
            </Stack>
          </Paper>
        </Box>
      )}

      {/* TAB 4: ITSM & KNOWLEDGE BASE */}
      {tab === 'itsm' && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.1fr 0.9fr' }, gap: 2 }}>
          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
              <SupportAgentRounded color="primary" fontSize="small" />
              <Typography sx={{ fontSize: '0.92rem', fontWeight: 800 }}>
                Fila Jira Service Management (Incidentes, Pedidos & Alterações)
              </Typography>
            </Stack>

            <Stack spacing={1}>
              {itsmIssues.length === 0 ? (
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Sem incidentes ou pedidos de serviço ativos.
                </Typography>
              ) : (
                itsmIssues.slice(0, 8).map((item) => (
                  <Box
                    key={item.id}
                    onClick={() => onSelectIssue(item.id)}
                    sx={{
                      p: 1.2,
                      borderRadius: 1.8,
                      cursor: 'pointer',
                      border: `1px solid ${theme.palette.divider}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.2,
                      '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.05) },
                    }}
                  >
                    <TypeIcon type={item.type} size={15} />
                    <StatusIcon status={item.status} size={14} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: '0.8rem', fontWeight: 700 }} noWrap>
                        {item.identifier} · {item.title}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        Ambiente: {item.environment || 'Produção'} · Componente: {item.component || 'Core'}
                      </Typography>
                    </Box>
                    <PriorityIcon priority={item.priority} size={14} />
                  </Box>
                ))
              )}
            </Stack>
          </Paper>

          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
              <MenuBookRounded color="primary" fontSize="small" />
              <Typography sx={{ fontSize: '0.92rem', fontWeight: 800 }}>
                Base de Conhecimento (Confluence / Runbooks)
              </Typography>
            </Stack>

            <Stack spacing={1.2} sx={{ mb: 2 }}>
              {kbArticles.map((kb) => (
                <Box
                  key={kb.id}
                  sx={{
                    p: 1.3,
                    borderRadius: 1.8,
                    border: `1px solid ${theme.palette.divider}`,
                  }}
                >
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <DescriptionRounded fontSize="small" color="primary" />
                      <Typography sx={{ fontSize: '0.82rem', fontWeight: 700 }}>{kb.title}</Typography>
                      <Chip label={kb.category} size="small" sx={{ height: 18, fontSize: '0.62rem' }} />
                    </Stack>
                    <IconButton size="small" onClick={() => handleDeleteKb(kb.id)}>
                      <DeleteOutlineRounded fontSize="small" />
                    </IconButton>
                  </Stack>
                  <Typography
                    variant="caption"
                    sx={{ color: 'text.secondary', display: 'block', mt: 0.6, whiteSpace: 'pre-line' }}
                  >
                    {kb.content}
                  </Typography>
                </Box>
              ))}
            </Stack>

            <Divider sx={{ my: 1.5 }} />
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, mb: 1 }}>
              Novo Artigo / Runbook
            </Typography>
            <Stack spacing={1.2}>
              <TextField
                size="small"
                label="Título do Artigo"
                value={kbTitle}
                onChange={(e) => setKbTitle(e.target.value)}
                fullWidth
              />
              <TextField
                size="small"
                label="Categoria"
                value={kbCategory}
                onChange={(e) => setKbCategory(e.target.value)}
                fullWidth
              />
              <TextField
                size="small"
                label="Conteúdo / Passos de Resolução"
                multiline
                rows={2}
                value={kbContent}
                onChange={(e) => setKbContent(e.target.value)}
                fullWidth
              />
              <Button
                size="small"
                variant="contained"
                startIcon={<AddRounded />}
                onClick={handleCreateKb}
                disabled={!kbTitle.trim() || !kbContent.trim() || !targetProject}
              >
                Guardar na Base de Conhecimento
              </Button>
            </Stack>
          </Paper>
        </Box>
      )}

      {/* TAB 5: ROVO AI & ECOSYSTEM */}
      {tab === 'rovo' && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.15fr 0.85fr' }, gap: 2 }}>
          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
              <AutoAwesomeRounded color="primary" />
              <Typography sx={{ fontSize: '0.94rem', fontWeight: 800 }}>
                Agente Rovo / Atlassian Intelligence
              </Typography>
            </Stack>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
              Redija especificações, converta linguagem natural em JQL, identifique riscos ocultos ou gere relatórios de estado.
            </Typography>

            <TextField
              size="small"
              fullWidth
              label="Instrução ou pergunta em linguagem natural"
              placeholder="Ex: Mostrar bugs urgentes em curso ou redigir especificação de autenticação SAML"
              value={rovoPrompt}
              onChange={(e) => setRovoPrompt(e.target.value)}
              sx={{ mb: 1.5 }}
            />

            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mb: 2 }}>
              <Button
                size="small"
                variant="contained"
                startIcon={rovoBusy ? <CircularProgress size={13} color="inherit" /> : <AutoAwesomeRounded />}
                onClick={() => handleRunRovoAction('analyze_risks')}
                disabled={rovoBusy}
              >
                Analisar Riscos & Temas
              </Button>
              <Button
                size="small"
                variant="outlined"
                onClick={() => handleRunRovoAction('status_update')}
                disabled={rovoBusy}
              >
                Gerar Atualização de Estado
              </Button>
              <Button
                size="small"
                variant="outlined"
                onClick={() => handleRunRovoAction('format_description')}
                disabled={rovoBusy}
              >
                Estruturar Especificação
              </Button>
              <Button
                size="small"
                variant="outlined"
                onClick={() => handleRunRovoAction('jql_translate')}
                disabled={rovoBusy}
              >
                Converter para JQL
              </Button>
            </Stack>

            {rovoOutput && (
              <Box
                sx={{
                  p: 1.6,
                  borderRadius: 2,
                  bgcolor: alpha(theme.palette.primary.main, 0.07),
                  border: `1px solid ${alpha(theme.palette.primary.main, 0.35)}`,
                }}
              >
                <Typography sx={{ fontSize: '0.8rem', whiteSpace: 'pre-line', lineHeight: 1.6 }}>
                  {rovoOutput}
                </Typography>
                {rovoSuggestedJql && (
                  <Button
                    size="small"
                    variant="contained"
                    sx={{ mt: 1.2 }}
                    onClick={() => onApplyJql(rovoSuggestedJql)}
                  >
                    Aplicar JQL: {rovoSuggestedJql}
                  </Button>
                )}
              </Box>
            )}
          </Paper>

          <Paper sx={{ p: 2.2, borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
              <ExtensionRounded color="primary" />
              <Typography sx={{ fontSize: '0.94rem', fontWeight: 800 }}>
                Ecossistema & Integrações Nativas
              </Typography>
            </Stack>

            <Stack spacing={1.2}>
              {(
                targetProject?.integrations || [
                  { id: 'confluence', name: 'Confluence Docs', category: 'docs', connected: true },
                  { id: 'github', name: 'GitHub Enterprise / Git', category: 'git', connected: true },
                  { id: 'figma', name: 'Figma Design System', category: 'design', connected: true },
                  { id: 'slack', name: 'Slack ChatOps', category: 'chat', connected: true },
                  { id: 'loom', name: 'Loom Async Video', category: 'video', connected: false },
                ]
              ).map((integ) => (
                <Box
                  key={integ.id}
                  sx={{
                    p: 1.2,
                    borderRadius: 1.8,
                    border: `1px solid ${theme.palette.divider}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <CheckCircleRounded
                      fontSize="small"
                      sx={{ color: integ.connected ? '#10B981' : 'text.disabled' }}
                    />
                    <Box>
                      <Typography sx={{ fontSize: '0.82rem', fontWeight: 700 }}>{integ.name}</Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        Categoria: {(integ.category || 'app').toUpperCase()}
                      </Typography>
                    </Box>
                  </Stack>

                  <Switch
                    size="small"
                    checked={integ.connected}
                    onChange={async () => {
                      if (!targetProject) return;
                      const currentList = targetProject.integrations || [];
                      const nextList = currentList.map((i) =>
                        i.id === integ.id ? { ...i, connected: !i.connected } : i
                      );
                      await onUpdateProject(targetProject.id, { integrations: nextList });
                    }}
                  />
                </Box>
              ))}
            </Stack>
          </Paper>
        </Box>
      )}
    </Box>
  );
}
