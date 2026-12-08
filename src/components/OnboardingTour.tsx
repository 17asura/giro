import { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  Fade,
  Paper,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Typography,
  Zoom,
  alpha,
  useTheme,
} from '@mui/material';
import {
  AccountTreeRounded,
  AutoAwesomeRounded,
  BoltRounded,
  CreateNewFolderRounded,
  GroupAddRounded,
  KeyboardRounded,
  MailOutlineRounded,
  RocketLaunchRounded,
  ViewKanbanRounded,
} from '@mui/icons-material';
import type { ProjectInvitation } from '../types';
import { ROLE_META } from '../types';
import { GradientIcon } from './Icons';

interface OnboardingTourProps {
  open: boolean;
  onComplete: (loadSample: boolean) => Promise<void>;
}

const TOUR_STEPS = [
  {
    title: 'Bem-vindo ao Giro',
    subtitle: 'Gestão ágil focada em velocidade, controlo e simplicidade.',
    icon: <BoltRounded sx={{ fontSize: 44 }} />,
    bullets: [
      'Interface Material UI de alto contraste com azul #007CFF, preto absoluto ou branco limpo.',
      'Todas as ações respondem instantaneamente e guardam progresso em SQLite local.',
      'A tua área de trabalho começa limpa para construíres apenas o que precisas.',
    ],
  },
  {
    title: 'Grupos Hierárquicos & Projetos',
    subtitle: 'Organiza equipas e produtos com estrutura de árvore multinível.',
    icon: <AccountTreeRounded sx={{ fontSize: 44 }} />,
    bullets: [
      'Cria grupos principais e subgrupos aninhados na barra lateral.',
      'Seleciona um grupo pai para ver todas as tarefas de todos os subprojetos em conjunto.',
      'Define limites WIP (Em Curso e Em Revisão) por projeto para manter o fluxo saudável.',
    ],
  },
  {
    title: 'Vistas & Atalhos de Velocidade',
    subtitle: 'Quadro Kanban, Lista em lote, Triagem Rápida e Ciclos.',
    icon: <ViewKanbanRounded sx={{ fontSize: 44 }} />,
    bullets: [
      'Usa Ctrl+K para abrir a Paleta de Comandos em qualquer lugar.',
      'Pressiona C para criar uma tarefa, / para pesquisar e ? para ver todos os atalhos.',
      'Na vista Lista, usa X para selecionar várias tarefas e atualizar tudo em lote.',
    ],
  },
  {
    title: 'Convites, Equipa & Permissões',
    subtitle: 'Colabora em tempo real nos mesmos projetos com controlo de acesso.',
    icon: <GroupAddRounded sx={{ fontSize: 44 }} />,
    bullets: [
      'Qualquer utilizador com permissão pode convidar colegas por email ou código de convite.',
      'Papéis granulares: Proprietário, Administrador, Editor e Observador (só leitura).',
      'Todo o progresso é guardado e sincronizado entre todos os membros do projeto.',
    ],
  },
  {
    title: 'Tudo pronto para começar!',
    subtitle: 'Por padrão começas com o espaço totalmente vazio e limpo.',
    icon: <RocketLaunchRounded sx={{ fontSize: 44 }} />,
    bullets: [
      'Clica em "Começar do Zero" para iniciar sem nenhum projeto ou tarefa.',
      'Se preferires explorar primeiro com dados modelo, podes carregar um exemplo opcional.',
    ],
  },
];

export function OnboardingTour({ open, onComplete }: OnboardingTourProps) {
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const current = TOUR_STEPS[step];
  const isLast = step === TOUR_STEPS.length - 1;

  async function finish(loadSample: boolean) {
    setSubmitting(true);
    try {
      await onComplete(loadSample);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} slots={{ transition: Zoom }} maxWidth="sm" fullWidth>
      <Box sx={{ height: 4, background: 'linear-gradient(90deg, #007CFF 0%, #66B5FF 100%)' }} />

      <DialogContent sx={{ pt: 3, pb: 2 }}>
        <Stepper activeStep={step} alternativeLabel sx={{ mb: 3 }}>
          {TOUR_STEPS.map((s, i) => (
            <Step key={s.title} completed={i < step}>
              <StepLabel />
            </Step>
          ))}
        </Stepper>

        <Fade in key={step}>
          <Stack spacing={2.5} sx={{ alignItems: 'center', textAlign: 'center', px: { xs: 1, sm: 2 } }}>
            <Box
              sx={{
                width: 78,
                height: 78,
                borderRadius: 4,
                bgcolor: alpha('#007CFF', 0.12),
                border: `1px solid ${alpha('#007CFF', 0.3)}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <GradientIcon>{current.icon}</GradientIcon>
            </Box>

            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                {current.title}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {current.subtitle}
              </Typography>
            </Box>

            <Paper
              variant="outlined"
              sx={{
                width: '100%',
                p: 2,
                borderRadius: 3,
                textAlign: 'left',
                bgcolor: alpha(theme.palette.primary.main, 0.04),
              }}
            >
              <Stack spacing={1.25}>
                {current.bullets.map((b) => (
                  <Stack key={b} direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
                    <Box
                      sx={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        bgcolor: '#007CFF',
                        mt: 0.85,
                        flexShrink: 0,
                      }}
                    />
                    <Typography variant="body2" sx={{ fontSize: 13 }}>
                      {b}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          </Stack>
        </Fade>
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, px: { xs: 2, sm: 3 }, pb: 2.5 }}>
        <Button
          size="small"
          color="inherit"
          disabled={submitting}
          onClick={() => finish(false)}
        >
          Saltar Tour
        </Button>

        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1 }}>
          {step > 0 && (
            <Button size="small" onClick={() => setStep((s) => s - 1)} disabled={submitting}>
              Anterior
            </Button>
          )}
          {!isLast ? (
            <Button variant="contained" onClick={() => setStep((s) => s + 1)}>
              Seguinte
            </Button>
          ) : (
            <>
              <Button
                variant="outlined"
                disabled={submitting}
                startIcon={<AutoAwesomeRounded />}
                onClick={() => finish(true)}
              >
                Carregar Exemplo
              </Button>
              <Button
                variant="contained"
                disabled={submitting}
                onClick={() => finish(false)}
              >
                Começar do Zero
              </Button>
            </>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

interface EmptyWorkspaceStateProps {
  pendingInvitations: ProjectInvitation[];
  onCreateProject: () => void;
  onCreateGroup: () => void;
  onLoadSample: () => Promise<void>;
  onOpenInvites: () => void;
  onAcceptInvite: (id: string) => Promise<void>;
  onOpenTour: () => void;
}

export function EmptyWorkspaceState({
  pendingInvitations,
  onCreateProject,
  onCreateGroup,
  onLoadSample,
  onOpenInvites,
  onAcceptInvite,
  onOpenTour,
}: EmptyWorkspaceStateProps) {
  const [loadingSample, setLoadingSample] = useState(false);

  return (
    <Box
      sx={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 3,
        overflowY: 'auto',
        bgcolor: 'background.default',
      }}
    >
      <Stack spacing={3} sx={{ maxWidth: 560, width: '100%', textAlign: 'center', alignItems: 'center' }} className="giro-card-enter">
        <Box
          sx={{
            width: 72,
            height: 72,
            borderRadius: 4,
            bgcolor: alpha('#007CFF', 0.12),
            border: `1px solid ${alpha('#007CFF', 0.3)}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <GradientIcon>
            <BoltRounded sx={{ fontSize: 40 }} />
          </GradientIcon>
        </Box>

        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            Espaço de trabalho limpo
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            Ainda não tens projetos. Cria o teu primeiro projeto, organiza em grupos hierárquicos ou aceita um convite de equipa.
          </Typography>
        </Box>

        {pendingInvitations.length > 0 && (
          <Paper
            variant="outlined"
            sx={{
              width: '100%',
              p: 2,
              borderRadius: 3,
              borderColor: '#007CFF',
              bgcolor: alpha('#007CFF', 0.08),
              textAlign: 'left',
            }}
          >
            <Typography variant="caption" color="primary" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>
              Tens {pendingInvitations.length} convite(s) de projeto pendente(s):
            </Typography>
            <Stack spacing={1}>
              {pendingInvitations.map((inv) => (
                <Stack
                  key={inv.id}
                  direction="row"
                  sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
                >
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {inv.projectKey} · {inv.projectName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Convidado por {inv.inviterName || 'colega'} · Papel: {ROLE_META[inv.role].label}
                    </Typography>
                  </Box>
                  <Button size="small" variant="contained" onClick={() => onAcceptInvite(inv.id)}>
                    Aceitar
                  </Button>
                </Stack>
              ))}
            </Stack>
          </Paper>
        )}

        <Stack direction="row" sx={{ flexWrap: 'wrap', justifyContent: 'center', gap: 1.5 }}>
          <Button variant="contained" size="large" onClick={onCreateProject}>
            Criar Primeiro Projeto
          </Button>
          <Button variant="outlined" startIcon={<CreateNewFolderRounded />} onClick={onCreateGroup}>
            Novo Grupo
          </Button>
          <Button variant="outlined" startIcon={<MailOutlineRounded />} onClick={onOpenInvites}>
            Usar Código de Convite
          </Button>
        </Stack>

        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', pt: 1 }}>
          <Chip
            clickable
            size="small"
            icon={<AutoAwesomeRounded sx={{ fontSize: 15 }} />}
            label={loadingSample ? 'A carregar exemplo...' : 'Carregar Projeto de Exemplo (Opcional)'}
            variant="outlined"
            color="primary"
            disabled={loadingSample}
            onClick={async () => {
              setLoadingSample(true);
              try {
                await onLoadSample();
              } finally {
                setLoadingSample(false);
              }
            }}
          />
          <Chip
            clickable
            size="small"
            icon={<KeyboardRounded sx={{ fontSize: 15 }} />}
            label="Rever Tour Inicial"
            variant="outlined"
            onClick={onOpenTour}
          />
        </Stack>
      </Stack>
    </Box>
  );
}
