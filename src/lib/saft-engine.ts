import type { Invoice, ZReport, Settings, Contact, Transaction } from '../types/schema';
import { round2 } from './format';
export { calculateInclusiveVat, type InclusiveVatBreakdown } from './vat';

export interface JournalEntry {
  id: string;
  date: string;
  description: string;
  lines: JournalLine[];
}

export interface JournalLine {
  accountId: string;
  debit: number;
  credit: number;
}

/**
 * Escapes XML special characters so arbitrary company/contact/description values
 * produce well-formed, parseable SAF-T XML.
 */
export function escapeXml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getExpenseAccountId(category: string): string {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes('varekjøp') || normalized.includes('goods') || normalized.includes('inventory')) {
    return '4000';
  }
  if (normalized.includes('frakt') || normalized.includes('shipping') || normalized.includes('transport')) {
    return '7140';
  }
  if (normalized.includes('gebyr') || normalized.includes('bank') || normalized.includes('fee')) {
    return '7770';
  }
  return '6800';
}

export const generateJournalEntries = (
  invoices: Invoice[],
  zreports: ZReport[],
  transactions: Transaction[] = []
): JournalEntry[] => {
  const entries: JournalEntry[] = [];

  // 1. Invoices (Accounts Receivable 1500 vs Sales + Output VAT)
  invoices.forEach((inv) => {
    const lines: JournalLine[] = [];
    let totalCredit = 0;

    inv.items.forEach((item) => {
      const net = round2(item.quantity * item.price);
      const vat = round2(net * (item.vatRate / 100));

      let salesAccount = '3100'; // 0% MVA
      if (item.vatRate === 25) salesAccount = '3000';
      else if (item.vatRate === 15) salesAccount = '3030';

      if (net > 0) {
        lines.push({ accountId: salesAccount, debit: 0, credit: net });
        totalCredit = round2(totalCredit + net);
      }

      if (vat > 0) {
        const vatAccount = item.vatRate === 15 ? '2730' : '2700';
        lines.push({ accountId: vatAccount, debit: 0, credit: vat });
        totalCredit = round2(totalCredit + vat);
      }
    });

    const debitTotal = totalCredit > 0 ? totalCredit : round2(inv.total);
    lines.unshift({ accountId: '1500', debit: debitTotal, credit: 0 });

    entries.push({
      id: `INV-${inv.id}`,
      date: inv.issueDate,
      description: `Faktura ${inv.invoiceNumber ?? inv.id} - ${inv.clientName}`,
      lines,
    });
  });

  // 2. Z-Reports (Bank 1920 + Actual Cash 1900 + Cash Discrepancy 7790 vs Sales + Output VAT)
  zreports.forEach((z) => {
    const lines: JournalLine[] = [];

    const bankAmount = round2(z.cardSales + z.vippsSales);
    const cashDifference = round2(
      z.cashDifference !== undefined ? z.cashDifference : z.actualCash - z.expectedCash
    );
    const actualCash = round2(z.actualCash);

    // Debit Bank (Card + Vipps)
    if (bankAmount > 0) {
      lines.push({ accountId: '1920', debit: bankAmount, credit: 0 });
    }

    // Debit physical cash counted into register (1900)
    if (actualCash > 0) {
      lines.push({ accountId: '1900', debit: actualCash, credit: 0 });
    }

    // Account for cash shortage (debit 7790) or cash surplus (credit 7790)
    if (cashDifference < 0) {
      lines.push({ accountId: '7790', debit: round2(Math.abs(cashDifference)), credit: 0 });
    } else if (cashDifference > 0) {
      lines.push({ accountId: '7790', debit: 0, credit: cashDifference });
    }

    // Sales + Output VAT must equal registered gross sales (bank + expectedCash)
    const vat25 = round2(z.vat25 || 0);
    const vat15 = round2(z.vat15 || 0);
    let net25 = vat25 > 0 ? round2(vat25 / 0.25) : 0;
    let net15 = vat15 > 0 ? round2(vat15 / 0.15) : 0;

    // Ensure targetSalesGross aligns with Debit side minus cashDifference
    const salesCreditTarget = round2(bankAmount + actualCash - cashDifference);
    const targetGross = salesCreditTarget > 0 ? salesCreditTarget : round2(z.grossSales);

    const gross25 = round2(net25 + vat25);
    const gross15 = round2(net15 + vat15);
    let net0 = round2(targetGross - gross25 - gross15);

    // Absorb sub-krone rounding residual if net25/net15 back-calc slightly exceeds gross
    if (net0 < 0) {
      if (net15 >= Math.abs(net0)) {
        net15 = round2(net15 + net0);
        net0 = 0;
      } else if (net25 >= Math.abs(net0)) {
        net25 = round2(net25 + net0);
        net0 = 0;
      } else {
        net0 = 0;
      }
    }

    // Credit Sales
    if (net25 > 0) lines.push({ accountId: '3000', debit: 0, credit: net25 });
    if (net15 > 0) lines.push({ accountId: '3030', debit: 0, credit: net15 });
    if (net0 > 0) lines.push({ accountId: '3100', debit: 0, credit: net0 });

    // Credit Output VAT
    if (vat25 > 0) lines.push({ accountId: '2700', debit: 0, credit: vat25 });
    if (vat15 > 0) lines.push({ accountId: '2730', debit: 0, credit: vat15 });

    const zDate = new Date(z.date);
    const dateLabel = Number.isNaN(zDate.getTime()) ? z.date : fDate(z.date);

    entries.push({
      id: `ZREP-${z.id}`,
      date: z.date,
      description: `Kasseoppgjør Z-Rapport ${dateLabel}`,
      lines,
    });
  });

  // 3. Manual Expense Transactions (excluding auto-posted Z-report cash difference duplicates)
  transactions
    .filter((tx) => {
      if (tx.type !== 'expense') return false;
      const desc = (tx.description ?? '').toLowerCase();
      if (desc.includes('kassedifferanse') && desc.includes('z-rapport')) return false;
      return tx.amount > 0;
    })
    .forEach((tx) => {
      const amount = round2(tx.amount);
      const vatAmount = round2(Math.min(amount, Math.max(0, tx.vatAmount || 0)));
      const netExpense = round2(amount - vatAmount);
      const expenseAccount = getExpenseAccountId(tx.category);
      const lines: JournalLine[] = [];

      if (netExpense > 0) {
        lines.push({ accountId: expenseAccount, debit: netExpense, credit: 0 });
      }
      if (vatAmount > 0) {
        const inputVatAccount = tx.vatRate === 15 ? '2711' : '2710';
        lines.push({ accountId: inputVatAccount, debit: vatAmount, credit: 0 });
      }
      lines.push({ accountId: '1920', debit: 0, credit: amount });

      entries.push({
        id: `EXP-${tx.id}`,
        date: tx.date,
        description: tx.description || `Utgift - ${tx.category}`,
        lines,
      });
    });

  return entries;
};

// Strict YYYY-MM-DD
const fDate = (d: string) => {
  const dn = new Date(d);
  return `${dn.getFullYear()}-${String(dn.getMonth() + 1).padStart(2, '0')}-${String(dn.getDate()).padStart(2, '0')}`;
};

// Strict period decimal separator with 2 decimal places
const fMoney = (m: number) => round2(m).toFixed(2);

export const buildSaftXML = (
  companySettings: Settings,
  journalEntries: JournalEntry[],
  contacts: Contact[]
): string => {
  const customers = contacts.filter((c) => c.relationType !== 'Leverandør');
  const suppliers = contacts.filter((c) => c.relationType === 'Leverandør');

  const totalDebit = round2(
    journalEntries.reduce((sum, je) => sum + je.lines.reduce((s, l) => s + l.debit, 0), 0)
  );
  const totalCredit = round2(
    journalEntries.reduce((sum, je) => sum + je.lines.reduce((s, l) => s + l.credit, 0), 0)
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<AuditFile xmlns="urn:StandardAuditFile-Taxation-Financial:NO" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <Header>
    <AuditFileVersion>1.0</AuditFileVersion>
    <Company>
      <RegistrationNumber>${escapeXml(companySettings.orgNumber)}</RegistrationNumber>
      <Name>${escapeXml(companySettings.companyName)}</Name>
      <Address>
        <StreetName>${escapeXml(companySettings.companyAddress)}</StreetName>
        <City>${escapeXml(companySettings.companyCity)}</City>
        <PostalCode>${escapeXml(companySettings.companyZipCode)}</PostalCode>
        <Country>NO</Country>
      </Address>
    </Company>
  </Header>
  <MasterFiles>
    <GeneralLedgerAccounts>
      <Account><AccountID>1500</AccountID><AccountDescription>Kundefordringer</AccountDescription></Account>
      <Account><AccountID>1900</AccountID><AccountDescription>Kontanter</AccountDescription></Account>
      <Account><AccountID>1920</AccountID><AccountDescription>Bankinnskudd</AccountDescription></Account>
      <Account><AccountID>2400</AccountID><AccountDescription>Leverandørgjeld</AccountDescription></Account>
      <Account><AccountID>2700</AccountID><AccountDescription>Utgående MVA, høy sats</AccountDescription></Account>
      <Account><AccountID>2710</AccountID><AccountDescription>Inngående MVA, høy sats</AccountDescription></Account>
      <Account><AccountID>2711</AccountID><AccountDescription>Inngående MVA, middels sats</AccountDescription></Account>
      <Account><AccountID>2730</AccountID><AccountDescription>Utgående MVA, middels sats</AccountDescription></Account>
      <Account><AccountID>3000</AccountID><AccountDescription>Salgsinntekter 25% MVA</AccountDescription></Account>
      <Account><AccountID>3030</AccountID><AccountDescription>Salgsinntekter 15% MVA</AccountDescription></Account>
      <Account><AccountID>3100</AccountID><AccountDescription>Salgsinntekter avgiftsfritt</AccountDescription></Account>
      <Account><AccountID>4000</AccountID><AccountDescription>Varekjøp</AccountDescription></Account>
      <Account><AccountID>6800</AccountID><AccountDescription>Driftskostnader</AccountDescription></Account>
      <Account><AccountID>7140</AccountID><AccountDescription>Frakt og transportkostnader</AccountDescription></Account>
      <Account><AccountID>7770</AccountID><AccountDescription>Bank- og kortgebyrer</AccountDescription></Account>
      <Account><AccountID>7790</AccountID><AccountDescription>Kassedifferanse</AccountDescription></Account>
    </GeneralLedgerAccounts>
    <Customers>
      ${customers
        .map(
          (c) => `
      <Customer>
        <CustomerID>${escapeXml(c.id)}</CustomerID>
        <Name>${escapeXml(c.name)}</Name>
        <RegistrationNumber>${escapeXml(c.orgNumber)}</RegistrationNumber>
        <Address>
          <StreetName>${escapeXml(c.address ?? '')}</StreetName>
          <City>${escapeXml(c.city ?? '')}</City>
          <PostalCode>${escapeXml(c.zipCode ?? '')}</PostalCode>
        </Address>
      </Customer>`
        )
        .join('\n')}
    </Customers>
    <Suppliers>
      ${suppliers
        .map(
          (s) => `
      <Supplier>
        <SupplierID>${escapeXml(s.id)}</SupplierID>
        <Name>${escapeXml(s.name)}</Name>
        <RegistrationNumber>${escapeXml(s.orgNumber)}</RegistrationNumber>
        <Address>
          <StreetName>${escapeXml(s.address ?? '')}</StreetName>
          <City>${escapeXml(s.city ?? '')}</City>
          <PostalCode>${escapeXml(s.zipCode ?? '')}</PostalCode>
        </Address>
      </Supplier>`
        )
        .join('\n')}
    </Suppliers>
  </MasterFiles>
  <GeneralLedgerEntries>
    <NumberOfEntries>${journalEntries.length}</NumberOfEntries>
    <TotalDebit>${fMoney(totalDebit)}</TotalDebit>
    <TotalCredit>${fMoney(totalCredit)}</TotalCredit>
    ${journalEntries
      .map(
        (je) => `
    <Journal>
      <Transaction>
        <TransactionID>${escapeXml(je.id)}</TransactionID>
        <SystemEntryDate>${fDate(je.date)}</SystemEntryDate>
        <Description>${escapeXml(je.description)}</Description>
        <Lines>
          ${je.lines
            .map(
              (l) => `
          <Line>
            <AccountID>${escapeXml(l.accountId)}</AccountID>
            ${l.debit > 0 ? `<DebitAmount><Amount>${fMoney(l.debit)}</Amount></DebitAmount>` : ''}
            ${l.credit > 0 ? `<CreditAmount><Amount>${fMoney(l.credit)}</Amount></CreditAmount>` : ''}
          </Line>`
            )
            .join('\n')
            .replace(/^\s*[\r\n]/gm, '')}
        </Lines>
      </Transaction>
    </Journal>`
      )
      .join('\n')
      .replace(/^\s*[\r\n]/gm, '')}
  </GeneralLedgerEntries>
</AuditFile>`;

  return xml.trim();
};
