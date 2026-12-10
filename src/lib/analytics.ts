import {
  endOfMonth,
  endOfWeek,
  format,
  isWithinInterval,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  differenceInCalendarDays,
  getDaysInMonth,
} from 'date-fns';
import { formatINR } from './format';
import type {
  AlertItem,
  Budget,
  Category,
  DateRangeFilter,
  DateRangePreset,
  Transaction,
  UserProfile,
} from '@/types/finance';

export function buildDateRangeFromPreset(
  preset: DateRangePreset,
  referenceDate = new Date()
): DateRangeFilter {
  const fmt = (d: Date) => format(d, 'yyyy-MM-dd');

  switch (preset) {
    case 'this_week': {
      const start = startOfWeek(referenceDate, { weekStartsOn: 1 });
      const end = endOfWeek(referenceDate, { weekStartsOn: 1 });
      return { preset, startDate: fmt(start), endDate: fmt(end) };
    }
    case 'last_month': {
      const prev = subMonths(referenceDate, 1);
      return {
        preset,
        startDate: fmt(startOfMonth(prev)),
        endDate: fmt(endOfMonth(prev)),
      };
    }
    case 'last_3_months': {
      const threeBack = startOfMonth(subMonths(referenceDate, 2));
      return {
        preset,
        startDate: fmt(threeBack),
        endDate: fmt(endOfMonth(referenceDate)),
      };
    }
    case 'this_month':
    default: {
      return {
        preset: preset === 'custom' ? 'custom' : 'this_month',
        startDate: fmt(startOfMonth(referenceDate)),
        endDate: fmt(endOfMonth(referenceDate)),
      };
    }
  }
}

export function filterTransactionsByDateRange(
  transactions: Transaction[],
  range: DateRangeFilter
): Transaction[] {
  if (!range.startDate || !range.endDate) return transactions;
  const start = parseISO(range.startDate);
  const end = parseISO(range.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return transactions;
  }
  return transactions.filter((t) => {
    const d = parseISO(t.transaction_date);
    if (Number.isNaN(d.getTime())) return false;
    return isWithinInterval(d, { start, end });
  });
}

export function isTransferCategory(catName?: string): boolean {
  return (catName ?? '').toLowerCase() === 'transfers';
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  color: string;
  icon: string;
  amount: number;
  percentage: number;
  count: number;
}

export interface MonthlyTrendItem {
  monthKey: string; // YYYY-MM
  label: string; // e.g. Oct 26
  income: number;
  expenses: number;
  savings: number;
}

export interface DailySpendItem {
  date: string;
  label: string;
  amount: number;
}

export interface MerchantSummaryItem {
  merchant: string;
  totalAmount: number;
  count: number;
  categoryName: string;
}

export interface RecurringItem {
  merchant: string;
  averageAmount: number;
  occurrences: number;
  lastDate: string;
  categoryName: string;
}

export interface FinancialSummary {
  totalIncome: number;
  totalExpenses: number;
  budgetTarget: number;
  remainingBudget: number;
  budgetUtilizationPct: number;
  savingsAmount: number;
  savingsPct: number;
  averageDailySpend: number;
  largestExpense: Transaction | null;
  categoryBreakdown: CategoryBreakdownItem[];
  topMerchants: MerchantSummaryItem[];
  recurringExpenses: RecurringItem[];
  monthlyTrend: MonthlyTrendItem[];
  dailySpending: DailySpendItem[];
  previousMonthExpenses: number;
  previousMonthIncome: number;
  monthOverMonthExpenseDeltaPct: number | null;
  insights: string[];
  recommendations: string[];
}

export function computeFinancialAnalytics(params: {
  allTransactions: Transaction[];
  filteredTransactions: Transaction[];
  categories: Category[];
  profile: UserProfile;
  range: DateRangeFilter;
  referenceDate?: Date;
}): FinancialSummary {
  const {
    allTransactions,
    filteredTransactions,
    categories,
    profile,
    range,
    referenceDate = new Date(),
  } = params;

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const getCat = (id: string) => catMap.get(id);

  const totalIncome = filteredTransactions
    .filter((t) => t.transaction_type === 'credit')
    .reduce((sum, t) => sum + t.amount, 0);

  const expenseTx = filteredTransactions.filter(
    (t) => t.transaction_type === 'debit'
  );
  const totalExpenses = expenseTx.reduce((sum, t) => sum + t.amount, 0);

  // Scale monthly budget if multi-month preset selected
  const startD = parseISO(range.startDate);
  const endD = parseISO(range.endDate);
  const daySpan =
    !Number.isNaN(startD.getTime()) && !Number.isNaN(endD.getTime())
      ? Math.max(1, differenceInCalendarDays(endD, startD) + 1)
      : 30;
  const monthMultiplier = range.preset === 'last_3_months' ? 3 : 1;
  const budgetTarget =
    (profile.monthly_budget > 0 ? profile.monthly_budget : 30000) * monthMultiplier;

  const remainingBudget = budgetTarget - totalExpenses;
  const budgetUtilizationPct =
    budgetTarget > 0 ? (totalExpenses / budgetTarget) * 100 : 0;

  const effectiveIncome =
    totalIncome > 0 ? totalIncome : profile.monthly_income * monthMultiplier;
  const savingsAmount = effectiveIncome - totalExpenses;
  const savingsPct =
    effectiveIncome > 0 ? (savingsAmount / effectiveIncome) * 100 : 0;

  const averageDailySpend = totalExpenses / daySpan;

  const largestExpense =
    expenseTx.length > 0
      ? expenseTx.reduce((max, t) => (t.amount > max.amount ? t : max), expenseTx[0])
      : null;

  // Category Breakdown
  const catBuckets = new Map<
    string,
    { amount: number; count: number; cat: Category | undefined }
  >();
  for (const t of expenseTx) {
    const existing = catBuckets.get(t.category_id) ?? {
      amount: 0,
      count: 0,
      cat: getCat(t.category_id),
    };
    existing.amount += t.amount;
    existing.count += 1;
    catBuckets.set(t.category_id, existing);
  }

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(catBuckets.entries())
    .map(([categoryId, data]) => ({
      categoryId,
      categoryName: data.cat?.name ?? 'Other',
      color: data.cat?.color ?? '#94a3b8',
      icon: data.cat?.icon ?? 'tag',
      amount: data.amount,
      percentage: totalExpenses > 0 ? (data.amount / totalExpenses) * 100 : 0,
      count: data.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Top Merchants
  const merchBuckets = new Map<
    string,
    { totalAmount: number; count: number; categoryName: string }
  >();
  for (const t of expenseTx) {
    const key = t.merchant.trim() || 'Unknown';
    const existing = merchBuckets.get(key) ?? {
      totalAmount: 0,
      count: 0,
      categoryName: getCat(t.category_id)?.name ?? 'Other',
    };
    existing.totalAmount += t.amount;
    existing.count += 1;
    merchBuckets.set(key, existing);
  }

  const topMerchants: MerchantSummaryItem[] = Array.from(merchBuckets.entries())
    .map(([merchant, d]) => ({
      merchant,
      totalAmount: d.totalAmount,
      count: d.count,
      categoryName: d.categoryName,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 8);

  // Recurring subscriptions detection across all transactions
  const subMerchants = new Map<
    string,
    { amounts: number[]; dates: string[]; categoryName: string }
  >();
  for (const t of allTransactions) {
    if (t.transaction_type !== 'debit') continue;
    const catName = getCat(t.category_id)?.name ?? 'Other';
    const isSubCat = catName === 'Subscriptions' || catName === 'Bills & Utilities';
    const bucket = subMerchants.get(t.merchant) ?? {
      amounts: [],
      dates: [],
      categoryName: catName,
    };
    bucket.amounts.push(t.amount);
    bucket.dates.push(t.transaction_date);
    if (isSubCat) {
      subMerchants.set(t.merchant, bucket);
    } else if (bucket.amounts.length >= 2) {
      subMerchants.set(t.merchant, bucket);
    }
  }

  const recurringExpenses: RecurringItem[] = [];
  for (const [merchant, info] of subMerchants.entries()) {
    const months = new Set(info.dates.map((d) => d.slice(0, 7)));
    const avg = info.amounts.reduce((s, v) => s + v, 0) / info.amounts.length;
    const isConsistentAmount = info.amounts.every(
      (a) => Math.abs(a - avg) <= Math.max(50, avg * 0.15)
    );
    if (
      info.categoryName === 'Subscriptions' ||
      (months.size >= 2 && isConsistentAmount)
    ) {
      const sortedDates = [...info.dates].sort();
      recurringExpenses.push({
        merchant,
        averageAmount: Math.round(avg),
        occurrences: info.amounts.length,
        lastDate: sortedDates[sortedDates.length - 1],
        categoryName: info.categoryName,
      });
    }
  }
  recurringExpenses.sort((a, b) => b.averageAmount - a.averageAmount);

  // Monthly Trend (last 6 months up to referenceDate)
  const monthlyMap = new Map<string, { income: number; expenses: number }>();
  for (let i = 5; i >= 0; i--) {
    const mDate = subMonths(referenceDate, i);
    const key = format(mDate, 'yyyy-MM');
    monthlyMap.set(key, { income: 0, expenses: 0 });
  }
  for (const t of allTransactions) {
    const key = t.transaction_date.slice(0, 7);
    const bucket = monthlyMap.get(key);
    if (!bucket) continue;
    if (t.transaction_type === 'credit') bucket.income += t.amount;
    else bucket.expenses += t.amount;
  }

  const monthlyTrend: MonthlyTrendItem[] = Array.from(monthlyMap.entries())
    .filter(([key, val]) => val.income > 0 || val.expenses > 0 || key >= format(subMonths(referenceDate, 2), 'yyyy-MM'))
    .map(([monthKey, val]) => ({
      monthKey,
      label: format(parseISO(`${monthKey}-01`), 'MMM yy'),
      income: Math.round(val.income),
      expenses: Math.round(val.expenses),
      savings: Math.round(val.income - val.expenses),
    }));

  // Daily Spending in selected range
  const dailyMap = new Map<string, number>();
  for (const t of expenseTx) {
    dailyMap.set(t.transaction_date, (dailyMap.get(t.transaction_date) ?? 0) + t.amount);
  }
  const dailySpending: DailySpendItem[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => ({
      date,
      label: format(parseISO(date), 'dd MMM'),
      amount: Math.round(amount),
    }));

  // Current month vs previous month comparisons (based on allTransactions)
  const currentMonthKey = format(referenceDate, 'yyyy-MM');
  const prevMonthKey = format(subMonths(referenceDate, 1), 'yyyy-MM');

  const curMonthExpenses = allTransactions
    .filter((t) => t.transaction_type === 'debit' && t.transaction_date.startsWith(currentMonthKey))
    .reduce((s, t) => s + t.amount, 0);
  const previousMonthExpenses = allTransactions
    .filter((t) => t.transaction_type === 'debit' && t.transaction_date.startsWith(prevMonthKey))
    .reduce((s, t) => s + t.amount, 0);
  const previousMonthIncome = allTransactions
    .filter((t) => t.transaction_type === 'credit' && t.transaction_date.startsWith(prevMonthKey))
    .reduce((s, t) => s + t.amount, 0);

  const monthOverMonthExpenseDeltaPct =
    previousMonthExpenses > 0
      ? ((curMonthExpenses - previousMonthExpenses) / previousMonthExpenses) * 100
      : null;

  // Dynamic data-backed insights
  const insights: string[] = [];
  const recommendations: string[] = [];

  if (expenseTx.length === 0) {
    insights.push('No expense transactions found for the selected date range.');
  } else {
    if (budgetTarget > 0) {
      insights.push(
        `You have used ${Math.round(budgetUtilizationPct)}% of your ${formatINR(budgetTarget)} budget (${formatINR(totalExpenses)} spent).`
      );
    }

    if (categoryBreakdown.length > 0) {
      const top = categoryBreakdown[0];
      insights.push(
        `${top.categoryName} is your highest expense category at ${formatINR(top.amount)} (${Math.round(top.percentage)}% of spending).`
      );
    }

    // Category MoM comparison for current vs previous month
    const curByCat = new Map<string, number>();
    const prevByCat = new Map<string, number>();
    for (const t of allTransactions) {
      if (t.transaction_type !== 'debit') continue;
      const catName = getCat(t.category_id)?.name ?? 'Other';
      if (t.transaction_date.startsWith(currentMonthKey)) {
        curByCat.set(catName, (curByCat.get(catName) ?? 0) + t.amount);
      } else if (t.transaction_date.startsWith(prevMonthKey)) {
        prevByCat.set(catName, (prevByCat.get(catName) ?? 0) + t.amount);
      }
    }

    let biggestIncrease: { name: string; diff: number; pct: number } | null = null;
    let biggestDecrease: { name: string; pct: number } | null = null;
    for (const [catName, curVal] of curByCat.entries()) {
      const prevVal = prevByCat.get(catName) ?? 0;
      if (prevVal > 300) {
        const pct = ((curVal - prevVal) / prevVal) * 100;
        const diff = curVal - prevVal;
        if (pct > 15 && (!biggestIncrease || diff > biggestIncrease.diff)) {
          biggestIncrease = { name: catName, diff, pct };
        }
        if (pct < -10 && (!biggestDecrease || pct < biggestDecrease.pct)) {
          biggestDecrease = { name: catName, pct };
        }
      }
    }

    if (biggestIncrease) {
      insights.push(
        `You spent ${Math.round(biggestIncrease.pct)}% more (${formatINR(biggestIncrease.diff)}) on ${biggestIncrease.name} this month compared to last month.`
      );
      const cut15 = Math.round((curByCat.get(biggestIncrease.name) ?? 0) * 0.15);
      if (cut15 > 0) {
        recommendations.push(
          `Trimming ${biggestIncrease.name} spending by 15% could save approximately ${formatINR(cut15)} next month.`
        );
      }
    }

    if (biggestDecrease) {
      insights.push(
        `Your ${biggestDecrease.name} expenses decreased by ${Math.abs(Math.round(biggestDecrease.pct))}% compared to last month.`
      );
    }

    const activeSubs = recurringExpenses.filter((r) => r.categoryName === 'Subscriptions');
    if (activeSubs.length > 0) {
      const subTotal = activeSubs.reduce((s, r) => s + r.averageAmount, 0);
      insights.push(
        `You have ${activeSubs.length} recurring subscription${activeSubs.length > 1 ? 's' : ''} totaling roughly ${formatINR(subTotal)}/month.`
      );
      recommendations.push(
        `Review your ${activeSubs.length} active subscriptions (${activeSubs.map((s) => s.merchant).slice(0, 3).join(', ')}) to pause any unused plans.`
      );
    }

    if (savingsAmount > 0) {
      insights.push(
        `You are on track to save ${formatINR(savingsAmount)} (${Math.round(savingsPct)}% savings rate) in this period.`
      );
    } else if (savingsAmount < 0) {
      recommendations.push(
        `Expenses exceed income by ${formatINR(Math.abs(savingsAmount))}. Set category caps on discretionary categories like Food & Dining or Shopping.`
      );
    }

    if (profile.savings_goal > 0 && savingsAmount > 0 && savingsAmount < profile.savings_goal) {
      const gap = profile.savings_goal - savingsAmount;
      recommendations.push(
        `You need ${formatINR(gap)} more in savings to hit your ${formatINR(profile.savings_goal)} goal (${profile.financial_goal}).`
      );
    }
  }

  return {
    totalIncome,
    totalExpenses,
    budgetTarget,
    remainingBudget,
    budgetUtilizationPct,
    savingsAmount,
    savingsPct,
    averageDailySpend,
    largestExpense,
    categoryBreakdown,
    topMerchants,
    recurringExpenses,
    monthlyTrend,
    dailySpending,
    previousMonthExpenses,
    previousMonthIncome,
    monthOverMonthExpenseDeltaPct,
    insights,
    recommendations,
  };
}

export function generateSmartAlerts(params: {
  allTransactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  profile: UserProfile;
  existingAlerts: AlertItem[];
  referenceDate?: Date;
}): AlertItem[] {
  const {
    allTransactions,
    categories,
    budgets,
    profile,
    existingAlerts,
    referenceDate = new Date(),
  } = params;

  const currentMonthKey = format(referenceDate, 'yyyy-MM');
  const prevMonthKey = format(subMonths(referenceDate, 1), 'yyyy-MM');
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const curMonthDebits = allTransactions.filter(
    (t) => t.transaction_type === 'debit' && t.transaction_date.startsWith(currentMonthKey)
  );
  const prevMonthDebits = allTransactions.filter(
    (t) => t.transaction_type === 'debit' && t.transaction_date.startsWith(prevMonthKey)
  );

  const existingByKey = new Map(
    existingAlerts.filter((a) => a.dedup_key).map((a) => [a.dedup_key!, a])
  );

  const generated: AlertItem[] = [];
  const pushAlert = (alert: Omit<AlertItem, 'id' | 'is_read' | 'created_at'>) => {
    const prev = alert.dedup_key ? existingByKey.get(alert.dedup_key) : undefined;
    generated.push({
      id: prev?.id ?? `alert-${alert.dedup_key ?? generated.length}`,
      is_read: prev?.is_read ?? false,
      created_at: prev?.created_at ?? new Date().toISOString(),
      ...alert,
    });
  };

  const curTotal = curMonthDebits.reduce((s, t) => s + t.amount, 0);
  const monthlyBudget = profile.monthly_budget;
  const warnPct = profile.alert_budget_warning_pct || 80;

  // 1 & 2: Overall monthly budget thresholds
  if (monthlyBudget > 0) {
    const pct = (curTotal / monthlyBudget) * 100;
    if (pct >= 100) {
      pushAlert({
        title: 'Monthly budget exceeded',
        message: `You have spent ${formatINR(curTotal)} out of your ${formatINR(monthlyBudget)} monthly budget (${Math.round(pct)}%).`,
        alert_type: 'budget_exceeded',
        severity: 'critical',
        dedup_key: `budget-100-${currentMonthKey}`,
      });
    } else if (pct >= warnPct) {
      pushAlert({
        title: `Monthly budget reached ${Math.round(pct)}%`,
        message: `You have spent ${formatINR(curTotal)} of ${formatINR(monthlyBudget)}. ${formatINR(monthlyBudget - curTotal)} remains for this month.`,
        alert_type: 'budget_warning',
        severity: 'warning',
        dedup_key: `budget-warn-${currentMonthKey}`,
      });
    }

    // 7: Spending pace overrun projection
    const daysElapsed = Math.max(1, referenceDate.getDate());
    const daysInMonth = getDaysInMonth(referenceDate);
    if (daysElapsed >= 4 && daysElapsed < daysInMonth) {
      const projectedTotal = (curTotal / daysElapsed) * daysInMonth;
      if (projectedTotal > monthlyBudget * 1.05 && pct < 100) {
        const overrun = Math.round(projectedTotal - monthlyBudget);
        pushAlert({
          title: 'Spending pace may overrun budget',
          message: `At your current daily pace (${formatINR(curTotal / daysElapsed)}/day), your month-end spend may exceed your budget by ~${formatINR(overrun)}.`,
          alert_type: 'pace_warning',
          severity: 'warning',
          dedup_key: `pace-${currentMonthKey}`,
        });
      }
    }
  }

  // Category budgets warnings
  const curCatTotals = new Map<string, number>();
  for (const t of curMonthDebits) {
    curCatTotals.set(t.category_id, (curCatTotals.get(t.category_id) ?? 0) + t.amount);
  }
  for (const b of budgets) {
    if (b.month !== currentMonthKey || b.amount <= 0) continue;
    const spent = curCatTotals.get(b.category_id) ?? 0;
    const catName = catMap.get(b.category_id)?.name ?? 'Category';
    const pct = (spent / b.amount) * 100;
    if (pct >= 100) {
      pushAlert({
        title: `${catName} budget exceeded`,
        message: `You spent ${formatINR(spent)} out of your ${formatINR(b.amount)} ${catName} budget.`,
        alert_type: 'budget_exceeded',
        severity: 'critical',
        dedup_key: `cat-100-${b.category_id}-${currentMonthKey}`,
      });
    } else if (pct >= warnPct) {
      pushAlert({
        title: `${catName} budget almost exhausted`,
        message: `Your ${catName.toLowerCase()} budget is at ${Math.round(pct)}%. You have spent ${formatINR(spent)} out of ${formatINR(b.amount)}.`,
        alert_type: 'budget_warning',
        severity: 'warning',
        dedup_key: `cat-warn-${b.category_id}-${currentMonthKey}`,
      });
    }
  }

  // 3: Category spike vs previous month
  const spikeThreshold = profile.alert_category_spike_pct || 30;
  const prevCatTotals = new Map<string, number>();
  for (const t of prevMonthDebits) {
    prevCatTotals.set(t.category_id, (prevCatTotals.get(t.category_id) ?? 0) + t.amount);
  }
  for (const [catId, curAmt] of curCatTotals.entries()) {
    const prevAmt = prevCatTotals.get(catId) ?? 0;
    const catName = catMap.get(catId)?.name ?? 'Other';
    if (catName === 'Rent & Housing' || catName === 'Transfers') continue;
    if (prevAmt >= 500) {
      const increasePct = ((curAmt - prevAmt) / prevAmt) * 100;
      if (increasePct >= spikeThreshold) {
        pushAlert({
          title: `${catName} spending spike`,
          message: `${catName} expenses are ${Math.round(increasePct)}% higher than last month (${formatINR(curAmt)} vs ${formatINR(prevAmt)}).`,
          alert_type: 'category_spike',
          severity: 'warning',
          dedup_key: `spike-${catId}-${currentMonthKey}`,
        });
      }
    }
  }

  // 4: Unusually large transactions
  const largeThreshold = profile.alert_large_tx_threshold || 5000;
  for (const t of curMonthDebits) {
    const catName = catMap.get(t.category_id)?.name ?? '';
    if (catName === 'Rent & Housing' || catName === 'Investments') continue;
    if (t.amount >= largeThreshold) {
      pushAlert({
        title: 'Large transaction requires verification',
        message: `You recorded an unusually large debit of ${formatINR(t.amount)} at ${t.merchant} on ${t.transaction_date}. Please verify this entry.`,
        alert_type: 'large_transaction',
        severity: 'info',
        dedup_key: `large-${t.id}`,
      });
    }
  }

  // 5: Repeated transactions to same merchant in 7 days (requires verification, not labeled fraudulent)
  const recentByMerchant = new Map<string, Transaction[]>();
  for (const t of curMonthDebits) {
    const list = recentByMerchant.get(t.merchant) ?? [];
    list.push(t);
    recentByMerchant.set(t.merchant, list);
  }
  for (const [merchant, txs] of recentByMerchant.entries()) {
    if (txs.length >= 4) {
      const total = txs.reduce((s, t) => s + t.amount, 0);
      pushAlert({
        title: `Frequent payments to ${merchant}`,
        message: `You made ${txs.length} transactions to ${merchant} this month totaling ${formatINR(total)}. Verify if all entries are intentional.`,
        alert_type: 'repeated_merchant',
        severity: 'info',
        dedup_key: `repeat-${merchant.toLowerCase()}-${currentMonthKey}`,
      });
    }
  }

  // 6: Subscription / recurring payment detected
  const subsThisMonth = curMonthDebits.filter(
    (t) => (catMap.get(t.category_id)?.name ?? '') === 'Subscriptions'
  );
  if (subsThisMonth.length > 0) {
    const totalSubs = subsThisMonth.reduce((s, t) => s + t.amount, 0);
    pushAlert({
      title: 'Recurring subscriptions detected',
      message: `${subsThisMonth.length} subscription charge${subsThisMonth.length > 1 ? 's' : ''} totaling ${formatINR(totalSubs)} detected this month (${subsThisMonth.map((s) => s.merchant).slice(0, 3).join(', ')}).`,
      alert_type: 'recurring_detected',
      severity: 'info',
      dedup_key: `subs-${currentMonthKey}`,
    });
  }

  // Sort unread & higher severity first
  const sevRank = { critical: 0, warning: 1, info: 2 };
  return generated.sort((a, b) => {
    if (a.is_read !== b.is_read) return a.is_read ? 1 : -1;
    return sevRank[a.severity] - sevRank[b.severity];
  });
}

