import { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  Divider,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AddRounded,
  ArrowBackRounded,
  ArrowForwardRounded,
  AutoAwesomeRounded,
  BoltRounded,
  CheckCircleRounded,
  CodeRounded,
  CreateNewFolderRounded,
  ExploreRounded,
  GroupAddRounded,
  InsightsRounded,
  LayersRounded,
  TimelineRounded,
  ViewKanbanRounded,
} from '@mui/icons-material';
import { GiroLogo } from './Icons';

interface OnboardingTourProps {
  open: boolean;
  userName: string;
  onFinish: (action?: 'create_project' | 'create_group') => void;
}

const TOUR_STEPS = [
  {
    badge: 'PASSO 1 DE 7 · BEM-VINDO AO GIRO',
    title: 'Gestão Ágil Completa com Velocidade e Controlo',
    subtitle:
      'A sua conta começa limpa e sem dados de exemplo para poder construir o seu próprio espaço. Este tour guiado está sempre disponível na barra lateral sempre que quiser rever as funcionalidades.',
    icon: <BoltRounded sx={{ fontSize: 28 }} />,
    highlights: [
      {
        label: 'Modelos Scrum, Kanban, Scrumban & ITSM',
        desc: 'Configure espaços geridos pela equipa ou pela empresa com limites WIP, fluxos de aprovação e regras de transição.',
      },
      {
        label: 'Hierarquia Completa de Trabalho',
        desc: 'Organize grandes iniciativas em Épicos, Histórias, Tarefas, Subtarefas, Bugs, Incidentes e Pedidos de Serviço.',
      },
      {
        label: 'Zero Dados Pré-Carregados em Novas Contas',
        desc: 'Cada novo utilizador começa com um espaço limpo e estruturado à sua medida.',
      },
    ],
    shortcutHint: 'Dica: Pode reabrir este Tour a qualquer momento no botão "Tour Guiado da App" na barra lateral.',
  },
  {
    badge: 'PASSO 2 DE 7 · ESTRUTURA & HIERARQUIA',
    title: 'Espaços, Épicos, Ligações e Aprovações de Workflow',
    subtitle:
      'Estruture o trabalho desde a estratégia até à execução diária com rastreabilidade total entre equipas.',
    icon: <LayersRounded sx={{ fontSize: 28 }} />,
    highlights: [
      {
        label: 'Épicos & Subtarefas',
        desc: 'Associe histórias e tarefas a Épicos estratégicos e divida o trabalho em subtarefas com barra de progresso.',
      },
      {
        label: 'Dependências & Ligações (Bloqueia / Relacionado)',
        desc: 'Mapeie dependências entre itens, adicione anexos, registe horas gastas/estimadas e story points.',
      },
      {
        label: 'Fluxos com Aprovação',
        desc: 'Ative aprovações formais quando itens entram em revisão ou envolvem alterações críticas.',
      },
    ],
    shortcutHint: 'Atalho: Pressione C em qualquer ecrã para criar um novo Épico, História, Bug ou Incidente.',
  },
  {
    badge: 'PASSO 3 DE 7 · MÚLTIPLAS VISUALIZAÇÕES & MOBILE',
    title: 'Quadros Kanban com Swimlanes, Cronograma e Calendário',
    subtitle:
      'Alterne instantaneamente entre vistas operacionais e estratégicas — totalmente otimizadas para computador e telemóvel.',
    icon: <ViewKanbanRounded sx={{ fontSize: 28 }} />,
    highlights: [
      {
        label: 'Kanban com Swimlanes & Limites WIP',
        desc: 'Agrupe o quadro por Épico, Prioridade, Responsável ou Tipo, e controle limites de trabalho em curso (WIP).',
      },
      {
        label: 'Cronograma (Roadmap) & Calendário',
        desc: 'Visualize barras temporais por semanas, meses ou trimestres com mapeamento visual de dependências.',
      },
      {
        label: '100% Mobile Friendly',
        desc: 'Em ecrãs móveis, navegue pelas colunas Kanban através de separadores rápidos e mova cartões com um toque.',
      },
    ],
    shortcutHint: 'Atalhos: G B (Quadro) · G L (Lista) · G R (Cronograma) · G C (Calendário) · G S (Sprints).',
  },
  {
    badge: 'PASSO 4 DE 7 · PESQUISA JQL & FILTROS',
    title: 'Jira Query Language (JQL) e Pesquisa Instantânea',
    subtitle:
      'Localize qualquer item em milissegundos usando filtros visuais ou consultas estruturadas em JQL.',
    icon: <CodeRounded sx={{ fontSize: 28 }} />,
    highlights: [
      {
        label: 'Motor JQL Integrado',
        desc: 'Escreva consultas como type IN (bug, incident) AND priority = urgent ORDER BY dueDate ASC.',
      },
      {
        label: 'Conversão Linguagem Natural → JQL',
        desc: 'Escreva o que procura em português e converta automaticamente para sintaxe JQL com um clique.',
      },
      {
        label: 'Consultas Rápidas Pré-Configuradas',
        desc: 'Aceda a filtros imediatos para Meus Itens (M), Urgentes (U), Sem Estimativa ou Aguarda Aprovação.',
      },
    ],
    shortcutHint: 'Atalhos: Q para abrir a barra JQL · / para pesquisa rápida · Ctrl+K para a Paleta de Comandos.',
  },
  {
    badge: 'PASSO 5 DE 7 · AUTOMAÇÕES, RELEASES & ROVO IA',
    title: 'Regras Sem Código, Lançamentos e Inteligência Artificial',
    subtitle:
      'Elimine trabalho repetitivo, coordene versões e apoie a equipa com o assistente inteligente Rovo.',
    icon: <AutoAwesomeRounded sx={{ fontSize: 28 }} />,
    highlights: [
      {
        label: 'Automações Sem Código (Gatilho → Condição → Ação)',
        desc: 'Crie regras que movem estados, atribuem responsáveis ou exigem aprovação automaticamente.',
      },
      {
        label: 'Rovo / Atlassian Intelligence',
        desc: 'Formate descrições técnicas, atribua trabalho pela carga da equipa e identifique riscos ocultos.',
      },
      {
        label: 'Gestão de Versões (Releases) & Formulários',
        desc: 'Acompanhe o progresso de cada versão (ex: v2.4.0) e recolha pedidos estruturados por formulário.',
      },
    ],
    shortcutHint: 'Atalho: Pressione G A para abrir o Centro de Operações, Automações, Releases e Rovo IA.',
  },
  {
    badge: 'PASSO 6 DE 7 · PAINÉIS, RELATÓRIOS & ITSM',
    title: 'Burndown, Velocidade, Capacidade e Service Management',
    subtitle:
      'Meça a previsibilidade da equipa em tempo real e gira operações de suporte e conhecimento num só lugar.',
    icon: <InsightsRounded sx={{ fontSize: 28 }} />,
    highlights: [
      {
        label: 'Gráficos de Burndown & Velocidade',
        desc: 'Compare o ritmo ideal vs. real do sprint e acompanhe story points entregues por ciclo.',
      },
      {
        label: 'Fluxo Cumulativo, Tempo de Ciclo & Capacidade',
        desc: 'Veja a carga de cada membro em pontos e horas, lead time médio e radar de bloqueios.',
      },
      {
        label: 'ITSM & Base de Conhecimento',
        desc: 'Gira incidentes, pedidos de serviço e alterações com artigos e runbooks integrados.',
      },
    ],
    shortcutHint: 'Atalho: Pressione G P para abrir os Painéis e Relatórios Ágeis.',
  },
  {
    badge: 'PASSO 7 DE 7 · GOVERNAÇÃO, EQUIPA & HISTÓRICO',
    title: 'Permissões, Ecossistema e Histórico Completo de Auditoria',
    subtitle:
      'Todas as alterações ao projeto ficam registadas cronologicamente com autor, valores anteriores e novos.',
    icon: <TimelineRounded sx={{ fontSize: 28 }} />,
    highlights: [
      {
        label: 'Histórico & Auditoria Total (G H)',
        desc: 'Cada criação ou edição de itens, sprints, versões, automações, formulários e equipa fica documentada.',
      },
      {
        label: 'Permissões, SAML/SSO & Residência de Dados',
        desc: 'Controle papéis (Owner, Admin, Editor, Viewer) e políticas de segurança nas Definições (,).',
      },
      {
        label: 'Integrações Nativas',
        desc: 'Ligue os seus projetos a Confluence, GitHub/Git, Figma, Slack e Loom.',
      },
    ],
    shortcutHint: 'Está tudo pronto! Crie o seu primeiro projeto ou feche o tour para explorar.',
  },
];

export function OnboardingTour({ open, userName, onFinish }: OnboardingTourProps) {
  const theme = useTheme();
  const [step, setStep] = useState(0);

  const current = TOUR_STEPS[step];
  const progress = ((step + 1) / TOUR_STEPS.length) * 100;
  const firstName = userName.split(' ')[0] || 'Utilizador';

  return (
    <Dialog
      open={open}
      maxWidth="sm"
      fullWidth
      onClose={() => onFinish()}
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3.5,
            overflow: 'hidden',
            border: `1px solid ${alpha(theme.palette.primary.main, 0.35)}`,
            boxShadow: `0 24px 64px ${alpha('#000000', 0.65)}`,
          },
        },
      }}
    >
      {/* Top Progress Bar */}
      <LinearProgress
        variant="determinate"
        value={progress}
        sx={{
          height: 5,
          bgcolor: alpha(theme.palette.primary.main, 0.12),
        }}
      />

      <DialogContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
        {/* Header Brand + Step Counter */}
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2.5 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <GiroLogo size={24} />
            <Chip
              label={current.badge}
              size="small"
              sx={{
                height: 22,
                fontSize: '0.66rem',
                fontWeight: 800,
                letterSpacing: '0.05em',
                bgcolor: alpha(theme.palette.primary.main, 0.14),
                color: 'primary.main',
              }}
            />
          </Stack>

          <Button
            size="small"
            onClick={() => onFinish()}
            sx={{ fontSize: '0.74rem', color: 'text.secondary' }}
          >
            Fechar tour
          </Button>
        </Stack>

        {/* Hero Banner Card */}
        <Box
          key={step}
          className="giro-view-enter"
          sx={{
            p: 2.5,
            mb: 2.5,
            borderRadius: 3,
            background: `linear-gradient(135deg, ${alpha(
              theme.palette.primary.main,
              0.16
            )} 0%, ${alpha(theme.palette.primary.dark, 0.04)} 100%)`,
            border: `1px solid ${alpha(theme.palette.primary.main, 0.28)}`,
          }}
        >
          <Stack direction="row" spacing={2} sx={{ alignItems: "flex-start" }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: 2,
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'primary.main',
                color: '#FFFFFF',
                flexShrink: 0,
                boxShadow: `0 8px 20px ${alpha(theme.palette.primary.main, 0.4)}`,
              }}
            >
              {current.icon}
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, fontSize: '1.08rem', mb: 0.5 }}>
                {step === 0 ? `Olá, ${firstName}! ${current.title}` : current.title}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.5 }}>
                {current.subtitle}
              </Typography>
            </Box>
          </Stack>
        </Box>

        {/* Feature Highlights */}
        <Stack spacing={1.25} sx={{ mb: 2.5 }}>
          {current.highlights.map((h, i) => (
            <Paper
              key={i}
              variant="outlined"
              sx={{
                p: 1.5,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 1.5,
                bgcolor: alpha(theme.palette.text.primary, 0.02),
              }}
            >
              <CheckCircleRounded
                sx={{ color: 'primary.main', fontSize: 18, mt: 0.2, flexShrink: 0 }}
              />
              <Box>
                <Typography variant="subtitle2" sx={{ fontSize: '0.82rem', fontWeight: 700 }}>
                  {h.label}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', lineHeight: 1.45 }}>
                  {h.desc}
                </Typography>
              </Box>
            </Paper>
          ))}
        </Stack>

        {/* Shortcut Hint Box */}
        <Box
          sx={{
            px: 1.75,
            py: 1,
            borderRadius: 2,
            bgcolor: alpha(theme.palette.primary.main, 0.08),
            border: `1px dashed ${alpha(theme.palette.primary.main, 0.3)}`,
            mb: 2.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: '0.72rem',
              color: 'primary.main',
              fontWeight: 600,
            }}
          >
            {current.shortcutHint}
          </Typography>
        </Box>

        <Divider sx={{ mb: 2 }} />

        {/* Navigation Footer */}
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
          {/* Step Dots */}
          <Stack direction="row" spacing={0.75}>
            {TOUR_STEPS.map((_, idx) => (
              <Box
                key={idx}
                onClick={() => setStep(idx)}
                sx={{
                  width: idx === step ? 22 : 8,
                  height: 8,
                  borderRadius: 4,
                  cursor: 'pointer',
                  bgcolor:
                    idx === step
                      ? 'primary.main'
                      : alpha(theme.palette.text.primary, 0.2),
                  transition: 'all 180ms ease',
                }}
              />
            ))}
          </Stack>

          <Stack direction="row" spacing={1}>
            {step > 0 && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<ArrowBackRounded fontSize="small" />}
                onClick={() => setStep((s) => s - 1)}
              >
                Anterior
              </Button>
            )}

            {step < TOUR_STEPS.length - 1 ? (
              <Button
                variant="contained"
                size="small"
                endIcon={<ArrowForwardRounded fontSize="small" />}
                onClick={() => setStep((s) => s + 1)}
              >
                Seguinte
              </Button>
            ) : (
              <Stack direction="row" spacing={1}>
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => onFinish()}
                >
                  Concluir Tour
                </Button>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<AddRounded fontSize="small" />}
                  onClick={() => onFinish('create_project')}
                >
                  Criar Projeto
                </Button>
              </Stack>
            )}
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

interface EmptyWorkspaceStateProps {
  userName: string;
  pendingInvitesCount: number;
  onCreateProject: () => void;
  onCreateGroup: () => void;
  onOpenTour: () => void;
  onOpenInvites: () => void;
}

export function EmptyWorkspaceState({
  userName,
  pendingInvitesCount,
  onCreateProject,
  onCreateGroup,
  onOpenTour,
  onOpenInvites,
}: EmptyWorkspaceStateProps) {
  const theme = useTheme();
  const firstName = userName.split(' ')[0] || 'Utilizador';

  return (
    <Box
      sx={{
        p: { xs: 2, md: 5 },
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 'calc(100dvh - 140px)',
      }}
    >
      <Paper
        variant="outlined"
        className="giro-auth-panel-enter"
        sx={{
          maxWidth: 640,
          width: '100%',
          p: { xs: 3, sm: 4.5 },
          borderRadius: 4,
          textAlign: 'center',
          bgcolor: 'background.paper',
          background: `radial-gradient(circle at top, ${alpha(
            theme.palette.primary.main,
            0.14
          )}, transparent 68%)`,
        }}
      >
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: 2.5,
            mx: 'auto',
            mb: 2,
            display: 'grid',
            placeItems: 'center',
            bgcolor: alpha(theme.palette.primary.main, 0.15),
            color: 'primary.main',
            border: `1px solid ${alpha(theme.palette.primary.main, 0.3)}`,
          }}
        >
          <ExploreRounded sx={{ fontSize: 30 }} />
        </Box>

        <Typography variant="h5" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
          O seu espaço está pronto, {firstName}
        </Typography>
        <Typography
          variant="body2"
          sx={{ color: 'text.secondary', maxWidth: 480, mx: 'auto', mb: 3, lineHeight: 1.6 }}
        >
          A sua conta começa limpa e sem dados de exemplo. Crie o seu primeiro projeto com modelos
          Scrum, Kanban ou ITSM, organize-o em grupos ou aceite convites da sua equipa.
        </Typography>

        {pendingInvitesCount > 0 && (
          <Paper
            variant="outlined"
            sx={{
              p: 1.75,
              mb: 3,
              borderRadius: 2.5,
              borderColor: 'primary.main',
              bgcolor: alpha(theme.palette.primary.main, 0.08),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5,
            }}
          >
            <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
              <GroupAddRounded color="primary" />
              <Box sx={{ textAlign: 'left' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Tem {pendingInvitesCount} convite{pendingInvitesCount > 1 ? 's' : ''} de projeto pendente{pendingInvitesCount > 1 ? 's' : ''}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Aceite para aceder imediatamente aos quadros e tarefas da equipa.
                </Typography>
              </Box>
            </Stack>
            <Button variant="contained" size="small" onClick={onOpenInvites}>
              Ver Convites
            </Button>
          </Paper>
        )}

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: "center", mb: 2.5 }}
        >
          <Button
            variant="contained"
            size="large"
            startIcon={<AddRounded />}
            onClick={onCreateProject}
            sx={{ px: 3 }}
          >
            Criar Primeiro Projeto
          </Button>
          <Button
            variant="outlined"
            size="large"
            startIcon={<CreateNewFolderRounded />}
            onClick={onCreateGroup}
          >
            Criar Grupo / Pasta
          </Button>
        </Stack>

        <Button
          size="small"
          onClick={onOpenTour}
          startIcon={<ExploreRounded fontSize="small" />}
          sx={{ color: 'text.secondary', fontSize: '0.76rem' }}
        >
          Rever o Tour Guiado da Aplicação
        </Button>
      </Paper>
    </Box>
  );
}
