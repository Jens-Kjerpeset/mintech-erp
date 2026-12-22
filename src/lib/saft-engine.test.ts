import { describe, it, expect } from 'vitest';
import {
  buildSaftXML,
  calculateInclusiveVat,
  escapeXml,
  generateJournalEntries,
} from './saft-engine';
import type { Contact, Invoice, Settings, Transaction, ZReport } from '../types/schema';

const baseSettings: Settings = {
  id: 'default',
  companyName: 'Kotta & Co <Bergen>',
  orgNumber: '987 654 321 MVA',
  companyAddress: 'Bryggen 1 & 2',
  companyZipCode: '5003',
  companyCity: 'Bergen',
  bankAccount: '1234.56.78901',
  iban: '',
  swift: '',
  vippsNumber: '',
  logoUrl: '',
  defaultCreditDays: 14,
  nextInvoiceNumber: 10001,
  defaultNote: '',
  priceDisplay: 'ExVat',
  mvaTerm: 'BiMonthly',
  fiscalYear: '2026',
  psd2Connected: false,
  izettleConnected: false,
  altinnConnected: false,
  language: 'no',
};

describe('SAF-T Financial Engine', () => {
  it('Test Case 1: The Standard Z-Report', () => {
    const zreport: ZReport = {
      id: 'z1',
      date: new Date().toISOString(),
      grossSales: 10000,
      cardSales: 10000,
      vippsSales: 0,
      cashSales: 0,
      expectedCash: 0,
      actualCash: 0,
      cashDifference: 0,
      vat25: 1000,
      vat15: 600,
      vat0: 0,
      receiptUrl: '',
      status: 'completed',
    };

    const entries = generateJournalEntries([], [zreport]);
    expect(entries.length).toBe(1);

    const je = entries[0];
    const net25Line = je.lines.find((l) => l.accountId === '3000');
    expect(net25Line).toBeDefined();
    expect(net25Line?.credit).toBe(4000);

    const net15Line = je.lines.find((l) => l.accountId === '3030');
    expect(net15Line).toBeDefined();
    expect(net15Line?.credit).toBe(4000);
  });

  it('Test Case 2: The 0% VAT Deduction (The Trap)', () => {
    const zreport: ZReport = {
      id: 'z2',
      date: new Date().toISOString(),
      grossSales: 5000,
      cardSales: 5000,
      vippsSales: 0,
      cashSales: 0,
      expectedCash: 0,
      actualCash: 0,
      cashDifference: 0,
      vat25: 0,
      vat15: 0,
      vat0: 0,
      receiptUrl: '',
      status: 'completed',
    };

    const entries = generateJournalEntries([], [zreport]);
    const je = entries[0];

    const net0Line = je.lines.find((l) => l.accountId === '3100');
    expect(net0Line).toBeDefined();
    expect(net0Line?.credit).toBe(5000);
  });

  it('Test Case 3: The Double-Entry Ledger Balance', () => {
    const invoices: Invoice[] = [
      {
        id: 'inv1',
        clientName: 'Test Client',
        issueDate: new Date().toISOString(),
        dueDate: new Date().toISOString(),
        items: [
          { id: 'i1', productId: 'p1', description: 'Item 1', quantity: 2, price: 1000, vatRate: 25 },
          { id: 'i2', productId: 'p2', description: 'Item 2', quantity: 1, price: 500, vatRate: 15 },
          { id: 'i3', productId: 'p3', description: 'Item 3', quantity: 1, price: 200, vatRate: 0 },
        ],
        subtotal: 2700,
        taxRate: 0,
        total: 3275,
        status: 'sent',
      },
    ];

    const zreports: ZReport[] = [
      {
        id: 'z3',
        date: new Date().toISOString(),
        grossSales: 15750,
        cardSales: 15000,
        vippsSales: 0,
        cashSales: 750,
        expectedCash: 750,
        actualCash: 750,
        cashDifference: 0,
        vat25: 2000,
        vat15: 300,
        vat0: 0,
        receiptUrl: '',
        status: 'completed',
      },
    ];

    const entries = generateJournalEntries(invoices, zreports);
    expect(entries.length).toBe(2);

    entries.forEach((je) => {
      const totalDebit = je.lines.reduce((sum, line) => sum + line.debit, 0);
      const totalCredit = je.lines.reduce((sum, line) => sum + line.credit, 0);

      expect(totalDebit).toBeGreaterThan(0);
      expect(totalDebit).toBe(totalCredit);
    });
  });

  it('Test Case 4: Inclusive Z-Report VAT Math (25/125 and 15/115)', () => {
    // 1000 kr gross at 25% => 200 kr VAT, 800 kr net
    const full25 = calculateInclusiveVat(1000, 100, 0, 0);
    expect(full25.vat25).toBe(200);
    expect(full25.net25).toBe(800);
    expect(full25.vat15).toBe(0);

    // 1150 kr gross at 15% => 150 kr VAT, 1000 kr net
    const full15 = calculateInclusiveVat(1150, 0, 100, 0);
    expect(full15.vat15).toBe(150);
    expect(full15.net15).toBe(1000);
    expect(full15.vat25).toBe(0);

    // Mixed 20% @ 25%, 80% @ 15% on 10,000 kr
    const mixed = calculateInclusiveVat(10000, 20, 80, 0);
    expect(mixed.gross25).toBe(2000);
    expect(mixed.vat25).toBe(400); // 2000 * 25 / 125
    expect(mixed.gross15).toBe(8000);
    expect(mixed.vat15).toBe(1043.48); // 8000 * 15 / 115
    expect(mixed.net25 + mixed.vat25 + mixed.net15 + mixed.vat15 + mixed.net0).toBe(10000);
  });

  it('Test Case 5: Z-Report Double-Entry Balance with Cash Shortage & Surplus', () => {
    const shortageVat = calculateInclusiveVat(10000, 20, 80, 0);
    const shortageReport: ZReport = {
      id: 'z-shortage',
      date: '2026-10-15T22:00:00.000Z',
      grossSales: 10000,
      cardSales: 7000,
      vippsSales: 2000,
      cashSales: 1000,
      expectedCash: 1000,
      actualCash: 950,
      cashDifference: -50,
      vat25: shortageVat.vat25,
      vat15: shortageVat.vat15,
      vat0: 0,
      receiptUrl: '',
      status: 'completed',
    };

    const surplusVat = calculateInclusiveVat(5000, 50, 50, 0);
    const surplusReport: ZReport = {
      id: 'z-surplus',
      date: '2026-10-16T22:00:00.000Z',
      grossSales: 5000,
      cardSales: 3500,
      vippsSales: 1000,
      cashSales: 500,
      expectedCash: 500,
      actualCash: 540,
      cashDifference: 40,
      vat25: surplusVat.vat25,
      vat15: surplusVat.vat15,
      vat0: 0,
      receiptUrl: '',
      status: 'completed',
    };

    const entries = generateJournalEntries([], [shortageReport, surplusReport]);
    expect(entries).toHaveLength(2);

    // Shortage: Debit 7790 = 50, Debit 1900 = 950
    const shortageEntry = entries[0];
    expect(shortageEntry.lines.find((l) => l.accountId === '1900')?.debit).toBe(950);
    expect(shortageEntry.lines.find((l) => l.accountId === '7790')?.debit).toBe(50);

    // Surplus: Credit 7790 = 40, Debit 1900 = 540
    const surplusEntry = entries[1];
    expect(surplusEntry.lines.find((l) => l.accountId === '1900')?.debit).toBe(540);
    expect(surplusEntry.lines.find((l) => l.accountId === '7790')?.credit).toBe(40);

    // Both entries must strictly balance
    entries.forEach((je) => {
      const debit = Math.round(je.lines.reduce((s, l) => s + l.debit, 0) * 100) / 100;
      const credit = Math.round(je.lines.reduce((s, l) => s + l.credit, 0) * 100) / 100;
      expect(debit).toBe(credit);
    });
  });

  it('Test Case 6: XML Escaping (&, <, >, quotes) and Suppliers vs Customers separation', () => {
    expect(escapeXml('A & B <C> "D" \'E\'')).toBe('A &amp; B &lt;C&gt; &quot;D&quot; &apos;E&apos;');

    const contacts: Contact[] = [
      {
        id: 'c-1',
        name: 'Bryggeloftet & Stuene',
        relationType: 'Kunde',
        orgNumber: '876 543 210',
        contactPerson: 'Silje <Haugen>',
        address: 'Bryggen 11 & 12',
        zipCode: '5003',
        city: 'Bergen',
      },
      {
        id: 's-1',
        name: 'Glass & Emballasje AS',
        relationType: 'Leverandør',
        orgNumber: '923 456 789',
        contactPerson: 'Marte Løken',
        address: 'Industriveien <5>',
        zipCode: '1600',
        city: 'Fredrikstad',
      },
    ];

    const expenses: Transaction[] = [
      {
        id: 'exp-1',
        amount: 1250,
        vatRate: 25,
        vatAmount: 250,
        date: '2026-10-12T10:00:00.000Z',
        type: 'expense',
        category: 'Varekjøp',
        description: 'Glass & Emballasje <Ordre #1>',
        status: 'completed',
      },
      {
        // Auto-posted cash difference duplicate should NOT be double-counted
        id: 'exp-dup',
        amount: 50,
        vatRate: 0,
        vatAmount: 0,
        date: '2026-10-12T23:15:00.000Z',
        type: 'expense',
        category: 'Drift',
        description: 'Kassedifferanse (Manko) - Z-Rapport',
        status: 'completed',
      },
    ];

    const entries = generateJournalEntries([], [], expenses);
    expect(entries).toHaveLength(1);
    expect(entries[0].lines.find((l) => l.accountId === '4000')?.debit).toBe(1000);
    expect(entries[0].lines.find((l) => l.accountId === '2710')?.debit).toBe(250);
    expect(entries[0].lines.find((l) => l.accountId === '1920')?.credit).toBe(1250);

    const xml = buildSaftXML(baseSettings, entries, contacts);

    // Verify escaping in Company, Customer, Supplier, and Transaction Description
    expect(xml).toContain('<Name>Kotta &amp; Co &lt;Bergen&gt;</Name>');
    expect(xml).toContain('<Name>Bryggeloftet &amp; Stuene</Name>');
    expect(xml).toContain('<Name>Glass &amp; Emballasje AS</Name>');
    expect(xml).toContain('<StreetName>Industriveien &lt;5&gt;</StreetName>');
    expect(xml).toContain('<Description>Glass &amp; Emballasje &lt;Ordre #1&gt;</Description>');

    // Verify no raw unescaped ampersands exist anywhere in XML
    const unescapedAmpersand = /&(?!amp;|lt;|gt;|quot;|apos;)/;
    expect(unescapedAmpersand.test(xml)).toBe(false);

    // Verify Suppliers appear under <Suppliers> and NOT under <Customers>
    const customersSection = xml.slice(xml.indexOf('<Customers>'), xml.indexOf('</Customers>'));
    const suppliersSection = xml.slice(xml.indexOf('<Suppliers>'), xml.indexOf('</Suppliers>'));

    expect(customersSection).toContain('Bryggeloftet &amp; Stuene');
    expect(customersSection).not.toContain('Glass &amp; Emballasje AS');
    expect(suppliersSection).toContain('Glass &amp; Emballasje AS');
    expect(suppliersSection).not.toContain('Bryggeloftet &amp; Stuene');
  });
});
