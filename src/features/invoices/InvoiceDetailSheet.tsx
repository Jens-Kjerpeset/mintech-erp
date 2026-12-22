import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFilePdf, faCheck, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency, formatDate } from '../../lib/format';
import { cn } from '../../lib/utils';
import type { Invoice } from '../../types/schema';

export function InvoiceDetailSheet({
  invoice,
  onClose,
}: {
  invoice: Invoice | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { t, language } = useTranslation();
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.settings.get(),
  });
  const { data: contacts } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => api.contacts.list(),
  });

  const currentContact = contacts?.find((c) => c.name === invoice?.clientName) ?? null;

  const updateMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.invoices.update(id, { status: 'paid' });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });

  const handleMarkAsPaid = () => {
    if (invoice) {
      updateMutation.mutate(invoice.id);
    }
  };

  // Dynamically load @react-pdf/renderer + InvoicePDF ONLY when clicked
  const handleDownloadPDF = async () => {
    if (!invoice || !settings) return;
    setPdfError(null);
    try {
      setIsGenerating(true);
      const [{ pdf }, { InvoicePDF }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('./InvoicePDF'),
      ]);

      const doc = (
        <InvoicePDF
          invoice={invoice}
          settings={settings}
          contact={currentContact}
          t={t}
          language={language}
        />
      );
      const blob = await pdf(doc).toBlob();
      const invoiceRef = String(invoice.invoiceNumber ?? invoice.id.split('-')[0]);
      const filename = `Faktura-${invoiceRef}.pdf`;
      const file = new File([blob], filename, { type: 'application/pdf' });

      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${t('invoice_pdf.title')} ${invoiceRef}`,
          files: [file],
        });
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 100);
      }
    } catch (err: unknown) {
      console.error('PDF generation failed:', err);
      setPdfError(t('invoice_detail.pdf_error'));
    } finally {
      setIsGenerating(false);
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'paid':
        return t('invoices.status_paid');
      case 'sent':
        return t('invoices.status_sent');
      case 'overdue':
        return t('invoices.status_overdue');
      default:
        return status;
    }
  };

  const invoiceRef = invoice ? String(invoice.invoiceNumber ?? invoice.id.split('-')[0]) : '';

  return (
    <Sheet
      open={Boolean(invoice)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setPdfError(null);
          onClose();
        }
      }}
      title={invoice?.clientName ?? ''}
      headerExtra={
        invoice && (
          <div className="flex items-center gap-3">
            <span className="font-bold text-xs bg-[var(--text-base)] text-[var(--bg-base)] px-2 py-1 tracking-widest font-mono">
              #{invoiceRef}
            </span>
            <span
              className={cn(
                'font-bold text-xs px-2 py-1 tracking-widest border-2',
                invoice.status === 'paid'
                  ? 'border-green-600 text-green-700 bg-green-50 dark:bg-green-950/30 dark:text-green-400'
                  : invoice.status === 'overdue'
                    ? 'border-red-600 text-red-700 bg-red-50 dark:bg-red-950/30 dark:text-red-400'
                    : 'border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-950/30 dark:text-yellow-400'
              )}
            >
              {getStatusLabel(invoice.status)}
            </span>
          </div>
        )
      }
      footer={
        invoice && (
          <div className="space-y-3">
            {pdfError && (
              <p role="alert" className="text-red-600 dark:text-red-400 font-bold text-xs">
                {pdfError}
              </p>
            )}
            <Button
              variant="outline"
              className="w-full text-lg h-14"
              disabled={isGenerating || !settings}
              onClick={() => {
                void handleDownloadPDF();
              }}
            >
              {isGenerating ? (
                <>
                  <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
                  {t('invoice_detail.generating_pdf')}
                </>
              ) : (
                <>
                  <FontAwesomeIcon icon={faFilePdf} className="mr-2" aria-hidden="true" />
                  {t('invoice_detail.download_pdf')}
                </>
              )}
            </Button>

            {invoice.status !== 'paid' && (
              <Button
                className="w-full text-lg h-14"
                onClick={handleMarkAsPaid}
                disabled={updateMutation.isPending}
              >
                {updateMutation.isPending ? (
                  <>
                    <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
                    {t('invoice_detail.updating')}
                  </>
                ) : (
                  <>
                    <FontAwesomeIcon icon={faCheck} className="mr-2" aria-hidden="true" />
                    {t('invoice_detail.mark_paid')}
                  </>
                )}
              </Button>
            )}
          </div>
        )
      }
    >
      {invoice && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 bg-[var(--muted-bg)] p-4 border-2 border-[var(--border-brutal)]">
            <div>
              <span className="block font-bold text-xs text-[var(--text-muted)] tracking-widest">
                {t('invoice_detail.issue_date')}
              </span>
              <span className="font-mono font-bold text-lg">
                {formatDate(invoice.issueDate, language)}
              </span>
            </div>
            <div>
              <span className="block font-bold text-xs text-[var(--text-muted)] tracking-widest">
                {t('invoice_detail.due_date')}
              </span>
              <span className="font-mono font-bold text-lg">
                {formatDate(invoice.dueDate, language)}
              </span>
            </div>
          </div>

          <div className="border-4 border-[var(--border-brutal)]">
            <div className="bg-[var(--text-base)] text-[var(--bg-base)] p-3 font-bold tracking-widest text-sm flex justify-between">
              <span>{t('invoice_detail.line_items')}</span>
            </div>
            <div className="divide-y-2 divide-[var(--border-brutal)]">
              {invoice.items.map((item) => (
                <div key={item.id} className="p-3 bg-[var(--card-bg)]">
                  <div className="font-bold">{item.description}</div>
                  <div className="flex justify-between items-center mt-2 text-sm">
                    <span className="text-[var(--text-muted)] font-bold">
                      {item.quantity} × {formatCurrency(item.price, language)} ({item.vatRate}%)
                    </span>
                    <span className="font-mono font-bold text-lg">
                      {formatCurrency(item.quantity * item.price, language)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-[var(--muted-bg)] p-4 space-y-2 border-t-2 border-[var(--border-brutal)] font-mono">
              <div className="flex justify-between items-center text-sm font-bold text-[var(--text-muted)]">
                <span className="font-sans tracking-widest">{t('invoice_detail.subtotal')}</span>
                <span>{formatCurrency(invoice.subtotal, language)}</span>
              </div>
              <div className="flex justify-between items-center text-sm font-bold text-[var(--text-muted)] border-b border-[var(--border-brutal)]/20 pb-2">
                <span className="font-sans tracking-widest">
                  {t('invoice_detail.vat')} ({invoice.taxRate}%)
                </span>
                <span>{formatCurrency(invoice.total - invoice.subtotal, language)}</span>
              </div>
              <div className="flex justify-between items-center text-xl font-black pt-2">
                <span className="font-sans tracking-widest text-lg">{t('invoice_detail.total')}</span>
                <span>{formatCurrency(invoice.total, language)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}
