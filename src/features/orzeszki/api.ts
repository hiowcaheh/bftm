import { supabase } from '@/lib/supabaseClient';

/** Okres orzeszka (tabela orzeszki, tylko admin — RLS). */
export interface OrzeszekPeriod {
  id: string;
  profile_id: string;
  since: string;
  until: string | null;
}

export interface OrzeszekProject {
  id: string;
  name: string;
  color: string | null;
  hours: number;
  cost: number;
}

export interface OrzeszekPayment {
  id: string;
  hours: number;
  amount: number;
  paid_on: string;
  note: string | null;
}

/** Osoba w miesiącu (RPC orzeszki_month, migracja 0086). */
export interface OrzeszekMonth {
  id: string;
  name: string;
  avatar_path: string | null;
  since: string;
  until: string | null;
  rate: number;
  hours: number;
  hours_approved: number;
  hours_draft: number;
  cost: number;
  paid_hours: number;
  paid_amount: number;
  projects: OrzeszekProject[];
  payments: OrzeszekPayment[];
}

export interface OrzeszkiOutstanding {
  total: number;
  months: Array<{ month: string; amount: number }>;
}

/** Wpis orzeszka w miesiącu, po kolei (data, utworzenie) — tak samo liczy serwer. */
export interface OrzeszekDay {
  id: string;
  date: string;
  hours: number;
  status: 'draft' | 'approved' | 'invoiced';
  paid: boolean;
  wage: number;
  project_id: string;
  project_name: string;
  project_color: string | null;
}

export async function fetchOrzeszki(): Promise<OrzeszekPeriod[]> {
  const { data, error } = await supabase
    .from('orzeszki')
    .select('id, profile_id, since, until')
    .order('since', { ascending: true });
  if (error) throw error;
  return data;
}

export async function fetchOrzeszkiMonth(month: string): Promise<OrzeszekMonth[]> {
  const { data, error } = await supabase.rpc('orzeszki_month', { p_month: month });
  if (error) throw error;
  return (data ?? []) as unknown as OrzeszekMonth[];
}

export async function fetchOrzeszkiOutstanding(): Promise<OrzeszkiOutstanding> {
  const { data, error } = await supabase.rpc('orzeszki_outstanding');
  if (error) throw error;
  return (data ?? { total: 0, months: [] }) as unknown as OrzeszkiOutstanding;
}

export async function fetchOrzeszekDays(profileId: string, month: string): Promise<OrzeszekDay[]> {
  const { data, error } = await supabase.rpc('orzeszek_days', {
    p_profile: profileId,
    p_month: month,
  });
  if (error) throw error;
  return (data ?? []) as unknown as OrzeszekDay[];
}

/** Id zapłaconych wpisów w zakresie (dla nie-admina serwer zwraca pustą listę). */
export async function fetchPaidEntryIds(from: string, to: string): Promise<string[]> {
  const { data, error } = await supabase.rpc('orzeszki_paid_entries', { p_from: from, p_to: to });
  if (error) throw error;
  return data ?? [];
}

/** Błąd z serwera (kody orz_*) → klucz słownika; reszta → ogólny komunikat. */
export class OrzeszekError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function orzError(error: { message?: string }): Error {
  const code = /orz_[a-z_]+/.exec(error.message ?? '')?.[0];
  return code ? new OrzeszekError(code) : (error as Error);
}

export async function payOrzeszek(input: {
  profileId: string;
  month: string;
  hours: number;
  paidOn: string;
  note: string;
}): Promise<void> {
  const { error } = await supabase.rpc('orzeszek_pay', {
    p_profile: input.profileId,
    p_month: input.month,
    p_hours: input.hours,
    p_paid_on: input.paidOn,
    p_note: input.note,
  });
  if (error) throw orzError(error);
}

/** Płatność kwotą: serwer sam dobiera najbliższą liczbę pełnych godzin (0087). */
export async function payOrzeszekAmount(input: {
  profileId: string;
  month: string;
  amount: number;
  paidOn: string;
  note: string;
}): Promise<void> {
  const { error } = await supabase.rpc('orzeszek_pay_amount', {
    p_profile: input.profileId,
    p_month: input.month,
    p_amount: input.amount,
    p_paid_on: input.paidOn,
    p_note: input.note,
  });
  if (error) throw orzError(error);
}

export async function deleteOrzeszekPayment(id: string): Promise<void> {
  const { error } = await supabase.from('orzeszki_payments').delete().eq('id', id);
  if (error) throw error;
}

export async function setOrzeszekOn(profileId: string, rate: number, since: string): Promise<void> {
  const { error } = await supabase.rpc('admin_orzeszek_on', {
    p_profile: profileId,
    p_rate: rate,
    p_since: since,
  });
  if (error) throw orzError(error);
}

export async function setOrzeszekOff(profileId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_orzeszek_off', { p_profile: profileId });
  if (error) throw orzError(error);
}
