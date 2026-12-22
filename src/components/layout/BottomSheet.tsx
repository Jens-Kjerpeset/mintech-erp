import { NavLink } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../lib/i18n';
import { Sheet } from '../ui/sheet';
import { NAV_ITEMS } from './AppLayout';
import { cn } from '../../lib/utils';

export function BottomSheet() {
  const isBottomSheetOpen = useAppStore((state) => state.isBottomSheetOpen);
  const setBottomSheetOpen = useAppStore((state) => state.setBottomSheetOpen);
  const { t } = useTranslation();

  return (
    <Sheet
      open={isBottomSheetOpen}
      onOpenChange={setBottomSheetOpen}
      title={t('nav.menu_title')}
    >
      <nav aria-label={t('nav.menu_title')}>
        <ul className="flex flex-col gap-3 list-none p-0 m-0">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={() => setBottomSheetOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-4 text-xl font-bold tracking-wide border-2 border-[var(--border-brutal)] p-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]',
                    isActive
                      ? 'bg-[var(--text-base)] text-[var(--bg-base)]'
                      : 'bg-[var(--card-bg)] text-[var(--text-base)] hover:bg-[var(--muted-bg)]'
                  )
                }
              >
                <FontAwesomeIcon icon={item.icon} className="w-6 shrink-0" aria-hidden="true" />
                <span>{t(item.labelKey)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </Sheet>
  );
}
