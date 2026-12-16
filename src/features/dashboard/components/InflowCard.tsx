import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Landmark, ReceiptText, Wallet } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { moneyWhole } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import type { AllInvoice, InvoiceSuggestion } from '@/features/finance/api';
import { inflowSummary } from '../inflow';
import { CountUp } from './CountUp';

// Czy rozpisanie na terminy jest rozwinięte — pamiętane na tym telefonie.
// Prywatny tryb / zablokowany storage: po prostu startujemy zwinięte.
const OPEN_KEY = 'bftm-dash-inflow-open';
function readOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) === '1';
  } catch {
    return false;
  }
}
function saveOpen(open: boolean) {
  try {
    localStorage.setItem(OPEN_KEY, open ? '1' : '0');
  } catch {
    // bez zapamiętania — nic się nie psuje
  }
}

/**
 * Kiedy wpłyną pieniądze z wystawionych faktur: do 12. (podatek) i do 24.
 * (wypłaty) + ile jeszcze trzeba zafakturować. „Do zafakturowania" liczone
 * z tych samych podpowiedzi co w Finansach, żeby kwoty się zgadzały.
 */
export function InflowCard({
  invoices,
  suggestions,
  todayIso,
}: {
  invoices: AllInvoice[] | undefined;
  suggestions: InvoiceSuggestion[] | undefined;
  todayIso: string;
}) {
  const navigate = useNavigate();
  const { t, tp, dateLocale } = useI18n();
  const sum = invoices ? inflowSummary(invoices, todayIso) : null;
  const [open, setOpen] = useState(readOpen);
  const termsId = useId();
  // bez terminów (nic nie czeka albo wszystko po terminie) nie ma czego rozwijać
  const canExpand = !!sum && sum.milestones.length > 0;
  const toggle = () => {
    setOpen((o) => {
      saveOpen(!o);
      return !o;
    });
  };

  const ready = (suggestions ?? []).filter((s) => s.amount > 0);
  const readyTotal = ready.reduce((acc, s) => acc + s.amount, 0);
  const pendingTotal = (suggestions ?? []).reduce((acc, s) => acc + (s.pending?.amount ?? 0), 0);
  const toInvoiceSub = [
    ready.length > 0 ? tp('res.projectsCount', ready.length).replace('{n}', String(ready.length)) : null,
    pendingTotal > 0 ? t('dash.pendingAmount', { amount: moneyWhole(pendingTotal) }) : null,
  ]
    .filter(Boolean)
    .join(' • ');

  // Górny blok: z terminami to przycisk rozwijania, bez nich zwykły tekst
  const head = (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-xs text-text-secondary">{t('dash.inflowTitle')}</span>
      <span className="tabular-nums text-xl font-semibold leading-tight">
        {sum ? <CountUp value={sum.total} format={moneyWhole} /> : '—'}
      </span>
      {sum && (
        <span className="tabular-nums text-xs text-text-secondary">
          {sum.count === 0 ? (
            t('dash.allPaid')
          ) : (
            <>
              {tp('fin.invoiceCount', sum.count).replace('{n}', String(sum.count))}
              {' • '}
              {sum.overdueCount > 0 ? (
                <span className="font-medium text-error">
                  {t('dash.overdueShort', {
                    n: sum.overdueCount,
                    amount: moneyWhole(sum.overdueTotal),
                  })}
                </span>
              ) : (
                t('dash.nothingOverdue')
              )}
            </>
          )}
        </span>
      )}
    </span>
  );

  return (
    <Card className="flex flex-col p-4">
      {canExpand ? (
        <button
          type="button"
          className="press flex w-full items-start gap-2 text-left"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={termsId}
        >
          {head}
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-bg">
            <ChevronDown
              aria-hidden
              className={cn(
                'size-5 transition-transform duration-200 motion-reduce:transition-none',
                open && 'rotate-180',
              )}
              strokeWidth={2}
            />
          </span>
        </button>
      ) : (
        <div className="flex items-start gap-2">{head}</div>
      )}

      {/* Rozpisanie na 12./24. — zwijane (grid 0fr → 1fr daje płynną wysokość) */}
      {sum && canExpand && (
        <div
          id={termsId}
          inert={!open}
          className={cn(
            'grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none',
            open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="mt-3 flex flex-col divide-y divide-line border-t border-line">
              {sum.milestones.map((m) => {
                const salary = m.kind === 'salary';
                const Icon = salary ? Wallet : Landmark;
                return (
                  <div key={m.date} className="flex items-center gap-3 py-2.5">
                    <span
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-[10px]',
                        salary ? 'bg-info-soft text-info' : 'bg-warning-soft text-warning',
                      )}
                    >
                      <Icon aria-hidden className="size-[18px]" strokeWidth={1.8} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-px">
                      <span className="text-sm font-semibold leading-tight">
                        {t('dash.untilDate', {
                          date: format(parseISO(m.date), 'd MMMM', { locale: dateLocale }),
                        })}
                      </span>
                      {/* łamiemy tylko między członami — „za 27" i „dni" nie mogą się rozjechać */}
                      <span className="text-[12px] text-text-secondary">
                        {[
                          salary ? t('dash.forSalaries') : t('dash.forTax'),
                          tp('fin.invoiceCount', m.count).replace('{n}', String(m.count)),
                          m.days === 0
                            ? t('dash.todayShort')
                            : t('dash.inDays', { n: m.days, d: tp('dash.dayWord', m.days) }),
                        ].map((part, i) => (
                          <span key={i}>
                            {i > 0 && ' • '}
                            <span className="whitespace-nowrap">{part}</span>
                          </span>
                        ))}
                      </span>
                    </span>
                    <span className="tabular-nums shrink-0 text-sm font-semibold">
                      {moneyWhole(m.total)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Do zafakturowania — zawsze widoczne, tapnięcie otwiera Finanse */}
      <button
        type="button"
        className="press mt-3 flex w-full items-center gap-3 rounded-xl bg-bg p-3 text-left"
        onClick={() => navigate('/finanse')}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-accent">
          <ReceiptText aria-hidden className="size-[18px]" strokeWidth={1.8} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-px">
          <span className="text-sm font-semibold leading-tight">{t('fin.toInvoice')}</span>
          {suggestions && (
            <span className="tabular-nums text-[12px] text-text-secondary">
              {toInvoiceSub || t('dash.allInvoiced')}
            </span>
          )}
        </span>
        <span
          className={cn(
            'tabular-nums shrink-0 text-sm font-semibold',
            readyTotal > 0 ? 'text-accent' : 'text-text-secondary',
          )}
        >
          {suggestions ? moneyWhole(readyTotal) : '—'}
        </span>
      </button>
    </Card>
  );
}
