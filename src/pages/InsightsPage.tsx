import { useMemo, useState } from 'react';
import { format, parseISO, startOfMonth, endOfMonth } from 'date-fns';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Download,
  Printer,
  TrendingUp,
  TrendingDown,
  Repeat,
  Lightbulb,
  Award,
  Store,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useFinance } from '@/context/FinanceContext';
import {
  computeFinancialAnalytics,
  filterTransactionsByDateRange,
} from '@/lib/analytics';
import { formatINR } from '@/lib/format';
import type { DateRangeFilter } from '@/types/finance';

export function InsightsPage() {
  const { profile, transactions, categories } = useFinance();
  const [selectedMonth, setSelectedMonth] = useState(() => format(new Date(), 'yyyy-MM'));

  const refDate = useMemo(() => {
    const parsed = parseISO(`${selectedMonth}-15`);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [selectedMonth]);

  const monthRange: DateRangeFilter = useMemo(
    () => ({
      preset: 'custom',
      startDate: format(startOfMonth(refDate), 'yyyy-MM-dd'),
      endDate: format(endOfMonth(refDate), 'yyyy-MM-dd'),
    }),
    [refDate]
  );

  const filteredTx = useMemo(
    () => filterTransactionsByDateRange(transactions, monthRange),
    [transactions, monthRange]
  );

  const summary = useMemo(() => {
    if (!profile) return null;
    return computeFinancialAnalytics({
      allTransactions: transactions,
      filteredTransactions: filteredTx,
      categories,
      profile,
      range: monthRange,
      referenceDate: refDate,
    });
  }, [categories, filteredTx, monthRange, profile, refDate, transactions]);

  if (!profile || !summary) return null;

  const currency = profile.currency;
  const momDelta = summary.monthOverMonthExpenseDeltaPct;

  const handleExportReportCsv = () => {
    const lines = [
      `Pennywise Monthly Financial Report,${selectedMonth}`,
      `Profile,${profile.full_name}`,
      `Total Income,${summary.totalIncome.toFixed(2)}`,
      `Total Expenses,${summary.totalExpenses.toFixed(2)}`,
      `Net Savings,${summary.savingsAmount.toFixed(2)}`,
      `Budget Utilization,${summary.budgetUtilizationPct.toFixed(1)}%`,
      `Average Daily Spend,${summary.averageDailySpend.toFixed(2)}`,
      '',
      'Category Breakdown',
      'Category,Amount,Share %,Transactions',
      ...summary.categoryBreakdown.map(
        (c) =>
          `"${c.categoryName}",${c.amount.toFixed(2)},${c.percentage.toFixed(1)}%,${c.count}`
      ),
      '',
      'Top Merchants',
      'Merchant,Category,Total Spent,Count',
      ...summary.topMerchants.map(
        (m) => `"${m.merchant}","${m.categoryName}",${m.totalAmount.toFixed(2)},${m.count}`
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pennywise-monthly-report-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Monthly Financial Insights
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Deep dive into spending trends, merchant frequency, recurring charges, and
            actionable savings recommendations for {format(refDate, 'MMMM yyyy')}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-9 w-40 text-xs"
            aria-label="Select month"
          />
          <Button variant="secondary" size="sm" onClick={handleExportReportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Export PDF Report
          </Button>
        </div>
      </div>

      {/* Print-only Header */}
      <div className="hidden print-only border-b pb-3 mb-4">
        <h2 className="text-xl font-bold">
          Pennywise Monthly Report — {format(refDate, 'MMMM yyyy')}
        </h2>
        <p className="text-xs">
          Prepared for {profile.full_name} • Goal: {profile.financial_goal}
        </p>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs text-text-muted">Month-over-Month Spend</p>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tabular-nums">
                {formatINR(summary.totalExpenses, { currency })}
              </span>
              {momDelta !== null && (
                <Badge variant={momDelta > 5 ? 'danger' : momDelta < -5 ? 'success' : 'secondary'}>
                  {momDelta >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {momDelta >= 0 ? '+' : ''}
                  {Math.round(momDelta)}%
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-text-muted">
              Prev month: {formatINR(summary.previousMonthExpenses, { currency })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs text-text-muted">Highest Spending Category</p>
            <p className="text-xl font-bold truncate">
              {summary.categoryBreakdown[0]?.categoryName ?? '—'}
            </p>
            <p className="text-[11px] text-text-muted tabular-nums">
              {summary.categoryBreakdown[0]
                ? `${formatINR(summary.categoryBreakdown[0].amount, { currency })} (${Math.round(
                    summary.categoryBreakdown[0].percentage
                  )}%)`
                : 'No expenses'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs text-text-muted">Average Daily Spending</p>
            <p className="text-xl font-bold tabular-nums">
              {formatINR(summary.averageDailySpend, { currency })}
            </p>
            <p className="text-[11px] text-text-muted">
              Budget used: {Math.round(summary.budgetUtilizationPct)}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs text-text-muted">Largest Individual Expense</p>
            <p className="text-xl font-bold tabular-nums">
              {summary.largestExpense
                ? formatINR(summary.largestExpense.amount, { currency })
                : '—'}
            </p>
            <p className="text-[11px] text-text-muted truncate">
              {summary.largestExpense
                ? `${summary.largestExpense.merchant} (${summary.largestExpense.transaction_date})`
                : 'None'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recommendations + Category Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-400" />
              Actionable Recommendations & Takeaways
            </CardTitle>
            <CardDescription>
              Calculated directly from your categorized transaction history
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {summary.insights.map((ins, i) => (
              <div
                key={`ins-${i}`}
                className="rounded-lg border border-border-subtle bg-bg-elevated p-3 text-xs leading-relaxed text-text-secondary"
              >
                {ins}
              </div>
            ))}
            {summary.recommendations.map((rec, i) => (
              <div
                key={`rec-${i}`}
                className="rounded-lg border border-accent/25 bg-accent-muted p-3 text-xs leading-relaxed text-text-primary flex items-start gap-2"
              >
                <Award className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                <span>{rec}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Category Spend Distribution</CardTitle>
            <CardDescription>Top expense categories for {format(refDate, 'MMMM yyyy')}</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {summary.categoryBreakdown.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-text-muted">
                No category expenses in this month.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={summary.categoryBreakdown.slice(0, 7)}
                  layout="vertical"
                  margin={{ left: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis
                    type="number"
                    stroke="#64748b"
                    fontSize={11}
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                  />
                  <YAxis
                    type="category"
                    dataKey="categoryName"
                    stroke="#94a3b8"
                    fontSize={11}
                    width={110}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: 'rgba(148,163,184,0.2)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(value) => formatINR(Number(value), { currency })}
                  />
                  <Bar dataKey="amount" name="Spent" fill="#14b8a6" radius={[0, 5, 5, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Merchants & Recurring Subscriptions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="h-4 w-4 text-accent" />
              Most Frequent & Highest Merchants
            </CardTitle>
          </CardHeader>
          <CardContent>
            {summary.topMerchants.length === 0 ? (
              <p className="text-xs text-text-muted">No merchants recorded this month.</p>
            ) : (
              <div className="divide-y divide-border-subtle">
                {summary.topMerchants.map((m) => (
                  <div
                    key={m.merchant}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-text-primary">{m.merchant}</p>
                      <p className="text-[11px] text-text-muted">
                        {m.categoryName} • {m.count} transaction{m.count > 1 ? 's' : ''}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatINR(m.totalAmount, { currency })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Repeat className="h-4 w-4 text-purple-400" />
              Detected Recurring Charges & Subscriptions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {summary.recurringExpenses.length === 0 ? (
              <p className="text-xs text-text-muted">
                No recurring subscriptions detected yet across your history.
              </p>
            ) : (
              <div className="divide-y divide-border-subtle">
                {summary.recurringExpenses.map((r) => (
                  <div
                    key={r.merchant}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-text-primary">{r.merchant}</p>
                      <p className="text-[11px] text-text-muted">
                        {r.categoryName} • Seen {r.occurrences}x • Last: {r.lastDate}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-purple-300">
                      ~{formatINR(r.averageAmount, { currency })}/mo
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

