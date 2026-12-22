import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { endOfMonth, format, parseISO } from 'date-fns';
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { SkeletonList } from '@/components/ui/Skeleton';
import { isoDate, moneyWhole } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import { costTitle, dayMonth, shortDate } from '../helpers';
import { useCosts, useVatMonths } from '../hooks';
import { nextVatQuarter, vatQuarters } from '../moms';
import type { VatMonth, VatQuarter } from '../moms';

/** Moms do odzyskania: kwartał → miesiąc → faktura. */
export default function MomsPage() {
  const { t, tp, dateLocale } = useI18n();
  const navigate = useNavigate();
  const vat = useVatMonths();
  const today = isoDate(new Date());
  const [openQuarter, setOpenQuarter] = useState<string | null>(null);

  const rows = vat.data ?? [];
  const main = nextVatQuarter(rows, today);
  const others = vatQuarters(rows).filter((q) => q.key !== main.key);

  const months = (q: VatQuarter) => {
    const f = (iso: string) => format(parseISO(iso), 'LLLL', { locale: dateLocale });
    return t('cost.monthsRange', { from: f(q.from), to: f(q.to) });
  };
  const count = (n: number) => tp('fin.invoiceCount', n).replace('{n}', String(n));

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => navigate('/koszty')}
        className="press flex h-9 w-fit items-center gap-1.5 text-sm font-medium text-text-secondary"
      >
        <ArrowLeft className="size-4.5" />
        {t('nav.costs')}
      </button>
      <h2 className="text-lg font-semibold">{t('cost.moms')}</h2>

      {vat.isLoading ? (
        <SkeletonList rows={4} />
      ) : vat.isError ? (
        <p className="py-10 text-center text-sm text-text-secondary">{t('cost.errLoad')}</p>
      ) : (
        <>
          <Card className="divide-y divide-line overflow-hidden">
            <div className="flex flex-col gap-0.5 p-4">
              <span className="text-xs text-text-secondary">
                {t('cost.quarter', { q: main.q, year: main.year })} • {months(main)}
              </span>
              <span className="tabular-nums text-[28px] font-semibold leading-tight text-success">
                {moneyWhole(main.vat)}
              </span>
              <span className="text-[15px]">
                {t('cost.settlePrefix')}{' '}
                <b className="font-semibold">{dayMonth(main.due, dateLocale)}</b>
              </span>
              <span className="tabular-nums text-xs text-text-secondary">
                {count(main.invoices)} • {t('cost.boughtNet', { sum: moneyWhole(main.net) })}
              </span>
            </div>
            {main.months.map((m, i) => (
              <MonthRows key={m.month} month={m} startOpen={i === 0} />
            ))}
          </Card>

          {others.map((q) => {
            const open = openQuarter === q.key;
            const settled = q.due < today;
            return (
              <Card key={q.key} className="divide-y divide-line overflow-hidden">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenQuarter(open ? null : q.key)}
                  className="press flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-surface"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[15px] font-medium">
                      {t('cost.quarter', { q: q.q, year: q.year })}
                    </span>
                    <span className={settled ? 'text-xs text-success' : 'text-xs text-text-secondary'}>
                      {months(q)} •{' '}
                      {settled
                        ? t('cost.settled')
                        : t('cost.settleBy', { date: dayMonth(q.due, dateLocale) })}
                    </span>
                  </span>
                  <span className="tabular-nums shrink-0 text-[15px] font-semibold">
                    {moneyWhole(q.vat)}
                  </span>
                  {open ? (
                    <ChevronUp className="size-5 shrink-0 text-text-secondary/50" />
                  ) : (
                    <ChevronRight className="size-5 shrink-0 text-text-secondary/50" />
                  )}
                </button>
                {open && q.months.map((m) => <MonthRows key={m.month} month={m} startOpen={false} />)}
              </Card>
            );
          })}
          <p className="px-1 text-xs leading-relaxed text-text-secondary">{t('cost.momsHint')}</p>
        </>
      )}
    </div>
  );
}

function MonthRows({ month, startOpen }: { month: VatMonth; startOpen: boolean }) {
  const { t, tp, dateLocale } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(startOpen);
  const first = parseISO(month.month);
  // faktury pobieramy dopiero po rozwinięciu miesiąca
  const costs = useCosts(month.month, isoDate(endOfMonth(first)), open);
  const list = (costs.data ?? []).filter((c) => c.status === 'approved');

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((x) => !x)}
        className="press flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left active:bg-surface"
      >
        <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span className="text-[15px] font-semibold first-letter:uppercase">
            {format(first, 'LLLL', { locale: dateLocale })}
          </span>
          <span className="truncate text-xs text-text-secondary">
            • {tp('fin.invoiceCount', month.invoices).replace('{n}', String(month.invoices))}
          </span>
        </span>
        <span className="tabular-nums text-[15px] font-semibold">{moneyWhole(month.vat)}</span>
        {open ? (
          <ChevronUp className="size-5 shrink-0 text-text-secondary/60" />
        ) : (
          <ChevronDown className="size-5 shrink-0 text-text-secondary/60" />
        )}
      </button>
      {open &&
        list.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => navigate(`/koszty?m=${month.month.slice(0, 7)}&k=${c.id}`)}
            className="press flex min-h-[58px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-surface"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[15px]">{costTitle(c, t)}</span>
              <span className="tabular-nums truncate text-xs text-text-secondary">
                {t('cost.netOf', { sum: moneyWhole(c.amount_net) })} • {shortDate(c.date)}
              </span>
            </span>
            <span className="tabular-nums shrink-0 text-[15px] font-medium">
              {moneyWhole(c.vat_amount)}
            </span>
          </button>
        ))}
    </>
  );
}
