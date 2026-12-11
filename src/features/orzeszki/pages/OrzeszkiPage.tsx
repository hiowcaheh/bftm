import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { Coins, Nut, Wallet } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonList } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { hours as fmtHours, moneyWhole } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/features/auth/SessionProvider';
import type { OrzeszekMonth } from '../api';
import { monthStart, personNumbers, useMonthParam } from '../month';
import { useOrzeszkiMonth, useOrzeszkiOutstanding } from '../hooks';
import {
  BarLegend,
  MonthNav,
  NutDot,
  PaidBar,
  Stat,
  StatusPill,
} from '../components/Bits';
import { PaySheet } from '../components/PaySheet';

/** Zakładka Orzeszki (tylko admin): miesiąc, podsumowanie, „do zapłaty łącznie” i karty osób. */
export default function OrzeszkiPage() {
  const { can } = useSession();
  if (!can('orzeszki_view')) return <Navigate to="/" replace />;
  return <Orzeszki />;
}

function Orzeszki() {
  const { t, dateLocale } = useI18n();
  const navigate = useNavigate();
  const [month, setMonth] = useMonthParam();
  const query = useOrzeszkiMonth(monthStart(month));
  const outstanding = useOrzeszkiOutstanding();
  const [payFor, setPayFor] = useState<OrzeszekMonth | null>(null);

  const people = useMemo(() => query.data ?? [], [query.data]);
  const totals = useMemo(() => {
    const sum = (f: (p: OrzeszekMonth) => number) => people.reduce((a, p) => a + f(p), 0);
    return {
      hours: sum((p) => p.hours),
      approved: sum((p) => p.hours_approved),
      draft: sum((p) => p.hours_draft),
      paidHours: sum((p) => Math.min(p.paid_hours, p.hours_approved)),
      cost: sum((p) => p.cost),
      paid: sum((p) => p.paid_amount),
      left: sum((p) => personNumbers(p).left),
    };
  }, [people]);

  const monthName = (iso: string) => format(parseISO(iso), 'LLLL', { locale: dateLocale });
  const out = outstanding.data;

  return (
    <div className="flex flex-col gap-4">
      <MonthNav month={month} onChange={setMonth} />

      {query.isLoading ? (
        <SkeletonList rows={3} />
      ) : people.length === 0 ? (
        <EmptyState icon={Nut} message={t('orz.empty')} />
      ) : (
        <Card className="flex flex-col gap-3.5 p-4">
          <div className="grid grid-cols-2 items-end gap-x-3 gap-y-3.5">
            <Stat big label={t('orz.hours')} value={fmtHours(totals.hours)} />
            <Stat big label={t('orz.cost')} value={moneyWhole(totals.cost)} />
            <Stat big label={t('orz.paid')} value={moneyWhole(totals.paid)} tone="info" />
            <Stat big label={t('orz.left')} value={moneyWhole(totals.left)} tone="accent" />
          </div>
          <PaidBar
            hours={totals.hours}
            paidHours={totals.paidHours}
            approvedHours={totals.approved}
            draftHours={totals.draft}
          />
          <BarLegend />
        </Card>
      )}

      {out && (
        <Card className="flex items-center gap-3 px-4 py-3.5">
          <span
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl',
              out.total > 0 ? 'bg-accent-soft text-accent' : 'bg-info-soft text-info',
            )}
          >
            <Wallet className="size-5" strokeWidth={1.8} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-semibold">{t('orz.outstandingTitle')}</span>
            <span className="text-xs text-text-secondary">
              {out.months.length === 0
                ? t('orz.outstandingNone')
                : out.months.map((m) => `${monthName(m.month)} ${moneyWhole(m.amount)}`).join(' • ')}
            </span>
          </span>
          <span className="text-[17px] font-bold tabular-nums">{moneyWhole(out.total)}</span>
        </Card>
      )}

      {people.map((p) => (
        <PersonCard
          key={p.id}
          person={p}
          onPay={() => setPayFor(p)}
          onDetails={() => navigate(`/orzeszki/${p.id}?m=${month}`)}
        />
      ))}

      {payFor && (
        <PaySheet
          open
          person={payFor}
          month={monthStart(month)}
          onClose={() => setPayFor(null)}
        />
      )}
    </div>
  );
}

function PersonCard({
  person: p,
  onPay,
  onDetails,
}: {
  person: OrzeszekMonth;
  onPay: () => void;
  onDetails: () => void;
}) {
  const { t } = useI18n();
  const { left, overpaid, leftHours, payableHours } = personNumbers(p);
  const fullyPaid = p.hours > 0 && leftHours === 0 && left === 0;

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <span className="relative flex shrink-0">
          <Avatar name={p.name} path={p.avatar_path} />
          <NutDot />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-semibold">{p.name}</span>
          <span className="text-xs text-text-secondary">
            {t('orz.rateSub', { rate: p.rate, h: fmtHours(p.hours) })}
          </span>
        </span>
        <StatusPill
          tone={overpaid > 0 ? 'warning' : fullyPaid ? 'info' : p.hours === 0 ? 'neutral' : 'accent'}
        >
          {overpaid > 0 ? (
            t('orz.overpaid', { amount: moneyWhole(overpaid) })
          ) : fullyPaid ? (
            <>
              <Coins className="size-3.5" />
              {t('orz.paid')}
            </>
          ) : p.hours === 0 ? (
            t('orz.noHours')
          ) : leftHours > 0 ? (
            t('orz.leftHours', { h: fmtHours(leftHours) })
          ) : (
            // płatność kwotą mogła pokryć wszystkie godziny, a zostało parę koron
            t('orz.leftHours', { h: moneyWhole(left) })
          )}
        </StatusPill>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label={t('orz.earned')} value={moneyWhole(p.cost)} />
        <Stat label={t('orz.paid')} value={moneyWhole(p.paid_amount)} tone="info" />
        <Stat label={t('orz.left')} value={moneyWhole(left)} tone="accent" />
      </div>

      <PaidBar
        hours={p.hours}
        paidHours={p.paid_hours}
        approvedHours={p.hours_approved}
        draftHours={p.hours_draft}
      />

      {p.projects.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {p.projects.map((pr) => (
            <div key={pr.id} className="flex items-center gap-2 text-[13px]">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: pr.color ?? 'var(--color-text-secondary)' }}
              />
              <span className="min-w-0 flex-1 truncate">{pr.name}</span>
              <span className="text-text-secondary tabular-nums">{fmtHours(pr.hours)}</span>
              <span className="w-20 text-right font-semibold tabular-nums">{moneyWhole(pr.cost)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        {payableHours > 0 && (
          <Button className="flex-1" icon={<Coins className="size-4.5" />} onClick={onPay}>
            {t('orz.pay')}
          </Button>
        )}
        <Button variant="secondary" className="flex-1" onClick={onDetails}>
          {t('orz.details')}
        </Button>
      </div>
    </Card>
  );
}
