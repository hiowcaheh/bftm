import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarDays, Nut } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { RangeCalendar } from '@/components/ui/RangeCalendar';
import { Switch } from '@/components/ui/Switch';
import { cn } from '@/lib/cn';
import { date as fmtDate } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import { useOrzeszki, useSetOrzeszek } from '../hooks';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');
const TODAY = () => iso(new Date());

/**
 * Karta „Orzeszek” na górze profilu pracownika (tylko admin).
 * Włączenie: stawka netto + „od kiedy” (trafia do historii stawek).
 * Wyłączenie: potwierdzenie, okres zamknięty dzisiejszą datą.
 */
export function OrzeszekFlagCard({
  profileId,
  name,
  currentWage,
}: {
  profileId: string;
  name: string;
  currentWage: number | null;
}) {
  const { t } = useI18n();
  const periods = useOrzeszki(true);
  const setFlag = useSetOrzeszek(profileId);
  const today = TODAY();
  const current = (periods.data ?? []).find(
    (p) => p.profile_id === profileId && (p.until === null || p.until >= today),
  );
  const isOn = !!current;

  const [formOpen, setFormOpen] = useState(false);
  const [rate, setRate] = useState('');
  const [since, setSince] = useState(today);
  const [calOpen, setCalOpen] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  const rateNum = Number(rate.replace(',', '.'));
  const rateOk = rate.trim() !== '' && Number.isFinite(rateNum) && rateNum > 0;

  const onToggle = (v: boolean) => {
    if (v && !isOn) {
      setRate(currentWage ? String(currentWage).replace('.', ',') : '');
      setSince(today);
      setFormOpen(true);
    } else if (!v && formOpen && !isOn) {
      setFormOpen(false);
    } else if (!v && isOn) {
      setConfirmOff(true);
    }
  };

  const save = () => {
    if (!rateOk) return;
    setFlag.mutate({ on: true, rate: rateNum, since }, { onSuccess: () => setFormOpen(false) });
  };

  const tile = (label: string, value: string) => (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-text-secondary">{label}</span>
      <span className="flex h-12 items-center rounded-(--radius-input) bg-surface px-3 text-base font-semibold tabular-nums">
        {value}
      </span>
    </div>
  );

  if (periods.isLoading) return null;

  return (
    <Card className="flex flex-col gap-3.5 p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
          <Nut className="size-5.5" strokeWidth={1.8} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-semibold">{t('orz.badge')}</span>
          <span className="text-xs text-text-secondary">{t('orz.flagHint')}</span>
        </span>
        <Switch
          checked={isOn || formOpen}
          disabled={setFlag.isPending}
          onChange={onToggle}
          label={t('orz.badge')}
          hideLabel
        />
      </div>

      {isOn && current && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            {tile(t('orz.rate'), currentWage ? `${currentWage} kr/h` : '–')}
            {tile(t('orz.since'), fmtDate(current.since))}
          </div>
          <p className="text-xs leading-[1.45] text-text-secondary">
            {t('orz.flagDesc')} {t('orz.flagRateHint')}
          </p>
        </>
      )}

      {!isOn && formOpen && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="orz-rate" className="text-[13px] font-semibold text-text-secondary">
                {t('orz.rate')}
              </label>
              <div className="flex h-12 items-center gap-1.5 rounded-(--radius-input) bg-surface px-3">
                <input
                  id="orz-rate"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none"
                />
                <span className="text-sm text-text-secondary">kr/h</span>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-text-secondary">{t('orz.since')}</span>
              <button
                type="button"
                aria-expanded={calOpen}
                onClick={() => setCalOpen((o) => !o)}
                className={cn(
                  'press flex h-12 items-center justify-between gap-1.5 rounded-(--radius-input) bg-surface px-3',
                  calOpen && 'ring-2 ring-accent',
                )}
              >
                <span className="text-base font-semibold">{fmtDate(since)}</span>
                <CalendarDays className="size-4.5 text-text-secondary" strokeWidth={1.8} />
              </button>
            </div>
          </div>
          {calOpen && (
            <RangeCalendar
              single
              from={parseISO(since)}
              to={parseISO(since)}
              onChange={(day) => {
                if (day) setSince(iso(day));
                setCalOpen(false);
              }}
            />
          )}
          <p className="text-xs leading-[1.45] text-text-secondary">{t('orz.flagDesc')}</p>
          <Button fullWidth loading={setFlag.isPending} disabled={!rateOk} onClick={save}>
            {t('orz.flagSave')}
          </Button>
        </>
      )}

      <ConfirmDialog
        open={confirmOff}
        title={t('orz.flagOffTitle')}
        description={t('orz.flagOffDesc', { name: name.split(' ')[0] ?? name })}
        confirmLabel={t('orz.flagOff')}
        destructive
        loading={setFlag.isPending}
        onConfirm={() => setFlag.mutate({ on: false }, { onSuccess: () => setConfirmOff(false) })}
        onCancel={() => setConfirmOff(false)}
      />
    </Card>
  );
}
