import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { Avatar } from '@/components/ui/Avatar';
import { useT } from '@/lib/i18n/context';
import { canAccessModule, moreModules } from './moduleRegistry';
import { useSignOut } from '@/features/auth/hooks';
import { useSession } from '@/features/auth/SessionProvider';
import { usePendingCosts } from '@/features/costs/hooks';

interface MoreDrawerProps {
  open: boolean;
  onClose: () => void;
}

/** Menu „Więcej" — slide-in z prawej, renderowane z rejestru modułów. */
export function MoreDrawer({ open, onClose }: MoreDrawerProps) {
  const navigate = useNavigate();
  const signOut = useSignOut();
  const { user, can } = useSession();
  const t = useT();
  const waitingCosts = usePendingCosts().data?.length ?? 0;
  const visible = moreModules.filter((m) => canAccessModule(can, m));

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <Drawer open={open} onClose={onClose} title={t('nav.more')}>
      <div className="flex flex-col gap-4">
        {user && (
          <ListGroup>
            <ListRow
              leading={<Avatar name={user.fullName} path={user.avatarPath} />}
              title={user.fullName}
              subtitle={user.role === 'admin' ? 'Admin' : user.email}
              chevron
              onClick={() => go('/profil')}
            />
          </ListGroup>
        )}
        <ListGroup>
          {visible.map((mod) => (
            <ListRow
              key={mod.id}
              leading={
                <div className="flex size-10 items-center justify-center rounded-xl bg-surface">
                  <mod.icon className="size-5 text-text-secondary" strokeWidth={1.8} />
                </div>
              }
              title={t(`nav.${mod.id}`)}
              trailing={
                mod.id === 'costs' && waitingCosts > 0 ? (
                  <span
                    aria-label={t('cost.badge', { n: waitingCosts })}
                    className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-white"
                  >
                    {waitingCosts}
                  </span>
                ) : undefined
              }
              chevron
              onClick={() => go(mod.path)}
            />
          ))}
        </ListGroup>
        <ListGroup>
          <ListRow
            leading={
              <div className="flex size-10 items-center justify-center rounded-xl bg-error-soft">
                <LogOut className="size-5 text-error" strokeWidth={1.8} />
              </div>
            }
            title={<span className="text-error">{t('auth.signOut')}</span>}
            onClick={() => {
              onClose();
              signOut.mutate(undefined, {
                onSettled: () => navigate('/logowanie', { replace: true }),
              });
            }}
          />
        </ListGroup>
      </div>
    </Drawer>
  );
}
