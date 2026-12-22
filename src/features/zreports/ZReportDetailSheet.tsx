import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPrint, faCashRegister } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency, formatDate } from '../../lib/format';
import { cn } from '../../lib/utils';
import type { ZReport } from '../../types/schema';

export function ZReportDetailSheet({
  report,
  onClose,
}: {
  report: ZReport | null;
  onClose: () => void;
}) {
  const { t, language } = useTranslation();

  return (
    <Sheet
      open={Boolean(report)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      title={
        <span className="flex items-center gap-2">
          <FontAwesomeIcon icon={faCashRegister} aria-hidden="true" />
          {t('zreports.z_report')}
        </span>
      }
      headerExtra={
        report && (
          <div className="flex items-center gap-3">
            <span className="font-bold text-sm bg-[var(--text-base)] text-[var(--bg-base)] px-2 py-0.5 tracking-widest font-mono">
              {formatDate(report.date, language)}
            </span>
            <span className="font-bold text-xs bg-[var(--muted-bg)] text-[var(--text-base)] border border-[var(--border-brutal)]/40 px-2 py-0.5 tracking-widest font-mono truncate max-w-[150px]">
              ID: {report.id.split('-')[0]}
            </span>
          </div>
        )
      }
      footer={
        report && (
          <Button type="button" className="w-full h-14 text-lg" onClick={() => window.print()}>
            <FontAwesomeIcon icon={faPrint} className="mr-2" aria-hidden="true" />
            {t('zreport_detail.view_receipt')}
          </Button>
        )
      }
    >
      {report && (
        <div className="space-y-6">
          {/* Gross Sales */}
          <div className="bg-[var(--text-base)] text-[var(--bg-base)] p-6 border-2 border-[var(--border-brutal)] flex flex-col items-start gap-1">
            <span className="text-sm opacity-80 font-bold tracking-widest">
              {t('zreports.gross_sales')}
            </span>
            <span className="font-mono font-black text-4xl whitespace-nowrap">
              {formatCurrency(report.grossSales, language)}
            </span>
          </div>

          {/* Tenders */}
          <div className="border-2 border-[var(--border-brutal)] bg-[var(--muted-bg)] p-4 text-[var(--text-base)]">
            <h2 className="font-black text-lg tracking-widest border-b-2 border-[var(--border-brutal)] pb-2 mb-4">
              {t('zreport_detail.tenders')}
            </h2>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm tracking-widest text-[var(--text-muted)]">
                  {t('zreport_detail.card_sales')}
                </span>
                <span className="font-mono font-bold text-lg">
                  {formatCurrency(report.cardSales, language)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm tracking-widest text-[var(--text-muted)]">
                  {t('zreport_detail.vipps')}
                </span>
                <span className="font-mono font-bold text-lg">
                  {formatCurrency(report.vippsSales, language)}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-t border-[var(--border-brutal)]/20">
                <span className="font-bold text-sm tracking-widest text-[var(--text-muted)]">
                  {t('zreport_detail.counted_cash')}
                </span>
                <span className="font-mono font-bold text-lg">
                  {formatCurrency(report.actualCash, language)}
                </span>
              </div>

              <div
                className={cn(
                  'flex justify-between items-center p-3 border-2 font-mono font-bold mt-4',
                  report.cashDifference === 0
                    ? 'border-green-600 bg-green-50 text-green-800 dark:bg-green-950/30 dark:text-green-400'
                    : report.cashDifference < 0
                      ? 'border-red-600 bg-red-100 text-red-800 dark:bg-red-950/30 dark:text-red-400'
                      : 'border-yellow-500 bg-yellow-100 text-yellow-900 dark:bg-yellow-950/30 dark:text-yellow-400'
                )}
              >
                <span className="tracking-widest text-xs font-black font-sans">
                  {report.cashDifference === 0
                    ? t('zreport_detail.perfect_balance')
                    : report.cashDifference < 0
                      ? t('zreports.shortage')
                      : t('zreports.surplus')}
                </span>
                <span className="text-xl">
                  {report.cashDifference > 0 ? '+' : ''}
                  {formatCurrency(report.cashDifference, language)}
                </span>
              </div>
            </div>
          </div>

          {/* VAT Breakdown */}
          <div className="border-2 border-[var(--border-brutal)] bg-[var(--card-bg)] p-4 text-[var(--text-base)]">
            <h2 className="font-black text-lg tracking-widest border-b-2 border-[var(--border-brutal)] pb-2 mb-4">
              {t('zreport_detail.vat_base')}
            </h2>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm tracking-widest text-[var(--text-muted)]">
                  {t('zreport_detail.vat_25')}
                </span>
                <span className="font-mono font-bold">
                  {formatCurrency(report.vat25, language)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm tracking-widest text-[var(--text-muted)]">
                  {t('zreport_detail.vat_15')}
                </span>
                <span className="font-mono font-bold">
                  {formatCurrency(report.vat15, language)}
                </span>
              </div>
              <div className="flex justify-between items-center text-[var(--text-muted)]">
                <span className="font-bold text-sm tracking-widest">
                  {t('zreport_detail.vat_0')}
                </span>
                <span className="font-mono font-bold">
                  {formatCurrency(report.vat0, language)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}
