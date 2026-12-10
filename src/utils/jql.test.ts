import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseAndFilterJql } from './jql';
import {
  computeAgileRisks,
  computeStatusDistribution,
  computeTeamCapacity,
  computeVelocityBySprint,
} from './agileMetrics';
import type { Issue, Sprint, User } from '../types';

const SAMPLE_USERS: User[] = [
  {
    id: 'u1',
    name: 'Sofia Martins',
    email: 'sofia@giro.app',
    initials: 'SM',
    color: '#007CFF',
    roleTitle: 'Product Lead',
  },
  {
    id: 'u2',
    name: 'Miguel Costa',
    email: 'miguel@giro.app',
    initials: 'MC',
    color: '#10B981',
    roleTitle: 'Staff Engineer',
  },
];

const SAMPLE_SPRINTS: Sprint[] = [
  {
    id: 'sp1',
    projectId: 'p1',
    name: 'Ciclo 14',
    goal: 'Entregar motor JQL',
    startDate: '2026-03-01',
    endDate: '2026-03-15',
    status: 'active',
  },
];

const SAMPLE_ISSUES: Issue[] = [
  {
    id: 'i1',
    identifier: 'ENG-101',
    title: 'Épico de modernização cloud',
    description: 'Migração completa de serviços',
    status: 'in_progress',
    priority: 'urgent',
    type: 'epic',
    projectId: 'p1',
    assigneeId: 'u1',
    labelIds: ['l1'],
    sprintId: 'sp1',
    estimate: 13,
    dueDate: '2020-01-01',
    subtasks: [],
    comments: [],
    approvalStatus: 'pending',
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-05T10:00:00.000Z',
    order: 1,
  },
  {
    id: 'i2',
    identifier: 'ENG-102',
    title: 'Corrigir bug de autenticação SSO',
    description: 'Falha SAML em produção',
    status: 'todo',
    priority: 'high',
    type: 'bug',
    projectId: 'p1',
    assigneeId: null,
    labelIds: [],
    sprintId: 'sp1',
    estimate: 5,
    dueDate: null,
    subtasks: [],
    comments: [],
    blockedBy: 'ENG-101',
    approvalStatus: 'none',
    createdAt: '2026-03-02T10:00:00.000Z',
    updatedAt: '2026-03-04T10:00:00.000Z',
    order: 2,
  },
  {
    id: 'i3',
    identifier: 'ENG-103',
    title: 'História concluída no sprint',
    description: 'Documentação da API',
    status: 'done',
    priority: 'low',
    type: 'story',
    projectId: 'p1',
    assigneeId: 'u2',
    labelIds: [],
    sprintId: 'sp1',
    estimate: 8,
    dueDate: null,
    subtasks: [],
    comments: [],
    approvalStatus: 'approved',
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-03T10:00:00.000Z',
    order: 3,
  },
];

describe('JQL Parser and Evaluator', () => {
  it('filters by exact status and priority', () => {
    const res = parseAndFilterJql('status = in_progress AND priority = urgent', SAMPLE_ISSUES);
    assert.equal(res.valid, true);
    assert.equal(res.issues.length, 1);
    assert.equal(res.issues[0].identifier, 'ENG-101');
  });

  it('supports IN and NOT IN operators with sorting', () => {
    const res = parseAndFilterJql(
      'type IN (bug, epic) AND status NOT IN (done, canceled) ORDER BY estimate ASC',
      SAMPLE_ISSUES
    );
    assert.equal(res.valid, true);
    assert.equal(res.issues.length, 2);
    assert.equal(res.issues[0].identifier, 'ENG-102');
    assert.equal(res.issues[1].identifier, 'ENG-101');
  });

  it('supports IS EMPTY and currentUser() resolution', () => {
    const emptyAssignee = parseAndFilterJql('assignee IS EMPTY', SAMPLE_ISSUES);
    assert.equal(emptyAssignee.valid, true);
    assert.equal(emptyAssignee.issues.length, 1);
    assert.equal(emptyAssignee.issues[0].identifier, 'ENG-102');

    const mine = parseAndFilterJql('assignee = currentUser()', SAMPLE_ISSUES, {
      currentUserId: 'u1',
      users: SAMPLE_USERS,
    });
    assert.equal(mine.valid, true);
    assert.equal(mine.issues.length, 1);
    assert.equal(mine.issues[0].identifier, 'ENG-101');
  });

  it('returns invalid result on malformed JQL syntax', () => {
    const bad = parseAndFilterJql('status === ???', SAMPLE_ISSUES);
    assert.equal(bad.valid, false);
    assert.ok(bad.error);
  });
});

describe('Agile Metrics & Risk Engine', () => {
  it('computes sprint velocity and completion rate accurately', () => {
    const velocity = computeVelocityBySprint(SAMPLE_SPRINTS, SAMPLE_ISSUES);
    assert.equal(velocity.length, 1);
    assert.equal(velocity[0].committedPoints, 26);
    assert.equal(velocity[0].completedPoints, 8);
    assert.equal(velocity[0].completionRate, 31);
  });

  it('computes status distribution and team capacity', () => {
    const dist = computeStatusDistribution(SAMPLE_ISSUES);
    const doneRow = dist.find((d) => d.status === 'done');
    assert.equal(doneRow?.count, 1);
    assert.equal(doneRow?.points, 8);

    const cap = computeTeamCapacity(SAMPLE_USERS, SAMPLE_ISSUES);
    assert.equal(cap.length, 2);
    assert.equal(cap[0].activePoints, 13);
    assert.equal(cap[1].completedCount, 1);
  });

  it('detects overdue, blocked, and pending approval risks', () => {
    const risks = computeAgileRisks(SAMPLE_ISSUES, { in_progress: 0 });
    assert.equal(risks.overdueIssues.length, 1);
    assert.equal(risks.blockedIssues.length, 1);
    assert.equal(risks.unassignedHighPriority.length, 1);
    assert.equal(risks.pendingApprovals.length, 1);
    assert.equal(risks.wipBreachColumns.length, 1);
    assert.ok(risks.healthScore < 100);
  });
});
