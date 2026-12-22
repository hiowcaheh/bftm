import { Suspense, useEffect, useRef, useState } from 'react';
import type { TouchEvent } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { MoreDrawer } from './MoreDrawer';
import { bottomNavModules, modules } from './moduleRegistry';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { OfflineBanner } from '@/components/OfflineBanner';
import { InstallPrompt } from '@/components/InstallPrompt';
import { SkeletonList } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { usePublicBranding } from '@/features/auth/hooks';
import { useT } from '@/lib/i18n/context';
import { logoPublicUrl } from '@/features/settings/api';

export type NavDirection = 'forward' | 'back' | null;

/** Klucz tłumaczenia tytułu w górnym pasku (wyprowadzony z rejestru modułów). */
function pageTitleKey(pathname: string): string {
  if (pathname === '/') return 'nav.dashboard';
  if (pathname === '/profil') return 'nav.profile';
  if (pathname === '/finanse/paragony') return 'nav.receipts';
  if (pathname === '/pracownicy/archiwum') return 'emp.archive';
  if (pathname === '/koszty/moms') return 'cost.momsTitle';
  const module = modules.find((m) => m.path !== '/' && pathname.startsWith(m.path));
  return module ? `nav.${module.id}` : 'BFTM';
}

/**
 * Layout zalogowanej części: stały górny pasek (tytuł + dzwoneczek),
 * treść z animowanym przejściem, dolna nawigacja, menu „Więcej".
 * Poziomy swipe (lekki gest) przełącza sąsiednie zakładki — iOS-first.
 */
export function AppLayout() {
  const [moreOpen, setMoreOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  // Efekt logo: odpala się przy otwarciu aplikacji i przy powrocie do niej
  // (nie przy zmianie zakładek) — każdy wzrost licznika restartuje animację.
  const [logoRun, setLogoRun] = useState(0);
  useEffect(() => {
    setLogoRun((n) => n + 1);
    const onVisible = () => {
      if (document.visibilityState === 'visible') setLogoRun((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);
  const directionRef = useRef<NavDirection>(null);

  const setDirection = (direction: NavDirection) => {
    directionRef.current = direction;
  };

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = t ? { x: t.clientX, y: t.clientY } : null;
  };

  const onTouchEnd = (e: TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || moreOpen) return;
    // Nie przechwytujemy gestów z poziomych list, inputów ani stref data-noswipe
    const target = e.target as HTMLElement;
    if (target.closest('.no-scrollbar, input, textarea, select, [data-noswipe]')) return;

    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // lekki gest: 24 px w bok wystarczy, byle poziom przeważał nad pionem
    if (Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(dy)) return;

    const index = bottomNavModules.findIndex((m) =>
      m.path === '/' ? pathname === '/' : pathname.startsWith(m.path),
    );
    if (index === -1) return;
    const next = index + (dx < 0 ? 1 : -1);
    const targetModule = bottomNavModules[next];
    if (targetModule) {
      setDirection(dx < 0 ? 'forward' : 'back');
      navigate(targetModule.path);
    }
  };

  const direction = directionRef.current;

  const branding = usePublicBranding();
  const logoUrl = branding.data?.logoPath ? logoPublicUrl(branding.data.logoPath) : null;
  const t = useT();

  return (
    <div
      className="mx-auto flex min-h-dvh max-w-3xl flex-col"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Firmowa tekstura: dużo malutkich logo pod kątem, ledwo widoczne.
          Za treścią (-z-10) — widoczna tylko w pustych miejscach, nie na kartach. */}
      {logoUrl && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        >
          <div
            className="absolute -inset-1/2"
            style={{
              backgroundImage: `url(${logoUrl})`,
              backgroundRepeat: 'repeat',
              backgroundSize: '82px',
              transform: 'rotate(-24deg)',
              opacity: 0.03,
            }}
          />
        </div>
      )}
      {/* Stały górny pasek — tytuł zakładki + powiadomienia, widoczny wszędzie */}
      <header
        className="fixed inset-x-0 top-0 z-30 border-b border-line bg-bg/90 backdrop-blur"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="relative mx-auto flex h-12 max-w-3xl items-center justify-between px-4">
          <h1 className="max-w-[42%] truncate text-lg font-semibold">{t(pageTitleKey(pathname))}</h1>
          {/* Firmowy wordmark: tag z obrysem w kolorze marki; klik → Pulpit + efekt wypełnienia */}
          <button
            type="button"
            aria-label={t('nav.dashboard')}
            className="press absolute left-1/2 -translate-x-1/2 overflow-hidden rounded-lg border-[1.5px] border-accent px-2.5 py-1 indent-[0.14em] text-[15px] leading-none font-extrabold tracking-[0.14em] text-accent"
            onClick={() => {
              if (pathname !== '/') navigate('/');
              setLogoRun((n) => n + 1);
            }}
          >
            BFTM
            {logoRun > 0 && (
              <span
                key={logoRun}
                aria-hidden
                className="animate-logo-wipe absolute inset-0 bg-accent px-2.5 py-1 text-white [clip-path:inset(0_100%_0_0)]"
              >
                BFTM
              </span>
            )}
          </button>
          <NotificationBell />
        </div>
      </header>

      <OfflineBanner />
      <InstallPrompt />

      <main
        className="flex-1 px-4"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top) + 3.75rem)',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 4.5rem)',
        }}
      >
        <Suspense fallback={<SkeletonList rows={5} />}>
          {/* key = pathname → animowane wejście strony przy każdej zmianie */}
          <div
            key={pathname}
            className={cn(
              direction === 'forward' && 'animate-page-forward',
              direction === 'back' && 'animate-page-back',
              !direction && 'animate-fade-in',
            )}
          >
            <Outlet />
          </div>
        </Suspense>
      </main>

      <BottomNav
        onMoreClick={() => setMoreOpen(true)}
        moreOpen={moreOpen}
        onNavigateDirection={setDirection}
      />
      <MoreDrawer open={moreOpen} onClose={() => setMoreOpen(false)} />
    </div>
  );
}
