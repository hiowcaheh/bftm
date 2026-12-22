import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

interface ItemsFieldProps {
  label: string;
  /** pozycje z faktury, każda w swojej linii */
  value: string;
  onChange: (value: string) => void;
}

/**
 * Opis kosztu w punktach: każda pozycja z faktury osobno i zawsze w całości.
 * Enter dodaje punkt, Backspace w pustym go usuwa.
 */
export function ItemsField({ label, value, onChange }: ItemsFieldProps) {
  const rows = value.split('\n');
  const fields = useRef<Array<HTMLTextAreaElement | null>>([]);
  const caret = useRef<{ row: number; at: number } | null>(null);

  // po dodaniu albo usunięciu punktu kursor przechodzi do właściwej linii
  useLayoutEffect(() => {
    const c = caret.current;
    if (!c) return;
    caret.current = null;
    const el = fields.current[c.row];
    el?.focus();
    el?.setSelectionRange(c.at, c.at);
  });

  const set = (next: string[]) => onChange(next.join('\n'));

  return (
    <ul
      className={cn(
        'flex flex-col rounded-(--radius-input) border border-line bg-white px-3.5 py-2',
        'focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15',
      )}
    >
      {rows.map((row, i) => (
        <li key={i} className="flex gap-2.5 py-1">
          {/* sama kropka w pustym formularzu wyglądałaby jak wpis */}
          {(rows.length > 1 || row) && (
            <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-full bg-accent" />
          )}
          {/* niewidoczna kopia tekstu pod polem nadaje mu wysokość, więc nic się nie ucina */}
          <span className="grid min-w-0 flex-1 text-[1rem] leading-6">
            <span aria-hidden className="invisible col-start-1 row-start-1 break-words whitespace-pre-wrap">
              {row}{' '}
            </span>
            <textarea
              ref={(el) => {
                fields.current[i] = el;
              }}
              rows={1}
              value={row}
              aria-label={rows.length > 1 ? `${label} ${i + 1}` : label}
              className="col-start-1 row-start-1 w-full resize-none overflow-hidden bg-transparent p-0 leading-6 break-words text-text outline-none focus-visible:outline-none"
              onChange={(e) => {
                // Enter i wklejona lista: każda linia to osobny punkt
                const parts = e.target.value.split(/\r?\n/);
                if (parts.length > 1) {
                  const tail = e.target.value.slice(e.target.selectionStart).split(/\r?\n/)[0]!;
                  caret.current = {
                    row: i + parts.length - 1,
                    at: parts.at(-1)!.length - tail.length,
                  };
                }
                set([...rows.slice(0, i), ...parts, ...rows.slice(i + 1)]);
              }}
              onKeyDown={(e) => {
                const el = e.currentTarget;
                if (e.key !== 'Backspace' || i === 0 || el.selectionStart !== 0 || el.selectionEnd !== 0) return;
                e.preventDefault();
                const before = rows[i - 1]!;
                caret.current = { row: i - 1, at: before.length };
                set([...rows.slice(0, i - 1), before + row, ...rows.slice(i + 1)]);
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
