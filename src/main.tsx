import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from './components/layout/AppLayout';
import { GlobalErrorBoundary } from './components/layout/GlobalErrorBoundary';
import { NotFound } from './components/layout/NotFound';
import './index.css';

const Dashboard = lazy(() =>
  import('./features/dashboard/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const InvoiceList = lazy(() =>
  import('./features/invoices/InvoiceList').then((m) => ({ default: m.InvoiceList }))
);
const InvoiceForm = lazy(() =>
  import('./features/invoices/InvoiceForm').then((m) => ({ default: m.InvoiceForm }))
);
const InventoryList = lazy(() =>
  import('./features/inventory/InventoryList').then((m) => ({ default: m.InventoryList }))
);
const SettingsForm = lazy(() =>
  import('./features/settings/SettingsForm').then((m) => ({ default: m.SettingsForm }))
);
const ContactList = lazy(() =>
  import('./features/contacts/ContactList').then((m) => ({ default: m.ContactList }))
);
const LedgerList = lazy(() =>
  import('./features/ledger/LedgerList').then((m) => ({ default: m.LedgerList }))
);
const ZReportList = lazy(() =>
  import('./features/zreports/ZReportList').then((m) => ({ default: m.ZReportList }))
);

const queryClient = new QueryClient();

export function RouteFallback() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex min-h-[60vh] items-center justify-center bg-[var(--bg-base)] text-[var(--text-base)]"
    >
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--border-subtle)] border-t-[var(--text-base)]" />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GlobalErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route
                path="/"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <Dashboard />
                  </Suspense>
                }
              />
              <Route
                path="/invoices"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <InvoiceList />
                  </Suspense>
                }
              />
              <Route
                path="/invoices/new"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <InvoiceForm />
                  </Suspense>
                }
              />
              <Route
                path="/inventory"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <InventoryList />
                  </Suspense>
                }
              />
              <Route
                path="/contacts"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <ContactList />
                  </Suspense>
                }
              />
              <Route
                path="/zreports"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <ZReportList />
                  </Suspense>
                }
              />
              <Route
                path="/hovedbok"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <LedgerList />
                  </Suspense>
                }
              />
              <Route
                path="/settings"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <SettingsForm />
                  </Suspense>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </GlobalErrorBoundary>
  </StrictMode>
);
