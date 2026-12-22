import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { ModalDialog } from '../../components/ui/sheet';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faCashRegister } from '@fortawesome/free-solid-svg-icons';
import { ZReportForm } from './ZReportForm';
import { ZReportDetailSheet } from './ZReportDetailSheet';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency, formatDate } from '../../lib/format';
import { cn } from '../../lib/utils';

export function ZReportList() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const { t, language } = useTranslation();

  const { data: reports, isLoading } = useQuery({
    queryKey: ['zreports'],
    queryFn: () => api.zreports.list(),
  });

  const sortedReports = useMemo(
    () =>
      reports?.toSorted((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()) ?? [],
    [reports]
  );

  const selectedReport = useMemo(
    () => sortedReports.find((r) => r.id === selectedReportId) ?? null,
    [sortedReports, selectedReportId]
  );

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b-4 border-[var(--border-brutal)] pb-4 gap-4">
        <h1 className="text-3xl font-black tracking-widest">{t('zreports.title')}</h1>

        <Button type="button" size="lg" onClick={() => setIsModalOpen(true)}>
          <FontAwesomeIcon icon={faPlus} className="mr-2" aria-hidden="true" />
          {t('zreports.new_report')}
        </Button>

        <ModalDialog
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          maxWidthClassName="max-w-2xl"
          title={
            <>
              <FontAwesomeIcon icon={faCashRegister} aria-hidden="true" />
              {t('zreports.z_report')}
            </>
          }
        >
          <ZReportForm onSuccess={() => setIsModalOpen(false)} />
        </ModalDialog>
      </div>

      {isLoading ? (
        <div className="text-xl font-bold animate-pulse" role="status">
          {t('zreports.loading')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedReports.map((report) => (
            <button
              type="button"
              key={report.id}
              onClick={() => setSelectedReportId(report.id)}
              className="w-full text-left active:scale-[0.98] transition-transform duration-100 ease-in-out block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
            >
              <Card className="hover:bg-[var(--muted-bg)] transition-colors border-2 border-[var(--border-brutal)] w-full h-full">
                <CardContent className="p-6">
                  <div className="flex justify-between items-center mb-4 border-b-2 border-[var(--border-brutal)] pb-4">
                    <div className="flex items-center gap-3 font-black text-xl">
                      {formatDate(report.date, language)}
                    </div>
                    <span className="font-bold text-[10px] bg-[var(--text-base)] text-[var(--bg-base)] px-2 py-1 tracking-widest truncate max-w-[90px] font-mono">
                      ID: {report.id.split('-')[0]}
                    </span>
                  </div>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center text-lg">
                      <span className="font-bold tracking-wider text-[var(--text-muted)]">
                        {t('zreports.gross_sales')}
                      </span>
                      <span className="font-mono font-black text-xl">
                        {formatCurrency(report.grossSales, language)}
                      </span>
                    </div>

                    <div
                      className={cn(
                        'flex justify-between items-center p-3 border-2 font-mono font-bold transition-colors',
                        report.cashDifference === 0
                          ? 'border-green-600 bg-green-50 text-green-800 dark:bg-green-950/50 dark:border-green-700 dark:text-green-400'
                          : report.cashDifference < 0
                            ? 'border-red-600 bg-red-50 text-red-800 dark:bg-red-950/50 dark:border-red-700 dark:text-red-400'
                            : 'border-yellow-500 bg-yellow-50 text-yellow-900 dark:bg-yellow-950/50 dark:border-yellow-700 dark:text-yellow-400'
                      )}
                    >
                      <span className="tracking-widest text-xs font-black font-sans">
                        {report.cashDifference === 0
                          ? t('zreports.balanced')
                          : report.cashDifference < 0
                            ? t('zreports.shortage')
                            : t('zreports.surplus')}
                      </span>
                      <span>
                        {report.cashDifference > 0 ? '+' : ''}
                        {formatCurrency(report.cashDifference, language)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}

          {sortedReports.length === 0 && (
            <div className="col-span-full p-8 text-center border-4 border-[var(--border-brutal)] border-dashed font-black tracking-widest text-xl text-[var(--text-muted)]">
              {t('zreports.no_reports')}
            </div>
          )}
        </div>
      )}

      <ZReportDetailSheet
        report={selectedReport}
        onClose={() => setSelectedReportId(null)}
      />
    </div>
  );
}
