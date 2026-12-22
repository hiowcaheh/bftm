import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlarmClock,
  BarChart3,
  Bell,
  BellOff,
  ChevronRight,
  CalendarOff,
  CheckCheck,
  CircleCheck,
  Eye,
  FileText,
  FileWarning,
  Info,
  ListChecks,
  MapPin,
  Megaphone,
  ReceiptText,
  ShoppingCart,
  X,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import type { LucideProps } from 'lucide-react';
import type { ComponentType } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { useI18n } from '@/lib/i18n/context';
import { syncAppBadge } from '@/lib/badge';
import { Drawer } from '@/components/ui/Drawer';
import { cn } from '@/lib/cn';
import { useMarkAllRead, useNotifications } from './hooks';

/** Ikona i kolor wg typu powiadomienia — kolejne typy dopisujemy tutaj. */
const TYPE_STYLES: Record<
  string,
  { icon: ComponentType<LucideProps>; className: string }
> = {
  hours_approved: { icon: CircleCheck, className: 'bg-success-soft text-success' },
  offer_response: { icon: FileText, className: 'bg-info-soft text-info' },
  offer_viewed: { icon: Eye, className: 'bg-info-soft text-info' },
  payslip: { icon: ReceiptText, className: 'bg-accent-soft text-accent' },
  absence: { icon: CalendarOff, className: 'bg-warning-soft text-warning' },
  announcement: { icon: Megaphone, className: 'bg-accent text-white' },
  checklist: { icon: ListChecks, className: 'bg-accent-soft text-accent' },
  weekly_summary: { icon: BarChart3, className: 'bg-accent-soft text-accent' },
  hours_reminder: { icon: AlarmClock, className: 'bg-warning-soft text-warning' },
  viz_point_status: { icon: MapPin, className: 'bg-accent-soft text-accent' },
  invoice_overdue: { icon: FileWarning, className: 'bg-error-soft text-error' },
  new_cost: { icon: ShoppingCart, className: 'bg-accent-soft text-accent' },
  cost_mail_error: { icon: FileWarning, className: 'bg-warning-soft text-warning' },
  info: { icon: Info, className: 'bg-info-soft text-info' },
};

/**
 * Dzwoneczek w prawym górnym rogu: czerwona kropka z liczbą nieodczytanych,
 * tap otwiera panel powiadomień; otwarcie oznacza wszystkie jako przeczytane.
 */
/** Dokąd prowadzi tapnięcie w powiadomienie danego typu. */
const TYPE_ROUTES: Record<string, string> = {
  payslip: '/wyplaty',
  hours_approved: '/godziny',
  offer_response: '/oferty',
  offer_viewed: '/oferty',
  absence: '/godziny',
  hours_reminder: '/godziny',
  checklist: '/',
  viz_point_status: '/wizualizacje',
  invoice_overdue: '/finanse',
};

export function NotificationBell() {
  const { t, dateLocale } = useI18n();
  const notifications = useNotifications();
  const markAllRead = useMarkAllRead();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  // podsumowanie tygodnia otwiera się w modalu zamiast nawigacji
  const [summary, setSummary] = useState<{ title: string; body: string } | null>(null);

  const list = notifications.data ?? [];
  const unread = list.filter((n) => !n.read_at).length;

  // kółeczko z liczbą na ikonce aplikacji podąża za liczbą nieprzeczytanych
  useEffect(() => {
    if (notifications.data) syncAppBadge(unread);
  }, [notifications.data, unread]);

  const openPanel = () => {
    setOpen(true);
    if (unread > 0) markAllRead.mutate();
  };

  return (
    <>
      <button
        type="button"
        aria-label={unread ? t('notif.ariaUnread', { n: unread }) : t('notif.aria')}
        onClick={openPanel}
        className="press relative flex size-9 items-center justify-center rounded-full bg-white shadow-(--shadow-card)"
      >
        <Bell className="size-[1.05rem] text-text" strokeWidth={1.8} />
        {unread > 0 && (
          <span className="tabular-nums absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      <Drawer open={open} onClose={() => setOpen(false)} title={t('notif.title')}>
        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-white shadow-(--shadow-card)">
              <BellOff className="size-6 text-text-secondary/60" />
            </div>
            <p className="text-sm text-text-secondary">{t('notif.empty')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-1.5 text-xs text-text-secondary">
              <CheckCheck className="size-4" /> {t('notif.allRead')}
            </p>
            {list.map((n) => {
              const style = TYPE_STYLES[n.type] ?? TYPE_STYLES.info!;
              const Icon = style.icon;
              const isSummary = n.type === 'weekly_summary';
              const isAnnouncement = n.type === 'announcement';
              // powiadomienie z własnym linkiem otwiera konkretną rzecz (np. ten koszt)
              const route = n.link ?? TYPE_ROUTES[n.type];
              return (
                <button
                  key={n.id}
                  type="button"
                  disabled={!route && !isSummary}
                  className={cn(
                    'press flex gap-3 rounded-xl p-3 text-left shadow-(--shadow-card)',
                    // ogłoszenie ma lekko czerwone tło, żeby wyróżniało się także po odczytaniu
                    isAnnouncement ? 'bg-accent-soft' : 'bg-white',
                    !n.read_at && 'ring-1 ring-accent/30',
                    !route && !isSummary && 'cursor-default',
                  )}
                  onClick={() => {
                    if (isSummary) {
                      setSummary({ title: n.title, body: n.body ?? '' });
                    } else if (route) {
                      setOpen(false);
                      navigate(route);
                    }
                  }}
                >
                  <div
                    className={cn(
                      'flex size-10 shrink-0 items-center justify-center rounded-full',
                      style.className,
                    )}
                  >
                    <Icon className="size-5" strokeWidth={1.8} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">{n.title}</p>
                      {!n.read_at && (
                        <span className="mt-1 size-2 shrink-0 rounded-full bg-accent" />
                      )}
                    </div>
                    {n.body &&
                      (() => {
                        // Pogrubiamy pierwszą LOGICZNĄ linię (do \n), a nie pierwszą
                        // zawiniętą — inaczej długie jednolinijkowe treści rozjeżdżają się.
                        const nl = n.body.indexOf('\n');
                        const head = nl === -1 ? n.body : n.body.slice(0, nl);
                        const rest = nl === -1 ? '' : n.body.slice(nl);
                        return (
                          <p
                            className={cn(
                              'mt-0.5 whitespace-pre-line text-xs leading-relaxed text-text-secondary',
                              isSummary && 'line-clamp-3',
                            )}
                          >
                            <span className="font-semibold text-text">{head}</span>
                            {rest}
                          </p>
                        );
                      })()}
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="text-[11px] text-text-secondary/70">
                        {formatDistanceToNow(new Date(n.created_at), {
                          addSuffix: true,
                          locale: dateLocale,
                        })}
                      </p>
                      {isSummary && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                          {t('notif.seeDetails')}
                          <ChevronRight className="size-3" strokeWidth={2.2} />
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Drawer>

      {summary &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-6">
            <button
              aria-label={t('common.close')}
              className="animate-fade-in absolute inset-0 bg-black/40"
              onClick={() => setSummary(null)}
              tabIndex={-1}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={summary.title}
              className="animate-toast-in relative flex max-h-[80vh] w-full max-w-sm flex-col rounded-(--radius-card) bg-white shadow-(--shadow-card)"
            >
              <div className="flex items-center justify-between gap-3 border-b border-black/5 p-5 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <BarChart3 className="size-5" strokeWidth={1.8} />
                  </div>
                  <h2 className="text-lg font-semibold">{summary.title}</h2>
                </div>
                <button
                  type="button"
                  aria-label={t('common.close')}
                  onClick={() => setSummary(null)}
                  className="press flex size-8 items-center justify-center rounded-full bg-surface"
                >
                  <X className="size-4 text-text-secondary" />
                </button>
              </div>
              <div className="overflow-y-auto p-5 pt-4">
                <p className="whitespace-pre-line text-sm leading-relaxed">{summary.body}</p>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
