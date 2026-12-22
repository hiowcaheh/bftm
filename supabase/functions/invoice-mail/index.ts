// Edge Function `invoice-mail` — faktury kosztowe ze skrzynki i ze zdjęć.
//
//   run    (cron)      nowe maile → PDF → odczyt AI → propozycja kosztu (`pending`)
//   check  (ręcznie)   test logowania do skrzynki, zwraca same liczby
//   dry    (ręcznie)   odczyt kilku faktur BEZ zapisu, do sprawdzania jakości
//   read   (aplikacja) odczyt jednego pliku z bucketa `receipts` (zdjęcie, PDF)
//   items  (ręcznie)   ponowny odczyt pozycji w zapisanych kosztach (kwot nie rusza)
//
// Dane skrzynki i klucze są WYŁĄCZNIE w `app_secrets`, bo repo jest publiczne.
// verify_jwt wyłączone: tryby serwerowe autoryzuje sekret w x-mail-secret,
// a `read` sprawdza token zalogowanego admina.
// Skrzynka otwierana przez EXAMINE (tylko odczyt), więc maile nie tracą stanu
// „nieprzeczytane” i nic w niej nie zmieniamy.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Imap, attachmentBase64, parseMail, quoted } from './imap.ts';
import type { Attachment, MailInfo } from './imap.ts';
import { AccountError, readInvoice } from './read.ts';
import type { CheckField, ReadContext, ReadResult } from './read.ts';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const KEYS = [
  'invoice_mail_host',
  'invoice_mail_user',
  'invoice_mail_password',
  'invoice_mail_fn_secret',
  'invoice_mail_since',
  'anthropic_api_key',
];
type Config = Partial<Record<string, string>>;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Większych plików nie wysyłamy do odczytu: limit pamięci funkcji. */
const MAX_BYTES = 12 * 1024 * 1024;
const MAX_ATTEMPTS = 3;
/** Po tym czasie nie zaczynamy kolejnej faktury (funkcja żyje najwyżej 150 s). */
const START_LIMIT_MS = 45_000;
/** Starsze maile (pierwsze wczytanie skrzynki) nie wysyłają powiadomień. */
const NOTIFY_MAX_AGE_MS = 3 * 86_400_000;

// ---------------------------------------------------------------------------
// Skrzynka
// ---------------------------------------------------------------------------
async function openInbox(cfg: Config) {
  const imap = await Imap.connect(cfg.invoice_mail_host!);
  await imap.command(
    'LOGIN',
    `${quoted(cfg.invoice_mail_user!)} ${quoted(cfg.invoice_mail_password!)}`,
  );
  const box = (await imap.command('EXAMINE', 'INBOX')).map((r) => r.text).join('\n');
  return {
    imap,
    total: Number(/\* (\d+) EXISTS/.exec(box)?.[1] ?? 0),
    validity: Number(/UIDVALIDITY (\d+)/.exec(box)?.[1] ?? 0),
  };
}

async function searchSince(imap: Imap, day: Date): Promise<number[]> {
  const since = `${day.getUTCDate()}-${MONTHS[day.getUTCMonth()]}-${day.getUTCFullYear()}`;
  const found = await imap.command('UID SEARCH', `SINCE ${since}`);
  return found
    .filter((r) => r.text.startsWith('* SEARCH'))
    .flatMap((r) => r.text.slice(8).trim().split(/\s+/))
    .map(Number)
    .filter(Boolean);
}

async function fetchMails(imap: Imap, uids: number[]): Promise<MailInfo[]> {
  const out: MailInfo[] = [];
  for (let i = 0; i < uids.length; i += 50) {
    const res = await imap.command(
      'UID FETCH',
      `${uids.slice(i, i + 50).join(',')} (UID INTERNALDATE ENVELOPE BODYSTRUCTURE)`,
    );
    for (const r of res) {
      const mail = parseMail(r);
      if (mail) out.push(mail);
    }
  }
  return out;
}

async function fetchPdf(imap: Imap, uid: number, att: Pick<Attachment, 'part' | 'encoding'>) {
  const res = await imap.command('UID FETCH', `${uid} (BODY.PEEK[${att.part}])`);
  const raw = res.find((r) => r.literals.length)?.literals[0];
  if (!raw) throw new Error('brak załącznika w odpowiedzi serwera');
  return attachmentBase64(raw, att.encoding);
}

const toBytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

async function sha256(bytes: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------------------
// Baza
// ---------------------------------------------------------------------------
async function loadContext(): Promise<Pick<ReadContext, 'company' | 'projects'>> {
  const [settings, projects] = await Promise.all([
    supabase.from('settings').select('value').eq('key', 'company_details').maybeSingle(),
    supabase
      .from('projects')
      .select('id, number, name, address, client:clients(name)')
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false })
      .limit(200),
  ]);
  if (projects.error) throw projects.error;
  const company = (settings.data?.value ?? {}) as { name?: string; org_nr?: string };
  return {
    company: { name: company.name ?? 'BFTM', orgNr: company.org_nr ?? '' },
    projects: (projects.data ?? []).map((p) => ({
      id: p.id,
      number: p.number,
      name: p.name,
      address: p.address,
      client: (p.client as unknown as { name: string } | null)?.name ?? null,
    })),
  };
}

/**
 * Ta sama faktura już jest (np. przypomnienie albo drugi mail). Sam numer nie wystarcza:
 * ubezpieczyciel wystawia co miesiąc nową fakturę z tym samym numerem i kwotą.
 */
async function findDuplicate(r: ReadResult) {
  if (!r.invoiceNumber) return null;
  const { data, error } = await supabase.rpc('expense_find_duplicate', {
    p_supplier: r.supplier,
    p_org_nr: r.supplierOrgNr,
    p_number: r.invoiceNumber,
  });
  if (error) throw error;
  const found = data as Array<{ id: string; amount_gross: number; date: string }>;
  // przypomnienie ma własną datę, więc szukamy samej faktury po numerze
  if (r.docType === 'reminder') return found[0] ?? null;
  return found.find((d) => d.date === r.date) ?? null;
}

interface MailItem {
  id: string;
  uid: number;
  part: string;
  encoding: string;
  file_name: string;
  size: number;
  subject: string | null;
  sender: string | null;
  received_at: string;
  attempts: number;
}

async function finishItem(id: string, patch: Record<string, unknown>) {
  const { error } = await supabase
    .from('invoice_mail_items')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

async function saveExpense(
  item: MailItem,
  bytes: Uint8Array | null,
  fields: Record<string, unknown>,
): Promise<string> {
  let path: string | null = null;
  if (bytes) {
    path = `faktury/${item.received_at.slice(0, 4)}/${crypto.randomUUID()}.pdf`;
    const { error } = await supabase.storage
      .from('receipts')
      .upload(path, bytes, { contentType: 'application/pdf' });
    if (error) throw error;
  }
  const { data, error } = await supabase
    .from('expenses')
    .insert({
      status: 'pending',
      source: 'email',
      receipt_path: path,
      file_name: item.file_name,
      received_at: item.received_at,
      ...fields,
    })
    .select('id')
    .single();
  if (error) {
    if (path) await supabase.storage.from('receipts').remove([path]);
    throw error;
  }
  if (Date.now() - Date.parse(item.received_at) < NOTIFY_MAX_AGE_MS) {
    // powiadomienie nie może cofnąć zapisanego kosztu
    const { error: e } = await supabase.rpc('expense_notify_admins', { p_id: data.id });
    if (e) console.error('powiadomienie:', e.message);
  }
  return data.id;
}

async function processItem(
  imap: Imap,
  item: MailItem,
  ctx: Pick<ReadContext, 'company' | 'projects'>,
  apiKey: string,
): Promise<string> {
  let bytes: Uint8Array | null = null;
  try {
    // funkcja padła na tym pliku kilka razy (np. za mało pamięci): nie próbujemy znowu
    if (item.attempts > MAX_ATTEMPTS) throw new Error('odczyt przerywany');
    const base64 = await fetchPdf(imap, item.uid, item);
    bytes = toBytes(base64);
    const hash = await sha256(bytes);
    const { data: same } = await supabase
      .from('invoice_mail_items')
      .select('id')
      .eq('sha256', hash)
      .eq('status', 'done')
      .neq('id', item.id)
      .limit(1);
    if (same?.length) {
      await finishItem(item.id, { status: 'duplicate', sha256: hash, note: 'ten sam plik' });
      return 'duplicate';
    }
    if (bytes.length > MAX_BYTES) throw new Error('plik za duży do odczytu');

    const r = await readInvoice(
      apiKey,
      { base64, mediaType: 'application/pdf' },
      { ...ctx, subject: item.subject ?? undefined, sender: item.sender ?? undefined },
    );
    const duplicate = await findDuplicate(r);
    // Przypomnienie pokazujemy tylko, gdy samej faktury nie mamy (mogła przyjść pocztą)
    const worthShowing = r.isCost || r.docType === 'reminder';
    if (!worthShowing) {
      await finishItem(item.id, { status: 'skipped', sha256: hash, note: r.docType });
      return 'skipped';
    }
    if (duplicate && (r.docType === 'reminder' || Math.abs(duplicate.amount_gross - r.total) <= 1)) {
      await finishItem(item.id, {
        status: 'duplicate',
        sha256: hash,
        note: r.docType,
        expense_id: duplicate.id,
      });
      return 'duplicate';
    }
    const check = new Set<CheckField>(r.check);
    // ten sam numer i data, ale inna kwota: niech rozstrzygnie człowiek
    if (duplicate) check.add('invoice_number').add('amounts');
    if (r.docType === 'reminder') check.add('amounts');

    const id = await saveExpense(item, bytes, {
      doc_type: r.docType,
      description: r.description || item.file_name,
      supplier: r.supplier || null,
      supplier_org_nr: r.supplierOrgNr,
      invoice_number: r.invoiceNumber,
      category: r.category,
      project_id: r.projectId,
      match_kind: r.matchKind,
      match_text: r.matchText,
      date: r.date ?? item.received_at.slice(0, 10),
      due_date: r.dueDate,
      currency: r.currency,
      amount_net: r.net,
      vat_amount: r.vat,
      amount_gross: r.total,
      file_pages: r.pages,
      needs_check: [...check],
    });
    await finishItem(item.id, { status: 'done', sha256: hash, note: null, expense_id: id });
    return 'done';
  } catch (err) {
    const message = (err as Error).message ?? String(err);
    if (err instanceof AccountError) {
      await finishItem(item.id, { status: 'new', attempts: item.attempts - 1, note: message });
      throw err;
    }
    if (item.attempts < MAX_ATTEMPTS) {
      await finishItem(item.id, { status: 'failed', note: message.slice(0, 300) });
      return 'failed';
    }
    // Trzeci raz się nie udało: koszt i tak musi się pokazać, do wypełnienia ręcznie
    const id = await saveExpense(item, bytes, {
      doc_type: 'invoice',
      description: item.file_name,
      supplier: item.sender?.replace(/\s*<.*$/, '') || null,
      category: 'other',
      date: item.received_at.slice(0, 10),
      needs_check: ['supplier', 'invoice_number', 'date', 'due_date', 'amounts', 'category'],
      unread: true,
    });
    await finishItem(item.id, {
      status: 'done',
      note: `ręcznie: ${message}`.slice(0, 300),
      expense_id: id,
    });
    return 'manual';
  }
}

// ---------------------------------------------------------------------------
// Tryby
// ---------------------------------------------------------------------------
async function run(cfg: Config) {
  const started = Date.now();
  // bez daty startu funkcja nic nie robi: skrzynkę włączamy świadomie
  if (!cfg.invoice_mail_since) return { ok: true, idle: true };
  const { imap, validity } = await openInbox(cfg);
  try {
    const uids = await searchSince(imap, new Date(cfg.invoice_mail_since));
    const { data: fresh, error } = await supabase.rpc('invoice_mail_unseen', {
      p_validity: validity,
      p_uids: uids,
    });
    if (error) throw error;
    const mails = await fetchMails(imap, ((fresh ?? []) as unknown[]).map(Number));
    const rows = mails.flatMap((m): Array<Record<string, unknown>> => {
      const base = {
        uid_validity: validity,
        uid: m.uid,
        subject: m.subject.slice(0, 300) || null,
        sender: [m.fromName, m.fromAddress && `<${m.fromAddress}>`].filter(Boolean).join(' ') || null,
        received_at: m.receivedAt.toISOString(),
      };
      // mail bez PDF też zapamiętujemy, żeby nie pytać o niego co 10 minut
      if (!m.pdfs.length) return [{ ...base, part: '', status: 'skipped', note: 'bez PDF' }];
      return m.pdfs.map((p) => ({
        ...base,
        part: p.part,
        encoding: p.encoding,
        file_name: p.fileName.slice(0, 200),
        size: p.size,
        status: 'new',
      }));
    });
    if (rows.length) {
      const { error: e } = await supabase
        .from('invoice_mail_items')
        .upsert(rows, { onConflict: 'uid_validity,uid,part', ignoreDuplicates: true });
      if (e) throw e;
    }

    const ctx = await loadContext();
    const counts: Record<string, number> = {};
    while (Date.now() - started < START_LIMIT_MS) {
      const { data: next, error: e } = await supabase.rpc('invoice_mail_claim', {
        p_validity: validity,
      });
      if (e) throw e;
      const item = (next as MailItem[])[0];
      if (!item) break;
      const result = await processItem(imap, item, ctx, cfg.anthropic_api_key!);
      counts[result] = (counts[result] ?? 0) + 1;
    }
    await imap.command('LOGOUT').catch(() => {});
    return { ok: true, newMails: mails.length, ...counts };
  } finally {
    imap.close();
  }
}

async function check(cfg: Config, days: number) {
  const { imap, total } = await openInbox(cfg);
  try {
    const uids = await searchSince(imap, new Date(Date.now() - days * 86_400_000));
    const mails = await fetchMails(imap, uids);
    return {
      ok: true,
      inbox: total,
      days,
      messages: mails.length,
      withPdf: mails.filter((m) => m.pdfs.length).length,
      pdfs: mails.reduce((s, m) => s + m.pdfs.length, 0),
      maxKb: Math.round(Math.max(0, ...mails.flatMap((m) => m.pdfs.map((p) => p.size))) / 1024),
    };
  } finally {
    imap.close();
  }
}

/** Próba jakości: czyta wybrane faktury i oddaje wynik, niczego nie zapisuje. */
async function dry(cfg: Config, skip: number, limit: number) {
  const { imap } = await openInbox(cfg);
  try {
    const uids = await searchSince(imap, new Date(Date.now() - 90 * 86_400_000));
    const mails = (await fetchMails(imap, uids)).reverse();
    const files = mails.flatMap((m) => m.pdfs.map((p) => ({ m, p }))).slice(skip, skip + limit);
    const ctx = await loadContext();
    const loaded = [];
    for (const f of files) loaded.push({ ...f, base64: await fetchPdf(imap, f.m.uid, f.p) });
    const results = await Promise.all(
      loaded.map(async ({ m, p, base64 }) => {
        const t = Date.now();
        try {
          const r = await readInvoice(
            cfg.anthropic_api_key!,
            { base64, mediaType: 'application/pdf' },
            { ...ctx, subject: m.subject, sender: m.fromName },
          );
          const project = ctx.projects.find((x) => x.id === r.projectId)?.name ?? null;
          return { ms: Date.now() - t, kb: Math.round(p.size / 1024), ...r, projectId: project };
        } catch (err) {
          return { ms: Date.now() - t, error: (err as Error).message.slice(0, 300) };
        }
      }),
    );
    return { ok: true, total: uids.length, results };
  } finally {
    imap.close();
  }
}

/** Plik z bucketa `receipts` w postaci, którą przyjmuje odczyt; null = za duży. */
async function toReadable(file: Blob, path: string) {
  if (file.size > MAX_BYTES) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 32_768));
  }
  return { base64: btoa(binary), mediaType: /\.pdf$/i.test(path) ? 'application/pdf' : 'image/jpeg' };
}

/**
 * Ponowny odczyt kosztów wczytanych wcześniej: podmienia opis, o ile nikt go w
 * międzyczasie nie poprawił, a w niezatwierdzonych też rodzaj „Inne” na dokładniejszy.
 * Kwot, projektu i zatwierdzenia nie rusza.
 */
async function rereadItems(cfg: Config, ids: unknown) {
  if (!Array.isArray(ids)) return { ok: false, error: 'bad request' };
  const { data, error } = await supabase
    .from('expenses')
    .select('id, status, category, description, receipt_path, amount_gross')
    .in('id', ids.slice(0, 5))
    .not('receipt_path', 'is', null);
  if (error) throw error;
  const ctx = await loadContext();
  const results = await Promise.all(
    data.map(async (e) => {
      try {
        const { data: file, error: e1 } = await supabase.storage.from('receipts').download(e.receipt_path);
        const source = file && (await toReadable(file, e.receipt_path));
        if (e1 || !source) throw new Error('brak pliku albo za duży');
        const r = await readInvoice(cfg.anthropic_api_key!, source, ctx);
        if (!r.description) throw new Error('brak pozycji');
        const { data: saved, error: e2 } = await supabase
          .from('expenses')
          .update({
            description: r.description,
            ...(e.status === 'pending' && e.category === 'other' ? { category: r.category } : {}),
          })
          .eq('id', e.id)
          .eq('status', e.status)
          .eq('description', e.description)
          .select('id');
        if (e2) throw e2;
        // zgodna suma = na pewno ten sam dokument
        return { id: e.id, saved: saved.length === 1, sameTotal: r.total === Number(e.amount_gross) };
      } catch (err) {
        return { id: e.id, error: (err as Error).message.slice(0, 200) };
      }
    }),
  );
  return { ok: true, results };
}

/** Zdjęcie albo plik dodany w aplikacji: formularz wypełnia się tak jak z maila. */
async function readUploaded(req: Request, cfg: Config, path: unknown): Promise<Response> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const { data: auth } = token ? await supabase.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return json({ ok: false, error: 'unauthorized' }, 401);
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, active')
    .eq('id', auth.user.id)
    .maybeSingle();
  if (profile?.role !== 'admin' || !profile.active) {
    return json({ ok: false, error: 'forbidden' }, 403);
  }
  if (typeof path !== 'string' || !path) return json({ ok: false, error: 'bad request' }, 400);

  const { data: file, error } = await supabase.storage.from('receipts').download(path);
  if (error || !file) return json({ ok: false, error: 'not found' }, 404);
  const source = await toReadable(file, path);
  if (!source) return json({ ok: false, error: 'too large' }, 413);
  const result = await readInvoice(cfg.anthropic_api_key!, source, await loadContext());
  return json({ ok: true, result });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);

  const { data, error } = await supabase.from('app_secrets').select('key, value').in('key', KEYS);
  if (error) return json({ ok: false, error: 'config' }, 500);
  const cfg: Config = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  if (body.mode === 'read') {
    try {
      return await readUploaded(req, cfg, body.path);
    } catch (err) {
      console.error('read:', (err as Error).message);
      return json({ ok: false, error: 'read failed' }, 502);
    }
  }

  const secret = cfg.invoice_mail_fn_secret;
  if (!secret || req.headers.get('x-mail-secret') !== secret) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }
  try {
    if (body.mode === 'check') return json(await check(cfg, Number(body.days ?? 90)));
    if (body.mode === 'dry') {
      return json(await dry(cfg, Number(body.skip ?? 0), Math.min(6, Number(body.limit ?? 3))));
    }
    if (body.mode === 'items') return json(await rereadItems(cfg, body.ids));
    const result = await run(cfg);
    if (!('idle' in result)) await supabase.rpc('invoice_mail_report', { p_ok: true });
    return json(result);
  } catch (err) {
    const message = (err as Error).message;
    console.error(`${String(body.mode ?? 'run')}:`, message);
    // po dobie bez udanego sprawdzenia admini dostają powiadomienie
    if (!body.mode || body.mode === 'run') {
      await supabase.rpc('invoice_mail_report', {
        p_ok: false,
        p_reason: err instanceof AccountError ? 'ai' : 'mail',
      });
    }
    return json({ ok: false, error: message }, 502);
  }
});
