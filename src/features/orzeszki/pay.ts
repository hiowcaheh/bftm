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

export interface AmountMatch {
  /** Godziny, które będą zapłacone (pełne; ostatnia może być resztą miesiąca) */
  hours: number;
  /** Ile te godziny są warte według stawek */
  value: number;
  /** Sąsiednia możliwość po drugiej stronie kwoty (do zdania „bliżej niż…”) */
  alt: { hours: number; value: number } | null;
}

/**
 * Płatność kwotą: najbliższa liczba pełnych godzin (wartość godzin najbliżej kwoty,
 * przy remisie mniej godzin). Ta sama reguła co w orzeszek_pay_amount (migracja 0087).
 * 'small' = mniej niż pół godziny pracy, 'large' = więcej niż wszystkie zatwierdzone godziny.
 */
export function matchAmount(segs: Segment[], amount: number): AmountMatch | 'small' | 'large' | null {
  const total = segs.reduce((a, s) => a + s.hours, 0);
  const last = segs.at(-1);
  if (!(amount > 0) || total <= EPS || !last) return null;
  if (amount > amountFor(segs, total) + last.wage / 2 + EPS) return 'large';
  const cands: Array<{ hours: number; value: number }> = [];
  for (let g = 0; g <= Math.ceil(total - EPS); g++) {
    const h = Math.min(g, total);
    cands.push({ hours: h, value: amountFor(segs, h) });
  }
  let best = 0;
  let bestDist = Infinity;
  cands.forEach((c, i) => {
    const dist = Math.abs(c.value - amount);
    if (dist < bestDist - EPS) {
      best = i;
      bestDist = dist;
    }
  });
  const pick = cands[best];
  if (best === 0 || !pick) return 'small';
  const altIdx = pick.value < amount - EPS ? best + 1 : pick.value > amount + EPS ? best - 1 : -1;
  const alt = altIdx > 0 ? (cands[altIdx] ?? null) : null;
  return { hours: pick.hours, value: pick.value, alt };
}

/** Dzień, w którym kończy się płatność w połowie: ile z jego godzin będzie zapłacone. */
export function partialDay(
  days: OrzeszekDay[],
  endHours: number,
): { date: string; paid: number; total: number } | null {
  // suma zatwierdzonych godzin w każdym dniu, po kolei
  const perDay: Array<{ date: string; total: number }> = [];
  for (const d of days.filter(isApproved)) {
    const last = perDay.at(-1);
    if (last && last.date === d.date) last.total += d.hours;
    else perDay.push({ date: d.date, total: d.hours });
  }
  let cum = 0;
  for (const { date, total } of perDay) {
    if (endHours > cum + EPS && endHours < cum + total - EPS) {
      return { date, paid: Math.round((endHours - cum) * 100) / 100, total };
    }
    cum += total;
  }
  return null;
}
