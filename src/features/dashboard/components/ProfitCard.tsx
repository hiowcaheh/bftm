import { useNavigate } from 'react-router-dom';
import { ChevronRight, Scale } from 'lucide-react';
import { format } from 'date-fns';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { isoDate, moneyWhole } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/features/auth/SessionProvider';
import { dayMonth } from '@/features/costs/helpers';
import { useVatMonths } from '@/features/costs/hooks';
import { nextVatQuarter } from '@/features/costs/moms';
import type { DashboardKpi } from '../api';
import { CountUp } from './CountUp';

/**
 * Zysk miesiąca na całą szerokość (admin / finance_view) — z rozbiciem
 * na przychód i koszty pracy, żeby od razu było widać, skąd ta liczba.
 */
export function ProfitCard({ kpi }: { kpi: DashboardKpi | undefined }) {
  const navigate = useNavigate();
  const { can } = useSession();
  const { t, dateLocale } = useI18n();
  // Number.isFinite — stary cache (persist) może nie mieć tych pól
  const profit = Number.isFinite(kpi?.monthProfit) ? kpi!.monthProfit! : null;
  const revenue = Number.isFinite(kpi?.monthRevenue) ? kpi!.monthRevenue! : null;
  const labor = Number.isFinite(kpi?.monthLabor) ? kpi!.monthLabor! : null;
  const expenses = Number.isFinite(kpi?.monthExpenses) ? kpi!.monthExpenses! : 0;
  const vat = useVatMonths();
  const quarter = nextVatQuarter(vat.data ?? [], isoDate(new Date()));

  return (
    <Card
      interactive
      className="relative overflow-hidden p-4"
      onClick={() => navigate('/finanse')}
    >
      <Scale
        aria-hidden
        className="pointer-events-none absolute -right-3 top-1/2 size-26 -translate-y-1/2 text-accent/10"
        strokeWidth={1.5}
      />
      <div className="relative flex flex-col gap-1">
        <span className="text-xs text-text-secondary">
          {t('dash.profitOf', { month: format(new Date(), 'LLLL', { locale: dateLocale }) })}
        </span>
        <span
          className={cn(
            'tabular-nums text-[28px] font-semibold leading-tight',
            profit !== null && (profit >= 0 ? 'text-success' : 'text-accent'),
          )}
        >
          {profit !== null ? (
            <CountUp value={profit} format={(n) => `${n > 0 ? '+' : ''}${moneyWhole(n)}`} />
          ) : (
            '—'
          )}
        </span>
        {revenue !== null && labor !== null && (
          <span className="tabular-nums text-xs text-text-secondary">
            {t('dash.profitParts', { revenue: moneyWhole(revenue), labor: moneyWhole(labor) })}
            {/* zakupy (bez moms) pokazujemy tylko, gdy coś odejmują */}
            {expenses !== 0 && (
              <b className="block font-semibold text-text">
                {t('dash.profitExpenses', { amount: moneyWhole(expenses) })}
              </b>
            )}
          </span>
        )}
      </div>
      {can('costs_manage') && vat.data && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate('/koszty/moms');
          }}
          className="press relative -mx-4 mt-3 -mb-4 flex w-[calc(100%+2rem)] items-center gap-3 px-4 pb-3.5 text-left"
        >
          <span className="absolute inset-x-4 top-0 h-px bg-line" />
          <span className="flex min-w-0 flex-1 flex-col pt-3">
            <span className="text-[15px] font-medium">{t('cost.moms')}</span>
            <span className="text-xs text-text-secondary">
              {t('cost.settleBy', { date: dayMonth(quarter.due, dateLocale) })}
            </span>
          </span>
          <span className="tabular-nums shrink-0 pt-3 text-[15px] font-semibold">
            {moneyWhole(quarter.vat)}
          </span>
          <ChevronRight className="mt-3 size-5 shrink-0 text-text-secondary/50" />
        </button>
      )}
    </Card>
  );
}
