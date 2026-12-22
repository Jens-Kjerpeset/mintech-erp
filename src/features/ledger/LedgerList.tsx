import { useState, useMemo, useTransition } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faFileExport,
  faChevronDown,
  faChevronRight,
  faPlus,
} from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency, formatDate, formatMonthYear } from '../../lib/format';
import type { Transaction } from '../../types/schema';
import { Button } from '../../components/ui/button';
import { ModalDialog } from '../../components/ui/sheet';
import { LedgerEditSheet } from './LedgerEditSheet';
import { LedgerForm } from './LedgerForm';

type FilterType = 'all' | 'income' | 'expense';
type SortOrder = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

interface FilterState {
  type: FilterType;
  category: string;
  from: string;
  to: string;
  sortBy: SortOrder;
}

export function LedgerList() {
  const { t, language } = useTranslation();
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [isNewEntryOpen, setIsNewEntryOpen] = useState(false);

  const currentMonthKey = formatMonthYear(new Date(), language);
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});

  const isMonthExpanded = (month: string) => {
    if (month in expandedMonths) return expandedMonths[month];
    return month === currentMonthKey;
  };

  const toggleMonth = (month: string) =>
    setExpandedMonths((prev) => ({ ...prev, [month]: !isMonthExpanded(month) }));

  // Filter state
  const [typeFilter, setTypeFilter] = useState<FilterType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<SortOrder>('date_desc');

  // Deferred filter state for useTransition
  const [deferredFilters, setDeferredFilters] = useState<FilterState>({
    type: 'all',
    category: 'all',
    from: '',
    to: '',
    sortBy: 'date_desc',
  });

  const [isPending, startTransition] = useTransition();

  const { data: transactions, isLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => api.transactions.list(),
  });

  const selectedTx = useMemo(
    () => transactions?.find((tx) => tx.id === selectedTxId) ?? null,
    [transactions, selectedTxId]
  );

  const uniqueCategories = useMemo(() => {
    if (!transactions) return [];
    return Array.from(new Set(transactions.map((tx) => tx.category))).toSorted();
  }, [transactions]);

  const handleFilterChange = (updates: Partial<FilterState>) => {
    const nextFilters: FilterState = { ...deferredFilters, ...updates };

    if (updates.type !== undefined) setTypeFilter(updates.type);
    if (updates.category !== undefined) setCategoryFilter(updates.category);
    if (updates.from !== undefined) setDateFrom(updates.from);
    if (updates.to !== undefined) setDateTo(updates.to);
    if (updates.sortBy !== undefined) setSortBy(updates.sortBy);

    startTransition(() => {
      setDeferredFilters(nextFilters);
    });
  };

  const handleSaftExport = async () => {
    const [invoices, zreports, settings, contacts, allTransactions] = await Promise.all([
      api.invoices.list(),
      api.zreports.list(),
      api.settings.get(),
      api.contacts.list(),
      api.transactions.list(),
    ]);

    if (!settings) return;

    const { generateJournalEntries, buildSaftXML } = await import('../../lib/saft-engine');
    const journals = generateJournalEntries(invoices, zreports, allTransactions);
    const xml = buildSaftXML(settings, journals, contacts);

    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const orgStr = settings.orgNumber ? settings.orgNumber.replace(/\D/g, '') : 'UNK';
    a.download = `SAFT_Financial_${orgStr}_${new Date().toISOString().split('T')[0]}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredData = useMemo(() => {
    if (!transactions) return [];
    return transactions
      .filter((tx) => {
        if (deferredFilters.type !== 'all' && tx.type !== deferredFilters.type) return false;
        if (deferredFilters.category !== 'all' && tx.category !== deferredFilters.category)
          return false;

        const tdate = new Date(tx.date).getTime();
        if (deferredFilters.from && tdate < new Date(deferredFilters.from).getTime()) return false;
        if (deferredFilters.to && tdate > new Date(deferredFilters.to).getTime() + 86400000)
          return false;

        return true;
      })
      .toSorted((a, b) => {
        if (deferredFilters.sortBy === 'date_desc')
          return new Date(b.date).getTime() - new Date(a.date).getTime();
        if (deferredFilters.sortBy === 'date_asc')
          return new Date(a.date).getTime() - new Date(b.date).getTime();
        if (deferredFilters.sortBy === 'amount_desc') return b.amount - a.amount;
        if (deferredFilters.sortBy === 'amount_asc') return a.amount - b.amount;
        return 0;
      });
  }, [transactions, deferredFilters]);

  const groupedData = useMemo(() => {
    return Object.groupBy(filteredData, (tx) => formatMonthYear(tx.date, language)) as Record<string, Transaction[]>;
  }, [filteredData, language]);

  const controlClass =
    'w-full min-w-0 border-2 border-[var(--border-brutal)] px-3 py-2 font-bold bg-[var(--card-bg)] text-[var(--text-base)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]';

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col border-b-4 border-[var(--border-brutal)] pb-4 gap-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h1 className="text-3xl font-black tracking-widest">{t('ledger.title')}</h1>

          <Button
            type="button"
            className="w-full sm:w-auto h-12 text-base px-6"
            onClick={() => setIsNewEntryOpen(true)}
          >
            <FontAwesomeIcon icon={faPlus} className="mr-2" aria-hidden="true" />
            {t('ledger.new_entry')}
          </Button>
        </div>

        <ModalDialog
          open={isNewEntryOpen}
          onOpenChange={setIsNewEntryOpen}
          title={t('ledger_form.title')}
        >
          <LedgerForm onSuccess={() => setIsNewEntryOpen(false)} />
        </ModalDialog>

        {/* Filters Panel */}
        <div className="bg-[var(--muted-bg)] p-4 border-2 border-[var(--border-brutal)] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label htmlFor="ledger-filter-type" className="block text-xs font-bold tracking-widest">
              {t('ledger.filter_type')}
            </label>
            <select
              id="ledger-filter-type"
              value={typeFilter}
              onChange={(e) => handleFilterChange({ type: e.target.value as FilterType })}
              className={controlClass}
            >
              <option value="all">{t('ledger.filter_all')}</option>
              <option value="income">{t('ledger.filter_income')}</option>
              <option value="expense">{t('ledger.filter_expense')}</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="ledger-filter-category" className="block text-xs font-bold tracking-widest">
              {t('ledger.filter_category')}
            </label>
            <select
              id="ledger-filter-category"
              value={categoryFilter}
              onChange={(e) => handleFilterChange({ category: e.target.value })}
              className={`${controlClass} max-w-full truncate`}
            >
              <option value="all">{t('ledger.filter_category_all')}</option>
              {uniqueCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1 min-w-0">
            <label htmlFor="ledger-date-from" className="block text-xs font-bold tracking-widest">
              {t('ledger.date_from')}
            </label>
            <input
              id="ledger-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => handleFilterChange({ from: e.target.value })}
              className={`${controlClass} appearance-none`}
            />
          </div>
          <div className="space-y-1 min-w-0">
            <label htmlFor="ledger-date-to" className="block text-xs font-bold tracking-widest">
              {t('ledger.date_to')}
            </label>
            <input
              id="ledger-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => handleFilterChange({ to: e.target.value })}
              className={`${controlClass} appearance-none`}
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="text-xl font-bold animate-pulse" role="status">
          {t('ledger.loading')}
        </div>
      ) : (
        <div className="relative">
          {isPending && (
            <div
              role="status"
              className="absolute inset-0 bg-[var(--bg-base)]/70 backdrop-blur-[1px] z-10 flex items-center justify-center font-black text-xl animate-pulse text-[var(--text-base)]"
            >
              {t('ledger.filtering')}
            </div>
          )}

          <div className="flex justify-between items-center mb-4 flex-wrap gap-4">
            <button
              type="button"
              onClick={() => {
                void handleSaftExport();
              }}
              className="flex items-center gap-2 border-2 border-[var(--border-brutal)] bg-[var(--card-bg)] px-4 py-2 font-bold text-[var(--text-base)] hover:bg-[var(--muted-bg)] active:scale-95 transition-all text-sm shadow-[2px_2px_0_0_var(--shadow-brutal)] active:shadow-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
            >
              <FontAwesomeIcon icon={faFileExport} aria-hidden="true" />
              {t('ledger.export_saft')}
            </button>
            <div className="flex items-center gap-2">
              <label
                htmlFor="ledger-sort-by"
                className="text-xs font-bold tracking-widest text-[var(--text-muted)]"
              >
                {t('ledger.sort_by')}
              </label>
              <select
                id="ledger-sort-by"
                value={sortBy}
                onChange={(e) => handleFilterChange({ sortBy: e.target.value as SortOrder })}
                className="border-2 border-[var(--border-brutal)] px-3 py-1 font-bold bg-[var(--card-bg)] text-[var(--text-base)] text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
              >
                <option value="date_desc">{t('ledger.sort_date_desc')}</option>
                <option value="date_asc">{t('ledger.sort_date_asc')}</option>
                <option value="amount_desc">{t('ledger.sort_amount_desc')}</option>
                <option value="amount_asc">{t('ledger.sort_amount_asc')}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            {Object.entries(groupedData).map(([month, txs]) => {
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
                      {txs.map((tx) => (
                        <button
                          type="button"
                          key={tx.id}
                          onClick={() => setSelectedTxId(tx.id)}
                          className="w-full text-left active:scale-[0.99] transition-transform duration-100 ease-in-out block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
                        >
                          <div className="border-2 border-[var(--border-brutal)] bg-[var(--card-bg)] p-4 flex justify-between items-center hover:bg-[var(--muted-bg)] transition-colors">
                            <div className="flex flex-col gap-1 w-full overflow-hidden mr-4">
                              <span className="font-bold truncate text-[15px]">
                                {tx.description || t('ledger.no_description')}
                              </span>
                              <span className="text-sm tracking-widest text-[var(--text-muted)] font-bold whitespace-nowrap overflow-hidden text-ellipsis">
                                {formatDate(tx.date, language)} • {tx.category}
                              </span>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                className={`font-mono font-black text-lg whitespace-nowrap ${
                                  tx.type === 'income'
                                    ? 'text-green-600 dark:text-green-400'
                                    : 'text-[var(--text-base)]'
                                }`}
                              >
                                {tx.type === 'income' ? '+' : '-'}
                                {formatCurrency(tx.amount, language)}
                              </span>
                              {tx.vatAmount > 0 && (
                                <span className="text-[10px] text-[var(--text-muted)] font-bold font-mono">
                                  {t('ledger.inc_vat')} {formatCurrency(tx.vatAmount, language)}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {filteredData.length === 0 && (
              <div className="p-8 text-center border-4 border-[var(--border-brutal)] border-dashed font-black tracking-widest text-xl text-[var(--text-muted)]">
                {t('ledger.no_transactions')}
              </div>
            )}
          </div>
        </div>
      )}

      <LedgerEditSheet transaction={selectedTx} onClose={() => setSelectedTxId(null)} />
    </div>
  );
}
