# Mintech ERP

Local-first Norwegian accounting, invoicing, inventory, POS Z-report, and SAF-T Financial ERP built with React 19, Vite 8, Tailwind CSS v4, Dexie (IndexedDB), and TanStack Query.

## Key Capabilities

- **Local-First Persistence**: Stores transactions, invoices, contacts, inventory, Z-reports, and company settings directly in IndexedDB (`Dexie`) with instant zero-latency reads/writes and a lightweight deterministic Norwegian demo dataset.
- **Invoicing & Offline PDF Export**: Inventory-linked line items with automatic stock decrementing, sequential invoice numbering, auto-ledger booking on payment, and lazy-loaded 100% offline PDF generation (`@react-pdf/renderer` using built-in standard PDF fonts).
- **POS Z-Reports**: Configurable 25% / 15% / 0% inclusive VAT splits (`25/125`, `15/115`), automatic cash discrepancy tracking (`7790`), and double-entry ledger synchronization.
- **SAF-T Financial (NO) Export**: Generates well-formed, XML-escaped SAF-T XML with `<Customers>`, `<Suppliers>`, NS 4102 accounts, balanced double-entry journal lines for invoices, Z-reports (including cash shortages/surpluses), and manual expense entries.
- **Responsive Accessible UI & Theme Support**: Persistent desktop sidebar + mobile swipeable bottom drawer built on native `<dialog>`, system/light/dark `color-scheme` support, bilingual UI (`no` / `en`), and error boundary + 404 recovery.

## Scripts

```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server
npm run build      # Type-check and build production bundle
npm run lint       # Run ESLint across the repository
npm test           # Run Vitest unit test suite
npx playwright test # Run Playwright E2E and axe-core accessibility tests
```
