import { useState } from 'react';
import { ChevronRight, Plus, ShoppingCart } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { moneyWhole } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import { EXPENSE_CATEGORY_ORDER } from '@/features/expenses/types';
import { costAmount, costTitle, itemsLine, shortDate, sumNet } from '../helpers';
import { useProjectCosts } from '../hooks';
import { COST_CATEGORY_COLORS } from '../types';
import { AddCostSheet } from './AddCostSheet';
import { CostSheet } from './CostSheet';

const SHOWN = 5;

/** Koszty projektu od początku: suma bez moms, podział na rodzaje i lista zakupów. */
export function ProjectCostsSection({ projectId }: { projectId: string }) {
  const { t, tp } = useI18n();
  const costs = useProjectCosts(projectId);
  const [addOpen, setAddOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  const list = costs.data ?? [];
  const approved = list.filter((c) => c.status === 'approved');
  const waiting = list.filter((c) => c.status === 'pending');
  const total = sumNet(approved);
  const parts = EXPENSE_CATEGORY_ORDER.map((category) => ({
    category,
    sum: sumNet(approved.filter((c) => c.category === category)),
  })).filter((p) => p.sum !== 0);
  // korekty są na minusie: pasek rysujemy tylko z dodatnich części
  const barTotal = parts.reduce((s, p) => s + Math.max(p.sum, 0), 0);
  const shown = all ? approved : approved.slice(0, SHOWN);

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingCart className="size-5 text-accent" strokeWidth={1.8} />
          <h2 className="text-base font-semibold">{t('nav.costs')}</h2>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="press -my-2 -mr-2 flex h-11 items-center gap-1.5 rounded-lg px-2 text-[15px] font-semibold text-accent"
        >
          <Plus className="size-5" />
          {t('common.add')}
        </button>
      </div>

      {approved.length === 0 ? (
        <p className="text-sm text-text-secondary">
          {costs.isError ? t('cost.errLoad') : costs.isLoading ? '…' : t('cost.projectEmpty')}
        </p>
      ) : (
        <>
          <div className="flex flex-col">
            <span className="tabular-nums text-2xl font-semibold leading-tight">
              {moneyWhole(total)}
            </span>
            <span className="text-xs text-text-secondary">
              {tp('cost.projectSub', approved.length).replace('{n}', String(approved.length))}
            </span>
          </div>
          {barTotal > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="mb-1 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                {parts
                  .filter((p) => p.sum > 0)
                  .map((p) => (
                    <span
                      key={p.category}
                      style={{
                        width: `${(p.sum / barTotal) * 100}%`,
                        background: COST_CATEGORY_COLORS[p.category],
                      }}
                    />
                  ))}
              </span>
              {parts.map((p) => (
                <div key={p.category} className="flex items-center gap-2 text-[15px]">
                  <span
                    aria-hidden
                    className="size-2.5 rounded-[3px]"
                    style={{ background: COST_CATEGORY_COLORS[p.category] }}
                  />
                  <span className="flex-1 text-text-secondary">{t(`ecat.${p.category}`)}</span>
                  <span className="tabular-nums">{moneyWhole(p.sum)}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {waiting.length > 0 && (
        <button
          type="button"
          onClick={() => setOpenId(waiting[0]!.id)}
          className="press flex items-center gap-3 rounded-xl bg-warning-soft px-3 py-2.5 text-left"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-medium">
              {tp('cost.projectWaiting', waiting.length).replace('{n}', String(waiting.length))}
            </span>
            <span className="tabular-nums truncate text-xs text-warning">
              {costTitle(waiting[0]!, t)} • {costAmount(waiting[0]!)}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-warning" />
        </button>
      )}

      {shown.length > 0 && (
        <div className="-mx-4 divide-y divide-line">
          {shown.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpenId(c.id)}
              className="press flex min-h-[58px] w-full items-center gap-3 px-4 py-2 text-left active:bg-surface"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px]">{costTitle(c, t)}</span>
                {/* długa lista pozycji nie może wypchnąć daty */}
                <span className="flex text-xs text-text-secondary">
                  {c.supplier && c.description && (
                    <span className="truncate">{itemsLine(c.description)}</span>
                  )}
                  <span className="shrink-0 whitespace-pre">
                    {(c.supplier && c.description ? ' • ' : '') +
                      [shortDate(c.date), c.source === 'photo' ? t('cost.src_photo') : null]
                        .filter(Boolean)
                        .join(' • ')}
                  </span>
                </span>
              </span>
              <span className="tabular-nums shrink-0 text-[15px] font-semibold">{costAmount(c)}</span>
            </button>
          ))}
        </div>
      )}
      {approved.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll((x) => !x)}
          className="press self-center px-4 py-2 text-sm font-medium text-text-secondary"
        >
          {all ? t('cost.showLess') : t('cost.showAll', { n: approved.length })}
        </button>
      )}

      <AddCostSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        projectId={projectId}
        onCreated={(id) => {
          setAddOpen(false);
          setOpenId(id);
        }}
        onManual={() => {
          setAddOpen(false);
          setOpenId('new');
        }}
      />
      <CostSheet costId={openId} projectId={projectId} onClose={() => setOpenId(null)} />
    </Card>
  );
}
