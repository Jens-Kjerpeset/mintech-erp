import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency } from '../../lib/format';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';

export function Dashboard() {
  const { t, language } = useTranslation();

  const { data: chartData, isLoading: chartLoading } = useQuery({
    queryKey: ['transactions', 'chart', 'month', language],
    queryFn: () => api.transactions.getChartData('month', language),
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.invoices.list(),
  });

  const unpaidInvoices = invoices?.filter((inv) => inv.status !== 'paid') ?? [];
  const unpaidTotal = unpaidInvoices.reduce((sum, inv) => sum + inv.total, 0);

  const isLoading = chartLoading || invoicesLoading;

  if (isLoading) {
    return (
      <div className="text-xl font-bold animate-pulse" role="status">
        {t('dashboard.loading')}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-black tracking-widest border-b-4 border-[var(--border-brutal)] pb-2 inline-block self-start">
          {t('dashboard.title')}
        </h1>

        {/* Quick Actions */}
        <div className="flex flex-row w-full gap-2 pb-4 pt-1">
          <Link
            to="/invoices/new"
            className="flex-1 w-full flex items-center justify-center text-center whitespace-nowrap font-bold text-xs sm:text-sm bg-[var(--text-base)] text-[var(--bg-base)] border-2 border-[var(--border-brutal)] px-2 py-2.5 shadow-[2px_2px_0px_var(--shadow-brutal)] hover:opacity-90 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
          >
            {t('dashboard.new_invoice')}
          </Link>
          <Link
            to="/zreports"
            className="flex-1 w-full flex items-center justify-center text-center whitespace-nowrap font-bold text-xs sm:text-sm bg-[var(--card-bg)] text-[var(--text-base)] border-2 border-[var(--border-brutal)] px-2 py-2.5 shadow-[2px_2px_0px_var(--shadow-brutal)] hover:bg-[var(--muted-bg)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
          >
            {t('dashboard.new_zreport')}
          </Link>
          <Link
            to="/contacts"
            className="flex-1 w-full flex items-center justify-center text-center whitespace-nowrap font-bold text-xs sm:text-sm bg-[var(--card-bg)] text-[var(--text-base)] border-2 border-[var(--border-brutal)] px-2 py-2.5 shadow-[2px_2px_0px_var(--shadow-brutal)] hover:bg-[var(--muted-bg)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
          >
            {t('dashboard.new_contact')}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="h-full flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>{t('dashboard.outstanding_invoices')}</CardTitle>
            <Link
              to="/invoices"
              className="text-xs font-black tracking-widest underline underline-offset-4 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
            >
              {t('dashboard.view_invoices')} →
            </Link>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-center">
            <div className="text-4xl font-black font-mono">
              {formatCurrency(unpaidTotal, language)}
            </div>
            <p className="text-sm font-bold text-red-600 dark:text-red-400 mt-2 tracking-wider">
              {unpaidInvoices.length} {t('dashboard.active_claims')}
            </p>
          </CardContent>
        </Card>

        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>{t('dashboard.financial_overview')}</CardTitle>
            <Link
              to="/hovedbok"
              className="text-xs font-black tracking-widest underline underline-offset-4 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
            >
              {t('dashboard.view_ledger')} →
            </Link>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData ?? []} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border-subtle)"
                />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fontWeight: 'bold', fill: 'var(--text-muted)' }}
                />
                <YAxis
                  width={65}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fontWeight: 'bold', fill: 'var(--text-muted)' }}
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `${(val / 1000).toFixed(0)}k` : String(val)
                  }
                />
                <Tooltip
                  contentStyle={{
                    border: '2px solid var(--border-brutal)',
                    backgroundColor: 'var(--card-bg)',
                    color: 'var(--text-base)',
                    borderRadius: 0,
                    fontWeight: 'bold',
                  }}
                  cursor={{ fill: 'var(--muted-bg)' }}
                  formatter={(value) => [
                    formatCurrency(Number(value ?? 0), language, 2),
                    undefined,
                  ]}
                />
                <Legend
                  verticalAlign="top"
                  height={36}
                  wrapperStyle={{ fontWeight: 'bold', fontSize: '14px' }}
                />
                <Bar
                  dataKey="inntekt"
                  name={t('dashboard.income')}
                  fill="var(--text-base)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="utgift"
                  name={t('dashboard.expenses')}
                  fill="#dc2626"
                  radius={[0, 0, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
