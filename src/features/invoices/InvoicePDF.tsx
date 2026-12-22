import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import type { Invoice, Settings, Contact } from '../../types/schema';
import type { AppLanguage } from '../../store/useAppStore';
import { formatDate } from '../../lib/format';

// Uses built-in PDF Standard Type 1 fonts (Helvetica & Courier) — 100% offline, zero external font fetches
const styles = StyleSheet.create({
  page: {
    padding: 40,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Helvetica',
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 40,
  },
  logoBox: {
    width: '45%',
  },
  logo: {
    maxHeight: 50,
    maxWidth: 200,
    objectFit: 'contain',
  },
  companyNameMassive: {
    fontSize: 24,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
  },
  sellerMeta: {
    fontSize: 10,
    marginTop: 10,
    lineHeight: 1.4,
  },
  metaBox: {
    width: '45%',
    borderWidth: 2,
    borderColor: '#000000',
    padding: 12,
  },
  fakturaTitle: {
    fontSize: 28,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  metaGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  metaLabel: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
  },
  metaValue: {
    fontSize: 10,
    fontFamily: 'Courier',
  },
  buyerSection: {
    marginBottom: 40,
  },
  buyerTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 6,
    textTransform: 'uppercase',
    color: '#666666',
  },
  buyerName: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 4,
  },
  buyerDetail: {
    fontSize: 10,
    marginBottom: 2,
  },
  table: {
    width: '100%',
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#000000',
    marginBottom: 30,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F4F4F5',
    borderBottomWidth: 2,
    borderColor: '#000000',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  colDesc: { width: '40%' },
  colQty: { width: '12%', textAlign: 'right' },
  colUnit: { width: '10%', textAlign: 'right' },
  colPrice: { width: '16%', textAlign: 'right' },
  colVat: { width: '8%', textAlign: 'right' },
  colTotal: { width: '14%', textAlign: 'right' },
  tableHeaderCell: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderColor: '#E5E5E5',
  },
  tableRowZebra: {
    backgroundColor: '#F4F4F5',
  },
  tableCell: {
    fontSize: 10,
  },
  tableCellMono: {
    fontSize: 10,
    fontFamily: 'Courier',
  },
  totalsSection: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 40,
  },
  totalsBox: {
    width: '45%',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  totalLabel: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
  },
  totalValue: {
    fontSize: 10,
    fontFamily: 'Courier',
  },
  vatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderColor: '#E5E5E5',
  },
  vatLabel: {
    fontSize: 9,
    color: '#333333',
  },
  vatValueMono: {
    fontSize: 9,
    fontFamily: 'Courier',
    color: '#333333',
  },
  grandTotalWrap: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#000000',
    padding: 10,
    marginTop: 10,
  },
  grandTotalLabel: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
  },
  grandTotalValue: {
    fontSize: 18,
    fontFamily: 'Courier-Bold',
  },
  footer: {
    position: 'absolute',
    bottom: 40,
    left: 40,
    right: 40,
    borderTopWidth: 2,
    borderColor: '#000000',
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  footerCol: {
    width: '30%',
  },
  footerTitle: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  footerText: {
    fontSize: 8,
    fontFamily: 'Courier',
  },
  footerNote: {
    fontSize: 8,
    fontFamily: 'Helvetica-Oblique',
    marginTop: 8,
  },
});

interface InvoicePDFProps {
  invoice: Invoice;
  settings: Settings;
  contact?: Contact | null;
  t: (path: string) => string;
  language?: AppLanguage;
}

export const InvoicePDF = ({
  invoice,
  settings,
  contact,
  t,
  language = 'no',
}: InvoicePDFProps) => {
  const vatGroups = invoice.items.reduce<
    Record<number, { rate: number; grunnlag: number; mva: number }>
  >((acc, item) => {
    const rate = item.vatRate ?? invoice.taxRate ?? 0;
    const itemNet = item.quantity * item.price;
    const itemVat = itemNet * (rate / 100);

    if (!acc[rate]) {
      acc[rate] = { rate, grunnlag: 0, mva: 0 };
    }
    acc[rate].grunnlag += itemNet;
    acc[rate].mva += itemVat;
    return acc;
  }, {});

  const vatRates = Object.values(vatGroups).toSorted((a, b) => b.rate - a.rate);
  const totalVAT = vatRates.reduce((sum, v) => sum + v.mva, 0);
  const totalSum = invoice.subtotal + totalVAT;
  const invoiceRef = String(invoice.invoiceNumber ?? invoice.id.split('-')[0]);
  const currencySuffix = language === 'en' ? ' NOK' : ' kr';

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoBox}>
            {settings.logoUrl ? (
              <Image src={settings.logoUrl} style={styles.logo} />
            ) : (
              <Text style={styles.companyNameMassive}>{settings.companyName}</Text>
            )}
            <View style={styles.sellerMeta}>
              <Text>{settings.companyAddress}</Text>
              <Text>
                {settings.companyZipCode} {settings.companyCity}
              </Text>
              {settings.orgNumber && (
                <Text>
                  Org.nr: {settings.orgNumber}
                  {settings.orgNumber.includes('MVA') ? '' : ' MVA'}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.metaBox}>
            <Text style={styles.fakturaTitle}>{t('invoice_pdf.title')}</Text>
            <View style={styles.metaGrid}>
              <Text style={styles.metaLabel}>{t('invoice_pdf.invoice_number')}</Text>
              <Text style={styles.metaValue}>{invoiceRef}</Text>
            </View>
            <View style={styles.metaGrid}>
              <Text style={styles.metaLabel}>{t('invoice_pdf.issue_date')}</Text>
              <Text style={styles.metaValue}>{formatDate(invoice.issueDate, language)}</Text>
            </View>
            <View style={styles.metaGrid}>
              <Text style={styles.metaLabel}>{t('invoice_pdf.due_date')}</Text>
              <Text style={styles.metaValue}>{formatDate(invoice.dueDate, language)}</Text>
            </View>
          </View>
        </View>

        {/* Buyer Info */}
        <View style={styles.buyerSection}>
          <Text style={styles.buyerTitle}>{t('invoice_pdf.billed_to')}</Text>
          <Text style={styles.buyerName}>{invoice.clientName}</Text>
          {contact?.address && <Text style={styles.buyerDetail}>{contact.address}</Text>}
          {(contact?.zipCode || contact?.city) && (
            <Text style={styles.buyerDetail}>
              {contact.zipCode ?? ''} {contact.city ?? ''}
            </Text>
          )}
          {contact?.orgNumber && (
            <Text style={styles.buyerDetail}>Org.nr: {contact.orgNumber}</Text>
          )}
          {invoice.clientEmail && <Text style={styles.buyerDetail}>{invoice.clientEmail}</Text>}
        </View>

        {/* Line Items Table */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderCell, styles.colDesc]}>{t('invoice_pdf.desc')}</Text>
            <Text style={[styles.tableHeaderCell, styles.colQty]}>{t('invoice_pdf.qty')}</Text>
            <Text style={[styles.tableHeaderCell, styles.colUnit]}>{t('invoice_pdf.unit')}</Text>
            <Text style={[styles.tableHeaderCell, styles.colPrice]}>{t('invoice_pdf.price')}</Text>
            <Text style={[styles.tableHeaderCell, styles.colVat]}>{t('invoice_pdf.vat_pct')}</Text>
            <Text style={[styles.tableHeaderCell, styles.colTotal]}>{t('invoice_pdf.sum')}</Text>
          </View>

          {invoice.items.map((item, idx) => {
            const sumRow = item.quantity * item.price;
            return (
              <View
                key={item.id || idx}
                style={idx % 2 === 1 ? [styles.tableRow, styles.tableRowZebra] : styles.tableRow}
              >
                <Text style={[styles.tableCell, styles.colDesc]}>{item.description}</Text>
                <Text style={[styles.tableCellMono, styles.colQty]}>{item.quantity}</Text>
                <Text style={[styles.tableCell, styles.colUnit]}>{t('inventory.unit_default')}</Text>
                <Text style={[styles.tableCellMono, styles.colPrice]}>{item.price.toFixed(2)}</Text>
                <Text style={[styles.tableCellMono, styles.colVat]}>{item.vatRate}%</Text>
                <Text style={[styles.tableCellMono, styles.colTotal]}>{sumRow.toFixed(2)}</Text>
              </View>
            );
          })}
        </View>

        {/* Totals */}
        <View style={styles.totalsSection}>
          <View style={styles.totalsBox}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>{t('invoice_pdf.sum_ex_vat')}</Text>
              <Text style={styles.totalValue}>
                {invoice.subtotal.toFixed(2)}
                {currencySuffix}
              </Text>
            </View>

            {vatRates.map((v) => (
              <View key={v.rate} style={styles.vatRow}>
                <Text style={styles.vatLabel}>
                  {t('invoice_pdf.vat_base')} {v.rate}% ({v.grunnlag.toFixed(2)})
                </Text>
                <Text style={styles.vatValueMono}>
                  {v.mva.toFixed(2)}
                  {currencySuffix}
                </Text>
              </View>
            ))}

            <View style={styles.grandTotalWrap}>
              <Text style={styles.grandTotalLabel}>{t('invoice_pdf.amount_due')}</Text>
              <Text style={styles.grandTotalValue}>
                {totalSum.toFixed(2)}
                {currencySuffix}
              </Text>
            </View>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.footerCol}>
            <Text style={styles.footerTitle}>{t('invoice_pdf.payment_info')}</Text>
            <Text style={styles.footerText}>
              {t('invoice_pdf.bank_account')} {settings.bankAccount || t('invoice_pdf.pending')}
            </Text>
            <Text style={styles.footerText}>
              KID: {invoiceRef.replace(/\D/g, '') || '-'}
            </Text>
          </View>
          <View style={styles.footerCol}>
            {settings.vippsNumber && (
              <>
                <Text style={styles.footerTitle}>Vipps</Text>
                <Text style={styles.footerText}>{settings.vippsNumber}</Text>
              </>
            )}
          </View>
          <View style={styles.footerCol}>
            <Text style={styles.footerTitle}>{t('invoice_pdf.company')}</Text>
            <Text style={styles.footerText}>{settings.companyName}</Text>
            <Text style={styles.footerText}>Org.nr: {settings.orgNumber}</Text>
            {settings.defaultNote && <Text style={styles.footerNote}>{settings.defaultNote}</Text>}
          </View>
        </View>
      </Page>
    </Document>
  );
};
