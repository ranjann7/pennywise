import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { PiggyBank, Check, Pencil, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CategoryIcon } from '@/components/ui/category-icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { useFinance } from '@/context/FinanceContext';
import { clamp, formatINR } from '@/lib/format';

export function BudgetsPage() {
  const { profile, categories, budgets, transactions, updateProfile, upsertBudget } =
    useFinance();

  const [selectedMonth, setSelectedMonth] = useState(() => format(new Date(), 'yyyy-MM'));
  const [overallBudgetInput, setOverallBudgetInput] = useState(
    String(profile?.monthly_budget ?? 40000)
  );
  const [savingsGoalInput, setSavingsGoalInput] = useState(
    String(profile?.savings_goal ?? 15000)
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingAmount, setEditingAmount] = useState('');

  const monthDebits = useMemo(
    () =>
      transactions.filter(
        (t) => t.transaction_type === 'debit' && t.transaction_date.startsWith(selectedMonth)
      ),
    [selectedMonth, transactions]
  );

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of monthDebits) {
      map.set(t.category_id, (map.get(t.category_id) ?? 0) + t.amount);
    }
    return map;
  }, [monthDebits]);

  const budgetByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of budgets) {
      if (b.month === selectedMonth) map.set(b.category_id, b.amount);
    }
    return map;
  }, [budgets, selectedMonth]);

  if (!profile) return null;

  const currency = profile.currency;
  const totalSpent = monthDebits.reduce((s, t) => s + t.amount, 0);
  const overallUtil =
    profile.monthly_budget > 0 ? (totalSpent / profile.monthly_budget) * 100 : 0;
  const totalAllocated = Array.from(budgetByCategory.values()).reduce((s, v) => s + v, 0);

  const expenseCategories = categories.filter((c) => c.name !== 'Income');

  const handleSaveOverall = async (e: React.FormEvent) => {
    e.preventDefault();
    const b = Math.max(0, Number(overallBudgetInput) || 0);
    const sg = Math.max(0, Number(savingsGoalInput) || 0);
    await updateProfile({ monthly_budget: b, savings_goal: sg });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveCategoryBudget = async (categoryId: string) => {
    const amt = Math.max(0, Number(editingAmount) || 0);
    await upsertBudget(categoryId, amt, selectedMonth);
    setEditingCategoryId(null);
    setEditingAmount('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Budget Management</h1>
          <p className="text-sm text-text-muted mt-0.5">
            Configure your overall monthly cap, category limits, and savings target.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Label htmlFor="budget-month" className="text-xs text-text-muted">
            Month:
          </Label>
          <Input
            id="budget-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-40 text-xs"
          />
        </div>
      </div>

      {/* Overall Monthly Budget & Savings Target */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PiggyBank className="h-4 w-4 text-accent" />
              Overall Monthly Budget Status ({selectedMonth})
            </CardTitle>
            <CardDescription>
              Real-time utilization based on {monthDebits.length} expense transactions
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-border-subtle bg-bg-elevated p-3.5">
                <p className="text-[11px] text-text-muted">Monthly Budget</p>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {formatINR(profile.monthly_budget, { currency })}
                </p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-bg-elevated p-3.5">
                <p className="text-[11px] text-text-muted">Spent</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-text-primary">
                  {formatINR(totalSpent, { currency })}
                </p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-bg-elevated p-3.5">
                <p className="text-[11px] text-text-muted">Remaining</p>
                <p
                  className={`mt-1 text-lg font-bold tabular-nums ${
                    profile.monthly_budget - totalSpent < 0
                      ? 'text-rose-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {formatINR(profile.monthly_budget - totalSpent, { currency })}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-text-secondary">Overall Utilization</span>
                <span className="font-mono font-semibold tabular-nums">
                  {Math.round(overallUtil)}%
                </span>
              </div>
              <Progress
                value={clamp(overallUtil, 0, 100)}
                indicatorClassName={
                  overallUtil >= 100
                    ? 'bg-rose-500'
                    : overallUtil >= profile.alert_budget_warning_pct
                    ? 'bg-amber-500'
                    : 'bg-accent'
                }
              />
              <p className="text-[11px] text-text-muted">
                Category budgets sum to {formatINR(totalAllocated, { currency })} for{' '}
                {selectedMonth}.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Adjust Monthly Targets</CardTitle>
            <CardDescription>Updates your dashboard, alerts, and savings pace</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveOverall} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="overall-budget-input">Overall Monthly Budget (₹)</Label>
                <Input
                  id="overall-budget-input"
                  type="number"
                  value={overallBudgetInput}
                  onChange={(e) => setOverallBudgetInput(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="savings-goal-input">Monthly Savings Target (₹)</Label>
                <Input
                  id="savings-goal-input"
                  type="number"
                  value={savingsGoalInput}
                  onChange={(e) => setSavingsGoalInput(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Saved!
                  </span>
                ) : (
                  <span />
                )}
                <Button type="submit" size="sm">
                  Save Targets
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Category Budgets Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {expenseCategories.map((cat) => {
          const budgetAmt = budgetByCategory.get(cat.id) ?? 0;
          const spentAmt = spentByCategory.get(cat.id) ?? 0;
          const remaining = budgetAmt - spentAmt;
          const util = budgetAmt > 0 ? (spentAmt / budgetAmt) * 100 : 0;
          const isEditing = editingCategoryId === cat.id;

          const stateBadge =
            budgetAmt <= 0 ? (
              <Badge variant="secondary">No limit set</Badge>
            ) : util >= 100 ? (
              <Badge variant="danger">
                <AlertTriangle className="h-3 w-3" />
                Exceeded
              </Badge>
            ) : util >= profile.alert_budget_warning_pct ? (
              <Badge variant="warning">Near limit</Badge>
            ) : (
              <Badge variant="success">On track</Badge>
            );

          return (
            <Card key={cat.id}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CategoryIcon icon={cat.icon} color={cat.color} withContainer />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{cat.name}</p>
                      <p className="text-[11px] text-text-muted tabular-nums">
                        Spent: {formatINR(spentAmt, { currency })}
                      </p>
                    </div>
                  </div>
                  {stateBadge}
                </div>

                {isEditing ? (
                  <div className="flex items-center gap-2 pt-1">
                    <Input
                      type="number"
                      value={editingAmount}
                      onChange={(e) => setEditingAmount(e.target.value)}
                      placeholder="Monthly cap (₹)"
                      className="h-8 text-xs"
                      autoFocus
                    />
                    <Button
                      size="sm"
                      className="h-8"
                      onClick={() => handleSaveCategoryBudget(cat.id)}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-text-muted">
                          Budget:{' '}
                          <strong className="text-text-primary tabular-nums">
                            {budgetAmt > 0 ? formatINR(budgetAmt, { currency }) : '—'}
                          </strong>
                        </span>
                        {budgetAmt > 0 && (
                          <span
                            className={`font-mono font-medium tabular-nums ${
                              remaining < 0 ? 'text-rose-400' : 'text-text-secondary'
                            }`}
                          >
                            {remaining >= 0
                              ? `${formatINR(remaining, { currency })} left`
                              : `${formatINR(Math.abs(remaining), { currency })} over`}
                          </span>
                        )}
                      </div>
                      <Progress
                        value={budgetAmt > 0 ? clamp(util, 0, 100) : 0}
                        indicatorClassName={
                          util >= 100
                            ? 'bg-rose-500'
                            : util >= profile.alert_budget_warning_pct
                            ? 'bg-amber-500'
                            : 'bg-accent'
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[11px] text-text-muted tabular-nums">
                        {budgetAmt > 0 ? `${Math.round(util)}% utilized` : 'Set a cap'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategoryId(cat.id);
                          setEditingAmount(budgetAmt > 0 ? String(budgetAmt) : '');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        {budgetAmt > 0 ? 'Edit' : 'Set Budget'}
                      </button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

