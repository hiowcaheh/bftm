import type { ReactNode } from 'react';
import { format, parseISO } from 'date-fns';
import { BAR_COLORS, monthStart, shiftMonth } from '../month';
import { ChevronLeft, ChevronRight, Nut } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useI18n } from '@/lib/i18n/context';

/** Nagłówek miesiąca jak w podglądzie: strzałki po bokach, „Grudzień 2026” na środku. */
export function MonthNav({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const { t, dateLocale } = useI18n();
  const label = format(parseISO(monthStart(month)), 'LLLL yyyy', { locale: dateLocale });
  return (
    <div className="flex h-13 items-center justify-between rounded-(--radius-card) bg-white px-1 shadow-(--shadow-card)">
      <button
        type="button"
        aria-label={t('orz.prevMonth')}
        className="press flex size-11 items-center justify-center rounded-lg"
        onClick={() => onChange(shiftMonth(month, -1))}
      >
        <ChevronLeft className="size-5" />
      </button>
      <span className="text-[17px] font-semibold first-letter:uppercase">{label}</span>
      <button
        type="button"
        aria-label={t('orz.nextMonth')}
        className="press flex size-11 items-center justify-center rounded-lg"
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}

export function PaidBar({
  hours,
  paidHours,
  approvedHours,
  draftHours,
}: {
  hours: number;
  paidHours: number;
  approvedHours: number;
  draftHours: number;
}) {
  const pct = (v: number) => (hours > 0 ? `${Math.max(0, Math.min(100, (v / hours) * 100))}%` : '0%');
  const paid = Math.min(paidHours, approvedHours);
  return (
    <span className="flex h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
      <span className={BAR_COLORS.paid} style={{ width: pct(paid) }} />
      <span className={BAR_COLORS.approved} style={{ width: pct(approvedHours - paid) }} />
      <span className={BAR_COLORS.draft} style={{ width: pct(draftHours) }} />
    </span>
  );
}

export function BarLegend() {
  const { t } = useI18n();
  const item = (cls: string, label: string) => (
    <span className="flex items-center gap-1.5">
      <span className={cn('size-2.5 rounded-[3px]', cls)} />
      {label}
    </span>
  );
  return (
    <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-text-secondary">
      {item(BAR_COLORS.paid, t('orz.paid'))}
      {item(BAR_COLORS.approved, t('orz.approved'))}
      {item(BAR_COLORS.draft, t('orz.draft'))}
    </div>
  );
}

/** Znaczek orzeszka na rogu avatara (pomarańczowe kółko z orzechem). */
export function NutDot({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute flex items-center justify-center rounded-full bg-warning-soft text-warning ring-2 ring-white',
        size === 'lg' ? '-right-0.5 -bottom-0.5 size-5.5' : '-right-[3px] -bottom-[3px] size-4.5',
      )}
    >
      <Nut className={size === 'lg' ? 'size-3.5' : 'size-3'} strokeWidth={2.2} />
    </span>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
  big,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'info' | 'accent';
  big?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {/* bez obcinania: „Koszt (netto, bez dodatków)” ma być widoczny cały (jak w podglądzie) */}
      <span className="text-[12px] leading-tight text-text-secondary">{label}</span>
      <span
        className={cn(
          'font-bold tabular-nums',
          big ? 'text-[22px] leading-tight' : 'text-[15px]',
          tone === 'info' && 'text-info',
          tone === 'accent' && 'text-accent',
        )}
      >
        {value}
      </span>
      {sub && <span className="text-xs text-text-secondary tabular-nums">{sub}</span>}
    </div>
  );
}

export function StatusPill({
  tone,
  children,
}: {
  tone: 'accent' | 'info' | 'warning' | 'neutral';
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-[3px] text-xs font-semibold',
        tone === 'accent' && 'bg-accent-soft text-accent',
        tone === 'info' && 'bg-info-soft text-info',
        tone === 'warning' && 'bg-warning-soft text-warning',
        tone === 'neutral' && 'bg-surface text-text-secondary',
      )}
    >
      {children}
    </span>
  );
}
