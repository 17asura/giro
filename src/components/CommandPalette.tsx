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
  Zoom,
  alpha,
  useTheme,
} from '@mui/material';
import {
  AddRounded,
  DarkModeRounded,
  FolderRounded,
  HistoryRounded,
  InboxRounded,
  KeyboardRounded,
  LayersRounded,
  LightModeRounded,
  RefreshRounded,
  SearchRounded,
  SettingsRounded,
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
        label: 'Criar nova tarefa',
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
        id: 'view-sprints',
        section: 'Vistas',
        label: 'Ir para Ciclos & Backlog',
        icon: <RefreshRounded color="warning" />,
        shortcut: 'G S',
        onRun: () => onChangeView('sprints'),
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
        id: 'act-theme',
        section: 'Preferências',
        label: themeMode === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro',
        icon: themeMode === 'dark' ? <LightModeRounded /> : <DarkModeRounded />,
        onRun: onToggleThemeMode,
      },
      {
        id: 'act-settings',
        section: 'Preferências',
        label: 'Abrir Definições, Temas & Conta',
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
        onRun: () => onSelectScope({ type: 'group', id: g.id }),
      })),
      ...projects.map((p) => ({
        id: `proj-${p.id}`,
        section: 'Projetos',
        label: `${p.key} · ${p.name}`,
        icon: <Box sx={{ width: 12, height: 12, borderRadius: 0.75, bgcolor: p.color }} />,
        onRun: () => onSelectScope({ type: 'project', id: p.id }),
      })),
    ];

    const matchingIssues: PaletteItem[] = issues
      .filter((i) => !q || i.key.toLowerCase().includes(q) || i.title.toLowerCase().includes(q))
      .slice(0, 10)
      .map((i) => ({
        id: `iss-${i.id}`,
        section: 'Tarefas',
        label: i.title,
        sublabel: i.key,
        icon: (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <PriorityIcon priority={i.priority} size={14} />
            <StatusIcon status={i.status} size={15} />
          </Box>
        ),
        onRun: () => onSelectIssue(i),
      }));

    if (!q) return [...list.slice(0, 5), ...matchingIssues.slice(0, 5), ...list.slice(5)];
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
      slots={{ transition: Zoom }}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: { mt: '-15vh', overflow: 'hidden' },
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
