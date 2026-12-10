import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Dialog,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  AddRounded,
  BoltRounded,
  CalendarMonthRounded,
  DarkModeRounded,
  ExploreRounded,
  FolderRounded,
  HistoryRounded,
  InboxRounded,
  InsightsRounded,
  KeyboardRounded,
  LayersRounded,
  LightModeRounded,
  RefreshRounded,
  SearchRounded,
  SettingsRounded,
  TimelineRounded,
  ViewKanbanRounded,
  ViewListRounded,
} from '@mui/icons-material';
import type { Issue, Project, ProjectGroup, ScopeSelection, ViewMode } from '../types';
import { PriorityIcon, StatusIcon } from './Icons';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  issues: Issue[];
  groups: ProjectGroup[];
  projects: Project[];
  themeMode: 'dark' | 'light';
  onToggleThemeMode: () => void;
  onChangeView: (v: ViewMode) => void;
  onSelectScope: (scope: ScopeSelection) => void;
  onSelectIssue: (issue: Issue) => void;
  onOpenCreate: () => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
  onOpenTour: () => void;
}

interface PaletteItem {
  id: string;
  section: string;
  label: string;
  sublabel?: string;
  icon: React.ReactNode;
  shortcut?: string;
  onRun: () => void;
}

export function CommandPalette({
  open,
  onClose,
  issues,
  groups,
  projects,
  themeMode,
  onToggleThemeMode,
  onChangeView,
  onSelectScope,
  onSelectIssue,
  onOpenCreate,
  onOpenShortcuts,
  onOpenSettings,
  onOpenTour,
}: CommandPaletteProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [
      {
        id: 'act-create',
        section: 'Ações',
        label: 'Criar novo item / ticket',
        icon: <AddRounded color="primary" />,
        shortcut: 'C',
        onRun: onOpenCreate,
      },
      {
        id: 'view-triage',
        section: 'Vistas',
        label: 'Ir para Triagem',
        icon: <InboxRounded color="secondary" />,
        shortcut: 'G T',
        onRun: () => onChangeView('triage'),
      },
      {
        id: 'view-board',
        section: 'Vistas',
        label: 'Ir para Quadro Kanban',
        icon: <ViewKanbanRounded color="primary" />,
        shortcut: 'G B',
        onRun: () => onChangeView('board'),
      },
      {
        id: 'view-list',
        section: 'Vistas',
        label: 'Ir para Lista',
        icon: <ViewListRounded color="success" />,
        shortcut: 'G L',
        onRun: () => onChangeView('list'),
      },
      {
        id: 'view-roadmap',
        section: 'Vistas',
        label: 'Ir para Cronograma (Roadmap)',
        icon: <TimelineRounded color="primary" />,
        shortcut: 'G R',
        onRun: () => onChangeView('roadmap'),
      },
      {
        id: 'view-calendar',
        section: 'Vistas',
        label: 'Ir para Calendário de Entregas',
        icon: <CalendarMonthRounded color="info" />,
        shortcut: 'G C',
        onRun: () => onChangeView('calendar'),
      },
      {
        id: 'view-sprints',
        section: 'Vistas',
        label: 'Ir para Sprints & Backlog',
        icon: <RefreshRounded color="warning" />,
        shortcut: 'G S',
        onRun: () => onChangeView('sprints'),
      },
      {
        id: 'view-reports',
        section: 'Vistas',
        label: 'Ir para Painéis & Relatórios Ágeis',
        icon: <InsightsRounded color="success" />,
        shortcut: 'G P',
        onRun: () => onChangeView('reports'),
      },
      {
        id: 'view-operations',
        section: 'Vistas',
        label: 'Ir para Automações, Releases, ITSM & Rovo IA',
        icon: <BoltRounded color="primary" />,
        shortcut: 'G A',
        onRun: () => onChangeView('operations'),
      },
      {
        id: 'view-history',
        section: 'Vistas',
        label: 'Ir para Histórico de Alterações',
        icon: <HistoryRounded color="info" />,
        shortcut: 'G H',
        onRun: () => onChangeView('history'),
      },
      {
        id: 'act-tour',
        section: 'Ajuda',
        label: 'Abrir Tour Guiado da App',
        icon: <ExploreRounded color="primary" />,
        onRun: onOpenTour,
      },
      {
        id: 'act-theme',
        section: 'Preferências',
        label: themeMode === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro',
        icon: themeMode === 'dark' ? <LightModeRounded /> : <DarkModeRounded />,
        onRun: onToggleThemeMode,
      },
      {
        id: 'act-settings',
        section: 'Preferências',
        label: 'Abrir Definições, Temas & Governação',
        icon: <SettingsRounded />,
        onRun: onOpenSettings,
      },
      {
        id: 'act-shortcuts',
        section: 'Preferências',
        label: 'Ver atalhos de teclado',
        icon: <KeyboardRounded />,
        shortcut: '?',
        onRun: onOpenShortcuts,
      },
      {
        id: 'scope-all',
        section: 'Âmbito',
        label: 'Mostrar Todos os Projetos',
        icon: <LayersRounded />,
        onRun: () => onSelectScope({ type: 'all' }),
      },
      ...groups.map((g) => ({
        id: `grp-${g.id}`,
        section: 'Grupos',
        label: g.name,
        icon: <FolderRounded sx={{ color: g.color }} />,
        onRun: () => onSelectScope({ type: 'group', groupId: g.id, id: g.id }),
      })),
      ...projects.map((p) => ({
        id: `proj-${p.id}`,
        section: 'Projetos',
        label: `${p.key} · ${p.name}`,
        icon: <Box sx={{ width: 12, height: 12, borderRadius: 0.75, bgcolor: p.color }} />,
        onRun: () => onSelectScope({ type: 'project', projectId: p.id, id: p.id }),
      })),
    ];

    const matchingIssues: PaletteItem[] = issues
      .filter((i) => {
        const keyStr = (i.identifier || i.key || '').toLowerCase();
        return !q || keyStr.includes(q) || i.title.toLowerCase().includes(q);
      })
      .slice(0, 10)
      .map((i) => ({
        id: `iss-${i.id}`,
        section: 'Itens',
        label: i.title,
        sublabel: i.identifier || i.key,
        icon: (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <PriorityIcon priority={i.priority} size={14} />
            <StatusIcon status={i.status} size={15} />
          </Box>
        ),
        onRun: () => onSelectIssue(i),
      }));

    if (!q) return [...list.slice(0, 6), ...matchingIssues.slice(0, 5), ...list.slice(6)];
    const filteredActions = list.filter(
      (item) => item.label.toLowerCase().includes(q) || item.section.toLowerCase().includes(q)
    );
    return [...matchingIssues, ...filteredActions];
  }, [query, issues, groups, projects, themeMode]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function runAt(idx: number) {
    const item = items[idx];
    if (!item) return;
    onClose();
    item.onRun();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      transitionDuration={0}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            mt: { xs: 2, sm: '-14vh' },
            overflow: 'hidden',
            borderRadius: 3,
            border: `1px solid ${alpha(theme.palette.primary.main, 0.3)}`,
          },
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((i) => Math.min(items.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              runAt(activeIndex);
            }
          },
        },
      }}
    >
      <Box sx={{ px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
        <TextField
          autoFocus
          fullWidth
          variant="standard"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Escreve um comando ou procura por chave (ex: GIR-3)..."
          slotProps={{
            input: {
              disableUnderline: true,
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded color="action" />
                </InputAdornment>
              ),
              endAdornment: (
                <Chip size="small" label="ESC" className="font-mono" sx={{ height: 22, fontSize: 10 }} />
              ),
            },
          }}
        />
      </Box>

      <List dense sx={{ maxHeight: 380, overflowY: 'auto', p: 1 }}>
        {items.length === 0 ? (
          <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', py: 4 }}>
            Nenhum resultado encontrado.
          </Typography>
        ) : (
          items.map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <ListItemButton
                key={item.id}
                selected={active}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => runAt(idx)}
                sx={{
                  borderRadius: 2,
                  mb: 0.25,
                  '&.Mui-selected': {
                    bgcolor: alpha(theme.palette.primary.main, 0.2),
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {item.sublabel && (
                        <Typography variant="caption" className="font-mono" color="text.secondary" sx={{ fontWeight: 700 }}>
                          {item.sublabel}
                        </Typography>
                      )}
                      <Typography variant="body2" noWrap sx={{ fontWeight: 500, fontSize: 13 }}>
                        {item.label}
                      </Typography>
                    </Box>
                  }
                />
                <Typography variant="caption" color="text.secondary" sx={{ mr: item.shortcut ? 1 : 0 }}>
                  {item.section}
                </Typography>
                {item.shortcut && (
                  <Chip
                    size="small"
                    label={item.shortcut}
                    className="font-mono"
                    sx={{ height: 20, fontSize: 10 }}
                  />
                )}
              </ListItemButton>
            );
          })
        )}
      </List>
    </Dialog>
  );
}
