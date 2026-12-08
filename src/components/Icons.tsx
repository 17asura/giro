import React from 'react';
import { Avatar as MuiAvatar, Box, Tooltip } from '@mui/material';
import {
  AccessTimeFilledRounded,
  AutoAwesomeRounded,
  BoltRounded,
  BugReportRounded,
  BuildRounded,
  CancelRounded,
  CheckCircleRounded,
  ErrorRounded,
  InboxRounded,
  RadioButtonUncheckedRounded,
  VisibilityRounded,
} from '@mui/icons-material';
import type { IssuePriority, IssueStatus, IssueType, User } from '../types';
import { PRIORITY_META, STATUS_META } from '../types';

/**
 * Global SVG linear gradient definitions anchored to #007CFF + Black (dark) / White (light)
 * so every icon across the app renders with cohesive gradients.
 */
export function GiroGradientDefs({ mode }: { mode: 'dark' | 'light' }) {
  const start = '#007CFF';
  const end = mode === 'dark' ? '#66B5FF' : '#004EC2';
  const softEnd = mode === 'dark' ? '#99D0FF' : '#003894';

  return (
    <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true">
      <defs>
        <linearGradient id="giro-icon-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={start} />
          <stop offset="100%" stopColor={end} />
        </linearGradient>
        <linearGradient id="giro-icon-soft" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={start} />
          <stop offset="100%" stopColor={softEnd} />
        </linearGradient>
        <linearGradient id="giro-urgent-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF3B5C" />
          <stop offset="100%" stopColor="#007CFF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Wraps any MUI SvgIcon so its SVG paths use the #007CFF theme gradient */
export function GradientIcon({ children }: { children: React.ReactNode }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        '& svg': {
          fill: 'url(#giro-icon-grad)',
        },
        '& svg path, & svg circle, & svg rect, & svg polygon': {
          fill: 'url(#giro-icon-grad)',
        },
      }}
    >
      {children}
    </Box>
  );
}

export function StatusIcon({
  status,
  size = 18,
}: {
  status: IssueStatus;
  size?: number;
}) {
  const color = STATUS_META[status].color;
  const gradSx =
    status === 'in_progress' || status === 'triage'
      ? { fontSize: size, '& path, & circle': { fill: 'url(#giro-icon-grad)' } }
      : { fontSize: size, color };

  switch (status) {
    case 'triage':
      return <InboxRounded sx={gradSx} />;
    case 'todo':
      return <RadioButtonUncheckedRounded sx={gradSx} />;
    case 'in_progress':
      return <AccessTimeFilledRounded sx={gradSx} />;
    case 'in_review':
      return <VisibilityRounded sx={gradSx} />;
    case 'done':
      return <CheckCircleRounded sx={gradSx} />;
    case 'canceled':
      return <CancelRounded sx={gradSx} />;
  }
}

export function PriorityIcon({
  priority,
  size = 16,
}: {
  priority: IssuePriority;
  size?: number;
}) {
  if (priority === 'urgent') {
    return (
      <ErrorRounded
        sx={{
          fontSize: size,
          '& path': { fill: 'url(#giro-urgent-grad)' },
        }}
      />
    );
  }
  if (priority === 'none') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="#78909c">
        <rect x="2" y="7.25" width="3" height="1.5" rx="0.75" />
        <rect x="6.5" y="7.25" width="3" height="1.5" rx="0.75" />
        <rect x="11" y="7.25" width="3" height="1.5" rx="0.75" />
      </svg>
    );
  }
  const level = priority === 'high' ? 3 : priority === 'medium' ? 2 : 1;
  const fill = priority === 'high' || priority === 'medium' ? 'url(#giro-icon-grad)' : PRIORITY_META[priority].color;

  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={fill}>
      <rect x="2" y="10" width="2.5" height="4" rx="0.75" opacity={level >= 1 ? 1 : 0.22} />
      <rect x="6.75" y="6.5" width="2.5" height="7.5" rx="0.75" opacity={level >= 2 ? 1 : 0.22} />
      <rect x="11.5" y="3" width="2.5" height="11" rx="0.75" opacity={level >= 3 ? 1 : 0.22} />
    </svg>
  );
}

export function TypeIcon({
  type,
  size = 15,
}: {
  type: IssueType;
  size?: number;
}) {
  switch (type) {
    case 'feature':
      return <AutoAwesomeRounded sx={{ fontSize: size, '& path': { fill: 'url(#giro-icon-grad)' } }} />;
    case 'bug':
      return <BugReportRounded sx={{ fontSize: size, '& path': { fill: 'url(#giro-urgent-grad)' } }} />;
    case 'improvement':
      return <BoltRounded sx={{ fontSize: size, '& path': { fill: 'url(#giro-icon-soft)' } }} />;
    case 'chore':
      return <BuildRounded sx={{ fontSize: size, '& path': { fill: 'url(#giro-icon-grad)' } }} />;
  }
}

export function UserAvatar({
  user,
  size = 24,
}: {
  user?: User | null;
  size?: number;
}) {
  if (!user) {
    return (
      <Tooltip title="Sem responsável">
        <MuiAvatar
          sx={{
            width: size,
            height: size,
            fontSize: Math.max(10, size * 0.42),
            bgcolor: 'transparent',
            border: '1px dashed rgba(0,124,255,0.45)',
            color: 'text.secondary',
          }}
        >
          —
        </MuiAvatar>
      </Tooltip>
    );
  }

  return (
    <Tooltip title={`${user.name} (${user.role})`}>
      <MuiAvatar
        sx={{
          width: size,
          height: size,
          fontSize: Math.max(10, size * 0.42),
          fontWeight: 700,
          background: 'linear-gradient(135deg, #007CFF 0%, #004EC2 100%)',
          color: '#FFFFFF',
        }}
      >
        {user.initials}
      </MuiAvatar>
    </Tooltip>
  );
}

export function formatRelativePt(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'agora mesmo';
  if (mins < 60) return `há ${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `há ${days}d`;
  return new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
}

export function isOverdue(dueDate: string | null, status: IssueStatus): boolean {
  if (!dueDate || status === 'done' || status === 'canceled') return false;
  const today = new Date().toISOString().slice(0, 10);
  return dueDate < today;
}

export function formatShortDate(dateStr: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
}
