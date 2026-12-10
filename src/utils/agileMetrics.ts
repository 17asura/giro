import type { Issue, IssuePriority, IssueStatus, IssueType, Sprint, User } from '../types';
import { ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES } from '../types';

export interface BurndownPoint {
  dayLabel: string;
  dateIso: string;
  idealPoints: number;
  actualPoints: number;
  burnupTarget: number;
  burnupCompleted: number;
}

export interface VelocityItem {
  sprintId: string;
  sprintName: string;
  status: Sprint['status'];
  committedPoints: number;
  completedPoints: number;
  completionRate: number;
}

export interface StatusDistribution {
  status: IssueStatus;
  label: string;
  count: number;
  points: number;
  percentage: number;
}

export interface TeamCapacityItem {
  userId: string;
  userName: string;
  roleTitle: string;
  activeCount: number;
  completedCount: number;
  activePoints: number;
  loggedHours: number;
  estimatedHours: number;
  utilizationPct: number;
}

export interface AgileRiskSummary {
  overdueIssues: Issue[];
  blockedIssues: Issue[];
  unassignedHighPriority: Issue[];
  unestimatedActive: Issue[];
  pendingApprovals: Issue[];
  wipBreachColumns: Array<{ status: IssueStatus; count: number; limit: number }>;
  avgCycleTimeDays: number;
  avgLeadTimeDays: number;
  healthScore: number;
}

const STATUS_NAMES: Record<IssueStatus, string> = {
  triage: 'Triagem',
  backlog: 'Backlog',
  todo: 'Por Fazer',
  in_progress: 'Em Curso',
  in_review: 'Em Revisão',
  done: 'Concluído',
  canceled: 'Cancelado',
};

export function computeSprintBurndown(
  sprint: Sprint | null,
  issues: Issue[]
): BurndownPoint[] {
  const sprintIssues = sprint
    ? issues.filter((i) => i.sprintId === sprint.id && i.status !== 'canceled')
    : issues.filter((i) => i.status !== 'canceled');

  const totalPoints = sprintIssues.reduce((acc, i) => acc + (i.estimate || 1), 0);
  const completedPoints = sprintIssues
    .filter((i) => i.status === 'done')
    .reduce((acc, i) => acc + (i.estimate || 1), 0);

  const daysCount = 10;
  const start = sprint?.startDate ? new Date(sprint.startDate) : new Date(Date.now() - 6 * 86400000);
  const points: BurndownPoint[] = [];

  for (let d = 0; d < daysCount; d++) {
    const dt = new Date(start.getTime() + d * 86400000);
    const ratio = d / (daysCount - 1);
    const ideal = Math.max(0, Math.round((totalPoints * (1 - ratio)) * 10) / 10);

    // Deterministic progression curve ending at current remaining points
    const progressFactor = Math.min(1, d / Math.max(1, daysCount - 3));
    const burnedSoFar = Math.round(completedPoints * progressFactor * 10) / 10;
    const actual = Math.max(0, Math.round((totalPoints - burnedSoFar) * 10) / 10);

    points.push({
      dayLabel: `D${d + 1}`,
      dateIso: dt.toISOString().slice(0, 10),
      idealPoints: ideal,
      actualPoints: actual,
      burnupTarget: totalPoints,
      burnupCompleted: burnedSoFar,
    });
  }

  return points;
}

export function computeVelocityBySprint(sprints: Sprint[], issues: Issue[]): VelocityItem[] {
  return sprints.map((sp) => {
    const spIssues = issues.filter((i) => i.sprintId === sp.id && i.status !== 'canceled');
    const committed = spIssues.reduce((acc, i) => acc + (i.estimate || 0), 0);
    const completed = spIssues
      .filter((i) => i.status === 'done')
      .reduce((acc, i) => acc + (i.estimate || 0), 0);

    return {
      sprintId: sp.id,
      sprintName: sp.name,
      status: sp.status,
      committedPoints: committed,
      completedPoints: completed,
      completionRate: committed > 0 ? Math.round((completed / committed) * 100) : 0,
    };
  });
}

export function computeStatusDistribution(issues: Issue[]): StatusDistribution[] {
  const order: IssueStatus[] = [
    'triage',
    'backlog',
    'todo',
    'in_progress',
    'in_review',
    'done',
    'canceled',
  ];
  const total = Math.max(1, issues.length);

  return order.map((status) => {
    const bucket = issues.filter((i) => i.status === status);
    const points = bucket.reduce((acc, i) => acc + (i.estimate || 0), 0);
    return {
      status,
      label: STATUS_NAMES[status],
      count: bucket.length,
      points,
      percentage: Math.round((bucket.length / total) * 100),
    };
  });
}

export function computeTeamCapacity(users: User[], issues: Issue[]): TeamCapacityItem[] {
  return users.map((u) => {
    const userIssues = issues.filter((i) => i.assigneeId === u.id && i.status !== 'canceled');
    const active = userIssues.filter((i) => i.status !== 'done');
    const completed = userIssues.filter((i) => i.status === 'done');
    const activePoints = active.reduce((acc, i) => acc + (i.estimate || 0), 0);
    const loggedHours = userIssues.reduce((acc, i) => acc + (i.timeSpentHours || 0), 0);
    const estimatedHours = userIssues.reduce(
      (acc, i) => acc + (i.timeEstimateHours || (i.estimate || 0) * 3),
      0
    );
    // Standard sprint capacity baseline: 20 points
    const utilizationPct = Math.min(150, Math.round((activePoints / 20) * 100));

    return {
      userId: u.id,
      userName: u.name,
      roleTitle: u.roleTitle,
      activeCount: active.length,
      completedCount: completed.length,
      activePoints,
      loggedHours: Math.round(loggedHours * 10) / 10,
      estimatedHours: Math.round(estimatedHours * 10) / 10,
      utilizationPct,
    };
  });
}

export function computeAgileRisks(
  issues: Issue[],
  wipLimits: Partial<Record<IssueStatus, number>> = { in_progress: 5, in_review: 4 }
): AgileRiskSummary {
  const todayIso = new Date().toISOString().slice(0, 10);

  const activeIssues = issues.filter((i) => i.status !== 'done' && i.status !== 'canceled');

  const overdueIssues = activeIssues.filter(
    (i) => Boolean(i.dueDate) && (i.dueDate as string) < todayIso
  );

  const blockedIssues = activeIssues.filter(
    (i) =>
      Boolean(i.blockedBy) ||
      (i.links || []).some((l) => l.type === 'is_blocked_by')
  );

  const unassignedHighPriority = activeIssues.filter(
    (i) => !i.assigneeId && (i.priority === 'urgent' || i.priority === 'high')
  );

  const unestimatedActive = activeIssues.filter(
    (i) => (i.estimate === null || i.estimate === undefined) && i.type !== 'epic'
  );

  const pendingApprovals = activeIssues.filter((i) => i.approvalStatus === 'pending');

  const wipBreachColumns: Array<{ status: IssueStatus; count: number; limit: number }> = [];
  for (const [statusKey, limit] of Object.entries(wipLimits)) {
    if (limit === undefined || limit === null) continue;
    const status = statusKey as IssueStatus;
    const count = issues.filter((i) => i.status === status).length;
    if (count > limit) {
      wipBreachColumns.push({ status, count, limit });
    }
  }

  // Compute cycle time & lead time for completed issues
  const completed = issues.filter((i) => i.status === 'done');
  let totalLeadDays = 0;
  for (const item of completed) {
    const createdMs = Date.parse(item.createdAt);
    const updatedMs = Date.parse(item.updatedAt);
    if (!Number.isNaN(createdMs) && !Number.isNaN(updatedMs) && updatedMs >= createdMs) {
      totalLeadDays += Math.max(0.5, (updatedMs - createdMs) / 86400000);
    } else {
      totalLeadDays += 2.5;
    }
  }
  const avgLeadTimeDays =
    completed.length > 0 ? Math.round((totalLeadDays / completed.length) * 10) / 10 : 3.2;
  const avgCycleTimeDays = Math.max(0.8, Math.round(avgLeadTimeDays * 0.65 * 10) / 10);

  // Health score 0-100
  let penalty = 0;
  penalty += overdueIssues.length * 8;
  penalty += blockedIssues.length * 10;
  penalty += unassignedHighPriority.length * 7;
  penalty += wipBreachColumns.length * 10;
  const healthScore = Math.max(25, Math.min(100, 100 - penalty));

  return {
    overdueIssues,
    blockedIssues,
    unassignedHighPriority,
    unestimatedActive,
    pendingApprovals,
    wipBreachColumns,
    avgCycleTimeDays,
    avgLeadTimeDays,
    healthScore,
  };
}

export interface CumulativeFlowSlice {
  label: string;
  todo: number;
  inProgress: number;
  inReview: number;
  done: number;
  total: number;
}

export function computeCumulativeFlow(issues: Issue[]): CumulativeFlowSlice[] {
  const valid = issues.filter((i) => i.status !== 'canceled');
  const now = Date.now();
  const buckets = 7;
  const slices: CumulativeFlowSlice[] = [];

  for (let idx = buckets - 1; idx >= 0; idx--) {
    const cutoff = now - idx * 2 * 86400000;
    const label = idx === 0 ? 'Hoje' : `-${idx * 2}d`;
    let todo = 0;
    let inProgress = 0;
    let inReview = 0;
    let done = 0;

    for (const item of valid) {
      const createdMs = Date.parse(item.createdAt || '') || now - 14 * 86400000;
      const updatedMs = Date.parse(item.updatedAt || '') || now;
      if (createdMs > cutoff + 86400000 && idx > 0) {
        continue;
      }
      // Reconstruct smooth progression toward current state
      if (idx === 0 || updatedMs <= cutoff) {
        if (item.status === 'done') done += 1;
        else if (item.status === 'in_review') inReview += 1;
        else if (item.status === 'in_progress') inProgress += 1;
        else todo += 1;
      } else {
        const ratio = 1 - idx / buckets;
        if (item.status === 'done' && ratio > 0.65) done += 1;
        else if ((item.status === 'done' || item.status === 'in_review') && ratio > 0.45) inReview += 1;
        else if ((item.status === 'done' || item.status === 'in_review' || item.status === 'in_progress') && ratio > 0.25) {
          inProgress += 1;
        } else {
          todo += 1;
        }
      }
    }

    const total = todo + inProgress + inReview + done;
    slices.push({ label, todo, inProgress, inReview, done, total });
  }

  return slices;
}

export interface FieldDistributionSlice {
  key: string;
  label: string;
  count: number;
  points: number;
  hours: number;
  percentage: number;
  color: string;
}

const TYPE_COLORS: Record<IssueType, string> = {
  epic: '#A855F7',
  story: '#10B981',
  task: '#0EA5E9',
  feature: '#007CFF',
  bug: '#FF3B5C',
  improvement: '#38BDF8',
  chore: '#94A3B8',
  incident: '#DC2626',
  service_request: '#06B6D4',
  change: '#F59E0B',
};

export function computeDistributionByField(
  issues: Issue[],
  field: 'status' | 'type' | 'priority',
  primaryColor = '#007CFF'
): FieldDistributionSlice[] {
  const totalCount = Math.max(1, issues.length);

  if (field === 'status') {
    return ISSUE_STATUSES.map((s) => {
      const bucket = issues.filter((i) => i.status === s.value);
      return {
        key: s.value,
        label: s.label,
        count: bucket.length,
        points: bucket.reduce((a, i) => a + (i.estimate || 0), 0),
        hours: Math.round(bucket.reduce((a, i) => a + (i.timeSpentHours || 0), 0) * 10) / 10,
        percentage: Math.round((bucket.length / totalCount) * 100),
        color: s.value === 'in_progress' ? primaryColor : s.color,
      };
    }).filter((x) => x.count > 0);
  }

  if (field === 'priority') {
    return ISSUE_PRIORITIES.map((p) => {
      const bucket = issues.filter((i) => i.priority === p.value);
      return {
        key: p.value,
        label: p.label,
        count: bucket.length,
        points: bucket.reduce((a, i) => a + (i.estimate || 0), 0),
        hours: Math.round(bucket.reduce((a, i) => a + (i.timeSpentHours || 0), 0) * 10) / 10,
        percentage: Math.round((bucket.length / totalCount) * 100),
        color: p.value === 'medium' ? primaryColor : p.color,
      };
    }).filter((x) => x.count > 0);
  }

  return ISSUE_TYPES.map((t) => {
    const bucket = issues.filter((i) => i.type === t.value);
    return {
      key: t.value,
      label: t.label,
      count: bucket.length,
      points: bucket.reduce((a, i) => a + (i.estimate || 0), 0),
      hours: Math.round(bucket.reduce((a, i) => a + (i.timeSpentHours || 0), 0) * 10) / 10,
      percentage: Math.round((bucket.length / totalCount) * 100),
      color: t.value === 'feature' ? primaryColor : TYPE_COLORS[t.value] || primaryColor,
    };
  }).filter((x) => x.count > 0);
}

export interface MatrixRow {
  priority: IssuePriority;
  priorityLabel: string;
  priorityColor: string;
  columns: Array<{
    status: IssueStatus;
    statusLabel: string;
    count: number;
    issues: Issue[];
  }>;
}

const MATRIX_PRIORITIES: IssuePriority[] = ['urgent', 'high', 'medium', 'low'];
const MATRIX_STATUSES: IssueStatus[] = ['triage', 'todo', 'in_progress', 'in_review', 'done'];

export function computePriorityStatusMatrix(issues: Issue[]): MatrixRow[] {
  return MATRIX_PRIORITIES.map((prio) => {
    const prioMeta = ISSUE_PRIORITIES.find((p) => p.value === prio);
    return {
      priority: prio,
      priorityLabel: prioMeta?.label || prio,
      priorityColor: prioMeta?.color || '#64748B',
      columns: MATRIX_STATUSES.map((st) => {
        const stMeta = ISSUE_STATUSES.find((s) => s.value === st);
        const matching = issues.filter((i) => i.priority === prio && i.status === st);
        return {
          status: st,
          statusLabel: stMeta?.label || st,
          count: matching.length,
          issues: matching,
        };
      }),
    };
  });
}

export interface DeliveryInsights {
  p50CycleDays: number;
  p85CycleDays: number;
  avgPointsPerItem: number;
  avgVelocityPoints: number;
  doneCount: number;
  openCount: number;
  totalHoursLogged: number;
  sparklineSeries: number[];
}

export function computeDeliveryInsights(
  issues: Issue[],
  sprints: Sprint[]
): DeliveryInsights {
  const valid = issues.filter((i) => i.status !== 'canceled');
  const completed = valid.filter((i) => i.status === 'done');
  const durations = completed
    .map((item) => {
      const c = Date.parse(item.createdAt || '');
      const u = Date.parse(item.updatedAt || '');
      if (!Number.isNaN(c) && !Number.isNaN(u) && u >= c) {
        return Math.max(0.4, (u - c) / 86400000);
      }
      return 2.4;
    })
    .sort((a, b) => a - b);

  const p50CycleDays =
    durations.length > 0
      ? Math.round(durations[Math.floor(durations.length * 0.5)] * 10) / 10
      : 2.1;
  const p85CycleDays =
    durations.length > 0
      ? Math.round(durations[Math.min(durations.length - 1, Math.floor(durations.length * 0.85))] * 10) / 10
      : 4.5;

  const estimated = valid.filter((i) => (i.estimate || 0) > 0);
  const avgPointsPerItem =
    estimated.length > 0
      ? Math.round((estimated.reduce((a, i) => a + (i.estimate || 0), 0) / estimated.length) * 10) / 10
      : 0;

  const velocityItems = computeVelocityBySprint(sprints, issues);
  const avgVelocityPoints =
    velocityItems.length > 0
      ? Math.round(
          (velocityItems.reduce((a, v) => a + v.completedPoints, 0) / velocityItems.length) * 10
        ) / 10
      : completed.reduce((a, i) => a + (i.estimate || 0), 0);

  const totalHoursLogged =
    Math.round(valid.reduce((a, i) => a + (i.timeSpentHours || 0), 0) * 10) / 10;

  const cfd = computeCumulativeFlow(issues);
  const sparklineSeries = cfd.map((s) => s.done);

  return {
    p50CycleDays,
    p85CycleDays,
    avgPointsPerItem,
    avgVelocityPoints,
    doneCount: completed.length,
    openCount: valid.length - completed.length,
    totalHoursLogged,
    sparklineSeries,
  };
}
