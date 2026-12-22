import type { AppLanguage } from '../store/useAppStore';

export function getLocale(language: AppLanguage): string {
  return language === 'en' ? 'en-GB' : 'nb-NO';
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatNumber(
  value: number,
  language: AppLanguage,
  options?: Intl.NumberFormatOptions
): string {
  return value.toLocaleString(getLocale(language), options);
}

export function formatCurrency(
  value: number,
  language: AppLanguage,
  fractionDigits?: number
): string {
  const options: Intl.NumberFormatOptions | undefined =
    fractionDigits !== undefined
      ? { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }
      : { maximumFractionDigits: 2 };
  const formatted = value.toLocaleString(getLocale(language), options);
  return language === 'en' ? `NOK ${formatted}` : `${formatted} kr`;
}

export function formatDate(date: string | Date, language: AppLanguage): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(getLocale(language));
}

export function formatMonthYear(date: string | Date, language: AppLanguage): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const raw = d.toLocaleString(getLocale(language), { month: 'long', year: 'numeric' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
