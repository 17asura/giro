import type { Issue, IssueStatus, Sprint, User } from '../types';

export interface BurndownPoint {
  dayLabel: string;
  dateIso: string;
  idealPoints: number;
  actualPoints: number;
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
