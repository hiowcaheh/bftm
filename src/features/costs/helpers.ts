import { differenceInCalendarDays, format, isThisYear, parseISO } from 'date-fns';
import type { Locale } from 'date-fns';
import { money, moneyWhole, num } from '@/lib/format';
import type { Cost } from './types';

type T = (key: string, vars?: Record<string, string | number>) => string;

/** Wpisana kwota: „12 480,50”, „-300”. Puste albo śmieci → null. */
export function parseAmount(raw: string): number | null {
  const s = raw.replace(/\s/g, '').replace('−', '-').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/** Kwota netto na liście; obca waluta z kodem, bo nie jest jeszcze w koronach. */
export function costAmount(c: Pick<Cost, 'amount_net' | 'currency'>): string {
  return c.currency === 'SEK' ? moneyWhole(c.amount_net) : `${amountText(c.amount_net)} ${c.currency}`;
}

/** Kwota z öre tylko wtedy, gdy je ma: „15 600 kr”, „1 237,50 kr”. */
export function moneyAuto(value: number): string {
  return Number.isInteger(value) ? moneyWhole(value) : money(value);
}

/** Kwota do pola, bez „kr”: „3 948,79”, „987,20”, „12 480”. */
export function amountText(value: number): string {
  // num() gubi końcowe zero („987,2”), co przy pieniądzach wygląda na ucięte
  return Number.isInteger(value) ? num(value) : num(value).replace(/,(\d)$/, ',$10');
}

/** Suma netto; kwot w obcej walucie nie da się dodać do koron. */
export function sumNet(list: ReadonlyArray<Pick<Cost, 'amount_net' | 'currency'>>): number {
  return list.reduce((s, c) => s + (c.currency === 'SEK' ? Number(c.amount_net) : 0), 0);
}

/** Pozycje z faktury bez pustych linii. */
export function costItems(description: string): string[] {
  return description
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
}

export interface CostItem {
  name: string;
  qty: string;
}

/** „Tynk wapienny (32 worki)” → nazwa i ilość; nawias bez liczby albo za długi zostaje w nazwie. */
export function splitItem(line: string): CostItem {
  // twarda spacja: „20 kg” nie rozdziela się między linie
  const text = line.replace(/(\d) (?=(?:kg|g|mm|cm|m|l|W)\b)/g, '$1\u00a0');
  const m = /^(.*\S)\s*\((\d[^()]{0,13})\)$/.exec(text.trim());
  return m ? { name: m[1]!, qty: m[2]!.trim() } : { name: text, qty: '' };
}

export const joinItem = ({ name, qty }: CostItem) =>
  (name.trim() && qty.trim() ? `${name.trim()} (${qty.trim()})` : name).replace(/\u00a0/g, ' ');

/** Pozycje w jednej linii, na listy. */
export const itemsLine = (description: string) => costItems(description).join(', ');

/** Dostawca, a gdy go nie ma: opis. */
export function costTitle(c: Pick<Cost, 'supplier' | 'description'>, t: T): string {
  return c.supplier || itemsLine(c.description) || t('cost.noSupplier');
}

/** „15.12”, a dla innego roku „15.12.2025”. */
export function shortDate(iso: string): string {
  const d = parseISO(iso);
  return format(d, isThisYear(d) ? 'd.MM' : 'd.MM.yyyy');
}

/** „12 lutego” */
export function dayMonth(iso: string, locale: Locale): string {
  return format(parseISO(iso), 'd MMMM', { locale });
}

/** „dziś o 07:42”, „wczoraj o 15:10”, „14.12 o 09:05” */
export function whenLabel(iso: string, t: T): string {
  const d = parseISO(iso);
  const time = format(d, 'HH:mm');
  const days = differenceInCalendarDays(new Date(), d);
  if (days === 0) return t('cost.whenToday', { time });
  if (days === 1) return t('cost.whenYesterday', { time });
  return t('cost.whenDate', { date: shortDate(iso), time });
}

const RATES = [25, 12, 6];
/** Stawka moms tylko wtedy, gdy kwoty do niej pasują (faktura bywa z kilkoma stawkami). */
export function vatRate(net: number, vat: number): number | null {
  if (!net || !vat) return null;
  const p = (vat / net) * 100;
  return RATES.find((r) => Math.abs(p - r) < 0.3) ?? null;
}
