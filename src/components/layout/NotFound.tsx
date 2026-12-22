import { Link } from 'react-router-dom';
import { Button } from '../ui/button';
import { useTranslation } from '../../lib/i18n';

export function NotFound() {
  const { t } = useTranslation();

  return (
    <div className="max-w-xl mx-auto py-16">
      <div className="bg-[var(--card-bg)] border-4 border-[var(--border-brutal)] p-8 shadow-[8px_8px_0_0_var(--shadow-brutal)] space-y-6">
        <h1 className="text-3xl font-black tracking-widest border-b-4 border-[var(--border-brutal)] pb-3">
          {t('app.not_found_title')}
        </h1>
        <p className="font-bold text-[var(--text-muted)]">{t('app.not_found_description')}</p>
        <Button asChild>
          <Link to="/">{t('app.not_found_back')}</Link>
        </Button>
      </div>
    </div>
  );
}
