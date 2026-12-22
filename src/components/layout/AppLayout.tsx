import { useEffect, useState } from 'react';
import { Outlet, Link, NavLink } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBars,
  faHome,
  faFileInvoice,
  faUsers,
  faBox,
  faCashRegister,
  faBookJournalWhills,
  faCog,
} from '@fortawesome/free-solid-svg-icons';
import { Button } from '../ui/button';
import { useAppStore } from '../../store/useAppStore';
import { BottomSheet } from './BottomSheet';
import { api } from '../../lib/api';
import { useTranslation } from '../../lib/i18n';
import { cn } from '../../lib/utils';

export const NAV_ITEMS = [
  { to: '/', labelKey: 'nav.dashboard', icon: faHome, end: true },
  { to: '/invoices', labelKey: 'nav.invoices', icon: faFileInvoice, end: false },
  { to: '/contacts', labelKey: 'nav.contacts', icon: faUsers, end: false },
  { to: '/inventory', labelKey: 'nav.inventory', icon: faBox, end: false },
  { to: '/zreports', labelKey: 'nav.pos', icon: faCashRegister, end: false },
  { to: '/hovedbok', labelKey: 'nav.ledger', icon: faBookJournalWhills, end: false },
  { to: '/settings', labelKey: 'nav.settings', icon: faCog, end: false },
] as const;

export function AppLayout() {
  const queryClient = useQueryClient();
  const isBottomSheetOpen = useAppStore((state) => state.isBottomSheetOpen);
  const toggleBottomSheet = useAppStore((state) => state.toggleBottomSheet);
  const theme = useAppStore((state) => state.theme);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const language = useAppStore((state) => state.language);
  const { t } = useTranslation();
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.settings.get(),
  });

  // Seed deterministic demo dataset on first boot and refresh all queries if newly seeded
  useEffect(() => {
    let active = true;
    void api
      .seedDataIfNeeded()
      .then((didSeed) => {
        if (didSeed && active) {
          return queryClient.invalidateQueries();
        }
        return undefined;
      })
      .catch((err: unknown) => {
        console.error('Database seeding failed:', err);
      });
    return () => {
      active = false;
    };
  }, [queryClient]);

  useEffect(() => {
    if (settings?.language === 'no' || settings?.language === 'en') {
      setLanguage(settings.language);
    }
  }, [settings?.language, setLanguage]);

  // Synchronize theme preference ('system' | 'light' | 'dark') with <meta name="color-scheme"> and <html> classes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolved =
        theme === 'dark' || theme === 'light'
          ? theme
          : mediaQuery.matches
            ? 'dark'
            : 'light';

      const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
      if (meta) {
        meta.content = theme === 'system' ? 'light dark' : theme;
      }

      document.documentElement.classList.toggle('dark', resolved === 'dark');
      document.documentElement.classList.toggle('light', resolved === 'light');
    };

    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const showLogo = Boolean(settings?.logoUrl && settings.logoUrl !== failedLogoUrl);

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-base)] flex flex-col md:flex-row">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--text-base)] focus:text-[var(--bg-base)] focus:font-bold focus:border-2 focus:border-[var(--border-brutal)]"
      >
        {t('app.skip_to_content')}
      </a>

      {/* Persistent Desktop Sidebar (md and up) */}
      <aside className="hidden md:flex md:flex-col w-64 shrink-0 border-r-4 border-[var(--border-brutal)] bg-[var(--card-bg)] sticky top-0 h-dvh">
        <div className="h-16 px-5 border-b-4 border-[var(--border-brutal)] flex items-center">
          <Link
            to="/"
            className="flex items-center gap-3 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
          >
            {showLogo && settings?.logoUrl && (
              <img
                src={settings.logoUrl}
                alt={`${settings.companyName || 'Mintech'} logo`}
                width={32}
                height={32}
                decoding="async"
                className="h-8 w-8 object-contain shrink-0 rounded-sm"
                onError={() => setFailedLogoUrl(settings.logoUrl)}
              />
            )}
            <span className="font-black text-xl tracking-tighter text-[var(--text-base)] truncate max-w-[160px]">
              {settings?.companyName || 'Mintech'}
            </span>
          </Link>
        </div>

        <nav aria-label={t('nav.primary')} className="flex-1 overflow-y-auto p-4">
          <ul className="flex flex-col gap-2 list-none p-0 m-0">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-4 py-3 font-bold tracking-wide border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]',
                      isActive
                        ? 'bg-[var(--text-base)] text-[var(--bg-base)] border-[var(--border-brutal)] shadow-[2px_2px_0_0_var(--shadow-brutal)]'
                        : 'bg-[var(--card-bg)] text-[var(--text-base)] border-transparent hover:border-[var(--border-brutal)] hover:bg-[var(--muted-bg)]'
                    )
                  }
                >
                  <FontAwesomeIcon icon={item.icon} className="w-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t(item.labelKey)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      {/* Mobile Top Header (< md) */}
      <header className="md:hidden fixed top-0 inset-x-0 z-30 h-16 bg-[var(--card-bg)] border-b-2 border-[var(--border-brutal)] flex items-center justify-between px-4">
        <Link
          to="/"
          className="flex items-center gap-3 transition-opacity active:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
        >
          {showLogo && settings?.logoUrl && (
            <img
              src={settings.logoUrl}
              alt={`${settings.companyName || 'Mintech'} logo`}
              width={32}
              height={32}
              decoding="async"
              className="h-8 w-8 object-contain shrink-0 rounded-sm"
              onError={() => setFailedLogoUrl(settings.logoUrl)}
            />
          )}
          <span className="font-black text-xl tracking-tighter text-[var(--text-base)] truncate max-w-[200px]">
            {settings?.companyName || 'Mintech'}
          </span>
        </Link>
        <Button
          variant="default"
          size="icon"
          onClick={toggleBottomSheet}
          aria-label={t('nav.open_menu')}
          aria-expanded={isBottomSheetOpen}
        >
          <FontAwesomeIcon icon={faBars} aria-hidden="true" />
        </Button>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 pt-20 md:pt-8 px-4 md:px-8 pb-8 max-w-7xl mx-auto w-full focus:outline-none"
      >
        <Outlet />
      </main>

      {/* Mobile Navigation Sheet */}
      <BottomSheet />
    </div>
  );
}
