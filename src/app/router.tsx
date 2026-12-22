import { Suspense, lazy } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AppLayout } from './AppLayout';
import { canAccessModule, modules } from './moduleRegistry';
import { SkeletonList } from '@/components/ui/Skeleton';
import { SessionProvider, useSession } from '@/features/auth/SessionProvider';
import type { Permission } from '@/lib/permissions';
import { FEATURES } from '@/lib/featureFlags';

const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const ChangePasswordPage = lazy(() => import('@/features/auth/pages/ChangePasswordPage'));
const EmployeeDetailPage = lazy(
  () => import('@/features/employees/pages/EmployeeDetailPage'),
);
const OrzeszekDetailPage = lazy(() => import('@/features/orzeszki/pages/OrzeszekDetailPage'));
const EmployeesArchivePage = lazy(
  () => import('@/features/employees/pages/EmployeesArchivePage'),
);
const ClientDetailPage = lazy(() => import('@/features/clients/pages/ClientDetailPage'));
const ProjectDetailPage = lazy(() => import('@/features/projects/pages/ProjectDetailPage'));
const MyProfilePage = lazy(() => import('@/features/profile/pages/MyProfilePage'));
const MomsPage = lazy(() => import('@/features/costs/pages/MomsPage'));
const ExpensesPage = lazy(() => import('@/features/expenses/pages/ExpensesPage'));
const OfferEditorPage = lazy(() => import('@/features/offers/pages/OfferEditorPage'));
const PublicOfferPage = lazy(() => import('@/features/offers/pages/PublicOfferPage'));
const PublicReportPage = lazy(() => import('@/features/reports/pages/PublicReportPage'));
const VisualizationEditorPage = lazy(
  () => import('@/features/visualizations/pages/VisualizationEditorPage'),
);
const VisualizationDetailPage = lazy(
  () => import('@/features/visualizations/pages/VisualizationDetailPage'),
);
const VisualizationPointsPage = lazy(
  () => import('@/features/visualizations/pages/VisualizationPointsPage'),
);
const PublicVisualizationPage = lazy(
  () => import('@/features/visualizations/pages/PublicVisualizationPage'),
);

function FullScreenLoader() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-16">
      <SkeletonList rows={5} />
    </div>
  );
}

/**
 * Guard tras: niezalogowany → logowanie; must_change_password → wymuszona
 * zmiana hasła zamiast aplikacji (nie da się jej ominąć nawigacją).
 */
function RequireAuth({ children }: { children: ReactNode }) {
  const { session, user, loading } = useSession();
  if (loading) return <FullScreenLoader />;
  if (!session) return <Navigate to="/logowanie" replace />;
  if (user?.mustChangePassword) return <ChangePasswordPage />;
  return children;
}

/** Trasa modułu dostępna tylko z wymaganym uprawnieniem (UI ukrywa, RLS chroni). */
function RequirePerm({
  permission,
  children,
}: {
  permission: Permission | Permission[] | undefined;
  children: ReactNode;
}) {
  const { can } = useSession();
  if (!canAccessModule(can, { requiredPermission: permission })) {
    return <Navigate to="/" replace />;
  }
  return children;
}

/** Zalogowany użytkownik nie powinien widzieć ekranu logowania. */
function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  if (loading) return <FullScreenLoader />;
  if (session) return <Navigate to="/" replace />;
  return children;
}

export function AppRouter() {
  return (
    <HashRouter>
      <SessionProvider>
        <Suspense fallback={<FullScreenLoader />}>
          <Routes>
            <Route
              path="/logowanie"
              element={
                <RedirectIfAuthed>
                  <LoginPage />
                </RedirectIfAuthed>
              }
            />
            {/* Publiczna oferta dla klienta — bez logowania, po szwedzku */}
            <Route path="/oferta/:token" element={<PublicOfferPage />} />
            {/* Publiczny raport godzin pod linkiem — bez logowania */}
            <Route path="/raport/:token" element={<PublicReportPage />} />
            {/* Publiczna wizualizacja dla klienta — bez logowania, po szwedzku.
                Ścieżka „visualisering"; „wizualizacja" zostaje jako alias starych linków. */}
            <Route path="/visualisering/:token" element={<PublicVisualizationPage />} />
            <Route path="/wizualizacja/:token" element={<PublicVisualizationPage />} />
            {/* Pełnoekranowy edytor punktów — zalogowany, ale bez AppLayout */}
            <Route
              path="/wizualizacje/:id/punkty"
              element={
                <RequireAuth>
                  <RequirePerm permission={['visualizations_manage', 'visualizations_work']}>
                    <VisualizationPointsPage />
                  </RequirePerm>
                </RequireAuth>
              }
            />
            <Route
              element={
                <RequireAuth>
                  <AppLayout />
                </RequireAuth>
              }
            >
              {modules.map((mod) => (
                <Route
                  key={mod.id}
                  path={mod.path === '/' ? undefined : mod.path}
                  index={mod.path === '/'}
                  element={
                    <RequirePerm permission={mod.requiredPermission}>
                      <mod.element />
                    </RequirePerm>
                  }
                />
              ))}
              {/* statyczny segment wygrywa z /pracownicy/:id (ranking tras) */}
              <Route
                path="/pracownicy/archiwum"
                element={
                  <RequirePerm permission="employees_view">
                    <EmployeesArchivePage />
                  </RequirePerm>
                }
              />
              <Route
                path="/pracownicy/:id"
                element={
                  <RequirePerm permission="employees_view">
                    <EmployeeDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="/orzeszki/:id"
                element={
                  <RequirePerm permission="orzeszki_view">
                    <OrzeszekDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="/klienci/:id"
                element={
                  <RequirePerm permission="clients_view">
                    <ClientDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="/projekty/:id"
                element={
                  <RequirePerm permission="projects_view">
                    <ProjectDetailPage />
                  </RequirePerm>
                }
              />
              <Route path="/profil" element={<MyProfilePage />} />
              <Route
                path="/wizualizacje/nowa"
                element={
                  <RequirePerm permission="visualizations_manage">
                    <VisualizationEditorPage />
                  </RequirePerm>
                }
              />
              <Route
                path="/wizualizacje/:id/edytuj"
                element={
                  <RequirePerm permission="visualizations_manage">
                    <VisualizationEditorPage />
                  </RequirePerm>
                }
              />
              <Route
                path="/wizualizacje/:id"
                element={
                  <RequirePerm permission={['visualizations_manage', 'visualizations_work']}>
                    <VisualizationDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="/oferty/:id"
                element={
                  <RequirePerm permission="offers_view">
                    <OfferEditorPage />
                  </RequirePerm>
                }
              />
              <Route
                path="/finanse/paragony"
                element={
                  FEATURES.receipts ? (
                    <RequirePerm
                      permission={['expenses_add', 'expenses_view_all', 'finance_view']}
                    >
                      <ExpensesPage />
                    </RequirePerm>
                  ) : (
                    <Navigate to="/finanse" replace />
                  )
                }
              />
              <Route
                path="/koszty/moms"
                element={
                  <RequirePerm permission="costs_manage">
                    <MomsPage />
                  </RequirePerm>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </SessionProvider>
    </HashRouter>
  );
}
