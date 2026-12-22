import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

/** Pola faktury potrzebne do rozpisania wpływów. */
export interface InflowInvoice {
  amount: number;
  sent_at: string;
  due_at: string | null;
  paid_at: string | null;
}

/**
 * Kamień milowy wpływów: do 12. płacimy podatek (w styczniu i sierpniu
 * później, patrz `taxDay`), do 24. wypłaty — dlatego pieniądze grupujemy
 * właśnie pod te dwa dni.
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

/**
 * Dzień płatności podatku w Szwecji (firma z obrotem do 40 mln kr): 12.,
 * a w styczniu i sierpniu 17. W weekend termin przechodzi na poniedziałek.
 */
export function taxDay(year: number, month: number): Date {
  // new Date normalizuje miesiąc 12 → styczeń następnego roku
  const base = new Date(year, month, 1);
  const late = base.getMonth() === 0 || base.getMonth() === 7;
  const d = new Date(year, month, late ? 17 : 12);
  const dow = d.getDay();
  return dow === 6 ? addDays(d, 2) : dow === 0 ? addDays(d, 1) : d;
}

/** Najbliższy dzień podatku albo wypłat (24.) w dniu terminu faktury lub po nim. */
export function milestoneFor(dueIso: string): Pick<InflowMilestone, 'date' | 'kind'> {
  const d = parseISO(dueIso);
  const y = d.getFullYear();
  const m = d.getMonth();
  const tax = iso(taxDay(y, m));
  if (dueIso <= tax) return { date: tax, kind: 'tax' };
  const salary = iso(new Date(y, m, 24));
  if (dueIso <= salary) return { date: salary, kind: 'salary' };
  return { date: iso(taxDay(y, m + 1)), kind: 'tax' };
}

/**
 * Nieopłacone faktury rozpisane na podatek/wypłaty. Po terminie (termin < dziś)
 * idą osobno — nie wiadomo, kiedy wpłyną, więc nie udajemy, że „do 12.”.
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
