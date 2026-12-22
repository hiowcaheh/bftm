import { format } from 'date-fns';
import { supabase } from '@/lib/supabaseClient';
import { compressImage } from '@/lib/imageCompress';
import type { VatMonth } from './moms';
import type { Cost, CostInsert, CostWithProject, ReadResult } from './types';

// jawne nazwy kluczy obcych: `expenses` ma trzy powiązania z profilami
const COLUMNS = `*, project:projects(id, name, number, color),
  approver:profiles!expenses_approved_by_fkey(full_name),
  editor:profiles!expenses_updated_by_fkey(full_name)`;

/** Koszt ma datę z faktury, ale propozycje pokazujemy od ostatnio przysłanej. */
const arrived = (c: Cost) => c.received_at ?? c.created_at;

/** Wszystko, co czeka na zatwierdzenie, niezależnie od miesiąca. */
export async function fetchPendingCosts(): Promise<CostWithProject[]> {
  const { data, error } = await supabase
    .from('expenses')
    .select(COLUMNS)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data as unknown as CostWithProject[]).sort((a, b) => arrived(b).localeCompare(arrived(a)));
}

/** Zatwierdzone i odrzucone z datą faktury w podanym zakresie. */
export async function fetchCosts(from: string, to: string): Promise<CostWithProject[]> {
  const { data, error } = await supabase
    .from('expenses')
    .select(COLUMNS)
    .in('status', ['approved', 'rejected'])
    .gte('date', from)
    .lte('date', to)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as unknown as CostWithProject[];
}

export async function fetchCost(id: string): Promise<CostWithProject | null> {
  const { data, error } = await supabase
    .from('expenses')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as CostWithProject | null;
}

/** Koszty projektu od początku: zatwierdzone i czekające. */
export async function fetchProjectCosts(projectId: string): Promise<CostWithProject[]> {
  const { data, error } = await supabase
    .from('expenses')
    .select(COLUMNS)
    .eq('project_id', projectId)
    .in('status', ['approved', 'pending'])
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as unknown as CostWithProject[];
}

export async function fetchVatMonths(): Promise<VatMonth[]> {
  const { data, error } = await supabase.rpc('costs_vat_months');
  if (error) throw error;
  return data.map((r) => ({
    month: r.month,
    invoices: Number(r.invoices),
    net: Number(r.net),
    vat: Number(r.vat),
  }));
}

export interface CostTwin {
  id: string;
  supplier: string | null;
  amount_net: number;
  status: Cost['status'];
}

/** Ten sam numer i ta sama data: faktura przyszła dwa razy (mail i zdjęcie papierowej). */
export async function fetchCostTwin(
  number: string,
  date: string,
  exceptId: string | null,
): Promise<CostTwin | null> {
  let query = supabase
    .from('expenses')
    .select('id, supplier, amount_net, status')
    .eq('invoice_number', number)
    .eq('date', date)
    .neq('status', 'rejected')
    .limit(1);
  if (exceptId) query = query.neq('id', exceptId);
  const { data, error } = await query;
  if (error) throw error;
  return data[0] ?? null;
}

export async function createCost(payload: CostInsert): Promise<string> {
  const { data, error } = await supabase.from('expenses').insert(payload).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function updateCost(id: string, patch: Partial<CostInsert>): Promise<void> {
  const { error } = await supabase.from('expenses').update(patch).eq('id', id);
  if (error) throw error;
}

/** Usuwa koszt razem z plikiem faktury. */
export async function deleteCost(cost: Pick<Cost, 'id' | 'receipt_path'>): Promise<void> {
  const { error } = await supabase.from('expenses').delete().eq('id', cost.id);
  if (error) throw error;
  if (cost.receipt_path) {
    // sierota w storage nie psuje liczb, więc błąd tylko logujemy
    const { error: e } = await supabase.storage.from('receipts').remove([cost.receipt_path]);
    if (e) console.error('Nie udało się usunąć pliku faktury:', e);
  }
}

export const isPdf = (path: string) => /\.pdf$/i.test(path);

export class FileTooLargeError extends Error {}
const MAX_FILE = 12 * 1024 * 1024;

/** Plik faktury → prywatny bucket `receipts`. Zdjęcia zmniejszamy, PDF idzie bez zmian. */
export async function uploadCostFile(file: File): Promise<string> {
  const pdf = file.type === 'application/pdf' || isPdf(file.name);
  if (pdf && file.size > MAX_FILE) throw new FileTooLargeError();
  // 2200 px: drobny druk na fakturze musi zostać czytelny dla odczytu
  const body = pdf ? file : await compressImage(file, 2200, 0.85);
  const path = `faktury/${format(new Date(), 'yyyy')}/${crypto.randomUUID()}.${pdf ? 'pdf' : 'jpg'}`;
  const { error } = await supabase.storage
    .from('receipts')
    .upload(path, body, { contentType: pdf ? 'application/pdf' : 'image/jpeg' });
  if (error) throw error;
  return path;
}

export async function downloadCostFile(path: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from('receipts').download(path);
  if (error) throw error;
  return data;
}

/** Odczyt wgranego pliku przez AI, tak samo jak faktury z maila. */
async function readCostFile(path: string): Promise<ReadResult> {
  const { data, error } = await supabase.functions.invoke<{ ok: boolean; result?: ReadResult }>(
    'invoice-mail',
    { body: { mode: 'read', path } },
  );
  if (error) throw error;
  if (!data?.ok || !data.result) throw new Error('odczyt faktury się nie udał');
  return data.result;
}

const DOC_TYPES: readonly string[] = ['invoice', 'credit_note', 'receipt', 'reminder'];

/**
 * Zdjęcie albo plik → od razu propozycja kosztu, żeby zamknięcie formularza nie
 * zgubiło faktury. Gdy odczyt się nie uda, koszt i tak powstaje, do wypełnienia ręcznie.
 */
export async function createCostFromFile(
  file: File,
  source: 'photo' | 'file',
  userId: string | null,
  projectId: string | null,
): Promise<string> {
  const path = await uploadCostFile(file);
  const base: CostInsert = {
    status: 'pending',
    source,
    description: '',
    category: 'materials',
    date: format(new Date(), 'yyyy-MM-dd'),
    receipt_path: path,
    file_name: source === 'photo' ? null : file.name,
    received_at: new Date().toISOString(),
    created_by: userId,
    project_id: projectId,
  };
  let read: ReadResult | null = null;
  try {
    read = await readCostFile(path);
  } catch (err) {
    console.error('Odczyt faktury:', err);
  }
  if (!read) return createCost({ ...base, unread: true, needs_check: ['supplier', 'amounts', 'date'] });

  const known = DOC_TYPES.includes(read.docType);
  return createCost({
    ...base,
    doc_type: known ? (read.docType as Cost['doc_type']) : 'invoice',
    description: read.description,
    supplier: read.supplier || null,
    supplier_org_nr: read.supplierOrgNr,
    invoice_number: read.invoiceNumber,
    category: read.category,
    date: read.date ?? base.date,
    due_date: read.dueDate,
    currency: read.currency,
    amount_net: read.net,
    vat_amount: read.vat,
    amount_gross: read.total,
    file_pages: read.pages,
    needs_check: known ? read.check : Array.from(new Set([...read.check, 'amounts'])),
    // dodawany z projektu: wybór człowieka jest ważniejszy niż rozpoznanie
    ...(projectId
      ? {}
      : { project_id: read.projectId, match_kind: read.matchKind, match_text: read.matchText }),
  });
}
