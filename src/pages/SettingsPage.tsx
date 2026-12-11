import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Trash2,
  Download,
  Shield,
  Sun,
  Moon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFinance } from '@/context/FinanceContext';
import { FINANCIAL_GOALS } from '@/lib/categories';
import { getGoogleRedirectError, supabase } from '@/lib/supabase';

export function SettingsPage() {
  const {
    profile,
    googleAvailable,
    categories,
    merchantRules,
    transactions,
    theme,
    toggleTheme,
    updateProfile,
    deleteMerchantRule,
    clearAllTransactions,
  } = useFinance();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [income, setIncome] = useState(String(profile?.monthly_income ?? 0));
  const [budget, setBudget] = useState(String(profile?.monthly_budget ?? 0));
  const [savingsGoal, setSavingsGoal] = useState(String(profile?.savings_goal ?? 0));
  const [financialGoal, setFinancialGoal] = useState(
    profile?.financial_goal ?? FINANCIAL_GOALS[0]
  );
  const [currency, setCurrency] = useState<'INR' | 'USD' | 'EUR'>(
    profile?.currency ?? 'INR'
  );
  const [saved, setSaved] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const [googleLinked, setGoogleLinked] = useState<boolean | null>(null);
  const [googleStarting, setGoogleStarting] = useState(false);
  const [googleError, setGoogleError] = useState(getGoogleRedirectError);
  const profileId = profile?.id;

  useEffect(() => {
    if (!googleAvailable || !profileId || !supabase) return;
    let active = true;
    void supabase.auth.getUserIdentities().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setGoogleError('Could not check the Google connection. Reload the page and try again.');
      } else {
        setGoogleLinked(data.identities.some(({ provider }) => provider === 'google'));
      }
    });
    return () => { active = false; };
  }, [googleAvailable, profileId]);

  const handleLinkGoogle = async () => {
    if (!supabase || !googleAvailable || googleLinked !== false) return;
    setGoogleError(null);
    setGoogleStarting(true);
    const { error } = await supabase.auth.linkIdentity({
      provider: 'google',
      options: {
        redirectTo: new URL('/settings', window.location.origin).href,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) {
      setGoogleError(error.message);
      setGoogleStarting(false);
    }
  };

  if (!profile) return null;

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      full_name: fullName.trim() || profile.full_name,
      monthly_income: Math.max(0, Number(income) || 0),
      monthly_budget: Math.max(0, Number(budget) || 0),
      savings_goal: Math.max(0, Number(savingsGoal) || 0),
      financial_goal: financialGoal,
      currency,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleExportJsonBackup = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      profile,
      categories,
      merchant_rules: merchantRules,
      transactions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pennywise-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings & Privacy</h1>
        <p className="text-sm text-text-muted mt-0.5">
          Manage your financial profile, learned merchant rules, appearance, and data controls.
        </p>
      </div>

      {googleAvailable && (
        <Card>
          <CardHeader>
            <CardTitle>Sign-in methods</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-text-secondary">
                {googleLinked ? 'Google is connected to this Pennywise account.'
                  : 'Connect Google to sign in to this account and keep your existing ledger.'}
              </p>
              {googleLinked === false && (
                <Button variant="outline" size="sm" onClick={handleLinkGoogle} disabled={googleStarting}>
                  {googleStarting ? 'Connecting…' : 'Link Google account'}
                </Button>
              )}
            </div>
            {googleError && <p role="alert" className="text-xs text-rose-400">{googleError}</p>}
          </CardContent>
        </Card>
      )}

      {/* Profile Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Financial Profile</CardTitle>
          <CardDescription>
            Used to personalize dashboard targets, savings calculations, and alerts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="set-name">Full Name</Label>
              <Input
                id="set-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-currency">Preferred Currency</Label>
              <select
                id="set-currency"
                value={currency}
                onChange={(e) =>
                  setCurrency(e.target.value as 'INR' | 'USD' | 'EUR')
                }
                className="h-9 w-full rounded-lg border border-border-subtle bg-bg-elevated px-3 text-sm text-text-primary"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-income">Monthly Income</Label>
              <Input
                id="set-income"
                type="number"
                value={income}
                onChange={(e) => setIncome(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-budget">Monthly Spending Budget</Label>
              <Input
                id="set-budget"
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-savings">Savings Target</Label>
              <Input
                id="set-savings"
                type="number"
                value={savingsGoal}
                onChange={(e) => setSavingsGoal(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-goal">Primary Financial Goal</Label>
              <select
                id="set-goal"
                value={financialGoal}
                onChange={(e) => setFinancialGoal(e.target.value)}
                className="h-9 w-full rounded-lg border border-border-subtle bg-bg-elevated px-3 text-sm text-text-primary"
              >
                {FINANCIAL_GOALS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex items-center justify-end gap-3 pt-2">
              {saved && (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Profile updated
                </span>
              )}
              <Button type="submit">Save Profile</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardContent className="p-5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Color Theme</h3>
            <p className="text-xs text-text-muted">
              Currently using {theme === 'dark' ? 'Dark Navy & Charcoal' : 'Clean Light'} theme.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={toggleTheme}>
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4" />
                Switch to Light
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" />
                Switch to Dark
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Learned Merchant Rules */}
      <Card>
        <CardHeader>
          <CardTitle>Learned Merchant Rules ({merchantRules.length})</CardTitle>
          <CardDescription>
            Whenever you correct a transaction&apos;s category, Pennywise remembers the rule
            for future matching imports.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {merchantRules.length === 0 ? (
            <p className="text-xs text-text-muted">
              No custom merchant rules yet. Edit any transaction category to create one.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {merchantRules.map((rule) => (
                <div
                  key={rule.id}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-text-primary">
                      &ldquo;{rule.merchant_pattern}&rdquo;
                    </span>
                    <span className="text-text-muted">→</span>
                    <Badge variant="default">
                      {catMap.get(rule.category_id) ?? 'Category'}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteMerchantRule(rule.id)}
                    className="rounded-md p-1.5 text-text-muted hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                    aria-label="Delete rule"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Data Ownership & Privacy Controls */}
      <Card className="border-border-strong">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-accent" />
            Data Ownership & Privacy Controls
          </CardTitle>
          <CardDescription>
            Export your complete ledger at any time or permanently clear stored transactions.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="sm" onClick={handleExportJsonBackup}>
            <Download className="h-3.5 w-3.5" />
            Export Full JSON Backup
          </Button>


          {!confirmClear ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete All Transactions
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                variant="destructive"
                size="sm"
                onClick={async () => {
                  await clearAllTransactions();
                  setConfirmClear(false);
                }}
              >
                Confirm Permanent Delete
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

