import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n/context';
import { costItems, joinItem, splitItem, type CostItem } from '../helpers';

interface ItemsFieldProps {
  label: string;
  /** pozycje z faktury, każda w swojej linii: „nazwa (ilość)” */
  value: string;
  onChange: (value: string) => void;
}

/**
 * Opis kosztu w punktach: nazwa zawsze w całości, ilość osobno po prawej.
 * Enter dodaje punkt, Backspace na początku łączy go z poprzednim.
 */
export function ItemsField({ label, value, onChange }: ItemsFieldProps) {
  const t = useT();
  // własny stan: ilość wpisana w nawiasie nie może przeskakiwać w trakcie pisania
  const [rows, setRows] = useState<CostItem[]>(() => value.split('\n').map(splitItem));
  const names = useRef<Array<HTMLTextAreaElement | null>>([]);
  const caret = useRef<{ row: number; at: number } | null>(null);

  // po dodaniu albo usunięciu punktu kursor przechodzi do właściwej linii
  useLayoutEffect(() => {
    const c = caret.current;
    if (!c) return;
    caret.current = null;
    const el = names.current[c.row];
    el?.focus();
    el?.setSelectionRange(c.at, c.at);
  });

  const update = (next: CostItem[]) => {
    setRows(next);
    onChange(next.map(joinItem).join('\n'));
  };

  return (
    <ul
      className={cn(
        'flex flex-col divide-y divide-line rounded-(--radius-input) border border-line bg-white px-3.5 py-0.5',
        'focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15',
      )}
    >
      {rows.map((row, i) => (
        <li key={i} className={cn('group flex gap-2.5', rows.length > 1 ? 'py-2.5' : 'py-[9px]')}>
          {/* sama kropka w pustym formularzu wyglądałaby jak wpis */}
          {(rows.length > 1 || row.name) && (
            <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-full bg-accent" />
          )}
          <span className="flex min-w-0 flex-1 gap-3">
            {/* niewidoczna kopia tekstu pod polem nadaje mu wysokość, więc nic się nie ucina */}
            <span className="grid min-w-0 flex-1 text-[1rem] leading-6">
              <span aria-hidden className="invisible col-start-1 row-start-1 break-words whitespace-pre-wrap">
                {row.name}{' '}
              </span>
              <textarea
                ref={(el) => {
                  names.current[i] = el;
                }}
                rows={1}
                value={row.name}
                aria-label={rows.length > 1 ? `${label} ${i + 1}` : label}
                className="col-start-1 row-start-1 w-full resize-none overflow-hidden bg-transparent p-0 leading-6 break-words text-text outline-none!"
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
                  const added = parts.map((name, k) => (k === 0 ? { name, qty: row.qty } : splitItem(name)));
                  update([...rows.slice(0, i), ...added, ...rows.slice(i + 1)]);
                }}
                onKeyDown={(e) => {
                  const el = e.currentTarget;
                  if (e.key !== 'Backspace' || i === 0 || el.selectionStart !== 0 || el.selectionEnd !== 0) return;
                  e.preventDefault();
                  const before = rows[i - 1]!;
                  caret.current = { row: i - 1, at: before.name.length };
                  update([
                    ...rows.slice(0, i - 1),
                    // obie mają ilość: druga zostaje w nazwie, żeby nic nie zginęło
                    {
                      name: before.name + (before.qty ? joinItem(row) : row.name),
                      qty: before.qty || row.qty,
                    },
                    ...rows.slice(i + 1),
                  ]);
                }}
              />
            </span>
            {(rows.length > 1 || row.name) && (
              <span
                className={cn(
                  'grid max-w-28 shrink-0 self-start text-[1rem] leading-6 font-semibold',
                  !row.qty && 'group-focus-within:min-w-12',
                )}
              >
                <span aria-hidden className="invisible col-start-1 row-start-1 h-6 truncate pl-px whitespace-pre">
                  {row.qty}
                </span>
                <input
                  value={row.qty}
                  size={1}
                  aria-label={`${t('cost.qty')} ${i + 1}`}
                  placeholder={t('cost.qty')}
                  className={cn(
                    'col-start-1 row-start-1 h-6 w-full min-w-0 bg-transparent p-0 text-right font-semibold text-text outline-none!',
                    // podpowiedź tylko w edytowanym punkcie: usługi często nie mają ilości
                    'placeholder:font-normal placeholder:text-transparent group-focus-within:placeholder:text-text-secondary/60',
                  )}
                  onChange={(e) =>
                    update(rows.map((r, k) => (k === i ? { ...r, qty: e.target.value } : r)))
                  }
                />
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Te same punkty bez edycji (odrzucony koszt). */
export function ItemsList({ value }: { value: string }) {
  return (
    <ul className="flex flex-col gap-1 py-1 text-sm">
      {costItems(value)
        .map(splitItem)
        .map((item, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
            <span className="min-w-0 flex-1 break-words">{item.name}</span>
            <span className="shrink-0 font-semibold">{item.qty}</span>
          </li>
        ))}
    </ul>
  );
}
