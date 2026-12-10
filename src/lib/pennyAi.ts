import { format, subMonths } from 'date-fns';
import { computeFinancialAnalytics, buildDateRangeFromPreset } from './analytics';
import { formatINR } from './format';
import type { Category, Transaction, UserProfile } from '@/types/finance';

export interface PennyAiReply {
  answer: string;
  usedServerAi: boolean;
  highlights?: Array<{ label: string; value: string }>;
}

/**
 * Generates an anonymized summary payload containing ONLY aggregate numbers
 * (no raw SMS text, no account numbers, no UPI/transaction reference IDs).
 */
function buildAnonymizedContext(
  transactions: Transaction[],
  categories: Category[],
  profile: UserProfile
) {
  const now = new Date();
  const thisMonthRange = buildDateRangeFromPreset('this_month', now);
  const thisMonthTx = transactions.filter(
    (t) =>
      t.transaction_date >= thisMonthRange.startDate &&
      t.transaction_date <= thisMonthRange.endDate
  );

  const summary = computeFinancialAnalytics({
    allTransactions: transactions,
    filteredTransactions: thisMonthTx,
    categories,
    profile,
    range: thisMonthRange,
    referenceDate: now,
  });

  return {
    summary,
    thisMonthRange,
    anonymizedPayload: {
      currency: profile.currency,
      monthlyIncomeSetting: profile.monthly_income,
      monthlyBudgetSetting: profile.monthly_budget,
      savingsGoal: profile.savings_goal,
      financialGoal: profile.financial_goal,
      currentMonthIncome: Math.round(summary.totalIncome),
      currentMonthExpenses: Math.round(summary.totalExpenses),
      previousMonthExpenses: Math.round(summary.previousMonthExpenses),
      budgetUtilizationPct: Math.round(summary.budgetUtilizationPct),
      topCategories: summary.categoryBreakdown.slice(0, 6).map((c) => ({
        name: c.categoryName,
        amount: Math.round(c.amount),
        sharePct: Math.round(c.percentage),
      })),
      topMerchants: summary.topMerchants.slice(0, 5).map((m) => ({
        merchant: m.merchant,
        amount: Math.round(m.totalAmount),
        count: m.count,
      })),
      recurringCount: summary.recurringExpenses.length,
    },
  };
}

function answerDeterministically(
  question: string,
  transactions: Transaction[],
  categories: Category[],
  profile: UserProfile
): PennyAiReply {
  const q = question.toLowerCase();
  const { summary, anonymizedPayload } = buildAnonymizedContext(
    transactions,
    categories,
    profile
  );

  const now = new Date();
  const curMonthLabel = format(now, 'MMMM yyyy');
  const prevMonthLabel = format(subMonths(now, 1), 'MMMM yyyy');

  // 1. Where did most money go / highest category
  if (
    q.includes('most') ||
    q.includes('highest') ||
    q.includes('top') ||
    q.includes('where did') ||
    q.includes('breakdown')
  ) {
    const top3 = summary.categoryBreakdown.slice(0, 3);
    if (top3.length === 0) {
      return {
        answer: `You haven't recorded any expenses in ${curMonthLabel} yet. Import SMS alerts, CSV statements, or add a transaction to see your category breakdown.`,
        usedServerAi: false,
      };
    }
    const listText = top3
      .map(
        (c, idx) =>
          `${idx + 1}. **${c.categoryName}**: ${formatINR(c.amount)} (${Math.round(c.percentage)}% across ${c.count} txns)`
      )
      .join('\n');

    return {
      answer: `In **${curMonthLabel}**, your total spending is **${formatINR(summary.totalExpenses)}**. Here is where most of your money went:\n\n${listText}`,
      usedServerAi: false,
      highlights: top3.map((c) => ({
        label: c.categoryName,
        value: formatINR(c.amount),
      })),
    };
  }

  // 2. Food delivery / specific category lookup
  const catMatch = summary.categoryBreakdown.find((c) =>
    q.includes(c.categoryName.toLowerCase().split(' ')[0])
  );
  if (q.includes('food') || q.includes('swiggy') || q.includes('zomato') || catMatch) {
    const foodCat =
      catMatch ??
      summary.categoryBreakdown.find((c) => c.categoryName === 'Food & Dining');
    if (!foodCat) {
      return {
        answer: `You have ₹0 recorded in that category for ${curMonthLabel}.`,
        usedServerAi: false,
      };
    }
    const catTx = transactions.filter(
      (t) =>
        t.transaction_type === 'debit' &&
        t.category_id === foodCat.categoryId &&
        t.transaction_date.startsWith(format(now, 'yyyy-MM'))
    );
    const topMerchant = catTx.reduce<Record<string, number>>((acc, t) => {
      acc[t.merchant] = (acc[t.merchant] ?? 0) + t.amount;
      return acc;
    }, {});
    const merchantLines = Object.entries(topMerchant)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([m, amt]) => `- ${m}: ${formatINR(amt)}`)
      .join('\n');

    return {
      answer: `In **${curMonthLabel}**, you spent **${formatINR(foodCat.amount)}** on **${foodCat.categoryName}** (${foodCat.count} transactions, ${Math.round(foodCat.percentage)}% of your monthly spend).\n\nTop merchants:\n${merchantLines}`,
      usedServerAi: false,
      highlights: [
        { label: foodCat.categoryName, value: formatINR(foodCat.amount) },
        { label: 'Transactions', value: String(foodCat.count) },
      ],
    };
  }

  // 3. Compare with last month
  if (q.includes('compare') || q.includes('last month') || q.includes('previous')) {
    const prev = summary.previousMonthExpenses;
    const cur = summary.totalExpenses;
    if (prev === 0) {
      return {
        answer: `You spent **${formatINR(cur)}** in ${curMonthLabel}, and there are no expenses logged for ${prevMonthLabel} to compare against.`,
        usedServerAi: false,
      };
    }
    const diff = cur - prev;
    const pct = Math.round((diff / prev) * 100);
    const direction = diff > 0 ? 'higher' : 'lower';
    return {
      answer: `Compared to **${prevMonthLabel}** (${formatINR(prev)}), your **${curMonthLabel}** expenses (${formatINR(cur)}) are **${Math.abs(pct)}% ${direction}** (${diff >= 0 ? '+' : '-'}${formatINR(Math.abs(diff))}).`,
      usedServerAi: false,
      highlights: [
        { label: curMonthLabel, value: formatINR(cur) },
        { label: prevMonthLabel, value: formatINR(prev) },
        { label: 'Difference', value: `${diff >= 0 ? '+' : '-'}${formatINR(Math.abs(diff))}` },
      ],
    };
  }

  // 4. Reduce / unnecessary expenses / subscriptions
  if (
    q.includes('reduce') ||
    q.includes('cut') ||
    q.includes('unnecessary') ||
    q.includes('subscription') ||
    q.includes('waste')
  ) {
    const discretionaryNames = ['Food & Dining', 'Shopping', 'Entertainment', 'Subscriptions'];
    const discretionary = summary.categoryBreakdown.filter((c) =>
      discretionaryNames.includes(c.categoryName)
    );
    const totalDisc = discretionary.reduce((s, c) => s + c.amount, 0);
    const topDisc = discretionary[0];
    const subTotal = summary.recurringExpenses
      .filter((r) => r.categoryName === 'Subscriptions')
      .reduce((s, r) => s + r.averageAmount, 0);

    const lines = discretionary
      .map((c) => `- **${c.categoryName}**: ${formatINR(c.amount)} (15% trim = ${formatINR(Math.round(c.amount * 0.15))} saved)`)
      .join('\n');

    return {
      answer:
        `Your discretionary spending in ${curMonthLabel} totals **${formatINR(totalDisc)}**${subTotal > 0 ? ` (including ~${formatINR(subTotal)} in recurring subscriptions)` : ''}.\n\n` +
        (topDisc
          ? `**${topDisc.categoryName}** is your best target to reduce first. Here are realistic trims:\n${lines}`
          : `You're keeping discretionary expenses very low this month!`),
      usedServerAi: false,
      highlights: [
        { label: 'Discretionary Spend', value: formatINR(totalDisc) },
        { label: 'Potential 15% Saving', value: formatINR(Math.round(totalDisc * 0.15)) },
      ],
    };
  }

  // 5. How much can I save / savings / budget
  if (q.includes('save') || q.includes('saving') || q.includes('budget') || q.includes('goal')) {
    const income = anonymizedPayload.currentMonthIncome || profile.monthly_income;
    const discretionaryTotal = summary.categoryBreakdown
      .filter((c) => ['Food & Dining', 'Shopping', 'Entertainment', 'Subscriptions'].includes(c.categoryName))
      .reduce((s, c) => s + c.amount, 0);
    const realisticExtra = Math.round(discretionaryTotal * 0.2);

    return {
      answer:
        `Based on ${curMonthLabel} figures:\n` +
        `- **Income**: ${formatINR(income)}\n` +
        `- **Spent so far**: ${formatINR(summary.totalExpenses)} (${Math.round(summary.budgetUtilizationPct)}% of your ${formatINR(summary.budgetTarget)} budget)\n` +
        `- **Current net savings**: ${formatINR(summary.savingsAmount)} (${Math.round(summary.savingsPct)}%)\n\n` +
        `If you trim discretionary categories by 20%, you could realistically save an extra **${formatINR(realisticExtra)}**, bringing total savings toward **${formatINR(Math.max(0, summary.savingsAmount + realisticExtra))}** for your goal (*${profile.financial_goal}*).`,
      usedServerAi: false,
      highlights: [
        { label: 'Current Savings', value: formatINR(summary.savingsAmount) },
        { label: 'Budget Left', value: formatINR(summary.remainingBudget) },
      ],
    };
  }

  // Default comprehensive overview
  return {
    answer:
      `Here is your **${curMonthLabel}** financial snapshot:\n` +
      `- **Expenses**: ${formatINR(summary.totalExpenses)} across ${transactions.filter((t) => t.transaction_type === 'debit' && t.transaction_date.startsWith(format(now, 'yyyy-MM'))).length} debit transactions\n` +
      `- **Top Category**: ${summary.categoryBreakdown[0]?.categoryName ?? 'N/A'} (${formatINR(summary.categoryBreakdown[0]?.amount ?? 0)})\n` +
      `- **Budget Remaining**: ${formatINR(summary.remainingBudget)} of ${formatINR(summary.budgetTarget)}\n` +
      `- **Largest Expense**: ${summary.largestExpense ? `${summary.largestExpense.merchant} (${formatINR(summary.largestExpense.amount)})` : 'None'}\n\n` +
      `Ask me about food spending, month-over-month comparisons, recurring subscriptions, or where to save more!`,
    usedServerAi: false,
  };
}

export async function askPennyAi(params: {
  question: string;
  transactions: Transaction[];
  categories: Category[];
  profile: UserProfile;
  useOptionalCloudAi: boolean;
}): Promise<PennyAiReply> {
  const { question, transactions, categories, profile, useOptionalCloudAi } = params;

  if (useOptionalCloudAi) {
    try {
      const { anonymizedPayload } = buildAnonymizedContext(
        transactions,
        categories,
        profile
      );
      const res = await fetch('/api/penny-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          aggregates: anonymizedPayload,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { answer?: string };
        if (data.answer) {
          return {
            answer: data.answer,
            usedServerAi: true,
          };
        }
      }
    } catch {
      // Gracefully fall back to deterministic local insights engine
    }
  }

  return answerDeterministically(question, transactions, categories, profile);
}

