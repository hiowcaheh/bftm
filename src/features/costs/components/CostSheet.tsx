import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarDays, ChevronDown, CircleCheck, Paperclip, Undo2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { inputClasses } from '@/components/ui/Input';
import { RangeCalendar } from '@/components/ui/RangeCalendar';
import { Sheet } from '@/components/ui/Sheet';
import { SkeletonList } from '@/components/ui/Skeleton';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { date as fmtDate, isoDate, moneyWhole } from '@/lib/format';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/features/auth/SessionProvider';
import { ProjectPicker, type PickerProject } from '@/features/projects/components/ProjectPicker';
import { useProjects } from '@/features/projects/hooks';
import { EXPENSE_CATEGORY_ORDER } from '@/features/expenses/types';
import type { ExpenseCategory } from '@/types/database';
import { FileTooLargeError, uploadCostFile } from '../api';
import {
  amountText,
  costItems,
  costTitle,
  dayMonth,
  moneyAuto,
  parseAmount,
  shortDate,
  vatRate,
  whenLabel,
} from '../helpers';
import { useCost, useCostTwin, useDeleteCost, useSaveCost, useSetCostStatus } from '../hooks';
import { quarterOf, vatDue } from '../moms';
import type { CheckField, CostInsert, CostWithProject } from '../types';
import { CostFile } from './CostFile';
import { ItemsField } from './ItemsField';

/** Pozycja „Firma ogólnie, bez projektu” na liście projektów. */
const NO_PROJECT = 'none';

interface CostSheetProps {
  /** id kosztu, `new` = pusty formularz, null = zamknięte */
  costId: string | null;
  projectId?: string | null;
  /** czekające koszty, po kolei („1 z 3”); tylko na ekranie Koszty */
  queue?: string[];
  onClose: () => void;
  /** koszt rozstrzygnięty: następny z kolejki albo null */
  onNext?: (id: string | null) => void;
}

/** Formularz kosztu: propozycja z faktury, zatwierdzony koszt do poprawki albo wpis ręczny. */
export function CostSheet({ costId, projectId, queue = [], onClose, onNext }: CostSheetProps) {
  const { t } = useI18n();
  const isNew = costId === 'new';
  const cost = useCost(isNew ? null : costId);
  const c = cost.data ?? null;

  const pos = costId ? queue.indexOf(costId) : -1;
  const arrived = c ? t(`cost.arr_${c.source}`, { when: whenLabel(c.received_at ?? c.created_at, t) }) : null;
  const subtitle =
    c?.status === 'pending'
      ? [pos >= 0 && queue.length > 1 ? t('cost.nOfM', { n: pos + 1, m: queue.length }) : null, arrived]
          .filter(Boolean)
          .join(' • ')
      : undefined;

  const done = () => {
    const rest = queue.filter((id) => id !== costId);
    // następny po tym samym miejscu na liście, a po ostatnim znów pierwszy
    const next = pos >= 0 ? (rest[pos] ?? rest[0] ?? null) : null;
    if (onNext) onNext(next);
    else onClose();
  };

  return (
    <Sheet
      open={!!costId}
      onClose={onClose}
      height="tall"
      tone="bg"
      title={isNew || c?.status === 'pending' ? t('cost.newTitle') : t('cost.oneTitle')}
      subtitle={subtitle}
    >
      {isNew || c ? (
        // nowy klucz = świeże pola, gdy ktoś inny w tym czasie zmienił ten koszt
        <CostForm
          key={c ? `${c.id}:${c.status}:${c.updated_at ?? ''}` : 'new'}
          cost={c}
          presetProjectId={projectId ?? null}
          onClose={onClose}
          onDone={done}
        />
      ) : cost.isLoading ? (
        <SkeletonList rows={5} />
      ) : (
        <p className="py-16 text-center text-sm text-text-secondary">
          {cost.isError ? t('cost.errLoad') : t('cost.gone')}
        </p>
      )}
    </Sheet>
  );
}

interface CostFormProps {
  cost: CostWithProject | null;
  presetProjectId: string | null;
  onClose: () => void;
  onDone: () => void;
}

function CostForm({ cost, presetProjectId, onClose, onDone }: CostFormProps) {
  const { t, dateLocale } = useI18n();
  const { user } = useSession();
  const projects = useProjects();
  const save = useSaveCost();
  const setStatus = useSetCostStatus();
  const remove = useDeleteCost();

  const status = cost?.status ?? 'new';
  const approved = status === 'approved';
  const editable = status !== 'rejected';

  const [project, setProject] = useState(
    cost ? (cost.project_id ?? (status === 'pending' ? '' : NO_PROJECT)) : (presetProjectId ?? ''),
  );
  const [supplier, setSupplier] = useState(cost?.supplier ?? '');
  const [description, setDescription] = useState(cost?.description ?? '');
  const [number, setNumber] = useState(cost?.invoice_number ?? '');
  const [category, setCategory] = useState<ExpenseCategory>(cost?.category ?? 'materials');
  const [date, setDate] = useState(cost?.date ?? isoDate(new Date()));
  const [due, setDue] = useState(cost?.due_date ?? '');
  // nieodczytana faktura: puste pola zamiast zer, które wyglądają jak prawdziwa kwota
  const [net, setNet] = useState(cost && !cost.unread ? amountText(cost.amount_net) : '');
  const [vat, setVat] = useState(cost && !cost.unread ? amountText(cost.vat_amount) : '');
  const [file, setFile] = useState<File | null>(null);
  const [calendar, setCalendar] = useState<'date' | 'due' | null>(null);
  const [touched, setTouched] = useState<Partial<Record<CheckField, true>>>({});
  const [allFields, setAllFields] = useState(!approved);
  const [confirm, setConfirm] = useState<'reject' | 'delete' | null>(null);
  const [uploading, setUploading] = useState(false);

  // następny koszt z kolejki otwiera się w tym samym oknie: pokaż go od góry
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rootRef.current?.parentElement?.scrollTo({ top: 0 });
  }, []);

  const twin = useCostTwin(
    approved || !editable ? '' : number.trim(),
    date,
    cost?.id ?? null,
  );

  const projectOptions = useMemo<PickerProject[]>(() => {
    const list = [...(projects.data ?? [])].sort(
      (a, b) => Number(b.status === 'active') - Number(a.status === 'active'),
    );
    return [
      { id: NO_PROJECT, name: t('cost.noProject'), number: null, color: null, clientName: null },
      ...list.map((p) => ({
        id: p.id,
        name: p.name,
        number: p.number,
        color: p.color,
        clientName: p.client?.name ?? null,
      })),
    ];
  }, [projects.data, t]);

  const touch = (f: CheckField) => setTouched((x) => ({ ...x, [f]: true }));
  const check = (f: CheckField) =>
    status === 'pending' && !touched[f] && !!cost?.needs_check.includes(f);
  const label = (f: CheckField, text: string) => (check(f) ? t('cost.checkLabel', { field: text }) : text);
  const projectMissing = status === 'pending' && !project;
  const anyCheck = (cost?.needs_check ?? []).some((f) => check(f as CheckField)) || projectMissing;

  const netN = parseAmount(net);
  const vatN = parseAmount(vat);
  const amountsChanged = !cost || cost.unread || netN !== cost.amount_net || vatN !== cost.vat_amount;
  // öresavrundning: nietknięta suma z faktury zostaje co do öre
  const total = amountsChanged ? round((netN ?? 0) + (vatN ?? 0)) : cost.amount_gross;
  const foreign = !!cost && cost.currency !== 'SEK' && !amountsChanged ? cost.currency : null;
  const rate = vatRate(netN ?? 0, vatN ?? 0);
  const quarter = quarterOf(date);
  const settle = vatDue(quarter.year, quarter.q);

  const payload = (): CostInsert => ({
    project_id: project && project !== NO_PROJECT ? project : null,
    supplier: supplier.trim() || null,
    description: costItems(description).join('\n'),
    invoice_number: number.trim() || null,
    category,
    date,
    due_date: due || null,
    amount_net: netN ?? 0,
    vat_amount: vatN ?? 0,
    amount_gross: total,
    // kwoty przepisane na korony → od tej chwili to koszt w SEK
    ...(amountsChanged ? { currency: 'SEK' } : {}),
  });

  /** Pierwszy brak, przez który kosztu nie wolno policzyć. */
  const problem = (): string | null => {
    if (!project) return t('cost.errProject');
    if (!supplier.trim() && !description.trim()) return t('cost.errSupplier');
    if (!netN) return t('cost.errNet');
    if (vatN === null) return t('cost.errVat');
    if (foreign) return t('cost.errCurrency', { currency: foreign });
    return null;
  };

  const busy = save.isPending || setStatus.isPending || uploading;

  const submit = async () => {
    const err = problem();
    if (err) {
      // przy zatwierdzonym koszcie brakujące pole może być zwinięte
      setAllFields(true);
      toast.error(err);
      return;
    }
    if (cost) {
      save.mutate(
        {
          id: cost.id,
          data: approved
            ? payload()
            : { ...payload(), status: 'approved', needs_check: [], unread: false, currency: 'SEK' },
        },
        {
          onSuccess: () => {
            toast.success(t(approved ? 'cost.saved' : 'cost.approved'));
            if (approved) onClose();
            else onDone();
          },
        },
      );
      return;
    }
    let path: string | null = null;
    if (file) {
      setUploading(true);
      try {
        path = await uploadCostFile(file);
      } catch (e) {
        toast.error(t(e instanceof FileTooLargeError ? 'cost.errTooLarge' : 'cost.errUpload'));
        return;
      } finally {
        setUploading(false);
      }
    }
    save.mutate(
      {
        id: null,
        data: {
          ...payload(),
          status: 'approved',
          source: 'manual',
          receipt_path: path,
          file_name: file?.name ?? null,
          created_by: user?.id ?? null,
        },
      },
      {
        onSuccess: () => {
          toast.success(t('cost.saved'));
          onClose();
        },
      },
    );
  };

  /** „Później”: poprawki zostają, koszt dalej czeka. */
  const later = () => {
    const p = payload();
    const dirty =
      !!cost &&
      (Object.keys(p) as Array<keyof CostInsert>).some(
        (k) => k !== 'currency' && (p[k] ?? null) !== (cost[k as keyof typeof cost] ?? null),
      );
    if (!cost || !dirty) {
      onClose();
      return;
    }
    const left = cost.needs_check.filter((f) => !touched[f as CheckField]);
    save.mutate(
      {
        id: cost.id,
        data: { ...p, needs_check: left, unread: cost.unread && (netN === null || vatN === null) },
      },
      {
        onSuccess: () => {
          toast.success(t('cost.savedLater'));
          onClose();
        },
      },
    );
  };

  const reject = () => {
    if (!cost) return;
    setStatus.mutate(
      { id: cost.id, status: 'rejected' },
      {
        onSuccess: () => {
          setConfirm(null);
          toast.success(t('cost.rejected'));
          onDone();
        },
      },
    );
  };

  const matched =
    cost?.match_kind && cost.project_id === project
      ? t(`cost.match_${cost.match_kind}`, { text: cost.match_text ?? '' })
      : null;

  const dateButton = (which: 'date' | 'due', value: string, text: string, warn: boolean) => (
    <Field label={text} warn={warn}>
      <button
        type="button"
        aria-expanded={calendar === which}
        onClick={() => setCalendar((x) => (x === which ? null : which))}
        className={cn(
          fieldClasses(warn),
          'flex items-center justify-between gap-2 text-left',
          calendar === which && 'border-accent',
        )}
      >
        <span className={cn('truncate', !value && 'text-text-secondary/60')}>
          {value ? fmtDate(value) : t('cost.none')}
        </span>
        <CalendarDays className="size-4.5 shrink-0 text-text-secondary" strokeWidth={1.8} />
      </button>
    </Field>
  );

  const calendarBlock = calendar && (
    <RangeCalendar
      key={calendar}
      single
      from={calendarDay(calendar === 'date' ? date : due || date)}
      to={calendarDay(calendar === 'date' ? date : due || date)}
      onChange={(day) => {
        if (day) {
          if (calendar === 'date') setDate(isoDate(day));
          else setDue(isoDate(day));
          touch(calendar === 'date' ? 'date' : 'due_date');
        }
        setCalendar(null);
      }}
    />
  );

  const supplierField = (
    <Field label={label('supplier', t('cost.supplier'))} warn={check('supplier')}>
      <input
        value={supplier}
        aria-label={t('cost.supplier')}
        className={fieldClasses(check('supplier'))}
        onChange={(e) => {
          setSupplier(e.target.value);
          touch('supplier');
        }}
      />
    </Field>
  );
  const numberAndCategory = (
    <div className="grid grid-cols-2 gap-3">
      <Field label={label('invoice_number', t('cost.number'))} warn={check('invoice_number')}>
        <input
          value={number}
          aria-label={t('cost.number')}
          autoCorrect="off"
          spellCheck={false}
          className={fieldClasses(check('invoice_number'))}
          onChange={(e) => {
            setNumber(e.target.value);
            touch('invoice_number');
          }}
        />
      </Field>
      <Field label={label('category', t('cost.category'))} warn={check('category')}>
        <span className="relative">
          <select
            value={category}
            aria-label={t('cost.category')}
            className={cn(fieldClasses(check('category')), 'appearance-none pr-9')}
            onChange={(e) => {
              setCategory(e.target.value as ExpenseCategory);
              touch('category');
            }}
          >
            {EXPENSE_CATEGORY_ORDER.map((c) => (
              <option key={c} value={c}>
                {t(`ecat.${c}`)}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-text-secondary" />
        </span>
      </Field>
    </div>
  );
  const amountInput = (which: 'net' | 'vat', className: string, big = false) => (
    <input
      // globalny rozmiar pól (16 px) wygrywa z klasą, stąd styl
      style={big ? { fontSize: '1.25rem' } : undefined}
      value={which === 'net' ? net : vat}
      inputMode="decimal"
      placeholder="0"
      aria-label={t(which === 'net' ? 'cost.net' : 'cost.vat')}
      className={className}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        (which === 'net' ? setNet : setVat)(e.target.value);
        touch('amounts');
        // po zmianie netto moms prawie zawsze też się zmienia: niech będzie na widoku
        setAllFields(true);
      }}
    />
  );

  if (status === 'rejected' && cost) {
    return (
      <div className="flex flex-col gap-4">
        <Note tone="plain">{t('cost.rejectedNote')}</Note>
        <CostFile cost={cost} compact />
        <Card className="flex flex-col gap-1 p-4">
          <p className="text-base font-semibold">{costTitle(cost, t)}</p>
          <p className="text-xs text-text-secondary">
            {[cost.invoice_number, fmtDate(cost.date)].filter(Boolean).join(' • ')}
          </p>
          {cost.supplier && cost.description && (
            <ul className="list-disc py-1 pl-4.5 text-sm marker:text-accent">
              {costItems(cost.description).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          )}
          <p className="tabular-nums text-sm">{t('cost.totalOf', { sum: moneyAuto(cost.amount_gross) })}</p>
        </Card>
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            loading={setStatus.isPending}
            onClick={() => setStatus.mutate({ id: cost.id, status: 'pending' })}
          >
            {t('cost.restore')}
          </Button>
          <Button variant="destructiveSoft" onClick={() => setConfirm('delete')}>
            {t('common.delete')}
          </Button>
        </div>
        {deleteDialog()}
      </div>
    );
  }

  function deleteDialog() {
    return (
      <ConfirmDialog
        open={confirm === 'delete'}
        destructive
        title={t('cost.deleteTitle')}
        description={t('cost.deleteText')}
        confirmLabel={t('common.delete')}
        loading={remove.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => cost && remove.mutate(cost, { onSuccess: onClose })}
      />
    );
  }

  return (
    <div ref={rootRef} className="flex flex-col gap-4">
      {approved && cost?.approved_at && (
        <Note tone="success" icon={<CircleCheck className="size-5 shrink-0" strokeWidth={1.8} />}>
          <b className="font-semibold">{t('cost.stApproved')}</b>{' '}
          {t(cost.project_id ? 'cost.stApprovedProject' : 'cost.stApprovedFirm', {
            date: shortDate(cost.approved_at),
          })}
        </Note>
      )}
      {cost && <CostFile cost={cost} compact={approved} />}

      {status === 'pending' && (
        <>
          {cost?.unread ? (
            <Note tone="warning">{t('cost.noteUnread')}</Note>
          ) : (
            cost?.source !== 'manual' && (
              <Note tone="info">{t(anyCheck ? 'cost.noteCheck' : 'cost.noteRead')}</Note>
            )
          )}
          {cost?.doc_type === 'reminder' && <Note tone="warning">{t('cost.noteReminder')}</Note>}
          {cost?.doc_type === 'credit_note' && <Note tone="info">{t('cost.noteCredit')}</Note>}
        </>
      )}
      {twin.data && (
        <Note tone="warning">
          {t('cost.noteTwin', {
            supplier: twin.data.supplier ?? t('cost.noSupplier'),
            sum: moneyWhole(twin.data.amount_net),
          })}
        </Note>
      )}
      {foreign && <Note tone="warning">{t('cost.noteCurrency', { currency: foreign })}</Note>}

      <div className="flex flex-col gap-1.5">
        <ProjectPicker
          label={check('project') ? label('project', t('common.project')) : t('common.project')}
          projects={projectOptions}
          value={project}
          placeholder={t('ts.selectProject')}
          showDot
          warn={check('project') || projectMissing}
          onChange={(id) => {
            setProject(id);
            touch('project');
          }}
        />
        {matched && status === 'pending' && <p className="text-xs text-success">{matched}</p>}
      </div>

      {!approved && supplierField}
      <Field label={t('cost.description')}>
        <ItemsField label={t('cost.description')} value={description} onChange={setDescription} />
      </Field>

      {approved && cost ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('cost.net')}>
              {amountInput('net', cn(fieldClasses(false), 'tabular-nums font-semibold'))}
            </Field>
            {dateButton('date', date, t('cost.date'), false)}
          </div>
          {calendar === 'date' && calendarBlock}
          {allFields ? (
            <>
              {supplierField}
              {numberAndCategory}
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('cost.vat')}>
                  {amountInput('vat', cn(fieldClasses(false), 'tabular-nums'))}
                </Field>
                {dateButton('due', due, t('cost.due'), false)}
              </div>
              {calendar === 'due' && calendarBlock}
              <p className="tabular-nums text-xs text-text-secondary">
                {t('cost.totalOf', { sum: moneyAuto(total) })}
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setAllFields(true)}
              className="press flex h-11 items-center justify-between rounded-(--radius-input) px-1 text-left text-sm text-text-secondary"
            >
              {t('cost.moreFields')}
              <ChevronDown className="size-5 shrink-0" />
            </button>
          )}
          <p className="text-xs leading-relaxed text-text-secondary">{history(cost, t)}</p>
        </>
      ) : (
        <>
          {numberAndCategory}
          <div className="grid grid-cols-2 gap-3">
            {dateButton('date', date, label('date', t('cost.date')), check('date'))}
            {dateButton('due', due, label('due_date', t('cost.due')), check('due_date'))}
          </div>
          {calendarBlock}

          {!cost && <AttachRow file={file} onPick={setFile} />}

          <Card className="flex flex-col gap-2 p-4">
            {check('amounts') && (
              <p className="text-xs font-medium text-warning">{t('cost.checkAmounts')}</p>
            )}
            <label className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-semibold">{t('cost.cardNet')}</span>
              <span className="flex items-baseline gap-1.5">
                {amountInput('net', cn(moneyInput(check('amounts')), 'w-36 font-semibold'), true)}
                <span className="text-xl font-semibold">{foreign ?? 'kr'}</span>
              </span>
            </label>
            <label className="flex items-center justify-between gap-3 text-text-secondary">
              <span className="text-[15px]">{rate ? t('cost.momsRate', { p: rate }) : t('cost.vat')}</span>
              <span className="flex items-baseline gap-1.5">
                {amountInput('vat', cn(moneyInput(check('amounts')), 'w-36 text-[1rem]'))}
                <span className="text-[15px]">{foreign ?? 'kr'}</span>
              </span>
            </label>
            <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
              <span className="text-[15px]">{t('cost.toPay')}</span>
              <span className="tabular-nums text-base font-semibold">
                {foreign ? `${amountText(total)} ${foreign}` : moneyAuto(total)}
              </span>
            </div>
            {!!vatN && !foreign && (
              <Note
                tone="success"
                icon={<Undo2 className="size-4.5 shrink-0" strokeWidth={1.8} />}
              >
                {t(settle >= isoDate(new Date()) ? 'cost.momsBack' : 'cost.momsBackPast', {
                  sum: moneyWhole(vatN),
                  date: dayMonth(settle, dateLocale),
                })}
              </Note>
            )}
          </Card>
        </>
      )}

      <div className="flex flex-col gap-3 pt-1">
        <Button size="lg" fullWidth loading={save.isPending || uploading} disabled={busy} onClick={() => void submit()}>
          {t(cost ? (approved ? 'cost.saveChanges' : 'cost.approve') : 'cost.save')}
        </Button>
        {status === 'pending' && (
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" disabled={busy} onClick={later}>
              {t('common.later')}
            </Button>
            <Button variant="destructiveSoft" disabled={busy} onClick={() => setConfirm('reject')}>
              {t('cost.notCost')}
            </Button>
          </div>
        )}
        {approved && cost && (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              className="px-2!"
              disabled={busy}
              onClick={() =>
                setStatus.mutate(
                  { id: cost.id, status: 'pending' },
                  { onSuccess: () => toast.success(t('cost.unapproved')) },
                )
              }
            >
              {t('cost.unapprove')}
            </Button>
            <Button variant="destructiveSoft" disabled={busy} onClick={() => setConfirm('delete')}>
              {t('common.delete')}
            </Button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirm === 'reject'}
        title={t('cost.rejectTitle')}
        description={t('cost.rejectText')}
        confirmLabel={t('cost.notCost')}
        destructive
        loading={setStatus.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={reject}
      />
      {deleteDialog()}
    </div>
  );
}

const round = (n: number) => Math.round(n * 100) / 100;
const calendarDay = (iso: string) => parseISO(iso);

const fieldClasses = (warn: boolean) =>
  cn(inputClasses(false), 'min-w-0', warn && 'border-warning bg-warning-soft/40');

/** Kwota wygląda jak zwykły tekst w podsumowaniu, ale da się ją poprawić po dotknięciu. */
const moneyInput = (warn: boolean) =>
  cn(
    'tabular-nums h-10 rounded-lg border border-dashed bg-transparent px-2 text-right text-text',
    'focus:border-solid focus:border-accent focus:outline-none',
    warn ? 'border-warning bg-warning-soft/40' : 'border-line',
  );

function Field({ label, warn = false, children }: { label: string; warn?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className={cn('truncate text-xs font-medium', warn ? 'text-warning' : 'text-text-secondary')}>
        {label}
      </span>
      {children}
    </div>
  );
}

const NOTE_TONES = {
  info: 'bg-info-soft text-info',
  warning: 'bg-warning-soft text-warning',
  success: 'bg-success-soft text-success',
  plain: 'bg-surface text-text-secondary',
} as const;

function Note({
  tone,
  icon,
  children,
}: {
  tone: keyof typeof NOTE_TONES;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] leading-snug',
        NOTE_TONES[tone],
      )}
    >
      {icon}
      <span>{children}</span>
    </div>
  );
}

/** Wpis ręczny: zdjęcie albo PDF jako załącznik, bez odczytu. */
function AttachRow({ file, onPick }: { file: File | null; onPick: (f: File | null) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-12 items-center gap-2 rounded-(--radius-input) border border-line bg-white px-3.5">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-3 text-sm">
        <Paperclip className="size-5 shrink-0 text-text-secondary" strokeWidth={1.8} />
        <span className={cn('truncate', !file && 'text-text-secondary')}>
          {file?.name ?? t('cost.attach')}
        </span>
        <input
          type="file"
          accept="application/pdf,image/*"
          className="sr-only"
          onChange={(e) => {
            onPick(e.target.files?.[0] ?? null);
            e.target.value = '';
          }}
        />
      </label>
      {file && (
        <button
          type="button"
          aria-label={t('cost.detach')}
          onClick={() => onPick(null)}
          className="press flex size-9 items-center justify-center rounded-full text-text-secondary"
        >
          <X className="size-5" />
        </button>
      )}
    </div>
  );
}

/** „Z maila 14.12 • zatwierdzenie: Mateusz 15.12 • poprawka: Tomasz 16.12” */
function history(
  c: CostWithProject,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  const first = (n: string | undefined) => n?.split(' ')[0] ?? '';
  const day = (ts: string) => shortDate(format(parseISO(ts), 'yyyy-MM-dd'));
  return [
    t(`cost.hist_${c.source}`, { date: day(c.received_at ?? c.created_at) }),
    c.approved_at
      ? t('cost.histApproved', { name: first(c.approver?.full_name), date: day(c.approved_at) })
      : null,
    c.updated_at
      ? t('cost.histEdited', { name: first(c.editor?.full_name), date: day(c.updated_at) })
      : null,
  ]
    .filter(Boolean)
    .join(' • ');
}
