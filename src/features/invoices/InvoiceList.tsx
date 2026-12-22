import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCheckCircle,
  faClock,
  faTimesCircle,
  faPlus,
  faChevronDown,
  faChevronRight,
} from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency, formatDate, formatMonthYear } from '../../lib/format';
import { api } from '../../lib/api';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { InvoiceDetailSheet } from './InvoiceDetailSheet';
import type { Invoice } from '../../types/schema';

export function InvoiceList() {
  const { t, language } = useTranslation();
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);

  const { data: invoices, isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.invoices.list(),
  });

  const selectedInvoice = useMemo(
    () => invoices?.find((inv) => inv.id === selectedInvoiceId) ?? null,
    [invoices, selectedInvoiceId]
  );

  const groupedData = useMemo(() => {
    const groups: Record<string, Invoice[]> = {};
    if (!invoices) return groups;
    invoices.forEach((inv) => {
      const monthLabel = formatMonthYear(inv.issueDate, language);
      if (!groups[monthLabel]) groups[monthLabel] = [];
      groups[monthLabel].push(inv);
    });
    return groups;
  }, [invoices, language]);

  const currentMonthKey = formatMonthYear(new Date(), language);
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});

  const isMonthExpanded = (month: string) => {
    if (month in expandedMonths) return expandedMonths[month];
    return month === currentMonthKey;
  };

  const toggleMonth = (month: string) =>
    setExpandedMonths((prev) => ({ ...prev, [month]: !isMonthExpanded(month) }));

  if (isLoading) {
    return (
      <div className="text-xl font-bold animate-pulse" role="status">
        {t('invoices.loading')}
      </div>
    );
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'paid':
        return (
          <>
            <FontAwesomeIcon
              icon={faCheckCircle}
              className="text-green-600 dark:text-green-400 text-3xl"
              aria-hidden="true"
            />
            <span className="sr-only">{t('invoices.status_paid')}</span>
          </>
        );
      case 'sent':
        return (
          <>
            <FontAwesomeIcon
              icon={faClock}
              className="text-yellow-500 dark:text-yellow-400 text-3xl"
              aria-hidden="true"
            />
            <span className="sr-only">{t('invoices.status_sent')}</span>
          </>
        );
      case 'overdue':
        return (
          <>
            <FontAwesomeIcon
              icon={faTimesCircle}
              className="text-red-600 dark:text-red-400 text-3xl"
              aria-hidden="true"
            />
            <span className="sr-only">{t('invoices.status_overdue')}</span>
          </>
        );
      default:
        return (
          <>
            <FontAwesomeIcon icon={faClock} className="text-zinc-400 text-3xl" aria-hidden="true" />
            <span className="sr-only">{t('invoices.status_unknown')}</span>
          </>
        );
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex justify-between items-center border-b-4 border-[var(--border-brutal)] pb-3 gap-4">
        <h1 className="text-3xl font-black tracking-widest">{t('invoices.title')}</h1>
        <Button asChild>
          <Link to="/invoices/new">
            <FontAwesomeIcon icon={faPlus} className="mr-2" aria-hidden="true" />
            {t('invoices.new_invoice')}
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-6">
        {Object.entries(groupedData).map(([month, invs]) => {
          const expanded = isMonthExpanded(month);
          return (
            <div key={month} className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => toggleMonth(month)}
                aria-expanded={expanded}
                className="bg-[var(--text-base)] text-[var(--bg-base)] px-4 py-3 font-black text-xl tracking-widest text-left flex justify-between items-center active:scale-[0.99] transition-transform border-4 border-[var(--border-brutal)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
              >
                <span>{month}</span>
                <FontAwesomeIcon
                  icon={expanded ? faChevronDown : faChevronRight}
                  aria-hidden="true"
                />
              </button>

              {expanded && (
                <div className="flex flex-col gap-4 pl-3 border-l-4 border-[var(--border-brutal)] ml-1.5">
                  {invs.map((invoice) => (
                    <button
                      type="button"
                      key={invoice.id}
                      onClick={() => setSelectedInvoiceId(invoice.id)}
                      className="w-full text-left active:scale-[0.99] transition-transform duration-100 ease-in-out block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
                    >
                      <Card className="hover:bg-[var(--muted-bg)] border-2 border-[var(--border-brutal)] transition-colors w-full">
                        <CardContent className="p-5 flex flex-col gap-3">
                          <div className="flex items-center gap-3">
                            <div className="shrink-0 leading-none">
                              {getStatusIcon(invoice.status)}
                            </div>
                            <h2 className="font-bold text-xl leading-none truncate w-full text-[var(--text-base)]">
                              {invoice.clientName}
                            </h2>
                          </div>
                          <div className="flex justify-between items-center text-sm font-bold text-[var(--text-muted)] tracking-widest pt-1">
                            <span className="font-mono">
                              #{invoice.invoiceNumber ?? invoice.id.split('-')[0]}
                            </span>
                            <span>
                              {t('invoices.due')} {formatDate(invoice.dueDate, language)}
                            </span>
                          </div>
                          <div className="flex justify-end pt-3 border-t-2 border-[var(--border-brutal)]/15 mt-1">
                            <div className="text-3xl font-black font-mono tracking-tight text-[var(--text-base)]">
                              {formatCurrency(invoice.total, language)}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {invoices?.length === 0 && (
          <div className="p-8 text-center border-4 border-[var(--border-brutal)] border-dashed font-black tracking-widest text-xl text-[var(--text-muted)]">
            {t('invoices.no_invoices')}
          </div>
        )}
      </div>

      <InvoiceDetailSheet
        invoice={selectedInvoice}
        onClose={() => setSelectedInvoiceId(null)}
      />
    </div>
  );
}
