import { CheckCircle2, Clock, HelpCircle, XCircle } from 'lucide-react';
import type { WarrantyComputation } from '../lib/warranty.ts';

export function WarrantyIndicator({
  warranty,
  showRemaining = true,
}: {
  warranty: WarrantyComputation;
  showRemaining?: boolean;
}) {
  const styles = {
    active: {
      text: 'text-emerald-700 dark:text-emerald-400',
      Icon: CheckCircle2,
    },
    expiring_soon: {
      text: 'text-amber-700 dark:text-amber-400',
      Icon: Clock,
    },
    expired: {
      text: 'text-rose-700 dark:text-rose-400',
      Icon: XCircle,
    },
    unknown: {
      text: 'text-slate-500 dark:text-slate-400',
      Icon: HelpCircle,
    },
  }[warranty.status];

  const Icon = styles.Icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${styles.text}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">{warranty.label}</span>
      {showRemaining && (
        <>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className="text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
            {warranty.remainingText}
          </span>
        </>
      )}
    </span>
  );
}
