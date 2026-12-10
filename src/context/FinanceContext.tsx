import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { format } from 'date-fns';
import {
  DEMO_PROFILE,
  createDemoBudgets,
  createDemoCategories,
  createDemoMerchantRules,
  createDemoTransactions,
} from '@/data/demoData';
import { generateSmartAlerts } from '@/lib/analytics';
import { DEFAULT_CATEGORY_SPECS } from '@/lib/categories';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { generateId } from '@/lib/utils';
import type {
  AlertItem,
  Budget,
  Category,
  MerchantRule,
  Transaction,
  UserProfile,
} from '@/types/finance';

type AuthMode = 'guest' | 'demo' | 'supabase';
type ThemeMode = 'dark' | 'light';

interface DemoStorageState {
  profile: UserProfile;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  merchantRules: MerchantRule[];
  dismissedAlertKeys: string[];
  readAlertKeys: string[];
}

const DEMO_STORAGE_KEY = 'pennywise_demo_state_v1';
const THEME_STORAGE_KEY = 'pennywise_theme_v1';

function buildFreshDemoState(): DemoStorageState {
  return {
    profile: { ...DEMO_PROFILE },
    categories: createDemoCategories(),
    transactions: createDemoTransactions(),
    budgets: createDemoBudgets(),
    merchantRules: createDemoMerchantRules(),
    dismissedAlertKeys: [],
    readAlertKeys: [],
  };
}

function loadDemoState(): DemoStorageState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return buildFreshDemoState();
    const parsed = JSON.parse(raw) as DemoStorageState;
    if (!parsed.profile || !Array.isArray(parsed.transactions)) {
      return buildFreshDemoState();
    }
    return parsed;
  } catch {
    return buildFreshDemoState();
  }
}

interface FinanceContextValue {
  authMode: AuthMode;
  loading: boolean;
  isDemoMode: boolean;
  isSupabaseReady: boolean;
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
  enterDemoMode: () => void;
  resetDemoData: () => void;
  signUpWithEmail: (params: {
    email: string;
    password: string;
    fullName: string;
  }) => Promise<{ error?: string }>;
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

  // Persist demo state whenever in demo mode
  useEffect(() => {
    if (authMode !== 'demo' || !profile) return;
    const state: DemoStorageState = {
      profile,
      categories,
      transactions,
      budgets,
      merchantRules,
      dismissedAlertKeys,
      readAlertKeys,
    };
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [
    authMode,
    profile,
    categories,
    transactions,
    budgets,
    merchantRules,
    dismissedAlertKeys,
    readAlertKeys,
  ]);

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

      // Check if user previously entered demo mode in this browser
      const hasDemoFlag = localStorage.getItem('pennywise_active_demo') === 'true';
      if (hasDemoFlag && mounted) {
        const state = loadDemoState();
        setProfile(state.profile);
        setCategories(state.categories);
        setTransactions(state.transactions);
        setBudgets(state.budgets);
        setMerchantRules(state.merchantRules);
        setDismissedAlertKeys(state.dismissedAlertKeys ?? []);
        setReadAlertKeys(state.readAlertKeys ?? []);
        setAuthMode('demo');
      }

      if (mounted) setLoading(false);
    }

    init();

    const sub =
      isSupabaseConfigured && supabase
        ? supabase.auth.onAuthStateChange((_event, session) => {
            if (session?.user) {
              localStorage.removeItem('pennywise_active_demo');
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

  const enterDemoMode = useCallback(() => {
    const state = loadDemoState();
    localStorage.setItem('pennywise_active_demo', 'true');
    setProfile(state.profile);
    setCategories(state.categories);
    setTransactions(state.transactions);
    setBudgets(state.budgets);
    setMerchantRules(state.merchantRules);
    setDismissedAlertKeys(state.dismissedAlertKeys ?? []);
    setReadAlertKeys(state.readAlertKeys ?? []);
    setAuthMode('demo');
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = buildFreshDemoState();
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
    localStorage.setItem('pennywise_active_demo', 'true');
    setProfile(fresh.profile);
    setCategories(fresh.categories);
    setTransactions(fresh.transactions);
    setBudgets(fresh.budgets);
    setMerchantRules(fresh.merchantRules);
    setDismissedAlertKeys([]);
    setReadAlertKeys([]);
    setAuthMode('demo');
  }, []);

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
          error:
            'Supabase environment variables are not configured. Use Demo Mode or add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY.',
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
      return {};
    },
    [loadSupabaseUserData]
  );

  const signInWithEmail = useCallback(
    async ({ email, password }: { email: string; password: string }) => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          error:
            'Supabase environment variables are not configured. Use Demo Mode or add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY.',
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
    localStorage.removeItem('pennywise_active_demo');
    if (authMode === 'supabase' && supabase) {
      await supabase.auth.signOut();
    }
    setAuthMode('guest');
    setProfile(null);
    setTransactions([]);
    setCategories([]);
    setBudgets([]);
    setMerchantRules([]);
  }, [authMode]);

  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!profile) return { error: 'No active profile' };
      const next = { ...profile, ...updates };
      setProfile(next);

      if (authMode === 'supabase' && supabase) {
        const { email: _ignored, ...dbUpdates } = next;
        const { error } = await supabase
          .from('profiles')
          .update(dbUpdates)
          .eq('id', profile.id);
        if (error) return { error: error.message };
      }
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
      if (authMode === 'supabase' && supabase && profile) {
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
        return;
      }

      const newTx: Transaction = {
        ...tx,
        id: generateId('tx'),
        user_id: profile?.id,
        created_at: new Date().toISOString(),
      };
      setTransactions((prev) =>
        [newTx, ...prev].sort((a, b) =>
          b.transaction_date.localeCompare(a.transaction_date)
        )
      );
    },
    [authMode, profile]
  );

  const bulkImportTransactions = useCallback(
    async (items: Array<Omit<Transaction, 'id' | 'created_at' | 'user_id'>>) => {
      if (items.length === 0) return 0;

      if (authMode === 'supabase' && supabase && profile) {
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
        return 0;
      }

      const nowIso = new Date().toISOString();
      const created: Transaction[] = items.map((tx) => ({
        ...tx,
        id: generateId('tx'),
        user_id: profile?.id,
        created_at: nowIso,
      }));
      setTransactions((prev) =>
        [...created, ...prev].sort((a, b) =>
          b.transaction_date.localeCompare(a.transaction_date)
        )
      );
      return created.length;
    },
    [authMode, profile]
  );

  const addMerchantRule = useCallback(
    async (merchantPattern: string, categoryId: string) => {
      const cleaned = merchantPattern.trim();
      if (!cleaned) return;

      if (authMode === 'supabase' && supabase && profile) {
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
        return;
      }

      setMerchantRules((prev) => {
        const filtered = prev.filter(
          (r) => r.merchant_pattern.toLowerCase() !== cleaned.toLowerCase()
        );
        return [
          ...filtered,
          {
            id: generateId('rule'),
            user_id: profile?.id,
            merchant_pattern: cleaned,
            category_id: categoryId,
            created_at: new Date().toISOString(),
          },
        ];
      });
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

      if (authMode === 'supabase' && supabase && profile) {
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
      }

      const cat: Category = {
        id: generateId('cat'),
        user_id: profile?.id,
        name: trimmed,
        color,
        icon,
        is_default: false,
      };
      setCategories((prev) => [...prev, cat]);
      return cat;
    },
    [authMode, categories, profile]
  );

  const upsertBudget = useCallback(
    async (categoryId: string, amount: number, month = format(new Date(), 'yyyy-MM')) => {
      if (authMode === 'supabase' && supabase && profile) {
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
        return;
      }

      setBudgets((prev) => {
        const existing = prev.find(
          (b) => b.category_id === categoryId && b.month === month
        );
        if (existing) {
          return prev.map((b) =>
            b.id === existing.id ? { ...b, amount } : b
          );
        }
        return [
          ...prev,
          {
            id: generateId('bgt'),
            user_id: profile?.id,
            category_id: categoryId,
            amount,
            month,
            created_at: new Date().toISOString(),
          },
        ];
      });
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
    isDemoMode: authMode === 'demo',
    isSupabaseReady: isSupabaseConfigured,
    theme,
    toggleTheme,
    profile,
    categories,
    transactions,
    budgets,
    alerts,
    merchantRules,
    unreadAlertCount,
    enterDemoMode,
    resetDemoData,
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
