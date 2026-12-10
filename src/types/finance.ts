export type TransactionType = 'debit' | 'credit';

export type PaymentMethod =
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'NetBanking'
  | 'IMPS'
  | 'NEFT'
  | 'RTGS'
  | 'ATM'
  | 'POS'
  | 'Wallet'
  | 'Cash'
  | 'Bank Transfer';

export type SourceType = 'sms' | 'csv' | 'pdf' | 'manual' | 'demo';

export type CategorizationMethod =
  | 'merchant'
  | 'keyword'
  | 'description'
  | 'user_rule'
  | 'manual'
  | 'ai_fallback';

export type AlertType =
  | 'budget_warning'
  | 'budget_exceeded'
  | 'category_spike'
  | 'large_transaction'
  | 'repeated_merchant'
  | 'recurring_detected'
  | 'pace_warning';

export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface UserProfile {
  id: string;
  email?: string;
  full_name: string;
  monthly_income: number;
  monthly_budget: number;
  savings_goal: number;
  financial_goal: string;
  currency: 'INR' | 'USD' | 'EUR';
  onboarding_completed: boolean;
  alert_budget_warning_pct: number;
  alert_large_tx_threshold: number;
  alert_category_spike_pct: number;
  created_at: string;
}

export interface Category {
  id: string;
  user_id?: string;
  name: string;
  icon: string;
  color: string;
  is_default: boolean;
}

export interface Transaction {
  id: string;
  user_id?: string;
  merchant: string;
  description: string;
  amount: number;
  transaction_type: TransactionType;
  category_id: string;
  category_name?: string;
  payment_method: PaymentMethod;
  transaction_date: string; // YYYY-MM-DD
  transaction_time?: string; // HH:mm optional
  reference_id?: string;
  account_ref?: string;
  source_type: SourceType;
  confidence_score: number; // 0 to 1
  categorization_method: CategorizationMethod;
  is_reviewed: boolean;
  needs_review?: boolean;
  created_at: string;
}

export interface Budget {
  id: string;
  user_id?: string;
  category_id: string;
  amount: number;
  month: string; // YYYY-MM
  created_at?: string;
}

export interface AlertItem {
  id: string;
  user_id?: string;
  title: string;
  message: string;
  alert_type: AlertType;
  severity: AlertSeverity;
  is_read: boolean;
  dedup_key?: string;
  created_at: string;
}

export interface MerchantRule {
  id: string;
  user_id?: string;
  merchant_pattern: string;
  category_id: string;
  created_at?: string;
}

export type DateRangePreset =
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'custom';

export interface DateRangeFilter {
  preset: DateRangePreset;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

export interface ParsedTransactionCandidate {
  tempId: string;
  merchant: string;
  description: string;
  amount: number | null;
  transaction_type: TransactionType | null;
  payment_method: PaymentMethod;
  transaction_date: string | null;
  transaction_time?: string;
  reference_id?: string;
  account_ref?: string;
  source_type: SourceType;
  raw_preview: string;
  uncertain_fields: string[];
  is_duplicate: boolean;
  duplicate_reason?: string;
  predicted_category_id: string;
  predicted_category_name: string;
  confidence_score: number;
  categorization_method: CategorizationMethod;
  needs_review: boolean;
}

