import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  ArrowRight,
  Sparkles,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CategoryIcon } from '@/components/ui/category-icon';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { useFinance } from '@/context/FinanceContext';
import {
  buildDateRangeFromPreset,
  computeFinancialAnalytics,
  filterTransactionsByDateRange,
} from '@/lib/analytics';
import { clamp, formatINR } from '@/lib/format';
import type { DateRangeFilter, DateRangePreset } from '@/types/finance';

const PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: 'this_week', label: 'This week' },
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'last_3_months', label: 'Last 3 months' },
  { id: 'custom', label: 'Custom' },
];

export function DashboardPage() {
  const { profile, transactions, categories, alerts } = useFinance();
  const [dateRange, setDateRange] = useState<DateRangeFilter>(() =>
    buildDateRangeFromPreset('this_month')
  );

  const handlePresetChange = (preset: DateRangePreset) => {
    if (preset === 'custom') {
      setDateRange((prev) => ({ ...prev, preset: 'custom' }));
    } else {
      setDateRange(buildDateRangeFromPreset(preset));
    }
  };

  const filteredTx = useMemo(
    () => filterTransactionsByDateRange(transactions, dateRange),
    [transactions, dateRange]
  );

  const summary = useMemo(() => {
    if (!profile) return null;
    return computeFinancialAnalytics({
      allTransactions: transactions,
      filteredTransactions: filteredTx,
      categories,
      profile,
      range: dateRange,
    });
  }, [categories, dateRange, filteredTx, profile, transactions]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  if (!profile || !summary) return null;

  const currency = profile.currency;
  const recentTx = filteredTx.slice(0, 7);
  const unreadAlerts = alerts.filter((a) => !a.is_read).slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Header & Date Filter Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {profile.full_name.split(' ')[0] || 'there'}
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Financial goal: <span className="text-text-secondary font-medium">{profile.financial_goal}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-border-subtle bg-bg-secondary p-1 gap-0.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetChange(p.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  dateRange.preset === p.id
                    ? 'bg-bg-card text-text-primary shadow-xs border border-border-subtle'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {dateRange.preset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <Input
                type="date"
                value={dateRange.startDate}
                onChange={(e) =>
                  setDateRange((prev) => ({ ...prev, startDate: e.target.value }))
                }
                className="h-8 w-34 text-xs"
              />
              <span className="text-xs text-text-muted">to</span>
              <Input
                type="date"
                value={dateRange.endDate}
                onChange={(e) =>
                  setDateRange((prev) => ({ ...prev, endDate: e.target.value }))
                }
                className="h-8 w-34 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Top Alert Strip if critical/warning alerts exist */}
      {unreadAlerts.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {unreadAlerts.map((alert) => (
            <Link
              key={alert.id}
              to="/notifications"
              className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs transition-colors ${
                alert.severity === 'critical'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/15'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/15'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{alert.title}</p>
                <p className="mt-0.5 opacity-90 line-clamp-2">{alert.message}</p>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 mt-0.5 opacity-75" />
            </Link>
          ))}
        </div>
      )}

      {/* 5 Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Total Income</span>
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-emerald-400">
              {formatINR(summary.totalIncome, { currency })}
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              Target: {formatINR(profile.monthly_income, { currency })}/mo
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Total Expenses</span>
              <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums">
              {formatINR(summary.totalExpenses, { currency })}
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              Avg {formatINR(summary.averageDailySpend, { currency })}/day
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Remaining Budget</span>
              <Wallet className="h-3.5 w-3.5 text-accent" />
            </div>
            <p
              className={`mt-2 text-xl font-bold tabular-nums ${
                summary.remainingBudget < 0 ? 'text-rose-400' : 'text-text-primary'
              }`}
            >
              {formatINR(summary.remainingBudget, { currency })}
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              Of {formatINR(summary.budgetTarget, { currency })} cap
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Savings Amount</span>
              <PiggyBank className="h-3.5 w-3.5 text-accent" />
            </div>
            <p
              className={`mt-2 text-xl font-bold tabular-nums ${
                summary.savingsAmount >= 0 ? 'text-accent' : 'text-rose-400'
              }`}
            >
              {formatINR(summary.savingsAmount, { currency })}
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              Goal: {formatINR(profile.savings_goal, { currency })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Savings Rate</span>
              <Badge
                variant={
                  summary.savingsPct >= 25
                    ? 'success'
                    : summary.savingsPct >= 10
                    ? 'warning'
                    : 'danger'
                }
              >
                {summary.savingsPct >= 25 ? 'Healthy' : summary.savingsPct >= 0 ? 'Watch' : 'Deficit'}
              </Badge>
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums">
              {summary.savingsPct.toFixed(1)}%
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              Budget used: {Math.round(summary.budgetUtilizationPct)}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Income vs Expenses Monthly Trend */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Income vs Expenses Trend</CardTitle>
              <CardDescription>Monthly cashflow across recent months</CardDescription>
            </div>
            <Badge variant="secondary">6-Month View</Badge>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.monthlyTrend} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis
                  dataKey="label"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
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
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#f97316" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Category Breakdown Donut */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Category Breakdown</CardTitle>
            <CardDescription>Share of spending in selected period</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.categoryBreakdown.length === 0 ? (
              <div className="flex h-60 items-center justify-center text-xs text-text-muted">
                No expenses in this date range.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 items-center">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={summary.categoryBreakdown.slice(0, 7)}
                        dataKey="amount"
                        nameKey="categoryName"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={3}
                      >
                        {summary.categoryBreakdown.slice(0, 7).map((entry) => (
                          <Cell key={entry.categoryId} fill={entry.color} />
                        ))}
                      </Pie>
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
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2">
                  {summary.categoryBreakdown.slice(0, 6).map((cat) => (
                    <div key={cat.categoryId} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="truncate text-text-secondary">{cat.categoryName}</span>
                      </span>
                      <span className="font-mono font-medium tabular-nums ml-2">
                        {Math.round(cat.percentage)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Daily Activity + Budget Utilization & Data-backed Insights */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Daily Spending Activity</CardTitle>
            <CardDescription>Outflow spikes across the selected date range</CardDescription>
          </CardHeader>
          <CardContent className="h-60">
            {summary.dailySpending.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-text-muted">
                No daily outflows recorded for this range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.dailySpending}>
                  <defs>
                    <linearGradient id="pwSpendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v}`}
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
                  <Area
                    type="monotone"
                    dataKey="amount"
                    name="Daily Spend"
                    stroke="#14b8a6"
                    strokeWidth={2}
                    fill="url(#pwSpendGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-5 space-y-6">
          {/* Budget Utilization Card */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle>Budget Utilization</CardTitle>
                <Link to="/budgets" className="text-xs text-accent hover:underline">
                  Manage budgets
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-text-secondary">
                  {formatINR(summary.totalExpenses, { currency })} spent of{' '}
                  {formatINR(summary.budgetTarget, { currency })}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {Math.round(summary.budgetUtilizationPct)}%
                </span>
              </div>
              <Progress
                value={clamp(summary.budgetUtilizationPct, 0, 100)}
                indicatorClassName={
                  summary.budgetUtilizationPct >= 100
                    ? 'bg-rose-500'
                    : summary.budgetUtilizationPct >= 80
                    ? 'bg-amber-500'
                    : 'bg-accent'
                }
              />
            </CardContent>
          </Card>

          {/* Dynamic Financial Insights */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-accent" />
                  Live Financial Insights
                </CardTitle>
                <Link to="/insights" className="text-xs text-accent hover:underline">
                  Full report
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs text-text-secondary">
                {summary.insights.slice(0, 4).map((line, i) => (
                  <li
                    key={i}
                    className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 leading-relaxed"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>
              Latest activity in the selected period ({filteredTx.length} total)
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to="/import">
                <Upload className="h-3.5 w-3.5" />
                Import
              </Link>
            </Button>
            <Button size="sm" variant="secondary" asChild>
              <Link to="/transactions">
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {recentTx.length === 0 ? (
            <p className="py-8 text-center text-xs text-text-muted">
              No transactions found for this period. Try importing SMS alerts or CSV statements.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {recentTx.map((tx) => {
                const cat = catMap.get(tx.category_id);
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon
                        icon={cat?.icon ?? 'tag'}
                        color={cat?.color ?? '#94a3b8'}
                        withContainer
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text-primary">
                          {tx.merchant}
                        </p>
                        <p className="truncate text-[11px] text-text-muted">
                          {cat?.name ?? 'Other'} • {tx.payment_method} • {tx.transaction_date}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-mono font-semibold tabular-nums ${
                          tx.transaction_type === 'credit'
                            ? 'text-emerald-400'
                            : 'text-text-primary'
                        }`}
                      >
                        {tx.transaction_type === 'credit' ? '+' : '-'}
                        {formatINR(tx.amount, { decimals: 2, currency })}
                      </p>
                      <span className="text-[10px] uppercase tracking-wider text-text-muted">
                        {tx.transaction_type}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

