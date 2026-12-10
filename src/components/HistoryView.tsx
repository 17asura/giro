import { useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Chip,
  FormControl,
  InputAdornment,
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
  AccountTreeRounded,
  ArrowForwardRounded,
  AssignmentRounded,
  FolderRounded,
  GroupRounded,
  HistoryRounded,
  LayersRounded,
  MailOutlineRounded,
  RefreshRounded,
  SearchRounded,
} from '@mui/icons-material';
import type {
  AuditEntityType,
  Issue,
  Project,
  ProjectAuditLog,
  ProjectGroup,
  ScopeSelection,
} from '../types';
import { ROLE_META } from '../types';
import { GradientIcon, formatRelativePt } from './Icons';

interface HistoryViewProps {
  auditLogs: ProjectAuditLog[];
  projects: Project[];
  groups: ProjectGroup[];
  issues: Issue[];
  scope: ScopeSelection;
  onSelectIssue: (issue: Issue) => void;
  onSelectScope: (scope: ScopeSelection) => void;
}

const ENTITY_META: Record<AuditEntityType, { label: string; color: string; icon: React.ReactNode }> = {
  issue: { label: 'Item / Ticket', color: '#007CFF', icon: <AssignmentRounded sx={{ fontSize: 15 }} /> },
  project: { label: 'Projeto', color: '#38A3FF', icon: <LayersRounded sx={{ fontSize: 15 }} /> },
  group: { label: 'Grupo', color: '#0052CC', icon: <FolderRounded sx={{ fontSize: 15 }} /> },
  sprint: { label: 'Sprint / Ciclo', color: '#00B8D9', icon: <RefreshRounded sx={{ fontSize: 15 }} /> },
  member: { label: 'Membro', color: '#00C853', icon: <GroupRounded sx={{ fontSize: 15 }} /> },
  invitation: { label: 'Convite', color: '#FF9100', icon: <MailOutlineRounded sx={{ fontSize: 15 }} /> },
  release: { label: 'Versão / Release', color: '#10B981', icon: <LayersRounded sx={{ fontSize: 15 }} /> },
  automation: { label: 'Automação', color: '#A855F7', icon: <RefreshRounded sx={{ fontSize: 15 }} /> },
  form: { label: 'Formulário', color: '#06B6D4', icon: <AssignmentRounded sx={{ fontSize: 15 }} /> },
  kb: { label: 'Base Conhecimento', color: '#F59E0B', icon: <FolderRounded sx={{ fontSize: 15 }} /> },
  workflow: { label: 'Workflow', color: '#3B82F6', icon: <AccountTreeRounded sx={{ fontSize: 15 }} /> },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'US';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function HistoryView({
  auditLogs,
  projects,
  groups,
  issues,
  scope,
  onSelectIssue,
  onSelectScope,
}: HistoryViewProps) {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [actorFilter, setActorFilter] = useState<string>('all');

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const issueMap = useMemo(() => new Map(issues.map((i) => [i.id, i])), [issues]);
  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);

  function getGroupPathForProject(proj?: Project): string {
    if (!proj?.groupId) return '';
    const names: string[] = [];
    let curr: string | null = proj.groupId;
    const seen = new Set<string>();
    while (curr && !seen.has(curr)) {
      seen.add(curr);
      const g = groupMap.get(curr);
      if (!g) break;
      names.unshift(g.name);
      curr = g.parentId;
    }
    return names.join(' › ');
  }

  // Unique actors present in the scoped audit logs
  const actors = useMemo(() => {
    const map = new Map<string, { id: string; name: string; email: string }>();
    for (const log of auditLogs) {
      if (!map.has(log.actorId)) {
        map.set(log.actorId, { id: log.actorId, name: log.actorName, email: log.actorEmail });
      }
    }
    return [...map.values()];
  }, [auditLogs]);

  // Elements inside the currently selected group (if scope is group or project inside a group)
  const activeGroupId =
    scope.type === 'group'
      ? scope.groupId || scope.id || null
      : scope.type === 'project'
      ? projectMap.get(scope.projectId || scope.id || '')?.groupId || null
      : null;

  const groupElements = useMemo(() => {
    if (!activeGroupId) return { childGroups: [], childProjects: [] };
    const collectIds = new Set<string>([activeGroupId]);
    let added = true;
    while (added) {
      added = false;
      for (const g of groups) {
        if (g.parentId && collectIds.has(g.parentId) && !collectIds.has(g.id)) {
          collectIds.add(g.id);
          added = true;
        }
      }
    }
    return {
      childGroups: groups.filter((g) => collectIds.has(g.id)),
      childProjects: projects.filter((p) => p.groupId && collectIds.has(p.groupId)),
    };
  }, [activeGroupId, groups, projects]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (entityFilter !== 'all' && log.entityType !== entityFilter) return false;
      if (actorFilter !== 'all' && log.actorId !== actorFilter) return false;
      if (q) {
        const proj = projectMap.get(log.projectId || '');
        const hay = [
          log.actorName,
          log.actorEmail,
          log.entityLabel,
          log.summary,
          log.groupPath,
          proj?.key || '',
          proj?.name || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, entityFilter, actorFilter, search, projectMap]);

  return (
    <Box sx={{ flex: 1, overflowY: 'auto', p: { xs: 1.5, sm: 2.5, lg: 3.5 }, bgcolor: 'background.default' }}>
      <Stack spacing={2.5} sx={{ maxWidth: 1040, mx: 'auto' }}>
        {/* Header */}
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
          <Box>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <GradientIcon>
                <HistoryRounded />
              </GradientIcon>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                Histórico de Alterações do Projeto
              </Typography>
              <Chip size="small" label={filteredLogs.length} className="font-mono" color="primary" />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Registo completo de cada alteração, elemento de grupo afetado e autor responsável.
            </Typography>
          </Box>
        </Stack>

        {/* Group Elements Overview (when viewing a group or project inside a group) */}
        {activeGroupId && (groupElements.childGroups.length > 0 || groupElements.childProjects.length > 0) && (
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              borderColor: alpha('#007CFF', 0.35),
              bgcolor: alpha('#007CFF', 0.05),
            }}
          >
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.25 }}>
              <AccountTreeRounded fontSize="small" color="primary" />
              <Typography variant="caption" color="primary" sx={{ fontWeight: 700 }}>
                Elementos identificados neste Grupo ({groupElements.childGroups.length} grupo(s) ·{' '}
                {groupElements.childProjects.length} projeto(s))
              </Typography>
            </Stack>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
              {groupElements.childGroups.map((g) => (
                <Chip
                  key={g.id}
                  size="small"
                  icon={<FolderRounded sx={{ fontSize: 14, color: `${g.color} !important` }} />}
                  label={`Grupo: ${g.name}`}
                  onClick={() => onSelectScope({ type: 'group', groupId: g.id })}
                  variant={scope.type === 'group' && (scope.groupId === g.id || scope.id === g.id) ? 'filled' : 'outlined'}
                  sx={{ cursor: 'pointer', fontSize: 11.5 }}
                />
              ))}
              {groupElements.childProjects.map((p) => (
                <Chip
                  key={p.id}
                  size="small"
                  label={`${p.key} · ${p.name}`}
                  onClick={() => onSelectScope({ type: 'project', projectId: p.id })}
                  variant={scope.type === 'project' && (scope.projectId === p.id || scope.id === p.id) ? 'filled' : 'outlined'}
                  color={scope.type === 'project' && (scope.projectId === p.id || scope.id === p.id) ? 'primary' : 'default'}
                  className="font-mono"
                  sx={{ cursor: 'pointer', fontSize: 11.5 }}
                />
              ))}
            </Stack>
          </Paper>
        )}

        {/* Filter Bar */}
        <Paper
          variant="outlined"
          sx={{
            p: 1.5,
            borderRadius: 3,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1.25,
          }}
        >
          <TextField
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por autor, chave, grupo ou alteração..."
            sx={{ flex: 1, minWidth: { xs: '100%', sm: 220 } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ fontSize: 17, color: 'text.secondary' }} />
                  </InputAdornment>
                ),
              },
            }}
          />

          <FormControl size="small" sx={{ minWidth: { xs: '48%', sm: 175 } }}>
            <Select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)}>
              <MenuItem value="all">Elemento: Todos</MenuItem>
              <MenuItem value="issue">Itens / Tickets</MenuItem>
              <MenuItem value="project">Projetos</MenuItem>
              <MenuItem value="group">Grupos</MenuItem>
              <MenuItem value="sprint">Sprints / Ciclos</MenuItem>
              <MenuItem value="release">Versões / Releases</MenuItem>
              <MenuItem value="automation">Automações</MenuItem>
              <MenuItem value="form">Formulários</MenuItem>
              <MenuItem value="kb">Base de Conhecimento</MenuItem>
              <MenuItem value="member">Membros</MenuItem>
              <MenuItem value="invitation">Convites</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: { xs: '48%', sm: 180 } }}>
            <Select value={actorFilter} onChange={(e) => setActorFilter(e.target.value)}>
              <MenuItem value="all">Autor: Todos</MenuItem>
              {actors.map((a) => (
                <MenuItem key={a.id} value={a.id}>
                  {a.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Paper>

        {/* Audit Feed */}
        {filteredLogs.length === 0 ? (
          <Paper variant="outlined" sx={{ p: 5, borderRadius: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
              Sem alterações registadas para os filtros selecionados.
            </Typography>
          </Paper>
        ) : (
          <Stack spacing={1.25}>
            {filteredLogs.map((log, idx) => {
              const proj = projectMap.get(log.projectId);
              const meta = ENTITY_META[log.entityType] || ENTITY_META.issue;
              const linkedIssue =
                log.entityType === 'issue' && log.entityId ? issueMap.get(log.entityId) : undefined;
              const resolvedGroupPath = log.groupPath || getGroupPathForProject(proj);

              return (
                <Paper
                  key={log.id}
                  variant="outlined"
                  className="giro-card-enter"
                  style={{ animationDelay: `${Math.min(idx * 18, 180)}ms` }}
                  sx={{
                    p: { xs: 1.5, sm: 2 },
                    borderRadius: 3,
                    transition: 'border-color 150ms ease',
                    '&:hover': {
                      borderColor: alpha('#007CFF', 0.45),
                    },
                  }}
                >
                  <Stack spacing={1.1}>
                    {/* Top Row: Author + Role + Timestamp */}
                    <Stack
                      direction="row"
                      sx={{
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 1,
                      }}
                    >
                      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
                        <Avatar
                          sx={{
                            width: 28,
                            height: 28,
                            fontSize: 11,
                            fontWeight: 700,
                            background: 'linear-gradient(135deg, #007CFF 0%, #004EC2 100%)',
                            color: '#fff',
                          }}
                        >
                          {getInitials(log.actorName)}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, fontSize: 13 }}>
                              {log.actorName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11 }}>
                              ({log.actorEmail})
                            </Typography>
                            <Chip
                              size="small"
                              label={ROLE_META[log.actorRole]?.label || log.actorRole}
                              variant="outlined"
                              sx={{ height: 19, fontSize: 10 }}
                            />
                          </Stack>
                        </Box>
                      </Stack>

                      <Typography variant="caption" color="text.secondary" className="font-mono" sx={{ fontSize: 11 }}>
                        {formatRelativePt(log.createdAt)} ·{' '}
                        {new Date(log.createdAt).toLocaleString('pt-PT', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Typography>
                    </Stack>

                    {/* Middle Row: Group Hierarchy + Project + Entity + Summary */}
                    <Stack
                      direction="row"
                      sx={{
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 0.75,
                      }}
                    >
                      <Chip
                        size="small"
                        icon={meta.icon as any}
                        label={meta.label}
                        sx={{
                          height: 22,
                          fontSize: 11,
                          bgcolor: alpha(meta.color, 0.14),
                          color: meta.color,
                        }}
                      />

                      {resolvedGroupPath && (
                        <Chip
                          size="small"
                          icon={<FolderRounded sx={{ fontSize: 13 }} />}
                          label={resolvedGroupPath}
                          variant="outlined"
                          sx={{ height: 22, fontSize: 11 }}
                        />
                      )}

                      {proj && (
                        <Chip
                          size="small"
                          label={`${proj.key} · ${proj.name}`}
                          className="font-mono"
                          sx={{
                            height: 22,
                            fontSize: 11,
                            bgcolor: alpha(proj.color, 0.14),
                            color: proj.color,
                          }}
                        />
                      )}

                      <Chip
                        size="small"
                        label={log.entityLabel}
                        clickable={Boolean(linkedIssue)}
                        onClick={linkedIssue ? () => onSelectIssue(linkedIssue) : undefined}
                        className="font-mono"
                        color="primary"
                        variant="outlined"
                        sx={{ height: 22, fontSize: 11, fontWeight: 700 }}
                      />

                      <Typography variant="body2" sx={{ fontSize: 13, fontWeight: 500 }}>
                        {log.summary}
                      </Typography>
                    </Stack>

                    {/* Bottom Row: Exact Before -> After Diffs */}
                    {log.changes && log.changes.length > 0 && (
                      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75, pt: 0.25 }}>
                        {log.changes.map((c, cIdx) => (
                          <Paper
                            key={`${c.field}-${cIdx}`}
                            variant="outlined"
                            sx={{
                              px: 1,
                              py: 0.35,
                              borderRadius: 1.5,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 0.6,
                              fontSize: 11.5,
                              bgcolor: alpha(theme.palette.action.hover, 0.3),
                            }}
                          >
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                              {c.field}:
                            </Typography>
                            <Typography variant="caption" color="text.disabled" className="font-mono">
                              {String(c.from)}
                            </Typography>
                            <ArrowForwardRounded sx={{ fontSize: 12, color: 'primary.main' }} />
                            <Typography variant="caption" color="primary.main" className="font-mono" sx={{ fontWeight: 700 }}>
                              {String(c.to)}
                            </Typography>
                          </Paper>
                        ))}
                      </Stack>
                    )}
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Stack>
    </Box>
  );
}
