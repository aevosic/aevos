import { AlertTriangle, Check, Clock, Loader2 } from 'lucide-react';
import type { DepositStatus } from '../lib/types';

interface StatusIndicatorProps {
  status: DepositStatus;
  compact?: boolean;
}

const STATUS_META: Record<
  DepositStatus,
  { label: string; bg: string; fg: string; icon: 'running' | 'done' | 'failed' | 'waiting_review' }
> = {
  running: {
    label: 'Running',
    bg: 'var(--al-chip)',
    fg: 'var(--al-pin)',
    icon: 'running',
  },
  waiting_review: {
    label: 'Waiting on review',
    bg: 'var(--al-parchment)',
    fg: 'var(--al-ink)',
    icon: 'waiting_review',
  },
  done: {
    label: 'Done',
    bg: 'var(--al-moss-chip)',
    fg: 'var(--al-moss-text)',
    icon: 'done',
  },
  failed: {
    label: 'Failed',
    bg: 'var(--al-rose-chip)',
    fg: 'var(--al-rose-text)',
    icon: 'failed',
  },
};

export function StatusIndicator({ status, compact = false }: StatusIndicatorProps) {
  const meta = STATUS_META[status] ?? STATUS_META.done;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium whitespace-nowrap"
      style={{ backgroundColor: meta.bg, color: meta.fg }}
    >
      {meta.icon === 'running' && (
        <Loader2 className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
      )}
      {meta.icon === 'waiting_review' && (
        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      {meta.icon === 'done' && (
        <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      {meta.icon === 'failed' && (
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      <span>{compact && status === 'waiting_review' ? 'Review' : meta.label}</span>
    </span>
  );
}
