import type { Category } from '../types/finance';

export const DEFAULT_CATEGORY_SPECS: Array<Omit<Category, 'user_id'>> = [
  { id: 'cat-food', name: 'Food & Dining', icon: 'utensils', color: '#f97316', is_default: true },
  { id: 'cat-groceries', name: 'Groceries', icon: 'shopping-basket', color: '#22c55e', is_default: true },
  { id: 'cat-transport', name: 'Transportation', icon: 'car', color: '#3b82f6', is_default: true },
  { id: 'cat-shopping', name: 'Shopping', icon: 'shopping-bag', color: '#ec4899', is_default: true },
  { id: 'cat-entertainment', name: 'Entertainment', icon: 'film', color: '#a855f7', is_default: true },
  { id: 'cat-bills', name: 'Bills & Utilities', icon: 'zap', color: '#eab308', is_default: true },
  { id: 'cat-education', name: 'Education', icon: 'graduation-cap', color: '#06b6d4', is_default: true },
  { id: 'cat-healthcare', name: 'Healthcare', icon: 'heart-pulse', color: '#ef4444', is_default: true },
  { id: 'cat-rent', name: 'Rent & Housing', icon: 'home', color: '#6366f1', is_default: true },
  { id: 'cat-travel', name: 'Travel', icon: 'plane', color: '#0ea5e9', is_default: true },
  { id: 'cat-subscriptions', name: 'Subscriptions', icon: 'repeat', color: '#8b5cf6', is_default: true },
  { id: 'cat-personal', name: 'Personal Care', icon: 'sparkles', color: '#f43f5e', is_default: true },
  { id: 'cat-investments', name: 'Investments', icon: 'trending-up', color: '#10b981', is_default: true },
  { id: 'cat-transfers', name: 'Transfers', icon: 'arrow-left-right', color: '#64748b', is_default: true },
  { id: 'cat-income', name: 'Income', icon: 'wallet', color: '#14b8a6', is_default: true },
  { id: 'cat-other', name: 'Other', icon: 'circle-ellipsis', color: '#94a3b8', is_default: true },
];

export const FINANCIAL_GOALS = [
  'Save for a laptop',
  'Build an emergency fund',
  'Control unnecessary spending',
  'Save for a vacation',
  'Pay off education loan',
  'Start monthly SIP investing',
] as const;

export function findCategoryByName(categories: Category[], name: string): Category {
  const exact = categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (exact) return exact;
  const fallback = categories.find((c) => c.name === 'Other') ?? categories[0];
  return fallback;
}

