import type { Contact, Invoice, InvoiceItem, Product, Transaction, ZReport } from '../types/schema';
import { round2 } from './format';
import { calculateInclusiveVat } from './vat';

export interface SeedDataset {
  contacts: Contact[];
  products: Product[];
  invoices: Invoice[];
  zreports: ZReport[];
  transactions: Transaction[];
  nextInvoiceNumber: number;
}

const daysAgoIso = (base: Date, daysAgo: number, hour = 12, minute = 0): string => {
  const d = new Date(base);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

export function createDeterministicSeedData(referenceDate: Date = new Date()): SeedDataset {
  // 1. Contacts (Customers & Suppliers)
  const b2bClients: Contact[] = [
    {
      id: 'contact-b2b-1',
      name: 'Cornelius Sjømatrestaurant AS',
      relationType: 'Kunde',
      orgNumber: '987 654 321',
      contactPerson: 'Mathias Rønning',
      email: 'faktura@cornelius.no',
      phone: '55 12 34 56',
      address: 'Holmen 1',
      zipCode: '5177',
      city: 'Mathopen',
      paymentTermsDays: 14,
      currency: 'NOK',
      vatHandling: 'Standard',
      ehfEnabled: true,
    },
    {
      id: 'contact-b2b-2',
      name: 'Bryggeloftet & Stuene',
      relationType: 'Kunde',
      orgNumber: '876 543 210',
      contactPerson: 'Silje Haugen',
      email: 'regnskap@bryggeloftet.no',
      phone: '55 31 06 30',
      address: 'Bryggen 11',
      zipCode: '5003',
      city: 'Bergen',
      paymentTermsDays: 14,
      currency: 'NOK',
      vatHandling: 'Standard',
      ehfEnabled: true,
    },
    {
      id: 'contact-b2b-3',
      name: 'Colonialen KS',
      relationType: 'Kunde',
      orgNumber: '765 432 109',
      contactPerson: 'Erik Solheim',
      email: 'faktura@colonialen.no',
      phone: '55 90 16 00',
      address: 'Paradisleitet 1',
      zipCode: '5231',
      city: 'Paradis',
      paymentTermsDays: 20,
      currency: 'NOK',
      vatHandling: 'Standard',
      ehfEnabled: true,
    },
  ];

  const b2cClients: Contact[] = [
    {
      id: 'contact-b2c-1',
      name: 'Hans Haukås',
      relationType: 'Kunde',
      orgNumber: '',
      contactPerson: 'Hans',
      email: 'hans.haukaas@privat.no',
      phone: '98 12 34 56',
      address: 'Storgata 14',
      zipCode: '0185',
      city: 'Oslo',
      paymentTermsDays: 10,
      currency: 'NOK',
      vatHandling: 'Standard',
      ehfEnabled: false,
    },
    {
      id: 'contact-b2c-2',
      name: 'Sofie Solberg',
      relationType: 'Kunde',
      orgNumber: '',
      contactPerson: 'Sofie',
      email: 'sofiemat99@gmail.com',
      phone: '44 55 66 77',
      address: 'Furueveien 8',
      zipCode: '1344',
      city: 'Haslum',
      paymentTermsDays: 10,
      currency: 'NOK',
      vatHandling: 'Standard',
      ehfEnabled: false,
    },
  ];

  const vendors: Contact[] = [
    {
      id: 'contact-vendor-1',
      name: 'Bama Storkjøkken AS',
      relationType: 'Leverandør',
      orgNumber: '912 345 678',
      contactPerson: 'Lars Bakken',
      email: 'ordre@bama.no',
      phone: '22 88 00 00',
      address: 'Nedre Kalbakkvei 40',
      zipCode: '1081',
      city: 'Oslo',
      paymentTermsDays: 30,
      currency: 'NOK',
      vatHandling: 'Standard',
      ehfEnabled: true,
      defaultAccount: '4300',
    },
    {
      id: 'contact-vendor-2',
      name: 'Glass & Emballasje AS',
      relationType: 'Leverandør',
      orgNumber: '923 456 789',
      contactPerson: 'Marte Løken',
      email: 'post@emballasje.no',
      phone: '69 12 34 56',
      address: 'Industriveien 5',
      zipCode: '1600',
      city: 'Fredrikstad',
      paymentTermsDays: 14,
      currency: 'NOK',
      vatHandling: 'Standard',
      ehfEnabled: true,
      defaultAccount: '4000',
    },
    {
      id: 'contact-vendor-3',
      name: 'Engrosfrukt AS',
      relationType: 'Leverandør',
      orgNumber: '934 567 890',
      contactPerson: 'Henrik Dalland',
      email: 'faktura@engrosfrukt.no',
      phone: '55 55 55 55',
      address: 'Fruktåsen 1',
      zipCode: '5081',
      city: 'Bergen',
      paymentTermsDays: 14,
      currency: 'NOK',
      vatHandling: 'Standard',
      ehfEnabled: false,
      defaultAccount: '4300',
    },
    {
      id: 'contact-vendor-4',
      name: 'Posten Bring AS',
      relationType: 'Leverandør',
      orgNumber: '984 661 185',
      contactPerson: 'Kundeservice',
      email: 'faktura@bring.no',
      phone: '04045',
      address: "Biskop Gunnerus' gate 14A",
      zipCode: '0185',
      city: 'Oslo',
      paymentTermsDays: 14,
      currency: 'NOK',
      vatHandling: 'Standard',
      ehfEnabled: true,
      defaultAccount: '7140',
    },
  ];

  const contacts: Contact[] = [...b2bClients, ...b2cClients, ...vendors];

  // 2. Products (Inventory)
  const products: Product[] = [
    {
      id: 'prod-salt-001',
      type: 'physical',
      name: 'Sibirsk Himalayasalt (10kg)',
      sku: 'SALT-001',
      ean: '7041234567890',
      unit: 'stk',
      costPriceExVat: 45,
      salesPriceIncVat: 149,
      vatRate: 15,
      stockQuantity: 124,
      warningLimit: 20,
      supplierId: vendors[0].id,
    },
    {
      id: 'prod-van-002',
      type: 'physical',
      name: 'Ekte Madagaskar Vaniljestenger (10pk)',
      sku: 'VAN-002',
      ean: '7041234567891',
      unit: 'stk',
      costPriceExVat: 350,
      salesPriceIncVat: 899,
      vatRate: 15,
      stockQuantity: 45,
      warningLimit: 15,
      supplierId: vendors[0].id,
    },
    {
      id: 'prod-pap-003',
      type: 'physical',
      name: 'Røkt Paprika fra Spania (5kg)',
      sku: 'PAP-003',
      ean: '7041234567892',
      unit: 'stk',
      costPriceExVat: 85,
      salesPriceIncVat: 249,
      vatRate: 15,
      stockQuantity: 18,
      warningLimit: 15,
      supplierId: vendors[0].id,
    },
    {
      id: 'prod-oli-004',
      type: 'physical',
      name: 'Økologisk Olivenolje Extra Virgin (10L)',
      sku: 'OLI-004',
      ean: '7041234567893',
      unit: 'stk',
      costPriceExVat: 720,
      salesPriceIncVat: 1849,
      vatRate: 15,
      stockQuantity: 22,
      warningLimit: 10,
      supplierId: vendors[2].id,
    },
    {
      id: 'prod-saf-005',
      type: 'physical',
      name: 'Gourmet Safran (10g)',
      sku: 'SAF-005',
      ean: '7041234567894',
      unit: 'stk',
      costPriceExVat: 480,
      salesPriceIncVat: 1299,
      vatRate: 15,
      stockQuantity: 12,
      warningLimit: 5,
      supplierId: vendors[0].id,
    },
    {
      id: 'prod-gav-006',
      type: 'physical',
      name: 'Gaveeske Eksklusiv m/ Gullbånd',
      sku: 'GAV-006',
      ean: '7041234567895',
      unit: 'stk',
      costPriceExVat: 25,
      salesPriceIncVat: 75,
      vatRate: 25,
      stockQuantity: 210,
      warningLimit: 50,
      supplierId: vendors[1].id,
    },
    {
      id: 'prod-frakt-1',
      type: 'service',
      name: 'Frakt og Ekspedering (Standard)',
      sku: 'FRAKT-1',
      ean: '',
      unit: 'stk',
      costPriceExVat: 0,
      salesPriceIncVat: 149,
      vatRate: 25,
      stockQuantity: null,
      warningLimit: null,
      supplierId: vendors[3].id,
    },
  ];

  const transactions: Transaction[] = [];

  // 3. Deterministic Relational Invoices
  const invoiceSpecs: Array<{
    client: Contact;
    daysAgo: number;
    paid: boolean;
    lines: Array<{ prodIndex: number; qty: number }>;
  }> = [
    { client: b2bClients[0], daysAgo: 95, paid: true, lines: [{ prodIndex: 0, qty: 6 }, { prodIndex: 3, qty: 2 }] },
    { client: b2bClients[1], daysAgo: 82, paid: true, lines: [{ prodIndex: 1, qty: 4 }, { prodIndex: 5, qty: 10 }] },
    { client: b2cClients[0], daysAgo: 68, paid: true, lines: [{ prodIndex: 2, qty: 2 }, { prodIndex: 6, qty: 1 }] },
    { client: b2bClients[2], daysAgo: 54, paid: true, lines: [{ prodIndex: 3, qty: 3 }, { prodIndex: 4, qty: 2 }] },
    { client: b2bClients[1], daysAgo: 40, paid: true, lines: [{ prodIndex: 0, qty: 8 }, { prodIndex: 1, qty: 2 }] },
    { client: b2cClients[1], daysAgo: 32, paid: true, lines: [{ prodIndex: 4, qty: 1 }, { prodIndex: 5, qty: 3 }, { prodIndex: 6, qty: 1 }] },
    { client: b2bClients[0], daysAgo: 25, paid: false, lines: [{ prodIndex: 1, qty: 5 }, { prodIndex: 2, qty: 4 }] },
    { client: b2bClients[2], daysAgo: 18, paid: true, lines: [{ prodIndex: 3, qty: 4 }, { prodIndex: 5, qty: 8 }] },
    { client: b2bClients[1], daysAgo: 11, paid: false, lines: [{ prodIndex: 0, qty: 5 }, { prodIndex: 4, qty: 3 }] },
    { client: b2cClients[0], daysAgo: 6, paid: true, lines: [{ prodIndex: 2, qty: 3 }, { prodIndex: 6, qty: 1 }] },
    { client: b2bClients[0], daysAgo: 3, paid: false, lines: [{ prodIndex: 1, qty: 3 }, { prodIndex: 3, qty: 2 }] },
    { client: b2bClients[2], daysAgo: 1, paid: false, lines: [{ prodIndex: 0, qty: 10 }, { prodIndex: 5, qty: 6 }] },
  ];

  const invoices: Invoice[] = invoiceSpecs.map((spec, idx) => {
    const invoiceNumber = 10001 + idx;
    const issueIso = daysAgoIso(referenceDate, spec.daysAgo, 10, 0);
    const issueDate = new Date(issueIso);
    const dueDate = new Date(issueDate);
    dueDate.setDate(dueDate.getDate() + (spec.client.paymentTermsDays ?? 14));

    const items: InvoiceItem[] = spec.lines.map((line, lineIdx) => {
      const prod = products[line.prodIndex];
      const priceExVat = round2(prod.salesPriceIncVat / (1 + prod.vatRate / 100));
      return {
        id: `inv-${invoiceNumber}-item-${lineIdx + 1}`,
        productId: prod.id,
        description: prod.name,
        quantity: line.qty,
        price: priceExVat,
        vatRate: prod.vatRate,
      };
    });

    const subtotal = round2(items.reduce((sum, item) => sum + item.quantity * item.price, 0));
    const totalVat = round2(
      items.reduce((sum, item) => sum + item.quantity * item.price * (item.vatRate / 100), 0)
    );
    const total = round2(subtotal + totalVat);
    const status = spec.paid ? 'paid' : dueDate < referenceDate ? 'overdue' : 'sent';
    const primaryVat = items.reduce((max, item) => Math.max(max, item.vatRate), 0);

    if (spec.paid) {
      const paymentDate = new Date(issueDate);
      paymentDate.setDate(paymentDate.getDate() + 5);
      transactions.push({
        id: `tx-inv-${invoiceNumber}`,
        amount: total,
        vatRate: primaryVat,
        vatAmount: totalVat,
        date: paymentDate.toISOString(),
        type: 'income',
        category: spec.client.orgNumber === '' ? 'Salg B2C' : 'Salg B2B',
        description: `Innbetaling Faktura #${invoiceNumber} (${spec.client.name})`,
        status: 'completed',
      });
    }

    return {
      id: `inv-${invoiceNumber}`,
      invoiceNumber,
      clientName: spec.client.name,
      clientEmail: spec.client.email,
      issueDate: issueIso,
      dueDate: dueDate.toISOString(),
      items,
      subtotal,
      taxRate: primaryVat,
      total,
      status,
      notes: 'Betaling forfaller iht. fakturadato.',
    };
  });

  // 4. Deterministic Z-Reports with Exact Inclusive VAT Math (25/125 & 15/115)
  const zreportSpecs = [
    { daysAgo: 14, card: 4820, vipps: 1450, expectedCash: 680, diff: 0 },
    { daysAgo: 13, card: 5190, vipps: 1620, expectedCash: 540, diff: -25 },
    { daysAgo: 12, card: 3940, vipps: 1180, expectedCash: 420, diff: 0 },
    { daysAgo: 11, card: 6250, vipps: 2140, expectedCash: 890, diff: 0 },
    { daysAgo: 10, card: 7110, vipps: 2560, expectedCash: 950, diff: 10 },
    { daysAgo: 9, card: 5430, vipps: 1890, expectedCash: 610, diff: 0 },
    { daysAgo: 8, card: 4380, vipps: 1320, expectedCash: 490, diff: 0 },
    { daysAgo: 7, card: 5870, vipps: 1940, expectedCash: 720, diff: 0 },
    { daysAgo: 6, card: 6490, vipps: 2210, expectedCash: 810, diff: -50 },
    { daysAgo: 5, card: 5120, vipps: 1760, expectedCash: 590, diff: 0 },
    { daysAgo: 4, card: 6840, vipps: 2430, expectedCash: 880, diff: 0 },
    { daysAgo: 3, card: 7420, vipps: 2680, expectedCash: 920, diff: 0 },
    { daysAgo: 2, card: 5960, vipps: 2050, expectedCash: 670, diff: 0 },
    { daysAgo: 1, card: 6310, vipps: 2190, expectedCash: 740, diff: 0 },
  ];

  const zreports: ZReport[] = zreportSpecs.map((spec, idx) => {
    const reportIso = daysAgoIso(referenceDate, spec.daysAgo, 23, 15);
    const reportDate = new Date(reportIso);
    const grossSales = round2(spec.card + spec.vipps + spec.expectedCash);
    const actualCash = round2(spec.expectedCash + spec.diff);
    const cashDifference = round2(actualCash - spec.expectedCash);

    // 20% non-food (25% MVA), 80% food (15% MVA), 0% exempt — inclusive VAT math!
    const { vat25, vat15, vat0 } = calculateInclusiveVat(grossSales, 20, 80, 0);

    const payoutDate = new Date(reportDate);
    payoutDate.setDate(payoutDate.getDate() + 1);
    const dateLabel = `${String(reportDate.getDate()).padStart(2, '0')}.${String(reportDate.getMonth() + 1).padStart(2, '0')}.${reportDate.getFullYear()}`;

    transactions.push({
      id: `tx-zrep-${idx + 1}`,
      amount: round2(spec.card + spec.vipps),
      vatRate: 15,
      vatAmount: round2(vat15 + vat25),
      date: payoutDate.toISOString(),
      type: 'income',
      category: 'Salg B2C',
      description: `iZettle / Vipps Oppgjør - ${dateLabel}`,
      status: 'completed',
    });

    if (cashDifference !== 0) {
      transactions.push({
        id: `tx-zrep-diff-${idx + 1}`,
        amount: Math.abs(cashDifference),
        vatRate: 0,
        vatAmount: 0,
        date: reportIso,
        type: cashDifference > 0 ? 'income' : 'expense',
        category: 'Drift',
        description: `Kassedifferanse (${cashDifference > 0 ? 'Overskudd' : 'Manko'}) - Z-Rapport`,
        status: 'completed',
      });
    }

    return {
      id: `zrep-${idx + 1}`,
      date: reportIso,
      grossSales,
      cardSales: spec.card,
      vippsSales: spec.vipps,
      cashSales: spec.expectedCash,
      vat25,
      vat15,
      vat0,
      expectedCash: spec.expectedCash,
      actualCash,
      cashDifference,
      receiptUrl: '',
      status: 'completed',
    };
  });

  // 5. Deterministic Supplier Expenses (Spread across recent months for 6-month chart)
  const expenseSpecs: Array<{
    daysAgo: number;
    vendorIndex: number;
    category: string;
    gross: number;
    vatRate: number;
  }> = [
    { daysAgo: 110, vendorIndex: 0, category: 'Varekjøp', gross: 4850, vatRate: 15 },
    { daysAgo: 96, vendorIndex: 1, category: 'Varekjøp', gross: 1620, vatRate: 25 },
    { daysAgo: 84, vendorIndex: 2, category: 'Varekjøp', gross: 3290, vatRate: 15 },
    { daysAgo: 70, vendorIndex: 3, category: 'Frakt', gross: 890, vatRate: 25 },
    { daysAgo: 58, vendorIndex: 0, category: 'Varekjøp', gross: 5410, vatRate: 15 },
    { daysAgo: 45, vendorIndex: 1, category: 'Varekjøp', gross: 2150, vatRate: 25 },
    { daysAgo: 34, vendorIndex: 2, category: 'Varekjøp', gross: 3980, vatRate: 15 },
    { daysAgo: 26, vendorIndex: 0, category: 'Varekjøp', gross: 4620, vatRate: 15 },
    { daysAgo: 19, vendorIndex: 3, category: 'Frakt', gross: 1125, vatRate: 25 },
    { daysAgo: 12, vendorIndex: 1, category: 'Varekjøp', gross: 1875, vatRate: 25 },
    { daysAgo: 7, vendorIndex: 2, category: 'Varekjøp', gross: 2940, vatRate: 15 },
    { daysAgo: 3, vendorIndex: 0, category: 'Varekjøp', gross: 5180, vatRate: 15 },
  ];

  expenseSpecs.forEach((exp, idx) => {
    const vendor = vendors[exp.vendorIndex];
    const vatAmount = round2(exp.gross * (exp.vatRate / (100 + exp.vatRate)));
    transactions.push({
      id: `tx-exp-${idx + 1}`,
      amount: exp.gross,
      vatRate: exp.vatRate,
      vatAmount,
      date: daysAgoIso(referenceDate, exp.daysAgo, 14, 30),
      type: 'expense',
      category: exp.category,
      description: `Betalt Faktura - ${vendor.name}`,
      status: 'completed',
    });
  });

  // Pure Bank Fee (0% VAT)
  transactions.push({
    id: 'tx-bank-fee-1',
    amount: 250,
    vatRate: 0,
    vatAmount: 0,
    date: daysAgoIso(referenceDate, 1, 9, 0),
    type: 'expense',
    category: 'Gebyrer',
    description: 'DNB Bankgebyrer og Årsavgift',
    status: 'completed',
  });

  return {
    contacts,
    products,
    invoices,
    zreports,
    transactions,
    nextInvoiceNumber: 10001 + invoices.length,
  };
}
