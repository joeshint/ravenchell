import { Clock } from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatDateTime, formatRelative } from '@/utils/format';

const DAY = 24 * 60 * 60 * 1000;

/** Whole days since `value` (0 for today). */
function daysSince(value) {
  return value ? Math.floor((Date.now() - new Date(value).getTime()) / DAY) : 0;
}

/**
 * "3 days ago", highlighted when a record has been waiting for action longer
 * than `warnAfter` (amber) or `alertAfter` (red) days.
 */
export function WaitingTime({ value, waiting = false, warnAfter = 2, alertAfter = 5 }) {
  const days = daysSince(value);
  const tone = !waiting ? null : days >= alertAfter ? 'red' : days >= warnAfter ? 'amber' : null;
  return (
    <span
      title={formatDateTime(value)}
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap',
        tone === 'red' && 'font-medium text-red-700',
        tone === 'amber' && 'font-medium text-amber-700',
      )}
    >
      {tone && <Clock className="size-3.5" aria-hidden="true" />}
      {formatRelative(value)}
      {tone && <span className="sr-only"> — waiting {days} days</span>}
    </span>
  );
}
