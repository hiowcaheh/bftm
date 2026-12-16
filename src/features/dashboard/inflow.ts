import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

/** Pola faktury potrzebne do rozpisania wpływów. */
export interface InflowInvoice {
  amount: number;
  sent_at: string;
  due_at: string | null;
  paid_at: string | null;
}

/**
 * Kamień milowy wpływów: do 12. płacimy podatek, do 24. wypłaty —
 * dlatego pieniądze grupujemy właśnie pod te dwa dni.
 */
export interface InflowMilestone {
  /** yyyy-MM-dd */
  date: string;
  kind: 'tax' | 'salary';
  total: number;
  count: number;
  /** dni kalendarzowe od dziś */
  days: number;
}

export interface InflowSummary {
  /** wszystkie nieopłacone (razem z tymi po terminie) */
  total: number;
  count: number;
  overdueTotal: number;
  overdueCount: number;
  milestones: InflowMilestone[];
}

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/** Faktura bez terminu: wysłanie + 30 dni (nasz standardowy termin). */
export function effectiveDue(inv: Pick<InflowInvoice, 'sent_at' | 'due_at'>): string {
  return inv.due_at ?? iso(addDays(parseISO(inv.sent_at), 30));
}

/** Najbliższy 12. albo 24. w dniu terminu lub po nim (25–31 → 12. kolejnego miesiąca). */
export function milestoneFor(dueIso: string): Pick<InflowMilestone, 'date' | 'kind'> {
  const d = parseISO(dueIso);
  const y = d.getFullYear();
  const m = d.getMonth();
  const day = d.getDate();
  if (day <= 12) return { date: iso(new Date(y, m, 12)), kind: 'tax' };
  if (day <= 24) return { date: iso(new Date(y, m, 24)), kind: 'salary' };
  return { date: iso(new Date(y, m + 1, 12)), kind: 'tax' };
}

/**
 * Nieopłacone faktury rozpisane na 12./24. Po terminie (termin < dziś)
 * idą osobno — nie wiadomo, kiedy wpłyną, więc nie udajemy, że „do 12.".
 */
export function inflowSummary(invoices: readonly InflowInvoice[], todayIso: string): InflowSummary {
  const today = parseISO(todayIso);
  const byDate: Record<string, InflowMilestone> = {};
  let total = 0;
  let count = 0;
  let overdueTotal = 0;
  let overdueCount = 0;
  for (const inv of invoices) {
    if (inv.paid_at) continue;
    const amount = Number(inv.amount);
    if (!Number.isFinite(amount)) continue;
    total += amount;
    count += 1;
    const due = effectiveDue(inv);
    if (due < todayIso) {
      overdueTotal += amount;
      overdueCount += 1;
      continue;
    }
    const ms = milestoneFor(due);
    const row = (byDate[ms.date] ??= {
      ...ms,
      total: 0,
      count: 0,
      days: differenceInCalendarDays(parseISO(ms.date), today),
    });
    row.total += amount;
    row.count += 1;
  }
  const milestones = Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
  return { total, count, overdueTotal, overdueCount, milestones };
}
