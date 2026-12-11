import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, Coins, Nut, Trash2 } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonList } from '@/components/ui/Skeleton';
import { date as fmtDate, hours as fmtHours, moneyWhole } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/features/auth/SessionProvider';
import type { OrzeszekPayment } from '../api';
import { useDeleteOrzeszekPayment, useOrzeszekDays, useOrzeszkiMonth } from '../hooks';
import { monthStart, personNumbers, useMonthParam } from '../month';
import { draftDates, paymentRanges } from '../pay';
import { MonthNav, NutDot, PaidBar, Stat, StatusPill } from '../components/Bits';
import { PaySheet } from '../components/PaySheet';

const DAYS_PREVIEW = 6;

/** Orzeszek w miesiącu: zarobił / zapłacone / zostało, płatności, projekty, dni. */
export default function OrzeszekDetailPage() {
  const { can } = useSession();
  if (!can('orzeszki_view')) return <Navigate to="/" replace />;
  return <Detail />;
}

function Detail() {
  const { id = '' } = useParams();
  const { t, dateLocale } = useI18n();
  const [month, setMonth] = useMonthParam();
  const monthQ = useOrzeszkiMonth(monthStart(month));
  const daysQ = useOrzeszekDays(id, monthStart(month));
  const del = useDeleteOrzeszekPayment();
  const [payOpen, setPayOpen] = useState(false);
  const [toDelete, setToDelete] = useState<OrzeszekPayment | null>(null);
  const [allDays, setAllDays] = useState(false);

  const person = monthQ.data?.find((p) => p.id === id) ?? null;
  const days = useMemo(() => daysQ.data ?? [], [daysQ.data]);
  const ranges = useMemo(
    () => paymentRanges(days, person?.payments ?? []),
    [days, person?.payments],
  );

  const dayMonth = (d: string) => format(parseISO(d), 'd MMMM', { locale: dateLocale });
  const rangeText = (r: { from: string; to: string }) =>
    r.from === r.to
      ? dayMonth(r.to)
      : `${format(parseISO(r.from), 'd', { locale: dateLocale })}–${dayMonth(r.to)}`;

  const back = (
    <Link
      to={`/orzeszki?m=${month}`}
      className="press flex items-center gap-1.5 self-start text-sm text-text-secondary"
    >
      <ArrowLeft className="size-4" />
      {t('orz.back')}
    </Link>
  );

  if (monthQ.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <SkeletonList rows={3} />
      </div>
    );
  }

  if (!person) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <MonthNav month={month} onChange={setMonth} />
        <EmptyState icon={Nut} message={t('orz.notFound')} />
      </div>
    );
  }

  const { left, overpaid, leftHours, payableHours } = personNumbers(person);
  const drafts = draftDates(days);
  const shownDays = allDays ? days : days.slice(0, DAYS_PREVIEW);

  return (
    <div className="flex flex-col gap-4">
      {back}

      <Card className="flex items-center gap-3.5 p-4">
        <span className="relative flex shrink-0">
          <Avatar name={person.name} path={person.avatar_path} size="lg" />
          <NutDot size="lg" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="truncate text-[17px] font-semibold">{person.name}</span>
          <span className="flex flex-wrap gap-1.5">
            <StatusPill tone="warning">{t('orz.badge')}</StatusPill>
            <StatusPill tone="neutral">
              {t('orz.rateSince', { rate: person.rate, date: fmtDate(person.since) })}
            </StatusPill>
            {person.until && (
              <StatusPill tone="neutral">{t('orz.until', { date: fmtDate(person.until) })}</StatusPill>
            )}
          </span>
        </span>
      </Card>

      <MonthNav month={month} onChange={setMonth} />

      <Card className="flex flex-col gap-3 p-4">
        <div className="grid grid-cols-3 gap-2">
          <Stat
            label={t('orz.earned')}
            value={moneyWhole(person.cost)}
            sub={fmtHours(person.hours)}
          />
          <Stat
            label={t('orz.paid')}
            value={moneyWhole(person.paid_amount)}
            sub={fmtHours(person.paid_hours)}
            tone="info"
          />
          <Stat
            label={t('orz.left')}
            value={moneyWhole(left)}
            sub={fmtHours(leftHours)}
            tone="accent"
          />
        </div>
        <PaidBar
          hours={person.hours}
          paidHours={person.paid_hours}
          approvedHours={person.hours_approved}
          draftHours={person.hours_draft}
        />
        {overpaid > 0 && (
          <span className="text-xs font-semibold text-warning">
            {t('orz.overpaid', { amount: moneyWhole(overpaid) })}
          </span>
        )}
        {person.hours_draft > 0 && (
          <span className="text-xs text-warning">
            {t('orz.waitingApproval', {
              h: fmtHours(person.hours_draft),
              days: drafts.map(dayMonth).join(', '),
            })}
          </span>
        )}
      </Card>

      {payableHours > 0 && (
        <Button size="lg" fullWidth icon={<Coins className="size-5" />} onClick={() => setPayOpen(true)}>
          {t('orz.pay')}
        </Button>
      )}

      <section className="flex flex-col gap-2.5">
        <h2 className="text-base font-semibold">{t('orz.payments')}</h2>
        {person.payments.length === 0 ? (
          <Card className="px-4 py-3.5 text-sm text-text-secondary">{t('orz.noPayments')}</Card>
        ) : (
          person.payments.map((p) => {
            const r = ranges[p.id];
            return (
              <Card key={p.id} className="flex items-center gap-3 py-2.5 pr-1.5 pl-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-info-soft text-info">
                  <Coins className="size-5" strokeWidth={1.8} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[15px] font-medium">
                    {format(parseISO(p.paid_on), 'd MMMM yyyy', { locale: dateLocale })}
                  </span>
                  <span className="truncate text-xs text-text-secondary">
                    {r
                      ? t('orz.paymentRange', { h: fmtHours(p.hours), range: rangeText(r) })
                      : fmtHours(p.hours)}
                    {p.note ? ` • ${p.note}` : ''}
                  </span>
                </span>
                <span className="text-[15px] font-semibold tabular-nums">{moneyWhole(p.amount)}</span>
                <button
                  type="button"
                  aria-label={t('orz.deletePayment')}
                  className="press flex size-11 shrink-0 items-center justify-center rounded-lg text-text-secondary"
                  onClick={() => setToDelete(p)}
                >
                  <Trash2 className="size-4.5" />
                </button>
              </Card>
            );
          })
        )}
      </section>

      {person.projects.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-base font-semibold">{t('orz.projects')}</h2>
          <Card className="flex flex-col overflow-hidden">
            {person.projects.map((pr, i) => (
              <div
                key={pr.id}
                className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-line' : ''}`}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: pr.color ?? 'var(--color-text-secondary)' }}
                />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{pr.name}</span>
                <span className="text-[13px] text-text-secondary tabular-nums">{fmtHours(pr.hours)}</span>
                <span className="w-21 text-right text-[15px] font-semibold tabular-nums">
                  {moneyWhole(pr.cost)}
                </span>
              </div>
            ))}
          </Card>
        </section>
      )}

      <section className="flex flex-col gap-2.5">
        <h2 className="text-base font-semibold">{t('orz.days')}</h2>
        {daysQ.isLoading ? (
          <SkeletonList rows={3} />
        ) : days.length === 0 ? (
          <Card className="px-4 py-3.5 text-sm text-text-secondary">{t('orz.noDays')}</Card>
        ) : (
          <Card className="flex flex-col overflow-hidden">
            {shownDays.map((d, i) => (
              <div
                key={d.id}
                className={`flex items-center gap-2.5 px-4 py-2.5 ${i > 0 ? 'border-t border-line' : ''}`}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-px">
                  <span className="text-sm font-medium first-letter:uppercase">
                    {format(parseISO(d.date), 'EEEE, dd.MM', { locale: dateLocale })}
                  </span>
                  <span className="truncate text-xs text-text-secondary">{d.project_name}</span>
                </span>
                {d.paid ? (
                  <StatusPill tone="info">
                    <Coins className="size-3.5" />
                    {t('orz.paid')}
                  </StatusPill>
                ) : d.status === 'draft' ? (
                  <StatusPill tone="warning">{t('orz.draft')}</StatusPill>
                ) : (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-success-soft px-2.5 py-[3px] text-xs font-semibold text-success">
                    {t('orz.approved')}
                  </span>
                )}
                <span className="w-10 text-right text-sm font-semibold tabular-nums">
                  {fmtHours(d.hours)}
                </span>
              </div>
            ))}
            {days.length > DAYS_PREVIEW && !allDays && (
              <button
                type="button"
                className="press flex h-11 items-center justify-center border-t border-line text-sm font-medium text-accent"
                onClick={() => setAllDays(true)}
              >
                {t('orz.showAllDays', { n: days.length })}
              </button>
            )}
          </Card>
        )}
      </section>

      {payOpen && (
        <PaySheet open person={person} month={monthStart(month)} onClose={() => setPayOpen(false)} />
      )}

      <ConfirmDialog
        open={!!toDelete}
        title={t('orz.deletePaymentTitle')}
        description={
          toDelete
            ? t('orz.deletePaymentDesc', {
                h: fmtHours(toDelete.hours),
                amount: moneyWhole(toDelete.amount),
                date: fmtDate(toDelete.paid_on),
              })
            : undefined
        }
        confirmLabel={t('orz.deletePayment')}
        destructive
        loading={del.isPending}
        onConfirm={() => {
          if (toDelete) del.mutate(toDelete.id, { onSuccess: () => setToDelete(null) });
        }}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
