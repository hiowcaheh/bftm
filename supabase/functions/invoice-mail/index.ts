// Edge Function `invoice-mail` — łączy się przez IMAP ze skrzynką na faktury
// kosztowe. Dane skrzynki (host, login, hasło) są WYŁĄCZNIE w `app_secrets`,
// bo repo jest publiczne. verify_jwt wyłączone: autoryzuje sekret w nagłówku
// x-mail-secret (tak samo jak funkcja `push`).
//
// Na razie tylko tryb `check`: sprawdza logowanie i zwraca same liczby.
// Skrzynka otwierana przez EXAMINE (tylko odczyt), więc maile nie tracą
// stanu „nieprzeczytane”.
import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const KEYS = [
  'invoice_mail_host',
  'invoice_mail_user',
  'invoice_mail_password',
  'invoice_mail_fn_secret',
];
const TIMEOUT_MS = 25_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Tekst w cudzysłowie IMAP: hasło może zawierać " albo \. */
const quoted = (s: string) => `"${s.replace(/[\\"]/g, '\\$&')}"`;

/** Minimalny klient IMAP: komenda → odpowiedź do linii z jej znacznikiem. */
class Imap {
  private n = 0;
  private buf = '';
  private readonly decoder = new TextDecoder('latin1');
  private constructor(private readonly conn: Deno.TlsConn) {}

  static async connect(hostname: string): Promise<Imap> {
    const imap = new Imap(await Deno.connectTls({ hostname, port: 993 }));
    await imap.readUntil(/^\* (?:OK|PREAUTH)[^\r\n]*\r\n/);
    return imap;
  }

  private async readUntil(end: RegExp): Promise<string> {
    const chunk = new Uint8Array(32_768);
    for (;;) {
      const m = end.exec(this.buf);
      if (m) {
        const stop = m.index + m[0].length;
        const out = this.buf.slice(0, stop);
        this.buf = this.buf.slice(stop);
        return out;
      }
      const read = await this.conn.read(chunk);
      if (read === null) throw new Error('serwer zamknął połączenie');
      this.buf += this.decoder.decode(chunk.subarray(0, read));
    }
  }

  async command(name: string, args = ''): Promise<string> {
    const tag = `A${++this.n}`;
    const bytes = new TextEncoder().encode(`${tag} ${name}${args ? ` ${args}` : ''}\r\n`);
    for (let sent = 0; sent < bytes.length; ) sent += await this.conn.write(bytes.subarray(sent));
    const out = await this.readUntil(new RegExp(`(?:^|\\r\\n)${tag} (?:OK|NO|BAD)[^\\r\\n]*\\r\\n`));
    // w błędzie tylko nazwa komendy i odpowiedź serwera, nigdy argumenty (hasło)
    const status = new RegExp(`(?:^|\\r\\n)${tag} (OK|NO|BAD)([^\\r\\n]*)\\r\\n$`).exec(out);
    if (status?.[1] !== 'OK') throw new Error(`${name}: ${status?.[1]}${status?.[2] ?? ''}`);
    return out;
  }

  close() {
    try {
      this.conn.close();
    } catch {
      // już zamknięte
    }
  }
}

async function check(host: string, user: string, password: string, days: number) {
  const imap = await Imap.connect(host);
  const timer = setTimeout(() => imap.close(), TIMEOUT_MS);
  try {
    await imap.command('LOGIN', `${quoted(user)} ${quoted(password)}`);
    const box = await imap.command('EXAMINE', 'INBOX');
    const d = new Date(Date.now() - days * 86_400_000);
    const since = `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
    const found = await imap.command('UID SEARCH', `SINCE ${since}`);
    const uids = (/\* SEARCH([\d ]*)/.exec(found)?.[1] ?? '').trim().split(/\s+/).filter(Boolean);

    let withPdf = 0;
    let pdfs = 0;
    if (uids.length) {
      const res = await imap.command('UID FETCH', `${uids.join(',')} (BODYSTRUCTURE)`);
      for (const part of res.split(/(?:^|\r\n)\* \d+ FETCH /).slice(1)) {
        // część dostawców wysyła PDF jako application/octet-stream z nazwą .pdf
        const n = Math.max(
          (part.match(/"application" "pdf"/gi) ?? []).length,
          (part.match(/"(?:file)?name\*?" "[^"]*\.pdf"/gi) ?? []).length > 0 ? 1 : 0,
        );
        if (n) withPdf++;
        pdfs += n;
      }
    }
    await imap.command('LOGOUT').catch(() => {});
    return {
      ok: true,
      inbox: Number(/\* (\d+) EXISTS/.exec(box)?.[1] ?? 0),
      days,
      messages: uids.length,
      withPdf,
      pdfs,
    };
  } finally {
    clearTimeout(timer);
    imap.close();
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

  const { data, error } = await supabase.from('app_secrets').select('key, value').in('key', KEYS);
  if (error) return new Response('config error', { status: 500 });
  const cfg = Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Record<string, string>;

  const secret = cfg.invoice_mail_fn_secret;
  if (!secret || req.headers.get('x-mail-secret') !== secret) {
    return new Response('unauthorized', { status: 401 });
  }
  if (!cfg.invoice_mail_host || !cfg.invoice_mail_user || !cfg.invoice_mail_password) {
    return Response.json({ ok: false, error: 'brak danych skrzynki' }, { status: 500 });
  }

  try {
    return Response.json(
      await check(cfg.invoice_mail_host, cfg.invoice_mail_user, cfg.invoice_mail_password, 90),
    );
  } catch (err) {
    return Response.json({ ok: false, error: (err as Error).message }, { status: 502 });
  }
});
