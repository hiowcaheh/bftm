import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { RangeCalendar } from '@/components/ui/RangeCalendar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { cn } from '@/lib/cn';
import { hours as fmtHours, money, moneyWhole, num } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import type { OrzeszekMonth } from '../api';
import { useOrzeszekDays, usePayOrzeszek } from '../hooks';
import {
  amountFor,
  dayBoundaries,
  matchAmount,
  partialDay,
  suggestDays,
  unpaidSegments,
  type DayBoundary,
} from '../pay';

const EPS = 1e-6;
const iso = (d: Date) => format(d, 'yyyy-MM-dd');
/** Kwota z groszami tylko wtedy, gdy nie jest pełna */
const kr = (v: number) => (Math.abs(v - Math.round(v)) < 0.005 ? moneyWhole(v) : money(v));

/**
 * Okno „Zapłać”: płatność w godzinach (podpowiedź pełnych dni) albo kwotą,
 * gdy dano okrągłą sumę: wtedy zapłacone będą najbliższe pełne godziny.
 */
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

  const [mode, setMode] = useState<'hours' | 'amount'>('hours');
  const [typed, setTyped] = useState('');
  const [amountTyped, setAmountTyped] = useState('');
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

  // Tryb kwoty: spacje (też twarde) to separator tysięcy, przecinek = kropka
  const given = Number(amountTyped.replace(/\s/g, '').replace(',', '.'));
  const givenOk = amountTyped.trim() !== '' && Number.isFinite(given) && given > 0;
  const match = givenOk ? matchAmount(segs, given) : null;
  const matched = match && typeof match === 'object' ? match : null;
  const matchEnd = matched ? bounds.find((b) => b.hours >= matched.hours - EPS) : undefined;
  const partial = matched ? partialDay(days.data ?? [], person.paid_hours + matched.hours) : null;
  const diff = matched ? Math.round((given - matched.value) * 100) / 100 : 0;
  const allValue = amountFor(segs, payable);

  const dayLabel = (d: string) => format(parseISO(d), 'd MMMM', { locale: dateLocale });
  const rangeLabel = (b: DayBoundary) =>
    b.from === b.to
      ? dayLabel(b.to)
      : `${format(parseISO(b.from), 'd', { locale: dateLocale })}–${dayLabel(b.to)}`;
  const monthLabel = format(parseISO(month), 'LLLL yyyy', { locale: dateLocale });

  const submit = () => {
    if (mode === 'amount') {
      if (!matched) return;
      pay.mutate(
        { profileId: person.id, month, amount: given, paidOn, note },
        { onSuccess: onClose },
      );
      return;
    }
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
              {days.isLoading ? '…' : `${fmtHours(payable)} • ${moneyWhole(allValue)}`}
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
            <SegmentedControl
              options={[
                { value: 'hours', label: t('orz.modeHours') },
                { value: 'amount', label: t('orz.modeAmount') },
              ]}
              value={mode}
              onChange={setMode}
            />

            {mode === 'amount' ? (
              <>
                <div className="flex flex-col gap-2">
                  <label htmlFor="orz-amount" className="text-[13px] font-semibold text-text-secondary">
                    {t('orz.amountLabel')}
                  </label>
                  <div className="flex gap-2">
                    <div
                      className={cn(
                        'flex h-12 min-w-0 flex-1 items-center gap-1.5 rounded-(--radius-input) bg-surface px-3.5',
                        (match === 'small' || match === 'large') && 'ring-2 ring-error',
                      )}
                    >
                      <input
                        id="orz-amount"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={amountTyped}
                        onChange={(e) => setAmountTyped(e.target.value)}
                        className="min-w-0 flex-1 bg-transparent text-[17px] font-semibold outline-none"
                      />
                      <span className="text-[15px] text-text-secondary">kr</span>
                    </div>
                    <button
                      type="button"
                      className="press h-12 shrink-0 rounded-(--radius-input) bg-info-soft px-3.5 text-sm font-semibold text-info"
                      onClick={() => setAmountTyped(String(allValue).replace('.', ','))}
                    >
                      {t('orz.all', { h: moneyWhole(allValue) })}
                    </button>
                  </div>
                  {match === 'small' && (
                    <span className="text-xs text-error">{t('orz.errAmountSmall')}</span>
                  )}
                  {match === 'large' && (
                    <span className="text-xs text-error">{t('orz.errAmountLarge')}</span>
                  )}
                </div>

                {matched && (
                  <div className="flex flex-col gap-1 rounded-xl bg-info-soft p-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[15px] font-bold text-info">
                        {t('orz.amountWill', { h: fmtHours(matched.hours) })}
                      </span>
                      {matchEnd && (
                        <span className="text-[13px] text-info tabular-nums">{rangeLabel(matchEnd)}</span>
                      )}
                    </div>
                    <span className="text-xs">
                      {Math.abs(diff) < 0.005
                        ? t('orz.amountExact', { h: fmtHours(matched.hours), amount: kr(given) })
                        : matched.alt
                          ? t('orz.amountCloser', {
                              h: fmtHours(matched.hours),
                              value: kr(matched.value),
                              amount: kr(given),
                              altH: fmtHours(matched.alt.hours),
                              altValue: kr(matched.alt.value),
                            })
                          : t('orz.amountIs', { h: fmtHours(matched.hours), value: kr(matched.value) })}
                    </span>
                    {(partial || Math.abs(diff) >= 0.005) && (
                      <span className="text-xs text-text-secondary">
                        {[
                          partial &&
                            t('orz.amountPartial', {
                              date: dayLabel(partial.date),
                              paid: num(partial.paid),
                              total: fmtHours(partial.total),
                            }),
                          diff >= 0.005 && t('orz.amountMore', { amount: kr(diff) }),
                          diff <= -0.005 && t('orz.amountLess', { amount: kr(-diff) }),
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      </span>
                    )}
                  </div>
                )}
              </>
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
              </>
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
              disabled={
                days.isLoading || (mode === 'amount' ? !matched : !(hoursToPay > 0) || tooMany)
              }
              onClick={submit}
            >
              {mode === 'amount'
                ? matched
                  ? t('orz.saveAmount', { amount: kr(given), h: fmtHours(matched.hours) })
                  : t('orz.saveEmpty')
                : hoursToPay > 0 && !tooMany
                  ? t('orz.save', { h: fmtHours(hoursToPay), amount: moneyWhole(amount) })
                  : t('orz.saveEmpty')}
            </Button>
          </>
        )}
      </div>
    </Sheet>
  );
}
