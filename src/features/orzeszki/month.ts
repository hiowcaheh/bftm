import { format, parseISO } from 'date-fns';
import { useSearchParams } from 'react-router-dom';
import type { OrzeszekMonth } from './api';

/** Miesiąc z adresu (?m=2026-12), żeby powrót ze szczegółów wracał do tego samego. */
export function useMonthParam(): [string, (m: string) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get('m');
  const month = raw && /^\d{4}-\d{2}$/.test(raw) ? raw : format(new Date(), 'yyyy-MM');
  const setMonth = (m: string) => setParams({ m }, { replace: true });
  return [month, setMonth];
}

/** Liczby osoby w miesiącu (te same na liście i w szczegółach). */
export function personNumbers(p: OrzeszekMonth) {
  const left = Math.max(p.cost - p.paid_amount, 0);
  const overpaid = Math.max(p.paid_amount - p.cost, 0);
  const leftHours = Math.max(p.hours - p.paid_hours, 0);
  const payableHours = Math.max(p.hours_approved - p.paid_hours, 0);
  return { left, overpaid, leftHours, payableHours };
}

/** „2026-12” ↔ pierwszy dzień miesiąca dla RPC. */
export const monthStart = (m: string) => `${m}-01`;

export function shiftMonth(m: string, delta: number): string {
  const d = parseISO(monthStart(m));
  return format(new Date(d.getFullYear(), d.getMonth() + delta, 1), 'yyyy-MM');
}

/** Kolory paska: zapłacone (niebieski), zatwierdzone (zielony), niezatwierdzone (róż). */
export const BAR_COLORS = {
  paid: 'bg-info',
  approved: 'bg-[#81c784]',
  draft: 'bg-[#f4b4b4]',
} as const;
