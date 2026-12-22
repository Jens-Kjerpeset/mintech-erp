import { db } from './db';
import { getLocale, round2 } from './format';
import type { AppLanguage } from '../store/useAppStore';
import type {
  Transaction,
  Invoice,
  Contact,
  Product,
  ZReport,
  Settings,
} from '../types/schema';

const DEMO_VERSION_KEY = 'demo_data_v9';

export interface ChartDataPoint {
  name: string;
  inntekt: number;
  utgift: number;
  sortKey: string;
}

const DEFAULT_SETTINGS: Settings = {
  id: 'default',
  companyName: 'Kotta',
  orgNumber: '987 654 321 MVA',
  companyAddress: 'Storgata 1',
  companyZipCode: '5003',
  companyCity: 'Bergen',
  bankAccount: '1234.56.78901',
  iban: 'NO12 1234 5678 9012',
  swift: 'DNBANOKK',
  vippsNumber: '12345',
  logoUrl: '/logo.png',
  defaultCreditDays: 14,
  nextInvoiceNumber: 10013,
  defaultNote: 'Takk for handelen!',
  priceDisplay: 'ExVat',
  mvaTerm: 'BiMonthly',
  fiscalYear: String(new Date().getFullYear()),
  psd2Connected: false,
  izettleConnected: false,
  altinnConnected: false,
  language: 'no',
};

let seedInFlight: Promise<boolean> | null = null;

export const api = {
  transactions: {
    list: async (): Promise<Transaction[]> => {
      return db.transactions.orderBy('date').reverse().toArray();
    },
    getChartData: async (
      period: 'month' | 'week',
      language: AppLanguage = 'no'
    ): Promise<ChartDataPoint[]> => {
      const locale = getLocale(language);
      const allTxs = await db.transactions.toArray();
      const grouped = allTxs.reduce<Record<string, ChartDataPoint>>((acc, tx) => {
        const date = new Date(tx.date);
        let key: string;
        let displayName: string;

        if (period === 'month') {
          key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          const m = date.toLocaleString(locale, { month: 'long' });
          displayName = m.charAt(0).toUpperCase() + m.slice(1);
        } else {
          const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
          const dayNum = d.getUTCDay() || 7;
          d.setUTCDate(d.getUTCDate() + 4 - dayNum);
          const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
          const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
          key = `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
          displayName = language === 'en' ? `Week ${weekNo}` : `Uke ${weekNo}`;
        }

        if (!acc[key]) {
          acc[key] = { name: displayName, inntekt: 0, utgift: 0, sortKey: key };
        }
        if (tx.type === 'income') acc[key].inntekt = round2(acc[key].inntekt + tx.amount);
        if (tx.type === 'expense') acc[key].utgift = round2(acc[key].utgift + tx.amount);
        return acc;
      }, {});

      return Object.values(grouped)
        .toSorted((a, b) => a.sortKey.localeCompare(b.sortKey))
        .slice(-6);
    },
    create: async (data: Omit<Transaction, 'id'>): Promise<Transaction> => {
      const id = crypto.randomUUID();
      const newTx: Transaction = { ...data, id };
      await db.transactions.add(newTx);
      return newTx;
    },
    delete: async (id: string): Promise<string> => {
      await db.transactions.delete(id);
      return id;
    },
    update: async (id: string, data: Partial<Transaction>): Promise<{ id: string } & Partial<Transaction>> => {
      await db.transactions.update(id, data);
      return { id, ...data };
    },
    deleteMultiple: async (ids: string[]): Promise<string[]> => {
      await db.transactions.bulkDelete(ids);
      return ids;
    },
    updateMultiple: async (ids: string[], data: Partial<Transaction>): Promise<string[]> => {
      await Promise.all(ids.map((id) => db.transactions.update(id, data)));
      return ids;
    },
  },

  invoices: {
    list: async (): Promise<Invoice[]> => {
      return db.invoices.orderBy('issueDate').reverse().toArray();
    },
    create: async (data: Omit<Invoice, 'id'>): Promise<Invoice> => {
      const id = crypto.randomUUID();

      return db.transaction('rw', db.invoices, db.products, db.settings, async () => {
        const currentSettings = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
        const invoiceNumber = data.invoiceNumber ?? currentSettings.nextInvoiceNumber;

        const newInvoice: Invoice = {
          ...data,
          id,
          invoiceNumber,
        };

        await db.invoices.add(newInvoice);

        // Decrement inventory stock for physical products matched by productId
        for (const item of data.items) {
          if (!item.productId) continue;
          const product = await db.products.get(item.productId);
          if (product && product.type !== 'service' && product.stockQuantity !== null) {
            const nextStock = Math.max(0, product.stockQuantity - item.quantity);
            await db.products.update(product.id, { stockQuantity: nextStock });
          }
        }

        // Increment nextInvoiceNumber in settings
        if (await db.settings.get('default')) {
          await db.settings.update('default', {
            nextInvoiceNumber: Math.max(currentSettings.nextInvoiceNumber + 1, invoiceNumber + 1),
          });
        } else {
          await db.settings.put({
            ...DEFAULT_SETTINGS,
            nextInvoiceNumber: invoiceNumber + 1,
          });
        }

        return newInvoice;
      });
    },
    update: async (id: string, data: Partial<Invoice>): Promise<Invoice> => {
      return db.transaction('rw', db.invoices, db.transactions, async () => {
        const existing = await db.invoices.get(id);
        if (!existing) throw new Error('Invoice not found');

        // Auto-Ledger entry when marking an invoice as paid
        if (data.status === 'paid' && existing.status !== 'paid') {
          const primaryVat = existing.items.some((i) => i.vatRate > 0)
            ? Math.max(...existing.items.map((i) => i.vatRate))
            : 0;
          const invRef = existing.invoiceNumber ?? id.split('-')[0];

          await db.transactions.add({
            id: crypto.randomUUID(),
            amount: round2(existing.total),
            vatRate: primaryVat,
            vatAmount: round2(existing.total - existing.subtotal),
            date: new Date().toISOString(),
            type: 'income',
            category: 'Salg B2B',
            description: `Innbetaling Faktura #${invRef} - ${existing.clientName}`,
            status: 'completed',
          });
        }

        await db.invoices.update(id, data);
        return { ...existing, ...data };
      });
    },
  },

  contacts: {
    list: async (): Promise<Contact[]> => {
      return db.contacts.toArray();
    },
    create: async (data: Omit<Contact, 'id'>): Promise<Contact> => {
      const id = crypto.randomUUID();
      const newContact: Contact = { ...data, id };
      await db.contacts.add(newContact);
      return newContact;
    },
    update: async (id: string, data: Partial<Contact>): Promise<{ id: string } & Partial<Contact>> => {
      await db.contacts.update(id, data);
      return { id, ...data };
    },
    delete: async (id: string): Promise<string> => {
      await db.contacts.delete(id);
      return id;
    },
  },

  products: {
    list: async (): Promise<Product[]> => {
      return db.products.toArray();
    },
    create: async (data: Omit<Product, 'id'>): Promise<Product> => {
      const id = crypto.randomUUID();
      const newProduct: Product = { ...data, id };
      await db.products.add(newProduct);
      return newProduct;
    },
    update: async (id: string, data: Partial<Product>): Promise<{ id: string } & Partial<Product>> => {
      await db.products.update(id, data);
      return { id, ...data };
    },
    delete: async (id: string): Promise<string> => {
      await db.products.delete(id);
      return id;
    },
  },

  zreports: {
    list: async (): Promise<ZReport[]> => {
      return db.zreports.orderBy('date').reverse().toArray();
    },
    create: async (data: Omit<ZReport, 'id'>): Promise<ZReport> => {
      const id = crypto.randomUUID();
      const newReport: ZReport = { ...data, id };

      return db.transaction('rw', db.zreports, db.transactions, async () => {
        await db.zreports.add(newReport);

        const reportDate = new Date(data.date);
        const dateLabel = `${String(reportDate.getDate()).padStart(2, '0')}.${String(
          reportDate.getMonth() + 1
        ).padStart(2, '0')}.${reportDate.getFullYear()}`;

        // Post POS daily sales to the ledger so Dashboard & Ledger stay in sync
        if (data.grossSales > 0) {
          const totalVat = round2((data.vat25 || 0) + (data.vat15 || 0));
          const primaryVat = data.vat25 > 0 ? 25 : data.vat15 > 0 ? 15 : 0;
          await db.transactions.add({
            id: crypto.randomUUID(),
            amount: round2(data.grossSales),
            vatRate: primaryVat,
            vatAmount: totalVat,
            date: data.date,
            type: 'income',
            category: 'Salg B2C',
            description: `Kasseoppgjør Z-Rapport - ${dateLabel}`,
            status: 'completed',
          });
        }

        // Automatic Ledger Routing for Discrepancy (Manko/Overskudd)
        if (data.cashDifference && Math.abs(data.cashDifference) > 0) {
          await db.transactions.add({
            id: crypto.randomUUID(),
            amount: round2(Math.abs(data.cashDifference)),
            date: data.date,
            type: data.cashDifference > 0 ? 'income' : 'expense',
            category: 'Drift',
            description: `Kassedifferanse (${
              data.cashDifference > 0 ? 'Overskudd' : 'Manko'
            }) - Z-Rapport`,
            vatRate: 0,
            vatAmount: 0,
            status: 'completed',
          });
        }

        return newReport;
      });
    },
  },

  settings: {
    get: async (): Promise<Settings> => {
      let config = await db.settings.get('default');
      if (!config) {
        config = { ...DEFAULT_SETTINGS };
        await db.settings.put(config);
      }
      return config;
    },
    update: async (data: Partial<Settings>): Promise<Settings | undefined> => {
      const existing = await db.settings.get('default');
      if (!existing) {
        const merged: Settings = { ...DEFAULT_SETTINGS, ...data, id: 'default' };
        await db.settings.put(merged);
        return merged;
      }
      await db.settings.update('default', data);
      return db.settings.get('default');
    },
  },

  seedDataIfNeeded: async (): Promise<boolean> => {
    if (seedInFlight) return seedInFlight;

    seedInFlight = (async () => {
      const demoVersion = localStorage.getItem(DEMO_VERSION_KEY);
      const txCount = await db.transactions.count();

      if (demoVersion && txCount > 0) {
        return false;
      }

      const { createDeterministicSeedData } = await import('./seed-data');
      const dataset = createDeterministicSeedData();

      await db.transaction(
        'rw',
        [db.settings, db.transactions, db.invoices, db.contacts, db.products, db.zreports],
        async () => {
          if (!demoVersion) {
            await Promise.all([
              db.settings.clear(),
              db.transactions.clear(),
              db.invoices.clear(),
              db.contacts.clear(),
              db.products.clear(),
              db.zreports.clear(),
            ]);
          }

          await db.settings.put({
            ...DEFAULT_SETTINGS,
            nextInvoiceNumber: dataset.nextInvoiceNumber,
          });
          await db.contacts.bulkPut(dataset.contacts);
          await db.products.bulkPut(dataset.products);
          await db.transactions.bulkPut(dataset.transactions);
          await db.invoices.bulkPut(dataset.invoices);
          await db.zreports.bulkPut(dataset.zreports);
        }
      );

      localStorage.setItem(DEMO_VERSION_KEY, 'true');
      return true;
    })().finally(() => {
      seedInFlight = null;
    });

    return seedInFlight;
  },
};
