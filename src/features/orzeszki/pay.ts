import type { OrzeszekDay, OrzeszekPayment } from './api';

/**
 * Rachunki płatności orzeszka — ta sama kolejność co na serwerze
 * (zatwierdzone wpisy po dacie i czasie utworzenia; RPC już je tak sortuje).
 */

const EPS = 1e-6;

const isApproved = (d: OrzeszekDay) => d.status === 'approved' || d.status === 'invoiced';

export interface Segment {
  date: string;
  hours: number;
  wage: number;
}

/** Zatwierdzone godziny, których jeszcze nie pokryły płatności (wpis częściowo pokryty → reszta). */
export function unpaidSegments(days: OrzeszekDay[], paidHours: number): Segment[] {
  let skip = paidHours;
  const out: Segment[] = [];
  for (const d of days) {
    if (!isApproved(d)) continue;
    const take = d.hours - Math.min(skip, d.hours);
    skip = Math.max(skip - d.hours, 0);
    if (take > EPS) out.push({ date: d.date, hours: take, wage: d.wage });
  }
  return out;
}

/** Kwota za pierwsze `h` godzin z listy (stawka z dnia wpisu, jak w orzeszek_pay). */
export function amountFor(segs: Segment[], h: number): number {
  let left = h;
  let sum = 0;
  for (const s of segs) {
    if (left <= EPS) break;
    const take = Math.min(left, s.hours);
    sum += take * s.wage;
    left -= take;
  }
  return Math.round(sum * 100) / 100;
}

export interface DayBoundary {
  /** Godziny łącznie do końca tego dnia */
  hours: number;
  amount: number;
  /** Pierwszy i ostatni dzień, który obejmie płatność */
  from: string;
  to: string;
  dayCount: number;
}

/** Granice pełnych dni: płatność „do końca dnia X”. */
export function dayBoundaries(segs: Segment[]): DayBoundary[] {
  const out: DayBoundary[] = [];
  let cum = 0;
  let amount = 0;
  let count = 0;
  const from = segs[0]?.date ?? '';
  segs.forEach((s, i) => {
    cum += s.hours;
    amount += s.hours * s.wage;
    const next = segs[i + 1];
    if (!next || next.date !== s.date) {
      count += 1;
      out.push({ hours: cum, amount: Math.round(amount * 100) / 100, from, to: s.date, dayCount: count });
    }
  });
  return out;
}

/** Podpowiedź pełnych dni dla wpisanej liczby godzin: najbliższy dzień poniżej i powyżej. */
export function suggestDays(bounds: DayBoundary[], h: number): DayBoundary[] {
  if (!(h > EPS) || bounds.length === 0) return [];
  const exact = bounds.find((b) => Math.abs(b.hours - h) < EPS);
  if (exact) return [exact];
  const below = [...bounds].reverse().find((b) => b.hours < h);
  const above = bounds.find((b) => b.hours > h);
  return [below, above].filter((b): b is DayBoundary => !!b);
}

/** Zakres dni, które pokrywa każda płatność (po kolei, jak sumuje serwer). */
export function paymentRanges(
  days: OrzeszekDay[],
  payments: OrzeszekPayment[],
): Record<string, { from: string; to: string } | null> {
  const approved = days.filter(isApproved);
  const result: Record<string, { from: string; to: string } | null> = {};
  let start = 0;
  for (const p of payments) {
    const end = start + p.hours;
    let cum = 0;
    let from: string | null = null;
    let to: string | null = null;
    for (const d of approved) {
      const a = cum;
      cum += d.hours;
      // wpis należy do płatności, jeśli nachodzi na przedział (start, end]
      if (cum > start + EPS && a < end - EPS) {
        from = from ?? d.date;
        to = d.date;
      }
    }
    result[p.id] = from && to ? { from, to } : null;
    start = end;
  }
  return result;
}

/** Daty wpisów czekających na zatwierdzenie (bez powtórzeń, po kolei). */
export function draftDates(days: OrzeszekDay[]): string[] {
  return [...new Set(days.filter((d) => d.status === 'draft').map((d) => d.date))];
}
