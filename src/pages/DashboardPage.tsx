import { useMemo, useState } from 'react';
import { format, isValid, parseISO } from 'date-fns';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowUpRight } from 'lucide-react';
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

const axis = { axisLine: false, tickLine: false, tick: { fill: 'var(--pw-text-muted)', fontSize: 11 } };
const tooltip = {
  contentStyle: {
    background: 'var(--pw-bg-card)',
    border: '1px solid var(--pw-border-strong)',
    borderRadius: 6,
    fontSize: 12,
  },
  labelStyle: { color: 'var(--pw-text-primary)' },
  itemStyle: { color: 'var(--pw-text-secondary)' },
};
const panel = 'min-w-0 rounded-lg border border-border-subtle bg-bg-card p-4 sm:p-5';
const heading = 'text-[15px] font-semibold tracking-tight';
const textLink = 'inline-flex shrink-0 items-center gap-1 text-xs font-medium text-accent hover:underline';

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
  const money = (value: number, decimals = 0) => formatINR(value, { currency, decimals });
  const formatTick = (value: number) => formatINR(value, { currency, compact: true });
  const start = parseISO(dateRange.startDate);
  const end = parseISO(dateRange.endDate);
  const period = isValid(start) && isValid(end)
    ? `${format(start, 'd MMM')} – ${format(end, 'd MMM yyyy')}`
    : 'Select a date range';
  const unreadAlerts = alerts.filter((alert) => !alert.is_read).slice(0, 2);
  const categoriesShown = summary.categoryBreakdown.slice(0, 5);

  const metrics = [
    {
      label: 'Expenses',
      value: money(summary.totalExpenses),
      detail: `${money(summary.averageDailySpend)} per day`,
      color: 'text-text-primary',
    },
    {
      label: 'Income',
      value: money(summary.totalIncome),
      detail: `${money(profile.monthly_income)} monthly target`,
      color: 'text-accent',
    },
    {
      label: 'Estimated savings',
      value: money(summary.savingsAmount),
      detail: `${summary.savingsPct.toFixed(1)}% savings rate`,
      color: summary.savingsAmount < 0 ? 'text-[var(--pw-negative)]' : 'text-text-primary',
    },
    {
      label: 'Budget left',
      value: money(summary.remainingBudget),
      detail: `of ${money(summary.budgetTarget)} budget`,
      color: summary.remainingBudget < 0 ? 'text-[var(--pw-negative)]' : 'text-text-primary',
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[2rem] leading-none font-semibold tracking-[-0.055em] sm:text-[2.55rem]">
            Overview
          </h1>
          <p className="mt-2.5 text-sm text-text-muted">{period}</p>
        </div>
        <div className="flex min-w-0 flex-col items-start gap-2 lg:items-end">
          <div
            role="group"
            aria-label="Reporting period"
            className="flex max-w-full flex-wrap gap-0.5 rounded-md border border-border-subtle bg-bg-secondary p-0.5"
          >
            {PRESETS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={dateRange.preset === id}
                onClick={() => handlePresetChange(id)}
                className="cursor-pointer whitespace-nowrap rounded-sm px-2 py-1.5 text-xs font-medium text-text-muted transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-accent aria-pressed:bg-bg-card aria-pressed:text-text-primary aria-pressed:shadow-xs sm:px-2.5"
              >
                {label}
              </button>
            ))}
          </div>
          {dateRange.preset === 'custom' && (
            <div className="flex max-w-full items-center gap-2">
              <Input
                aria-label="Start date"
                type="date"
                value={dateRange.startDate}
                onChange={(event) =>
                  setDateRange((prev) => ({ ...prev, startDate: event.target.value }))
                }
                className="h-8 min-w-0 text-xs"
              />
              <span className="text-xs text-text-muted">to</span>
              <Input
                aria-label="End date"
                type="date"
                value={dateRange.endDate}
                onChange={(event) =>
                  setDateRange((prev) => ({ ...prev, endDate: event.target.value }))
                }
                className="h-8 min-w-0 text-xs"
              />
            </div>
          )}
        </div>
      </header>

      <dl
        aria-label="Financial summary"
        className="grid grid-cols-2 overflow-hidden rounded-lg border border-border-subtle bg-bg-card lg:grid-cols-4"
      >
        {metrics.map(({ label, value, detail, color }) => (
          <div
            key={label}
            className="min-w-0 border-b border-border-subtle px-3.5 py-4 odd:border-r nth-last-[-n+2]:border-b-0 first:bg-accent-muted sm:px-5 sm:py-5 lg:border-r lg:border-b-0 lg:last:border-r-0"
          >
            <dt className="text-xs font-medium text-text-secondary sm:text-sm">{label}</dt>
            <dd className={`mt-1.5 text-[clamp(1.15rem,3.1vw,1.9rem)] leading-tight font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere] ${color}`}>
              {value}
            </dd>
            <dd className="mt-1.5 text-xs leading-snug text-text-muted">{detail}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section aria-labelledby="cash-flow-heading" className={panel}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 id="cash-flow-heading" className={heading}>Cash flow</h2>
              <p className="mt-1 text-xs text-text-muted">Monthly income and expenses</p>
            </div>
            <div className="flex gap-3 pt-0.5 text-xs text-text-muted" aria-hidden="true">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-accent" />Income</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-[var(--pw-chart-expense)]" />Expenses</span>
            </div>
          </div>
          <div className="mt-5 h-52 min-w-0 sm:h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.monthlyTrend} barGap={4} maxBarSize={22} margin={{ top: 6, right: 3, bottom: 0, left: -3 }}>
                <CartesianGrid vertical={false} stroke="var(--pw-border-subtle)" />
                <XAxis {...axis} dataKey="label" tickMargin={9} />
                <YAxis {...axis} tickMargin={5} width={57} tickFormatter={formatTick} tickCount={4} />
                <Tooltip {...tooltip} cursor={{ fill: 'var(--pw-bg-elevated)' }} formatter={(value) => money(Number(value))} />
                <Bar dataKey="income" name="Income" fill="var(--pw-accent)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="var(--pw-chart-expense)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section aria-labelledby="category-spend-heading" className={panel}>
          <h2 id="category-spend-heading" className={heading}>Top spending categories</h2>
          {categoriesShown.length === 0 ? (
            <p className="mt-5 text-sm text-text-muted">No expenses for this period.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {categoriesShown.map((category) => (
                <li key={category.categoryId} className="min-w-0">
                  <div className="mb-1.5 flex justify-between gap-3 text-xs">
                    <span className="text-text-secondary">{category.categoryName}</span>
                    <span className="shrink-0 font-medium tabular-nums">{money(category.amount, 2)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-bg-elevated" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${clamp(category.percentage, 0, 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
          <Link to="/insights" className={`${textLink} mt-4`}>
            Spending breakdown <ArrowUpRight className="size-3.5" />
          </Link>
        </section>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section aria-labelledby="recent-transactions-heading" className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="recent-transactions-heading" className={heading}>Recent transactions</h2>
            <Link to="/transactions" className={textLink}>View ledger <ArrowUpRight className="size-3.5" /></Link>
          </div>
          {filteredTx.length === 0 ? (
            <p className="mt-5 text-sm text-text-muted">
              No transactions for this period. <Link to="/import" className={textLink}>Import a statement</Link>
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border-subtle">
              {filteredTx.slice(0, 7).map((tx) => {
                const category = catMap.get(tx.category_id);
                const date = parseISO(tx.transaction_date);
                const isCredit = tx.transaction_type === 'credit';
                return (
                  <li key={tx.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 py-2.5 sm:gap-x-4">
                    <p className="truncate text-sm font-medium" title={tx.merchant}>{tx.merchant}</p>
                    <p className={`text-right text-sm font-medium tabular-nums ${isCredit ? 'text-accent' : ''}`}>
                      {isCredit ? '+' : '−'}{money(tx.amount, 2)}
                    </p>
                    <p className="truncate text-xs text-text-muted">{category?.name ?? 'Other'} · {tx.payment_method}</p>
                    <time dateTime={tx.transaction_date} className="text-right text-xs text-text-muted">
                      {isValid(date) ? format(date, 'd MMM') : tx.transaction_date}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-4">
          <section aria-labelledby="budget-heading" className={panel}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="budget-heading" className={heading}>Budget</h2>
              <Link to="/budgets" className={textLink}>Manage <ArrowUpRight className="size-3.5" /></Link>
            </div>
            <div className="mt-4 flex items-baseline justify-between gap-3 text-xs text-text-muted">
              <span><strong className="font-semibold text-text-primary">{money(summary.totalExpenses)}</strong> of {money(summary.budgetTarget)} spent</span>
              <span className="font-medium tabular-nums">{Math.round(summary.budgetUtilizationPct)}%</span>
            </div>
            <Progress
              aria-label="Budget used"
              value={clamp(summary.budgetUtilizationPct, 0, 100)}
              className="mt-2 h-1.5"
              indicatorClassName={
                summary.budgetUtilizationPct >= 100
                  ? 'bg-rose-500'
                  : summary.budgetUtilizationPct >= 80
                    ? 'bg-amber-500'
                    : 'bg-accent'
              }
            />
          </section>

          <section aria-labelledby="insights-heading" className={panel}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="insights-heading" className={heading}>Insights</h2>
              <Link to="/insights" className={textLink}>Full report <ArrowUpRight className="size-3.5" /></Link>
            </div>
            {unreadAlerts.map((alert) => (
              <Link key={alert.id} to="/notifications" className="mt-3 flex items-start gap-2 text-xs text-text-secondary hover:text-text-primary">
                <AlertTriangle className={`mt-0.5 size-3.5 shrink-0 ${alert.severity === 'critical' ? 'text-[var(--pw-negative)]' : 'text-[var(--pw-chart-expense)]'}`} />
                <span>
                  <strong className="font-medium">{alert.title}</strong>
                  <span className="mt-0.5 block text-text-muted">{alert.message}</span>
                </span>
              </Link>
            ))}
            <ul className="mt-2 divide-y divide-border-subtle text-xs leading-relaxed text-text-secondary">
              {summary.insights.slice(0, 4).map((line) => (
                <li key={line} className="py-2 last:pb-0">{line}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <section aria-labelledby="daily-spend-heading" className={panel}>
        <h2 id="daily-spend-heading" className={heading}>Daily spending</h2>
        {summary.dailySpending.length === 0 ? (
          <p className="mt-4 text-sm text-text-muted">No daily expenses for this period.</p>
        ) : (
          <div className="mt-4 h-44 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.dailySpending} margin={{ top: 6, right: 8, bottom: 0, left: -3 }}>
                <CartesianGrid vertical={false} stroke="var(--pw-border-subtle)" />
                <XAxis {...axis} dataKey="label" tickMargin={8} minTickGap={25} />
                <YAxis {...axis} tickMargin={5} width={57} tickFormatter={formatTick} tickCount={4} />
                <Tooltip {...tooltip} formatter={(value) => money(Number(value), 2)} />
                <Area type="monotone" dataKey="amount" name="Daily spending" stroke="var(--pw-accent)" strokeWidth={2} fill="var(--pw-accent-muted)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
