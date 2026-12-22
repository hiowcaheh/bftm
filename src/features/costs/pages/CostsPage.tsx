import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { endOfMonth, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, ShoppingCart, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonList } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { isoDate, moneyWhole, monthYear } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import { AddCostSheet } from '../components/AddCostSheet';
import { CostSheet } from '../components/CostSheet';
import { costAmount, costTitle, dayMonth, shortDate, sumNet } from '../helpers';
import { useCosts, usePendingCosts, useVatMonths } from '../hooks';
import { nextVatQuarter } from '../moms';
import type { CostWithProject } from '../types';

const monthStart = (m: string) => `${m}-01`;
const shiftMonth = (m: string, delta: number) => {
  const d = parseISO(monthStart(m));
  return format(new Date(d.getFullYear(), d.getMonth() + delta, 1), 'yyyy-MM');
};

/** Koszty: propozycje z faktur, zatwierdzone zakupy miesiąca i moms do odzyskania. */
export default function CostsPage() {
  const { t, tp, dateLocale } = useI18n();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const rawMonth = params.get('m');
  const month =
    rawMonth && /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : format(new Date(), 'yyyy-MM');
  // ?k=<id>: otwarty koszt, tak samo z powiadomienia i z listy
  const openId = params.get('k');

  const from = monthStart(month);
  const to = isoDate(endOfMonth(parseISO(from)));
  const pending = usePendingCosts();
  const list = useCosts(from, to);
  const vat = useVatMonths();
  const [addOpen, setAddOpen] = useState(false);
  const [showRejected, setShowRejected] = useState(false);

  const go = (next: { m?: string; k?: string | null }) => {
    const p: Record<string, string> = { m: next.m ?? month };
    if (next.k) p.k = next.k;
    setParams(p, { replace: true });
  };

  const waiting = pending.data ?? [];
  const approved = (list.data ?? []).filter((c) => c.status === 'approved');
  const rejected = (list.data ?? []).filter((c) => c.status === 'rejected');
  const bought = sumNet(approved);
  const boughtVat = approved.reduce((s, c) => s + Number(c.vat_amount), 0);
  const waitingSum = sumNet(waiting);
  const quarter = nextVatQuarter(vat.data ?? [], isoDate(new Date()));
  const loading = pending.isLoading || list.isLoading;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <RoundButton label={t('exp.prevMonth')} onClick={() => go({ m: shiftMonth(month, -1) })}>
          <ChevronLeft className="size-5" />
        </RoundButton>
        <span className="text-[15px] font-semibold first-letter:uppercase">
          {monthYear(parseISO(from))}
        </span>
        <RoundButton label={t('exp.nextMonth')} onClick={() => go({ m: shiftMonth(month, 1) })}>
          <ChevronRight className="size-5" />
        </RoundButton>
      </div>

      <section className="grid grid-cols-2 gap-3">
        <Card className="flex flex-col gap-0.5 p-4">
          <span className="text-xs text-text-secondary">{t('cost.tileBought')}</span>
          <span className="tabular-nums text-xl font-semibold">{moneyWhole(bought)}</span>
          <span className="tabular-nums text-xs text-text-secondary">
            {t('cost.plusMoms', { sum: moneyWhole(boughtVat) })}
          </span>
        </Card>
        <Card className="flex flex-col gap-0.5 p-4">
          <span className="text-xs text-text-secondary">{t('cost.waiting')}</span>
          <span
            className={cn(
              'tabular-nums text-xl font-semibold',
              waiting.length > 0 && 'text-warning',
            )}
          >
            {moneyWhole(waitingSum)}
          </span>
          <span className="text-xs text-text-secondary">
            {tp('fin.invoiceCount', waiting.length).replace('{n}', String(waiting.length))}
          </span>
        </Card>
      </section>

      <Card
        interactive
        role="button"
        className="flex items-center gap-3 px-4 py-3"
        onClick={() => navigate('/koszty/moms')}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-success-soft">
          <Undo2 className="size-5 text-success" strokeWidth={1.8} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[15px] font-medium">{t('cost.moms')}</span>
          <span className="text-xs text-text-secondary">
            {t('cost.settleBy', { date: dayMonth(quarter.due, dateLocale) })}
          </span>
        </span>
        <span className="tabular-nums shrink-0 text-[15px] font-semibold">
          {vat.data ? moneyWhole(quarter.vat) : '—'}
        </span>
        <ChevronRight className="size-5 shrink-0 text-text-secondary/50" />
      </Card>

      <div className="mt-1 flex items-center justify-between">
        <h2 className="text-base font-semibold">{t('cost.listTitle')}</h2>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="press flex h-11 items-center gap-1.5 rounded-lg px-3 text-[15px] font-semibold text-accent"
        >
          <Plus className="size-5" />
          {t('cost.addShort')}
        </button>
      </div>

      {loading ? (
        <SkeletonList rows={4} />
      ) : list.isError || pending.isError ? (
        <p className="py-10 text-center text-sm text-text-secondary">{t('cost.errLoad')}</p>
      ) : waiting.length + approved.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          message={t('cost.empty')}
          action={
            <Button icon={<Plus className="size-5" />} onClick={() => setAddOpen(true)}>
              {t('cost.addTitle')}
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-(--radius-card) bg-white shadow-(--shadow-card)">
          {waiting.length > 0 && (
            <GroupHeader tone="warning" title={t('cost.waiting')} sum={waitingSum} />
          )}
          {waiting.map((c) => (
            <CostRow key={c.id} cost={c} onOpen={() => go({ k: c.id })} />
          ))}
          {approved.length > 0 && (
            <GroupHeader tone="success" title={t('cost.groupApproved')} sum={bought} />
          )}
          {approved.map((c) => (
            <CostRow key={c.id} cost={c} onOpen={() => go({ k: c.id })} />
          ))}
        </div>
      )}

      {rejected.length > 0 && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={showRejected}
            onClick={() => setShowRejected((x) => !x)}
            className="press self-center px-4 py-3 text-xs text-text-secondary underline underline-offset-4"
          >
            {t(showRejected ? 'cost.rejectedHide' : 'cost.rejectedShow', { n: rejected.length })}
          </button>
          {showRejected && (
            <div className="divide-y divide-line overflow-hidden rounded-(--radius-card) bg-white opacity-80 shadow-(--shadow-card)">
              {rejected.map((c) => (
                <CostRow key={c.id} cost={c} onOpen={() => go({ k: c.id })} />
              ))}
            </div>
          )}
        </div>
      )}

      <AddCostSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(id) => {
          setAddOpen(false);
          go({ k: id });
        }}
        onManual={() => {
          setAddOpen(false);
          go({ k: 'new' });
        }}
      />
      <CostSheet
        costId={openId}
        queue={waiting.map((c) => c.id)}
        onClose={() => go({ k: null })}
        onNext={(id) => go({ k: id })}
      />
    </div>
  );
}

function RoundButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="press flex size-11 items-center justify-center rounded-full bg-white shadow-(--shadow-card)"
    >
      {children}
    </button>
  );
}

function GroupHeader({ tone, title, sum }: { tone: 'warning' | 'success'; title: string; sum: number }) {
  return (
    <div
      className={cn(
        'flex items-center justify-between px-4 py-2 text-xs font-semibold',
        tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success',
      )}
    >
      <h3 className="uppercase">{title}</h3>
      <span className="tabular-nums">{moneyWhole(sum)}</span>
    </div>
  );
}

function CostRow({ cost: c, onOpen }: { cost: CostWithProject; onOpen: () => void }) {
  const { t } = useI18n();
  const waiting = c.status === 'pending';
  const tail = waiting ? t(`cost.src_${c.source}`) : shortDate(c.date);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="press flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-surface"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-medium">{costTitle(c, t)}</span>
        {waiting && !c.project ? (
          <span className="truncate text-xs font-semibold text-warning">{t('cost.pickProject')}</span>
        ) : (
          <span className="truncate text-xs text-text-secondary">
            {[c.project?.name ?? t('cost.noProject'), tail].join(' • ')}
          </span>
        )}
      </span>
      <span className="tabular-nums shrink-0 text-[15px] font-semibold">
        {c.unread ? '?' : costAmount(c)}
      </span>
      <ChevronRight className="size-5 shrink-0 text-text-secondary/50" />
    </button>
  );
}
