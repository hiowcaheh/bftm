// Minimalny klient IMAP (TLS, port 993) bez zewnętrznych bibliotek: tylko to,
// czego potrzebujemy do odczytu załączników. Czyta bajty, a duże załączniki
// (literały {n}) kopiuje wprost do bufora, żeby zmieścić się w limicie CPU
// funkcji Edge.

/** Tekst w cudzysłowie IMAP: hasło może zawierać " albo \. */
export const quoted = (s: string) => `"${s.replace(/[\\"]/g, '\\$&')}"`;

/** Jedna odpowiedź serwera; literały są w tekście oznaczone jako \0numer\0. */
export interface ImapResponse {
  text: string;
  literals: Uint8Array[];
}

const latin1 = new TextDecoder('latin1');
const utf8 = new TextDecoder('utf-8');

export class Imap {
  private n = 0;
  private buf = new Uint8Array(65_536);
  private start = 0;
  private end = 0;
  private constructor(private readonly conn: Deno.TlsConn) {}

  static async connect(hostname: string): Promise<Imap> {
    const imap = new Imap(await Deno.connectTls({ hostname, port: 993 }));
    const hello = await imap.readResponse();
    if (!/^\* (?:OK|PREAUTH)/.test(hello.text)) throw new Error('serwer odrzucił połączenie');
    return imap;
  }

  private async fill(): Promise<void> {
    if (this.start > 0) {
      this.buf.copyWithin(0, this.start, this.end);
      this.end -= this.start;
      this.start = 0;
    }
    if (this.end === this.buf.length) {
      const bigger = new Uint8Array(this.buf.length * 2);
      bigger.set(this.buf);
      this.buf = bigger;
    }
    const read = await this.conn.read(this.buf.subarray(this.end));
    if (read === null) throw new Error('serwer zamknął połączenie');
    this.end += read;
  }

  private async readLine(): Promise<string> {
    let scan = 0;
    for (;;) {
      const at = this.buf.subarray(this.start + scan, this.end).indexOf(10);
      if (at !== -1) {
        const stop = this.start + scan + at;
        const line = latin1.decode(this.buf.subarray(this.start, stop));
        this.start = stop + 1;
        return line.endsWith('\r') ? line.slice(0, -1) : line;
      }
      scan = this.end - this.start;
      await this.fill();
    }
  }

  private async readExact(size: number): Promise<Uint8Array> {
    const out = new Uint8Array(size);
    let got = Math.min(size, this.end - this.start);
    out.set(this.buf.subarray(this.start, this.start + got));
    this.start += got;
    while (got < size) {
      const read = await this.conn.read(out.subarray(got));
      if (read === null) throw new Error('serwer zamknął połączenie');
      got += read;
    }
    return out;
  }

  /** Linia odpowiedzi razem z literałami, które mogą ją przerywać. */
  private async readResponse(): Promise<ImapResponse> {
    const literals: Uint8Array[] = [];
    let text = '';
    for (;;) {
      const line = await this.readLine();
      const lit = /\{(\d+)\}$/.exec(line);
      if (!lit) return { text: text + line, literals };
      text += `${line.slice(0, lit.index)}\0${literals.length}\0`;
      literals.push(await this.readExact(Number(lit[1])));
    }
  }

  async command(name: string, args = ''): Promise<ImapResponse[]> {
    const tag = `A${++this.n}`;
    const bytes = new TextEncoder().encode(`${tag} ${name}${args ? ` ${args}` : ''}\r\n`);
    for (let sent = 0; sent < bytes.length; ) sent += await this.conn.write(bytes.subarray(sent));
    const out: ImapResponse[] = [];
    for (;;) {
      const res = await this.readResponse();
      if (!res.text.startsWith(`${tag} `)) {
        out.push(res);
        continue;
      }
      // w błędzie tylko nazwa komendy i odpowiedź serwera, nigdy argumenty (hasło)
      const status = res.text.slice(tag.length + 1);
      if (!status.startsWith('OK')) throw new Error(`${name}: ${status.slice(0, 200)}`);
      return out;
    }
  }

  close() {
    try {
      this.conn.close();
    } catch {
      // już zamknięte
    }
  }
}

// ---------------------------------------------------------------------------
// Odpowiedź FETCH → zagnieżdżone listy (BODYSTRUCTURE, ENVELOPE)
// ---------------------------------------------------------------------------
export type Node = string | null | Node[];

function parseList(res: ImapResponse): Node[] {
  const s = res.text;
  let i = s.indexOf('(');
  const list = (): Node[] => {
    const out: Node[] = [];
    i++; // nawias otwierający
    while (i < s.length) {
      const c = s[i];
      if (c === ')') {
        i++;
        return out;
      }
      if (c === '(') out.push(list());
      else if (c === '"') {
        let v = '';
        for (i++; i < s.length && s[i] !== '"'; i++) {
          if (s[i] === '\\') i++;
          v += s[i];
        }
        i++;
        out.push(v);
      } else if (c === '\0') {
        const stop = s.indexOf('\0', i + 1);
        out.push(latin1.decode(res.literals[Number(s.slice(i + 1, stop))]!));
        i = stop + 1;
      } else if (c === ' ') i++;
      else {
        const m = /^[^\s()"\0]+/.exec(s.slice(i))![0];
        i += m.length;
        out.push(m.toUpperCase() === 'NIL' ? null : m);
      }
    }
    return out;
  };
  return i === -1 ? [] : list();
}

export interface Attachment {
  part: string;
  fileName: string;
  encoding: string;
  size: number;
}

export interface MailInfo {
  uid: number;
  receivedAt: Date;
  subject: string;
  fromName: string;
  fromAddress: string;
  pdfs: Attachment[];
}

const decodeBytes = (bytes: Uint8Array, charset: string): string => {
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return utf8.decode(bytes);
  }
};

/** Nagłówki =?utf-8?B?…?= oraz surowe UTF-8 (serwer oddaje je jako latin1). */
export function decodeHeader(v: string | null): string {
  if (!v) return '';
  if (!v.includes('=?')) {
    const bytes = Uint8Array.from(v, (c) => c.charCodeAt(0) & 0xff);
    const text = utf8.decode(bytes);
    return text.includes('\ufffd') ? v : text;
  }
  return v
    .replace(/\?=\s+=\?/g, '?==?')
    .replace(/=\?([^?*]+)(?:\*[^?]*)?\?([bq])\?([^?]*)\?=/gi, (_, charset, kind, data) => {
      const raw =
        kind.toUpperCase() === 'B'
          ? atob(data)
          : data
              .replace(/_/g, ' ')
              .replace(/=([0-9A-F]{2})/gi, (_m: string, h: string) =>
                String.fromCharCode(parseInt(h, 16)),
              );
      return decodeBytes(
        Uint8Array.from(raw as string, (c) => c.charCodeAt(0)),
        charset,
      );
    });
}

/** Nazwa pliku z parametrów (name/filename), także kodowana wg RFC 2231. */
function fileNameFrom(...params: Array<Node | undefined>): string {
  for (const list of params) {
    if (!Array.isArray(list)) continue;
    const map: Record<string, string> = {};
    for (let i = 0; i + 1 < list.length; i += 2) {
      if (typeof list[i] === 'string' && typeof list[i + 1] === 'string') {
        map[(list[i] as string).toLowerCase()] = list[i + 1] as string;
      }
    }
    const plain = map.filename ?? map.name;
    if (plain) return decodeHeader(plain);
    const pieces = Object.keys(map)
      .filter((k) => /^(?:file)?name\*/.test(k))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
      .map((k) => map[k]!);
    if (pieces.length) {
      const joined = pieces.join('').replace(/^[\w-]*'[^']*'/, '');
      try {
        return decodeURIComponent(joined);
      } catch {
        return joined;
      }
    }
  }
  return '';
}

/** Zbiera załączniki PDF; część dostawców wysyła je jako application/octet-stream. */
function collectPdfs(body: Node | undefined, prefix: string, out: Attachment[]): void {
  if (!Array.isArray(body) || body.length === 0) return;
  if (Array.isArray(body[0])) {
    body
      .filter((_, k) => body.slice(0, k + 1).every(Array.isArray))
      .forEach((child, k) => collectPdfs(child, prefix ? `${prefix}.${k + 1}` : `${k + 1}`, out));
    return;
  }
  const part = prefix || '1';
  const type = String(body[0] ?? '').toLowerCase();
  const sub = String(body[1] ?? '').toLowerCase();
  if (type === 'message' && sub === 'rfc822') {
    // mail przesłany dalej jako załącznik: jego części mają numer z przedrostkiem
    const inner = body[8];
    const multipart = Array.isArray(inner) && Array.isArray(inner[0]);
    collectPdfs(inner, multipart ? part : `${part}.1`, out);
    return;
  }
  const disposition = body.find(
    (n, k) => k > 6 && Array.isArray(n) && /^(?:attachment|inline)$/i.test(String(n[0])),
  ) as Node[] | undefined;
  const fileName = fileNameFrom(disposition?.[1], body[2]);
  if ((type === 'application' && sub === 'pdf') || /\.pdf$/i.test(fileName)) {
    out.push({
      part,
      fileName: fileName || 'faktura.pdf',
      encoding: String(body[5] ?? 'base64').toLowerCase(),
      size: Number(body[6] ?? 0),
    });
  }
}

export function parseMail(res: ImapResponse): MailInfo | null {
  const list = parseList(res);
  const get = (key: string): Node | undefined => {
    const at = list.findIndex((n) => typeof n === 'string' && n.toUpperCase() === key);
    return at === -1 ? undefined : list[at + 1];
  };
  const uid = Number(get('UID'));
  if (!uid) return null;
  const env = get('ENVELOPE');
  const from = Array.isArray(env) && Array.isArray(env[2]) ? (env[2][0] as Node[]) : [];
  const pdfs: Attachment[] = [];
  collectPdfs(get('BODYSTRUCTURE'), '', pdfs);
  return {
    uid,
    receivedAt: new Date(String(get('INTERNALDATE')).trim().replace(/^(\d+)-(\w+)-(\d+)/, '$1 $2 $3')),
    subject: decodeHeader(Array.isArray(env) ? (env[1] as string | null) : null),
    fromName: decodeHeader((from[0] as string | null) ?? null),
    fromAddress: from[2] && from[3] ? `${from[2]}@${from[3]}` : '',
    pdfs,
  };
}

/** Treść załącznika jako czysty base64 (tak przyjmuje go też Claude API). */
export function attachmentBase64(raw: Uint8Array, encoding: string): string {
  const text = latin1.decode(raw);
  if (encoding === 'base64') return text.replace(/[^A-Za-z0-9+/=]/g, '');
  const binary =
    encoding === 'quoted-printable'
      ? text
          .replace(/=\r?\n/g, '')
          .replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
      : Array.from(raw, (b) => String.fromCharCode(b)).join('');
  return btoa(binary);
}
