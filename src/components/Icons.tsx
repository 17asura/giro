import { Avatar, Box } from '@mui/material';
import type { IssuePriority, IssueStatus, IssueType, User } from '../types';
import { ISSUE_STATUSES } from '../types';

export function GiroGradientDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true">
      <defs>
        <linearGradient id="giro-blue-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--giro-primary, #007CFF)" />
          <stop offset="100%" stopColor="var(--giro-primary-light, #5AB0FF)" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function GradientIcon({ children, size = 34 }: { children: React.ReactNode; size?: number }) {
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: 2,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--giro-gradient, linear-gradient(135deg, #007CFF 0%, #0052CC 100%))',
        color: '#FFFFFF',
        flexShrink: 0,
      }}
    >
      {children}
    </Box>
  );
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
      <Avatar
        sx={{
          width: size,
          height: size,
          fontSize: Math.max(9, Math.round(size * 0.42)),
          bgcolor: 'rgba(148,163,184,0.2)',
          color: 'text.secondary',
        }}
      >
        —
      </Avatar>
    );
  }
  const initials =
    user.initials ||
    user.name
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  return (
    <Avatar
      sx={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.42)),
        fontWeight: 700,
        bgcolor: user.color || '#007CFF',
        color: '#FFFFFF',
      }}
    >
      {initials}
    </Avatar>
  );
}

export function formatRelativePt(isoDate?: string | null): string {
  if (!isoDate) return 'agora';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 'recentemente';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'há instantes';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `há ${diffDays}d`;
  return new Date(ts).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
}

export function formatShortDate(isoDate?: string | null): string {
  if (!isoDate) return 'Sem data';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return isoDate;
  return new Date(ts).toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
  });
}

export function StatusIcon({ status, size = 14 }: { status: IssueStatus; size?: number }) {
  const meta = ISSUE_STATUSES.find((s) => s.value === status);
  const color = meta?.color || '#64748B';

  switch (status) {
    case 'triage':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke={color} strokeWidth="1.6" strokeDasharray="2.5 2.5" />
          <circle cx="8" cy="8" r="2" fill={color} />
        </svg>
      );
    case 'backlog':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke={color} strokeWidth="1.6" strokeDasharray="3 2" />
        </svg>
      );
    case 'todo':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke={color} strokeWidth="1.7" />
        </svg>
      );
    case 'in_progress':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke="url(#giro-blue-grad)" strokeWidth="1.8" />
          <path d="M8 2 A6 6 0 0 1 8 14 Z" fill="url(#giro-blue-grad)" />
        </svg>
      );
    case 'in_review':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke={color} strokeWidth="1.7" />
          <circle cx="8" cy="8" r="3.2" fill={color} />
        </svg>
      );
    case 'done':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6.5" fill={color} />
          <path d="M5.2 8.2L7.1 10.1L11 6.2" stroke="#000000" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'canceled':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke={color} strokeWidth="1.6" />
          <path d="M5.5 5.5L10.5 10.5M10.5 5.5L5.5 10.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}

export function PriorityIcon({ priority, size = 14 }: { priority: IssuePriority; size?: number }) {
  switch (priority) {
    case 'urgent':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="#EF4444" />
          <path d="M8 4.2V8.8" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="8" cy="11.5" r="1" fill="#FFFFFF" />
        </svg>
      );
    case 'high':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <rect x="2" y="9" width="2.6" height="5" rx="1" fill="#F97316" />
          <rect x="6.7" y="6" width="2.6" height="8" rx="1" fill="#F97316" />
          <rect x="11.4" y="2.5" width="2.6" height="11.5" rx="1" fill="#F97316" />
        </svg>
      );
    case 'medium':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <rect x="2" y="9" width="2.6" height="5" rx="1" fill="url(#giro-blue-grad)" />
          <rect x="6.7" y="6" width="2.6" height="8" rx="1" fill="url(#giro-blue-grad)" />
          <rect x="11.4" y="2.5" width="2.6" height="11.5" rx="1" fill="#334155" />
        </svg>
      );
    case 'low':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <rect x="2" y="9" width="2.6" height="5" rx="1" fill="#64748B" />
          <rect x="6.7" y="6" width="2.6" height="8" rx="1" fill="#273244" />
          <rect x="11.4" y="2.5" width="2.6" height="11.5" rx="1" fill="#273244" />
        </svg>
      );
    case 'none':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <path d="M3 8H5.5M6.8 8H9.2M10.5 8H13" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
}

export function TypeIcon({ type, size = 14 }: { type: IssueType; size?: number }) {
  switch (type) {
    case 'epic':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <path d="M9 1.5L3.5 9H8L7 14.5L12.5 7H8L9 1.5Z" fill="#A855F7" />
        </svg>
      );
    case 'story':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <path d="M3.5 2.5H12.5V13.5L8 10.5L3.5 13.5V2.5Z" stroke="#10B981" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'task':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="3" stroke="#0EA5E9" strokeWidth="1.6" />
          <path d="M5 8.2L7 10.2L11 6" stroke="#0EA5E9" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'feature':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <path d="M8 1.5L9.8 6.2L14.5 8L9.8 9.8L8 14.5L6.2 9.8L1.5 8L6.2 6.2L8 1.5Z" fill="url(#giro-blue-grad)" />
        </svg>
      );
    case 'bug':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8.5" r="4.2" stroke="#EF4444" strokeWidth="1.5" />
          <path d="M6 4.5L4.5 3M10 4.5L11.5 3M2.5 8.5H4M12 8.5H13.5" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'improvement':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <path d="M3.5 11.5L11.5 3.5M11.5 3.5H6M11.5 3.5V9" stroke="#38BDF8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'chore':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <rect x="3" y="3" width="10" height="10" rx="2.5" stroke="#94A3B8" strokeWidth="1.5" />
        </svg>
      );
    case 'incident':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <path d="M8 2L14.2 13H1.8L8 2Z" stroke="#DC2626" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M8 6.2V9.2" stroke="#DC2626" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="8" cy="11.2" r="0.8" fill="#DC2626" />
        </svg>
      );
    case 'service_request':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="5.5" stroke="#06B6D4" strokeWidth="1.5" />
          <circle cx="8" cy="8" r="2.2" stroke="#06B6D4" strokeWidth="1.5" />
        </svg>
      );
    case 'change':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <path d="M3 5.5H12.5L10 3M13 10.5H3.5L6 13" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function GiroLogo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect width="28" height="28" rx="7" fill="url(#giro-blue-grad)" />
      <path
        d="M14 6.2C9.69 6.2 6.2 9.69 6.2 14C6.2 18.31 9.69 21.8 14 21.8C17.45 21.8 20.38 19.56 21.41 16.45H14.5V13.3H21.75C21.82 13.55 21.85 13.78 21.85 14.05"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18.2" cy="9.5" r="2" fill="#FFFFFF" />
    </svg>
  );
}
