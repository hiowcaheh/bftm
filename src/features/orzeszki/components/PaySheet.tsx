import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { RangeCalendar } from '@/components/ui/RangeCalendar';
import { Sheet } from '@/components/ui/Sheet';
import { cn } from '@/lib/cn';
import { hours as fmtHours, moneyWhole } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import type { OrzeszekMonth } from '../api';
import { useOrzeszekDays, usePayOrzeszek } from '../hooks';
import { amountFor, dayBoundaries, suggestDays, unpaidSegments, type DayBoundary } from '../pay';

const EPS = 1e-6;
const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/** Okno „Zapłać”: płatność w godzinach, podpowiedź pełnych dni, data i notatka. */
export function PaySheet({
  open,
  person,
  month,
  onClose,
}: {
  open: boolean;
  person: OrzeszekMonth;
  /** yyyy-MM-01 */
  month: string;
  onClose: () => void;
}) {
  const { t, tp, dateLocale } = useI18n();
  const days = useOrzeszekDays(person.id, month, open);
  const pay = usePayOrzeszek();

  const segs = useMemo(
    () => unpaidSegments(days.data ?? [], person.paid_hours),
    [days.data, person.paid_hours],
  );
  const bounds = useMemo(() => dayBoundaries(segs), [segs]);
  const payable = segs.reduce((a, s) => a + s.hours, 0);

  const [typed, setTyped] = useState('');
  const [chosen, setChosen] = useState<number | null>(null);
  const [paidOn, setPaidOn] = useState(iso(new Date()));
  const [calOpen, setCalOpen] = useState(false);
  const [note, setNote] = useState('');

  const typedNum = Number(typed.replace(',', '.'));
  const typedOk = typed.trim() !== '' && Number.isFinite(typedNum) && typedNum > 0;
  const hoursToPay = chosen ?? (typedOk ? typedNum : 0);
  const tooMany = hoursToPay > payable + EPS;
  const amount = tooMany ? 0 : amountFor(segs, hoursToPay);
  const options = typedOk ? suggestDays(bounds, Math.min(typedNum, payable)) : [];

  const dayLabel = (d: string) => format(parseISO(d), 'd MMMM', { locale: dateLocale });
  const rangeLabel = (b: DayBoundary) =>
    b.from === b.to
      ? dayLabel(b.to)
      : `${format(parseISO(b.from), 'd', { locale: dateLocale })}–${dayLabel(b.to)}`;
  const monthLabel = format(parseISO(month), 'LLLL yyyy', { locale: dateLocale });

  const submit = () => {
    if (!(hoursToPay > 0) || tooMany) return;
    pay.mutate(
      { profileId: person.id, month, hours: hoursToPay, paidOn, note },
      { onSuccess: onClose },
    );
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('orz.pay')} height="tall">
      <div className="flex flex-col gap-3.5 pb-2">
        <p className="text-[13px] text-text-secondary">
          {t('orz.paySub', { name: person.name, month: monthLabel, rate: person.rate })}
        </p>

        <div className="flex flex-col gap-1 rounded-xl bg-bg p-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm">{t('orz.payable')}</span>
            <span className="text-[15px] font-bold tabular-nums">
              {days.isLoading ? '…' : `${fmtHours(payable)} • ${moneyWhole(amountFor(segs, payable))}`}
            </span>
          </div>
          {person.hours_draft > 0 && (
            <span className="text-xs text-warning">
              {t('orz.draftNote', { h: fmtHours(person.hours_draft) })}
            </span>
          )}
        </div>

        {!days.isLoading && payable <= EPS ? (
          <p className="py-4 text-center text-sm text-text-secondary">{t('orz.nothingToPay')}</p>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <label htmlFor="orz-hours" className="text-[13px] font-semibold text-text-secondary">
                {t('orz.hoursLabel')}
              </label>
              <div className="flex gap-2">
                <div
                  className={cn(
                    'flex h-12 min-w-0 flex-1 items-center gap-1.5 rounded-(--radius-input) bg-surface px-3.5',
                    tooMany && 'ring-2 ring-error',
                  )}
                >
                  <input
                    id="orz-hours"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={chosen !== null ? String(chosen).replace('.', ',') : typed}
                    onChange={(e) => {
                      setTyped(e.target.value);
                      setChosen(null);
                    }}
                    className="min-w-0 flex-1 bg-transparent text-[17px] font-semibold outline-none"
                  />
                  <span className="text-[15px] text-text-secondary">h</span>
                </div>
                <button
                  type="button"
                  className="press h-12 shrink-0 rounded-(--radius-input) bg-info-soft px-3.5 text-sm font-semibold text-info"
                  onClick={() => {
                    setTyped(String(payable).replace('.', ','));
                    setChosen(payable);
                  }}
                >
                  {t('orz.all', { h: fmtHours(payable) })}
                </button>
              </div>
              {tooMany && (
                <span className="text-xs text-error">{t('orz.errMax', { h: fmtHours(payable) })}</span>
              )}
            </div>

            {options.length > 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-[13px] text-text-secondary">{t('orz.fullDays')}</span>
                {options.map((b) => {
                  const on = Math.abs(hoursToPay - b.hours) < EPS;
                  return (
                    <button
                      key={b.hours}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setChosen(b.hours)}
                      className={cn(
                        'press flex w-full items-center gap-3 rounded-xl text-left',
                        on
                          ? 'border-2 border-accent bg-accent-soft p-[11px]'
                          : 'border border-line bg-white p-3',
                      )}
                    >
                      <span
                        className={cn(
                          'size-5 shrink-0 rounded-full bg-white',
                          on ? 'border-[6px] border-accent' : 'border-2 border-[#c7c7cc]',
                        )}
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-[15px] font-semibold">
                          {t('orz.optionTitle', { h: fmtHours(b.hours), date: dayLabel(b.to) })}
                        </span>
                        <span className="text-xs text-text-secondary">
                          {rangeLabel(b)} • {tp('orz.daysCount', b.dayCount).replace('{n}', String(b.dayCount))}
                        </span>
                      </span>
                      <span className="text-[15px] font-semibold tabular-nums">{moneyWhole(b.amount)}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                aria-expanded={calOpen}
                onClick={() => setCalOpen((o) => !o)}
                className="press flex h-12 items-center gap-2.5 rounded-(--radius-input) bg-surface px-3.5 text-left"
              >
                <span className="flex-1 text-[15px]">{t('orz.paidOn')}</span>
                <span className="text-[15px] font-semibold">
                  {format(parseISO(paidOn), 'd MMMM yyyy', { locale: dateLocale })}
                </span>
                <CalendarDays className="size-4.5 text-text-secondary" strokeWidth={1.8} />
              </button>
              {calOpen && (
                <RangeCalendar
                  single
                  from={parseISO(paidOn)}
                  to={parseISO(paidOn)}
                  onChange={(day) => {
                    if (day) setPaidOn(iso(day));
                    setCalOpen(false);
                  }}
                />
              )}
            </div>

            <input
              type="text"
              aria-label={t('orz.notePh')}
              placeholder={t('orz.notePh')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-12 rounded-(--radius-input) bg-surface px-3.5 text-[15px] outline-none placeholder:text-text-secondary/70"
            />

            <Button
              size="lg"
              fullWidth
              loading={pay.isPending}
              disabled={!(hoursToPay > 0) || tooMany || days.isLoading}
              onClick={submit}
            >
              {hoursToPay > 0 && !tooMany
                ? t('orz.save', { h: fmtHours(hoursToPay), amount: moneyWhole(amount) })
                : t('orz.saveEmpty')}
            </Button>
          </>
        )}
      </div>
    </Sheet>
  );
}
