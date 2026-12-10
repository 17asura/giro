import type {
  Issue,
  Label,
  Project,
  ReleaseVersion,
  Sprint,
  User,
} from '../types';

export interface JqlContext {
  projects?: Project[];
  users?: User[];
  sprints?: Sprint[];
  releases?: ReleaseVersion[];
  labels?: Label[];
  currentUserId?: string;
}

export interface JqlParseResult {
  valid: boolean;
  error?: string;
  issues: Issue[];
  appliedClauses: number;
}

interface Clause {
  connector: 'AND' | 'OR';
  field: string;
  operator: '=' | '!=' | '~' | '!~' | 'IN' | 'NOT IN' | 'IS EMPTY' | 'IS NOT EMPTY' | '>' | '>=' | '<' | '<=';
  values: string[];
}

interface OrderSpec {
  field: string;
  direction: 'ASC' | 'DESC';
}

const PRIORITY_WEIGHT: Record<string, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
  none: 0,
};

const STATUS_ALIASES: Record<string, string> = {
  triagem: 'triage',
  triage: 'triage',
  backlog: 'backlog',
  'por fazer': 'todo',
  'a fazer': 'todo',
  todo: 'todo',
  'em curso': 'in_progress',
  fazendo: 'in_progress',
  in_progress: 'in_progress',
  inprogress: 'in_progress',
  'em revisão': 'in_review',
  revisao: 'in_review',
  in_review: 'in_review',
  review: 'in_review',
  concluído: 'done',
  concluido: 'done',
  feito: 'done',
  done: 'done',
  cancelado: 'canceled',
  canceled: 'canceled',
};

const PRIORITY_ALIASES: Record<string, string> = {
  urgente: 'urgent',
  urgent: 'urgent',
  alta: 'high',
  high: 'high',
  média: 'medium',
  media: 'medium',
  medium: 'medium',
  baixa: 'low',
  low: 'low',
  sem: 'none',
  none: 'none',
};

const TYPE_ALIASES: Record<string, string> = {
  épico: 'epic',
  epico: 'epic',
  epic: 'epic',
  história: 'story',
  historia: 'story',
  story: 'story',
  tarefa: 'task',
  task: 'task',
  funcionalidade: 'feature',
  feature: 'feature',
  bug: 'bug',
  melhoria: 'improvement',
  improvement: 'improvement',
  manutenção: 'chore',
  chore: 'chore',
  incidente: 'incident',
  incident: 'incident',
  pedido: 'service_request',
  service_request: 'service_request',
  alteração: 'change',
  change: 'change',
};

function stripQuotes(val: string): string {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function splitListValues(raw: string): string[] {
  const inner = raw.trim().replace(/^\(/, '').replace(/\)$/, '');
  const result: string[] = [];
  let current = '';
  let inQuote: '"' | "'" | null = null;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if ((ch === '"' || ch === "'") && (!inQuote || inQuote === ch)) {
      inQuote = inQuote ? null : ch;
      current += ch;
    } else if (ch === ',' && !inQuote) {
      if (current.trim()) result.push(stripQuotes(current));
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) result.push(stripQuotes(current));
  return result;
}

function parseSingleCondition(expr: string, connector: 'AND' | 'OR'): Clause | { error: string } {
  const trimmed = expr.trim();
  if (!trimmed) return { error: 'Condição JQL vazia.' };

  const isNotEmptyMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\s+IS\s+NOT\s+EMPTY$/i);
  if (isNotEmptyMatch) {
    return {
      connector,
      field: isNotEmptyMatch[1].toLowerCase(),
      operator: 'IS NOT EMPTY',
      values: [],
    };
  }

  const isEmptyMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\s+IS\s+EMPTY$/i);
  if (isEmptyMatch) {
    return {
      connector,
      field: isEmptyMatch[1].toLowerCase(),
      operator: 'IS EMPTY',
      values: [],
    };
  }

  const notInMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\s+NOT\s+IN\s*(\(.+\))$/i);
  if (notInMatch) {
    return {
      connector,
      field: notInMatch[1].toLowerCase(),
      operator: 'NOT IN',
      values: splitListValues(notInMatch[2]),
    };
  }

  const inMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\s+IN\s*(\(.+\))$/i);
  if (inMatch) {
    return {
      connector,
      field: inMatch[1].toLowerCase(),
      operator: 'IN',
      values: splitListValues(inMatch[2]),
    };
  }

  const opMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\s*(!=|!~|>=|<=|=|~|>|<)\s*([^=~><!].*)$/);
  if (opMatch) {
    return {
      connector,
      field: opMatch[1].toLowerCase(),
      operator: opMatch[2] as Clause['operator'],
      values: [stripQuotes(opMatch[3])],
    };
  }

  return { error: `Expressão JQL inválida perto de: "${trimmed}"` };
}

function splitConditionsRespectingQuotes(wherePart: string): Array<{ connector: 'AND' | 'OR'; expr: string }> {
  const tokens: Array<{ connector: 'AND' | 'OR'; expr: string }> = [];
  let inQuote: '"' | "'" | null = null;
  let parenDepth = 0;
  let lastIndex = 0;
  let nextConnector: 'AND' | 'OR' = 'AND';

  for (let i = 0; i < wherePart.length; i++) {
    const ch = wherePart[i];
    if ((ch === '"' || ch === "'") && (!inQuote || inQuote === ch)) {
      inQuote = inQuote ? null : ch;
    } else if (!inQuote) {
      if (ch === '(') parenDepth++;
      else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
      else if (parenDepth === 0) {
        const rest = wherePart.slice(i);
        const andM = rest.match(/^\s+(AND)\s+/i);
        const orM = rest.match(/^\s+(OR)\s+/i);
        const m = andM || orM;
        if (m) {
          const chunk = wherePart.slice(lastIndex, i).trim();
          if (chunk) {
            tokens.push({ connector: nextConnector, expr: chunk });
          }
          nextConnector = m[1].toUpperCase() === 'OR' ? 'OR' : 'AND';
          i += m[0].length - 1;
          lastIndex = i + 1;
        }
      }
    }
  }

  const tail = wherePart.slice(lastIndex).trim();
  if (tail) {
    tokens.push({ connector: nextConnector, expr: tail });
  }
  return tokens;
}

function matchIssueClause(issue: Issue, clause: Clause, ctx: JqlContext): boolean {
  const { field, operator, values } = clause;
  const normalizedValues = values.map((v) => v.toLowerCase());

  const getFieldTokens = (): string[] => {
    switch (field) {
      case 'status':
      case 'estado': {
        return [issue.status.toLowerCase()];
      }
      case 'priority':
      case 'prioridade': {
        return [issue.priority.toLowerCase()];
      }
      case 'type':
      case 'issuetype':
      case 'tipo': {
        return [issue.type.toLowerCase()];
      }
      case 'key':
      case 'id':
      case 'identificador': {
        return [issue.identifier.toLowerCase(), issue.id.toLowerCase()];
      }
      case 'project':
      case 'projeto': {
        const p = ctx.projects?.find((pr) => pr.id === issue.projectId);
        return [
          issue.projectId.toLowerCase(),
          p?.key.toLowerCase() || '',
          p?.name.toLowerCase() || '',
        ].filter(Boolean);
      }
      case 'assignee':
      case 'responsavel':
      case 'responsável': {
        if (!issue.assigneeId) return [];
        const u = ctx.users?.find((usr) => usr.id === issue.assigneeId);
        const tokens = [
          issue.assigneeId.toLowerCase(),
          u?.name.toLowerCase() || '',
          u?.email.toLowerCase() || '',
        ].filter(Boolean);
        if (ctx.currentUserId && issue.assigneeId === ctx.currentUserId) {
          tokens.push('currentuser()', 'me', 'eu');
        }
        return tokens;
      }
      case 'epic':
      case 'epico':
      case 'épico':
      case 'epicid': {
        if (!issue.epicId) return [];
        return [issue.epicId.toLowerCase()];
      }
      case 'release':
      case 'fixversion':
      case 'version':
      case 'versao': {
        if (!issue.releaseId) return [];
        const rel = ctx.releases?.find((r) => r.id === issue.releaseId);
        return [
          issue.releaseId.toLowerCase(),
          rel?.name.toLowerCase() || '',
        ].filter(Boolean);
      }
      case 'sprint': {
        if (!issue.sprintId) return [];
        const sp = ctx.sprints?.find((s) => s.id === issue.sprintId);
        const list = [
          issue.sprintId.toLowerCase(),
          sp?.name.toLowerCase() || '',
        ].filter(Boolean);
        if (sp?.status === 'active') list.push('active', 'ativa', 'opensprints()');
        return list;
      }
      case 'label':
      case 'labels':
      case 'etiqueta': {
        const matchedLabels = (ctx.labels || []).filter((l) => issue.labelIds.includes(l.id));
        return [
          ...issue.labelIds.map((id) => id.toLowerCase()),
          ...matchedLabels.map((l) => l.name.toLowerCase()),
        ];
      }
      case 'component':
      case 'componente': {
        return issue.component ? [issue.component.toLowerCase()] : [];
      }
      case 'environment':
      case 'ambiente': {
        return issue.environment ? [issue.environment.toLowerCase()] : [];
      }
      case 'approval':
      case 'approvalstatus':
      case 'aprovacao': {
        return issue.approvalStatus && issue.approvalStatus !== 'none'
          ? [issue.approvalStatus.toLowerCase()]
          : [];
      }
      case 'estimate':
      case 'points':
      case 'storypoints': {
        return issue.estimate !== null && issue.estimate !== undefined
          ? [String(issue.estimate)]
          : [];
      }
      case 'duedate':
      case 'due': {
        return issue.dueDate ? [issue.dueDate.toLowerCase()] : [];
      }
      case 'text':
      case 'summary':
      case 'title':
      case 'description': {
        return [`${issue.identifier} ${issue.title} ${issue.description || ''}`.toLowerCase()];
      }
      default:
        return [`${issue.identifier} ${issue.title} ${issue.description || ''}`.toLowerCase()];
    }
  };

  const normalizeTarget = (val: string): string => {
    const lower = val.toLowerCase().trim();
    if (field === 'status' || field === 'estado') {
      return STATUS_ALIASES[lower] || lower;
    }
    if (field === 'priority' || field === 'prioridade') {
      return PRIORITY_ALIASES[lower] || lower;
    }
    if (field === 'type' || field === 'issuetype' || field === 'tipo') {
      return TYPE_ALIASES[lower] || lower;
    }
    if ((field === 'assignee' || field === 'responsavel') && (lower === 'empty' || lower === 'unassigned')) {
      return '';
    }
    return lower;
  };

  const tokens = getFieldTokens();

  if (operator === 'IS EMPTY') {
    return tokens.length === 0;
  }
  if (operator === 'IS NOT EMPTY') {
    return tokens.length > 0;
  }

  const targets = normalizedValues.map(normalizeTarget);

  if (operator === '>' || operator === '>=' || operator === '<' || operator === '<=') {
    const rawToken = tokens[0];
    if (!rawToken) return false;
    const targetVal = targets[0] || '';
    const numLeft = Number(rawToken);
    const numRight = Number(targetVal);
    if (!Number.isNaN(numLeft) && !Number.isNaN(numRight)) {
      if (operator === '>') return numLeft > numRight;
      if (operator === '>=') return numLeft >= numRight;
      if (operator === '<') return numLeft < numRight;
      return numLeft <= numRight;
    }
    if (operator === '>') return rawToken > targetVal;
    if (operator === '>=') return rawToken >= targetVal;
    if (operator === '<') return rawToken < targetVal;
    return rawToken <= targetVal;
  }

  if (operator === '~') {
    const target = targets[0] || '';
    return tokens.some((tok) => tok.includes(target));
  }

  if (operator === '!~') {
    const target = targets[0] || '';
    return tokens.every((tok) => !tok.includes(target));
  }

  if (operator === '=') {
    const target = targets[0] || '';
    if (!target) return tokens.length === 0;
    return tokens.some((tok) => tok === target || tok.includes(target));
  }

  if (operator === '!=') {
    const target = targets[0] || '';
    if (!target) return tokens.length > 0;
    return tokens.every((tok) => tok !== target);
  }

  if (operator === 'IN') {
    return targets.some((target) => tokens.some((tok) => tok === target));
  }

  if (operator === 'NOT IN') {
    return targets.every((target) => tokens.every((tok) => tok !== target));
  }

  return true;
}

function sortIssues(issues: Issue[], orderSpec: OrderSpec | null): Issue[] {
  if (!orderSpec) return issues;
  const { field, direction } = orderSpec;
  const mult = direction === 'DESC' ? -1 : 1;

  return [...issues].sort((a, b) => {
    switch (field) {
      case 'priority':
      case 'prioridade': {
        return ((PRIORITY_WEIGHT[a.priority] || 0) - (PRIORITY_WEIGHT[b.priority] || 0)) * mult;
      }
      case 'estimate':
      case 'points':
      case 'storypoints': {
        return ((a.estimate ?? -1) - (b.estimate ?? -1)) * mult;
      }
      case 'duedate':
      case 'due': {
        const da = a.dueDate || '9999-99-99';
        const db = b.dueDate || '9999-99-99';
        return da.localeCompare(db) * mult;
      }
      case 'created':
      case 'createdat': {
        return a.createdAt.localeCompare(b.createdAt) * mult;
      }
      case 'updated':
      case 'updatedat': {
        return a.updatedAt.localeCompare(b.updatedAt) * mult;
      }
      case 'key':
      case 'identifier': {
        return a.identifier.localeCompare(b.identifier) * mult;
      }
      case 'status': {
        return a.status.localeCompare(b.status) * mult;
      }
      default:
        return a.title.localeCompare(b.title) * mult;
    }
  });
}

export function parseAndFilterJql(
  query: string,
  issues: Issue[],
  ctx: JqlContext = {}
): JqlParseResult {
  const trimmed = query.trim();
  if (!trimmed) {
    return { valid: true, issues, appliedClauses: 0 };
  }

  // Extract ORDER BY if present
  let wherePart = trimmed;
  let orderSpec: OrderSpec | null = null;
  const orderMatch = trimmed.match(/^(.*?)\s+ORDER\s+BY\s+([a-zA-Z0-9_.-]+)(?:\s+(ASC|DESC))?$/i);
  const pureOrderMatch = trimmed.match(/^ORDER\s+BY\s+([a-zA-Z0-9_.-]+)(?:\s+(ASC|DESC))?$/i);

  if (pureOrderMatch) {
    wherePart = '';
    orderSpec = {
      field: pureOrderMatch[1].toLowerCase(),
      direction: (pureOrderMatch[2]?.toUpperCase() as 'ASC' | 'DESC') || 'DESC',
    };
  } else if (orderMatch) {
    wherePart = orderMatch[1].trim();
    orderSpec = {
      field: orderMatch[2].toLowerCase(),
      direction: (orderMatch[3]?.toUpperCase() as 'ASC' | 'DESC') || 'DESC',
    };
  }

  const clauses: Clause[] = [];
  if (wherePart) {
    const rawTokens = splitConditionsRespectingQuotes(wherePart);
    for (const token of rawTokens) {
      const parsed = parseSingleCondition(token.expr, token.connector);
      if ('error' in parsed) {
        return {
          valid: false,
          error: parsed.error,
          issues,
          appliedClauses: 0,
        };
      }
      clauses.push(parsed);
    }
  }

  const filtered = issues.filter((issue) => {
    if (clauses.length === 0) return true;
    let acc = matchIssueClause(issue, clauses[0], ctx);
    for (let i = 1; i < clauses.length; i++) {
      const c = clauses[i];
      const match = matchIssueClause(issue, c, ctx);
      if (c.connector === 'OR') {
        acc = acc || match;
      } else {
        acc = acc && match;
      }
    }
    return acc;
  });

  return {
    valid: true,
    issues: sortIssues(filtered, orderSpec),
    appliedClauses: clauses.length + (orderSpec ? 1 : 0),
  };
}

export const evaluateJql = parseAndFilterJql;

export const JQL_PRESET_QUERIES: Array<{ label: string; jql: string; description: string }> = [
  {
    label: 'Meus itens ativos',
    jql: 'assignee = currentUser() AND status NOT IN (done, canceled) ORDER BY priority DESC',
    description: 'Trabalho atribuído a si que ainda não foi concluído',
  },
  {
    label: 'Bugs e Incidentes Críticos',
    jql: 'type IN (bug, incident) AND priority IN (urgent, high)',
    description: 'Erros e incidentes de produção com prioridade elevada',
  },
  {
    label: 'Épicos do Projeto',
    jql: 'type = epic ORDER BY priority DESC',
    description: 'Grandes iniciativas estratégicas e épicos',
  },
  {
    label: 'Aguarda Aprovação',
    jql: 'approval = pending OR status = in_review',
    description: 'Itens em revisão ou com aprovação pendente',
  },
  {
    label: 'Sem Responsável',
    jql: 'assignee IS EMPTY AND status != done',
    description: 'Itens abertos ainda por atribuir na equipa',
  },
  {
    label: 'Sem Estimativa',
    jql: 'estimate IS EMPTY AND type != epic',
    description: 'Histórias e tarefas que precisam de story points',
  },
];
