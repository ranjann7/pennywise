import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { format } from 'date-fns';
import { generateSmartAlerts } from '@/lib/analytics';
import { DEFAULT_CATEGORY_SPECS } from '@/lib/categories';
import { isGoogleAuthEnabled, isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  AlertItem,
  Budget,
  Category,
  MerchantRule,
  Transaction,
  UserProfile,
} from '@/types/finance';

type AuthMode = 'guest' | 'supabase';
type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'pennywise_theme_v1';

interface FinanceContextValue {
  authMode: AuthMode;
  loading: boolean;
  isSupabaseReady: boolean;
  googleAvailable: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;

  profile: UserProfile | null;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  alerts: AlertItem[];
  merchantRules: MerchantRule[];
  unreadAlertCount: number;

  // Auth actions
  signUpWithEmail: (params: {
    email: string;
    password: string;
    fullName: string;
  }) => Promise<{ error?: string; needsEmailConfirmation?: boolean }>;
  signInWithEmail: (params: {
    email: string;
    password: string;
  }) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;

  // Profile & Onboarding
  updateProfile: (updates: Partial<UserProfile>) => Promise<{ error?: string }>;
  completeOnboarding: (data: {
    full_name: string;
    monthly_income: number;
    monthly_budget: number;
    savings_goal: number;
    currency: 'INR' | 'USD' | 'EUR';
    financial_goal: string;
  }) => Promise<{ error?: string }>;

  // Transactions
  addTransaction: (
    tx: Omit<Transaction, 'id' | 'created_at' | 'user_id'>
  ) => Promise<void>;
  bulkImportTransactions: (
    items: Array<Omit<Transaction, 'id' | 'created_at' | 'user_id'>>
  ) => Promise<number>;
  updateTransaction: (
    id: string,
    updates: Partial<Transaction>,
    rememberMerchantRule?: boolean
  ) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  bulkUpdateCategory: (ids: string[], categoryId: string) => Promise<void>;
  clearAllTransactions: () => Promise<void>;

  // Categories & Merchant Rules
  addCategory: (params: {
    name: string;
    color: string;
    icon?: string;
  }) => Promise<Category | null>;
  addMerchantRule: (merchantPattern: string, categoryId: string) => Promise<void>;
  deleteMerchantRule: (id: string) => Promise<void>;

  // Budgets
  upsertBudget: (categoryId: string, amount: number, month?: string) => Promise<void>;

  // Alerts
  markAlertRead: (alert: AlertItem) => Promise<void>;
  markAllAlertsRead: () => Promise<void>;
  dismissAlert: (alert: AlertItem) => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [googleAvailable, setGoogleAvailable] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('guest');
  const [loading, setLoading] = useState<boolean>(true);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [merchantRules, setMerchantRules] = useState<MerchantRule[]>([]);
  const [dismissedAlertKeys, setDismissedAlertKeys] = useState<string[]>([]);
  const [readAlertKeys, setReadAlertKeys] = useState<string[]>([]);
  const [persistedAlerts, setPersistedAlerts] = useState<AlertItem[]>([]);

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const loadSupabaseUserData = useCallback(async (userId: string, email?: string) => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [profRes, catRes, txRes, bgtRes, ruleRes, alertRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        supabase.from('categories').select('*').eq('user_id', userId).order('name'),
        supabase
          .from('transactions')
          .select('*')
          .eq('user_id', userId)
          .order('transaction_date', { ascending: false }),
        supabase.from('budgets').select('*').eq('user_id', userId),
        supabase.from('merchant_rules').select('*').eq('user_id', userId),
        supabase.from('alerts').select('*').eq('user_id', userId),
      ]);

      let activeProfile = profRes.data as UserProfile | null;
      if (!activeProfile) {
        const insertRes = await supabase
          .from('profiles')
          .insert({ id: userId, full_name: email?.split('@')[0] ?? 'User' })
          .select('*')
          .single();
        activeProfile = insertRes.data as UserProfile | null;
      }

      let userCategories = (catRes.data as Category[]) ?? [];
      if (userCategories.length === 0) {
        const seedRows = DEFAULT_CATEGORY_SPECS.map((c) => ({
          user_id: userId,
          name: c.name,
          icon: c.icon,
          color: c.color,
          is_default: true,
        }));
        const seeded = await supabase.from('categories').insert(seedRows).select('*');
        userCategories = (seeded.data as Category[]) ?? [];
      }

      if (activeProfile) {
        setProfile({ ...activeProfile, email });
      }
      setCategories(userCategories);
      setTransactions(
        ((txRes.data as Transaction[]) ?? []).map((t) => ({
          ...t,
          amount: Number(t.amount),
          confidence_score: Number(t.confidence_score),
          needs_review: !t.is_reviewed || Number(t.confidence_score) < 0.7,
        }))
      );
      setBudgets(
        ((bgtRes.data as Budget[]) ?? []).map((b) => ({
          ...b,
          amount: Number(b.amount),
        }))
      );
      setMerchantRules((ruleRes.data as MerchantRule[]) ?? []);
      setPersistedAlerts((alertRes.data as AlertItem[]) ?? []);
      setAuthMode('supabase');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void isGoogleAuthEnabled(controller.signal).then((available) => {
      if (!controller.signal.aborted) setGoogleAvailable(available);
    });
    return () => controller.abort();
  }, []);

  // Initialize session on mount
  useEffect(() => {
    let mounted = true;

    async function init() {
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        if (data.session?.user) {
          await loadSupabaseUserData(data.session.user.id, data.session.user.email);
          return;
        }
      }

      if (mounted) setLoading(false);
    }

    init();

    const sub =
      isSupabaseConfigured && supabase
        ? supabase.auth.onAuthStateChange((_event, session) => {
            if (session?.user) {
              void loadSupabaseUserData(session.user.id, session.user.email);
            } else {
              setAuthMode((prev) => {
                if (prev === 'supabase') {
                  setProfile(null);
                  return 'guest';
                }
                return prev;
              });
            }
          })
        : null;

    return () => {
      mounted = false;
      sub?.data.subscription.unsubscribe();
    };
  }, [loadSupabaseUserData]);

  const signUpWithEmail = useCallback(
    async ({
      email,
      password,
      fullName,
    }: {
      email: string;
      password: string;
      fullName: string;
    }) => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          error: 'Account access is temporarily unavailable. Please try again later.',
        };
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) return { error: error.message };
      if (data.user && data.session) {
        await loadSupabaseUserData(data.user.id, data.user.email);
      }
      return { needsEmailConfirmation: !data.session };
    },
    [loadSupabaseUserData]
  );

  const signInWithEmail = useCallback(
    async ({ email, password }: { email: string; password: string }) => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          error: 'Account access is temporarily unavailable. Please try again later.',
        };
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) return { error: error.message };
      if (data.user) {
        await loadSupabaseUserData(data.user.id, data.user.email);
      }
      return {};
    },
    [loadSupabaseUserData]
  );

  const signOut = useCallback(async () => {
    if (authMode === 'supabase' && supabase) {
      await supabase.auth.signOut();
    }
    setAuthMode('guest');
    setProfile(null);
    setTransactions([]);
    setCategories([]);
    setBudgets([]);
    setMerchantRules([]);
    setDismissedAlertKeys([]);
    setReadAlertKeys([]);
    setPersistedAlerts([]);
  }, [authMode]);

  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (authMode !== 'supabase' || !supabase || !profile) {
        return { error: 'Sign in to update your profile.' };
      }

      const { email: _ignored, ...dbUpdates } = updates;
      const { error } = await supabase
        .from('profiles')
        .update(dbUpdates)
        .eq('id', profile.id);
      if (error) return { error: error.message };
      setProfile((current) => current?.id === profile.id ? { ...current, ...updates } : current);
      return {};
    },
    [authMode, profile]
  );

  const completeOnboarding = useCallback(
    async (data: {
      full_name: string;
      monthly_income: number;
      monthly_budget: number;
      savings_goal: number;
      currency: 'INR' | 'USD' | 'EUR';
      financial_goal: string;
    }) => {
      return updateProfile({
        ...data,
        onboarding_completed: true,
      });
    },
    [updateProfile]
  );

  const addTransaction = useCallback(
    async (tx: Omit<Transaction, 'id' | 'created_at' | 'user_id'>) => {
      if (authMode !== 'supabase' || !supabase || !profile) return;

      const { data, error } = await supabase
        .from('transactions')
        .insert({
          user_id: profile.id,
          merchant: tx.merchant,
          description: tx.description,
          amount: tx.amount,
          transaction_type: tx.transaction_type,
          category_id: tx.category_id,
          payment_method: tx.payment_method,
          transaction_date: tx.transaction_date,
          reference_id: tx.reference_id ?? null,
          account_ref: tx.account_ref ?? null,
          source_type: tx.source_type,
          confidence_score: tx.confidence_score,
          categorization_method: tx.categorization_method,
          is_reviewed: tx.is_reviewed,
        })
        .select('*')
        .single();

      if (!error && data) {
        const inserted = {
          ...(data as Transaction),
          amount: Number((data as Transaction).amount),
          confidence_score: Number((data as Transaction).confidence_score),
        };
        setTransactions((prev) => [inserted, ...prev]);
      }
    },
    [authMode, profile]
  );

  const bulkImportTransactions = useCallback(
    async (items: Array<Omit<Transaction, 'id' | 'created_at' | 'user_id'>>) => {
      if (items.length === 0) return 0;

      if (authMode !== 'supabase' || !supabase || !profile) throw new Error('Sign in to import transactions.');

      const rows = items.map((tx) => ({
        user_id: profile.id,
        merchant: tx.merchant,
        description: tx.description,
        amount: tx.amount,
        transaction_type: tx.transaction_type,
        category_id: tx.category_id,
        payment_method: tx.payment_method,
        transaction_date: tx.transaction_date,
        reference_id: tx.reference_id ?? null,
        account_ref: tx.account_ref ?? null,
        source_type: tx.source_type,
        confidence_score: tx.confidence_score,
        categorization_method: tx.categorization_method,
        is_reviewed: tx.is_reviewed,
      }));
      const { data, error } = await supabase
        .from('transactions')
        .insert(rows)
        .select('*');
      if (!error && data) {
        const inserted = (data as Transaction[]).map((t) => ({
          ...t,
          amount: Number(t.amount),
          confidence_score: Number(t.confidence_score),
        }));
        setTransactions((prev) =>
          [...inserted, ...prev].sort((a, b) =>
            b.transaction_date.localeCompare(a.transaction_date)
          )
        );
        return inserted.length;
      }
      throw new Error(error?.message ?? 'No transactions were saved. Please try again.');
    },
    [authMode, profile]
  );

  const addMerchantRule = useCallback(
    async (merchantPattern: string, categoryId: string) => {
      const cleaned = merchantPattern.trim();
      if (!cleaned) return;

      if (authMode !== 'supabase' || !supabase || !profile) return;

      const { data } = await supabase
        .from('merchant_rules')
        .upsert(
          {
            user_id: profile.id,
            merchant_pattern: cleaned,
            category_id: categoryId,
          },
          { onConflict: 'user_id,merchant_pattern' }
        )
        .select('*')
        .single();
      if (data) {
        setMerchantRules((prev) => {
          const filtered = prev.filter(
            (r) => r.merchant_pattern.toLowerCase() !== cleaned.toLowerCase()
          );
          return [...filtered, data as MerchantRule];
        });
      }
    },
    [authMode, profile]
  );

  const deleteMerchantRule = useCallback(
    async (id: string) => {
      setMerchantRules((prev) => prev.filter((r) => r.id !== id));
      if (authMode === 'supabase' && supabase) {
        await supabase.from('merchant_rules').delete().eq('id', id);
      }
    },
    [authMode]
  );

  const updateTransaction = useCallback(
    async (
      id: string,
      updates: Partial<Transaction>,
      rememberMerchantRule = false
    ) => {
      const target = transactions.find((t) => t.id === id);
      const nextUpdates: Partial<Transaction> = {
        ...updates,
        is_reviewed: true,
        needs_review: false,
      };

      setTransactions((prev) =>
        prev
          .map((t) => (t.id === id ? { ...t, ...nextUpdates } : t))
          .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
      );

      if (authMode === 'supabase' && supabase) {
        const { category_name: _cn, needs_review: _nr, ...dbFields } = nextUpdates;
        await supabase.from('transactions').update(dbFields).eq('id', id);
      }

      if (rememberMerchantRule && target && updates.category_id) {
        const pattern = (updates.merchant ?? target.merchant).trim();
        if (pattern) {
          await addMerchantRule(pattern, updates.category_id);
          // Also retroactively update matching unreviewed or same-merchant transactions
          setTransactions((prev) =>
            prev.map((t) =>
              t.id !== id &&
              t.merchant.toLowerCase() === pattern.toLowerCase()
                ? {
                    ...t,
                    category_id: updates.category_id!,
                    categorization_method: 'user_rule',
                    confidence_score: 0.99,
                    is_reviewed: true,
                    needs_review: false,
                  }
                : t
            )
          );
        }
      }
    },
    [addMerchantRule, authMode, transactions]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      if (authMode === 'supabase' && supabase) {
        await supabase.from('transactions').delete().eq('id', id);
      }
    },
    [authMode]
  );

  const bulkUpdateCategory = useCallback(
    async (ids: string[], categoryId: string) => {
      const idSet = new Set(ids);
      setTransactions((prev) =>
        prev.map((t) =>
          idSet.has(t.id)
            ? {
                ...t,
                category_id: categoryId,
                categorization_method: 'manual',
                is_reviewed: true,
                needs_review: false,
              }
            : t
        )
      );
      if (authMode === 'supabase' && supabase) {
        await supabase
          .from('transactions')
          .update({
            category_id: categoryId,
            categorization_method: 'manual',
            is_reviewed: true,
          })
          .in('id', ids);
      }
    },
    [authMode]
  );

  const clearAllTransactions = useCallback(async () => {
    setTransactions([]);
    if (authMode === 'supabase' && supabase && profile) {
      await supabase.from('transactions').delete().eq('user_id', profile.id);
    }
  }, [authMode, profile]);

  const addCategory = useCallback(
    async ({
      name,
      color,
      icon = 'tag',
    }: {
      name: string;
      color: string;
      icon?: string;
    }): Promise<Category | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const exists = categories.find(
        (c) => c.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) return exists;

      if (authMode !== 'supabase' || !supabase || !profile) return null;

      const { data, error } = await supabase
        .from('categories')
        .insert({
          user_id: profile.id,
          name: trimmed,
          color,
          icon,
          is_default: false,
        })
        .select('*')
        .single();
      if (!error && data) {
        const cat = data as Category;
        setCategories((prev) => [...prev, cat]);
        return cat;
      }
      return null;
    },
    [authMode, categories, profile]
  );

  const upsertBudget = useCallback(
    async (categoryId: string, amount: number, month = format(new Date(), 'yyyy-MM')) => {
      if (authMode !== 'supabase' || !supabase || !profile) return;

      const { data } = await supabase
        .from('budgets')
        .upsert(
          {
            user_id: profile.id,
            category_id: categoryId,
            amount,
            month,
          },
          { onConflict: 'user_id,category_id,month' }
        )
        .select('*')
        .single();
      if (data) {
        const bgt = { ...(data as Budget), amount: Number((data as Budget).amount) };
        setBudgets((prev) => [
          ...prev.filter((b) => !(b.category_id === categoryId && b.month === month)),
          bgt,
        ]);
      }
    },
    [authMode, profile]
  );

  // Dynamically computed Smart Spending Alerts filtered by dismissed/read keys
  const alerts = useMemo(() => {
    if (!profile) return [];
    const generated = generateSmartAlerts({
      allTransactions: transactions,
      categories,
      budgets,
      profile,
      existingAlerts: persistedAlerts,
    });
    const dismissedSet = new Set(dismissedAlertKeys);
    const readSet = new Set(readAlertKeys);
    return generated
      .filter((a) => !a.dedup_key || !dismissedSet.has(a.dedup_key))
      .map((a) => ({
        ...a,
        is_read: a.is_read || (a.dedup_key ? readSet.has(a.dedup_key) : false),
      }));
  }, [
    budgets,
    categories,
    dismissedAlertKeys,
    persistedAlerts,
    profile,
    readAlertKeys,
    transactions,
  ]);

  const unreadAlertCount = useMemo(
    () => alerts.filter((a) => !a.is_read).length,
    [alerts]
  );

  const markAlertRead = useCallback(
    async (alert: AlertItem) => {
      if (alert.dedup_key) {
        setReadAlertKeys((prev) => [...new Set([...prev, alert.dedup_key!])]);
      }
      setPersistedAlerts((prev) =>
        prev.map((a) => (a.id === alert.id ? { ...a, is_read: true } : a))
      );
      if (authMode === 'supabase' && supabase && profile && alert.dedup_key) {
        await supabase.from('alerts').upsert(
          {
            user_id: profile.id,
            title: alert.title,
            message: alert.message,
            alert_type: alert.alert_type,
            severity: alert.severity,
            is_read: true,
            dedup_key: alert.dedup_key,
          },
          { onConflict: 'user_id,dedup_key' }
        );
      }
    },
    [authMode, profile]
  );

  const markAllAlertsRead = useCallback(async () => {
    const keys = alerts.map((a) => a.dedup_key).filter(Boolean) as string[];
    setReadAlertKeys((prev) => [...new Set([...prev, ...keys])]);
  }, [alerts]);

  const dismissAlert = useCallback(async (alert: AlertItem) => {
    const key = alert.dedup_key ?? alert.id;
    setDismissedAlertKeys((prev) => [...new Set([...prev, key])]);
  }, []);

  const value: FinanceContextValue = {
    authMode,
    loading,
    isSupabaseReady: isSupabaseConfigured,
    googleAvailable,
    theme,
    toggleTheme,
    profile,
    categories,
    transactions,
    budgets,
    alerts,
    merchantRules,
    unreadAlertCount,
    signUpWithEmail,
    signInWithEmail,
    signOut,
    updateProfile,
    completeOnboarding,
    addTransaction,
    bulkImportTransactions,
    updateTransaction,
    deleteTransaction,
    bulkUpdateCategory,
    clearAllTransactions,
    addCategory,
    addMerchantRule,
    deleteMerchantRule,
    upsertBudget,
    markAlertRead,
    markAllAlertsRead,
    dismissAlert,
  };

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
