import { addDays, format } from 'date-fns';

/** Zatwierdzone zakupy jednego miesiąca (RPC costs_vat_months). */
export interface VatMonth {
  /** pierwszy dzień miesiąca, yyyy-MM-dd */
  month: string;
  invoices: number;
  net: number;
  vat: number;
}

export interface VatQuarter {
  /** „2026-4” */
  key: string;
  year: number;
  /** 1–4 */
  q: number;
  from: string;
  to: string;
  /** dzień rozliczenia, yyyy-MM-dd */
  due: string;
  invoices: number;
  net: number;
  vat: number;
  /** od najnowszego */
  months: VatMonth[];
}

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/**
 * Termin deklaracji moms przy rozliczeniu kwartalnym: 12.05, 17.08, 12.11,
 * 12.02. W weekend przechodzi na poniedziałek (jak `taxDay`).
 */
export function vatDue(year: number, q: number): string {
  const d = new Date(year, q * 3 + 1, q === 2 ? 17 : 12);
  const dow = d.getDay();
  return iso(dow === 6 ? addDays(d, 2) : dow === 0 ? addDays(d, 1) : d);
}

export function quarterOf(dateIso: string): { year: number; q: number } {
  const [y, m] = dateIso.split('-').map(Number) as [number, number];
  return { year: y, q: Math.ceil(m / 3) };
}

function emptyQuarter(year: number, q: number): VatQuarter {
  return {
    key: `${year}-${q}`,
    year,
    q,
    from: iso(new Date(year, (q - 1) * 3, 1)),
    to: iso(new Date(year, q * 3, 0)),
    due: vatDue(year, q),
    invoices: 0,
    net: 0,
    vat: 0,
    months: [],
  };
}

/** Miesiące → kwartały, od najnowszego. */
export function vatQuarters(rows: readonly VatMonth[]): VatQuarter[] {
  const byKey: Record<string, VatQuarter> = {};
  for (const r of rows) {
    const { year, q } = quarterOf(r.month);
    const x = (byKey[`${year}-${q}`] ??= emptyQuarter(year, q));
    x.invoices += Number(r.invoices);
    x.net += Number(r.net);
    x.vat += Number(r.vat);
    x.months.push(r);
  }
  const list = Object.values(byKey).sort((a, b) => b.from.localeCompare(a.from));
  for (const x of list) x.months.sort((a, b) => b.month.localeCompare(a.month));
  return list;
}

/**
 * Kwartał, na który teraz czekamy: najstarszy z terminem dziś lub później.
 * W styczniu to wciąż 4. kwartał, bo rozliczenie jest dopiero 12 lutego.
 */
export function nextVatQuarter(rows: readonly VatMonth[], todayIso: string): VatQuarter {
  let { year, q } = quarterOf(todayIso);
  const prev = q === 1 ? { year: year - 1, q: 4 } : { year, q: q - 1 };
  if (vatDue(prev.year, prev.q) >= todayIso) ({ year, q } = prev);
  return vatQuarters(rows).find((x) => x.year === year && x.q === q) ?? emptyQuarter(year, q);
}
