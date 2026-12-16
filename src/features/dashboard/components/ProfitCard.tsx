import { useNavigate } from 'react-router-dom';
import { Scale } from 'lucide-react';
import { format } from 'date-fns';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { moneyWhole } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import type { DashboardKpi } from '../api';
import { CountUp } from './CountUp';

/**
 * Zysk miesiąca na całą szerokość (admin / finance_view) — z rozbiciem
 * na przychód i koszty pracy, żeby od razu było widać, skąd ta liczba.
 */
export function ProfitCard({ kpi }: { kpi: DashboardKpi | undefined }) {
  const navigate = useNavigate();
  const { t, dateLocale } = useI18n();
  // Number.isFinite — stary cache (persist) może nie mieć tych pól
  const profit = Number.isFinite(kpi?.monthProfit) ? kpi!.monthProfit! : null;
  const revenue = Number.isFinite(kpi?.monthRevenue) ? kpi!.monthRevenue! : null;
  const labor = Number.isFinite(kpi?.monthLabor) ? kpi!.monthLabor! : null;
  const expenses = Number.isFinite(kpi?.monthExpenses) ? kpi!.monthExpenses! : 0;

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
            {/* paragony są dziś ukryte (0 kr) — pokazujemy je tylko, gdy coś odejmują */}
            {expenses > 0 && ` • ${t('dash.profitExpenses', { amount: moneyWhole(expenses) })}`}
          </span>
        )}
      </div>
    </Card>
  );
}
