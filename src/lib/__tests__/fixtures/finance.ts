import { format, subDays, subMonths } from 'date-fns';
import { DEFAULT_CATEGORY_SPECS } from '@/lib/categories';
import type {
  Budget,
  Category,
  MerchantRule,
  Transaction,
  UserProfile,
} from '@/types/finance';

export const FIXTURE_PROFILE: UserProfile = {
  id: 'fixture-user',
  email: 'fixture@example.com',
  full_name: 'Aarav Sharma',
  monthly_income: 68000,
  monthly_budget: 40000,
  savings_goal: 20000,
  financial_goal: 'Save for a laptop',
  currency: 'INR',
  onboarding_completed: true,
  alert_budget_warning_pct: 80,
  alert_large_tx_threshold: 5000,
  alert_category_spike_pct: 30,
  created_at: new Date().toISOString(),
};

export function createFixtureCategories(): Category[] {
  return DEFAULT_CATEGORY_SPECS.map((c) => ({ ...c, user_id: FIXTURE_PROFILE.id }));
}

export function createFixtureMerchantRules(): MerchantRule[] {
  return [
    {
      id: 'fixture-rule-1',
      user_id: FIXTURE_PROFILE.id,
      merchant_pattern: 'Third Wave Coffee',
      category_id: 'cat-food',
    },
    {
      id: 'fixture-rule-2',
      user_id: FIXTURE_PROFILE.id,
      merchant_pattern: 'Groww SIP',
      category_id: 'cat-investments',
    },
  ];
}

export function createFixtureBudgets(referenceDate = new Date()): Budget[] {
  const curMonth = format(referenceDate, 'yyyy-MM');
  return [
    { id: 'bgt-1', category_id: 'cat-food', amount: 6000, month: curMonth },
    { id: 'bgt-2', category_id: 'cat-groceries', amount: 5500, month: curMonth },
    { id: 'bgt-3', category_id: 'cat-transport', amount: 3500, month: curMonth },
    { id: 'bgt-4', category_id: 'cat-shopping', amount: 6000, month: curMonth },
    { id: 'bgt-5', category_id: 'cat-bills', amount: 3500, month: curMonth },
    { id: 'bgt-6', category_id: 'cat-rent', amount: 14000, month: curMonth },
    { id: 'bgt-7', category_id: 'cat-subscriptions', amount: 1500, month: curMonth },
    { id: 'bgt-8', category_id: 'cat-entertainment', amount: 2500, month: curMonth },
  ];
}

interface RawSeedTx {
  monthOffset: number; // 0 = current month, 1 = last month, 2 = 2 months ago
  day: number;
  merchant: string;
  description: string;
  amount: number;
  type: 'debit' | 'credit';
  categoryId: string;
  method: Transaction['payment_method'];
  ref?: string;
  confidence?: number;
  needsReview?: boolean;
}

const FIXTURE_SEEDS: RawSeedTx[] = [
  // ============ CURRENT MONTH (monthOffset: 0) ============
  { monthOffset: 0, day: 1, merchant: 'TechNova Pvt Ltd', description: 'NEFT Salary Credit - Dec Payroll', amount: 68000, type: 'credit', categoryId: 'cat-income', method: 'NEFT', ref: 'NEFT9981201' },
  { monthOffset: 0, day: 1, merchant: 'NoBroker Rent', description: 'UPI Rent transfer for 2BHK Koramangala', amount: 14000, type: 'debit', categoryId: 'cat-rent', method: 'UPI', ref: 'UPI610122301' },
  { monthOffset: 0, day: 2, merchant: 'Groww SIP', description: 'Monthly Nifty 50 Index Mutual Fund SIP', amount: 5000, type: 'debit', categoryId: 'cat-investments', method: 'UPI', ref: 'UPI610221004' },
  { monthOffset: 0, day: 2, merchant: 'Airtel Fiber', description: 'Broadband & Postpaid Combo Bill', amount: 999, type: 'debit', categoryId: 'cat-bills', method: 'UPI', ref: 'UPI610288712' },
  { monthOffset: 0, day: 3, merchant: 'Spotify', description: 'Spotify Individual Monthly Plan', amount: 119, type: 'debit', categoryId: 'cat-subscriptions', method: 'Debit Card' },
  { monthOffset: 0, day: 3, merchant: 'Blinkit', description: 'Morning milk, eggs, bread & coffee', amount: 485, type: 'debit', categoryId: 'cat-groceries', method: 'UPI', ref: 'UPI610311982' },
  { monthOffset: 0, day: 4, merchant: 'Swiggy', description: 'Dinner order - Meghana Biryani', amount: 520, type: 'debit', categoryId: 'cat-food', method: 'UPI', ref: 'UPI610409112' },
  { monthOffset: 0, day: 4, merchant: 'Uber', description: 'Cab ride Indiranagar to HSR', amount: 285, type: 'debit', categoryId: 'cat-transport', method: 'UPI', ref: 'UPI610455612' },
  { monthOffset: 0, day: 5, merchant: 'Netflix', description: 'Netflix Standard Mobile+HD Plan', amount: 499, type: 'debit', categoryId: 'cat-subscriptions', method: 'Credit Card' },
  { monthOffset: 0, day: 5, merchant: 'Zepto', description: 'Vegetables, atta, paneer & snacks', amount: 940, type: 'debit', categoryId: 'cat-groceries', method: 'UPI', ref: 'UPI610588231' },
  { monthOffset: 0, day: 5, merchant: 'Third Wave Coffee', description: 'Cold brew & sourdough toast', amount: 410, type: 'debit', categoryId: 'cat-food', method: 'UPI', ref: 'UPI610599201' },
  { monthOffset: 0, day: 6, merchant: 'BESCOM', description: 'Electricity Bill Payment XX449', amount: 1420, type: 'debit', categoryId: 'cat-bills', method: 'UPI', ref: 'UPI610622410' },
  { monthOffset: 0, day: 6, merchant: 'Zomato', description: 'Weekend pizza & garlic bread', amount: 690, type: 'debit', categoryId: 'cat-food', method: 'UPI', ref: 'UPI610677310' },
  { monthOffset: 0, day: 7, merchant: 'Amazon', description: 'Logitech MX Mechanical Keyboard (Large Purchase)', amount: 7499, type: 'debit', categoryId: 'cat-shopping', method: 'Credit Card', ref: 'CC45679012' },
  { monthOffset: 0, day: 7, merchant: 'PVR Cinemas', description: 'Weekend IMAX movie tickets x2', amount: 880, type: 'debit', categoryId: 'cat-entertainment', method: 'Credit Card' },
  { monthOffset: 0, day: 8, merchant: 'Swiggy', description: 'Lunch bowl & iced tea', amount: 345, type: 'debit', categoryId: 'cat-food', method: 'UPI', ref: 'UPI610811293' },
  { monthOffset: 0, day: 8, merchant: 'Swiggy', description: 'Late night dessert & chai', amount: 260, type: 'debit', categoryId: 'cat-food', method: 'UPI', ref: 'UPI610899302' },
  { monthOffset: 0, day: 8, merchant: 'Metro Rail', description: 'Namma Metro smart card top-up', amount: 500, type: 'debit', categoryId: 'cat-transport', method: 'UPI' },
  { monthOffset: 0, day: 9, merchant: 'BigBasket', description: 'Monthly pantry staples & olive oil', amount: 1890, type: 'debit', categoryId: 'cat-groceries', method: 'Credit Card' },
  { monthOffset: 0, day: 9, merchant: 'YouTube Premium', description: 'YouTube Premium Monthly Autopay', amount: 149, type: 'debit', categoryId: 'cat-subscriptions', method: 'UPI' },
  { monthOffset: 0, day: 9, merchant: 'Amazon Prime', description: 'Prime Monthly Membership', amount: 299, type: 'debit', categoryId: 'cat-subscriptions', method: 'Credit Card' },
  { monthOffset: 0, day: 9, merchant: 'Apollo Pharmacy', description: 'Vitamin D3 & first aid supplies', amount: 640, type: 'debit', categoryId: 'cat-healthcare', method: 'UPI' },
  { monthOffset: 0, day: 10, merchant: 'Swiggy', description: 'Team lunch order', amount: 450, type: 'debit', categoryId: 'cat-food', method: 'UPI', ref: '123456789012' },
  { monthOffset: 0, day: 10, merchant: 'Myntra', description: 'Running shoes & cotton tees', amount: 2350, type: 'debit', categoryId: 'cat-shopping', method: 'Credit Card' },
  { monthOffset: 0, day: 10, merchant: 'Swiggy', description: 'Evening snacks & filter coffee', amount: 215, type: 'debit', categoryId: 'cat-food', method: 'UPI' },
  { monthOffset: 0, day: 10, merchant: 'Swiggy', description: 'Weekend dinner pre-order', amount: 1980, type: 'debit', categoryId: 'cat-food', method: 'UPI' },
  { monthOffset: 0, day: 10, merchant: 'Amazon Cashback', description: 'Amazon Pay ICICI Cashback Credit', amount: 420, type: 'credit', categoryId: 'cat-income', method: 'Credit Card' },
  { monthOffset: 0, day: 10, merchant: 'Rohan Verma', description: 'UPI split bill for badminton court', amount: 350, type: 'debit', categoryId: 'cat-transfers', method: 'UPI', confidence: 0.58, needsReview: true },

  // ============ LAST MONTH (monthOffset: 1) ============
  { monthOffset: 1, day: 1, merchant: 'TechNova Pvt Ltd', description: 'NEFT Salary Credit - Nov Payroll', amount: 68000, type: 'credit', categoryId: 'cat-income', method: 'NEFT' },
  { monthOffset: 1, day: 1, merchant: 'NoBroker Rent', description: 'Monthly flat rent', amount: 14000, type: 'debit', categoryId: 'cat-rent', method: 'UPI' },
  { monthOffset: 1, day: 2, merchant: 'Groww SIP', description: 'Monthly Nifty 50 SIP', amount: 5000, type: 'debit', categoryId: 'cat-investments', method: 'UPI' },
  { monthOffset: 1, day: 3, merchant: 'Airtel Fiber', description: 'Broadband & mobile postpaid', amount: 999, type: 'debit', categoryId: 'cat-bills', method: 'UPI' },
  { monthOffset: 1, day: 4, merchant: 'Spotify', description: 'Monthly subscription', amount: 119, type: 'debit', categoryId: 'cat-subscriptions', method: 'Debit Card' },
  { monthOffset: 1, day: 5, merchant: 'Netflix', description: 'Monthly subscription', amount: 499, type: 'debit', categoryId: 'cat-subscriptions', method: 'Credit Card' },
  { monthOffset: 1, day: 6, merchant: 'BESCOM', description: 'Electricity Bill', amount: 1280, type: 'debit', categoryId: 'cat-bills', method: 'UPI' },
  { monthOffset: 1, day: 7, merchant: 'Blinkit', description: 'Fresh veggies & dairy', amount: 620, type: 'debit', categoryId: 'cat-groceries', method: 'UPI' },
  { monthOffset: 1, day: 8, merchant: 'Swiggy', description: 'Weekday dinner order', amount: 440, type: 'debit', categoryId: 'cat-food', method: 'UPI' },
  { monthOffset: 1, day: 9, merchant: 'YouTube Premium', description: 'Monthly renewal', amount: 149, type: 'debit', categoryId: 'cat-subscriptions', method: 'UPI' },
  { monthOffset: 1, day: 11, merchant: 'Uber', description: 'Airport cab ride', amount: 780, type: 'debit', categoryId: 'cat-transport', method: 'UPI' },
  { monthOffset: 1, day: 12, merchant: 'IndiGo Airlines', description: 'Bengaluru to Pune weekend flight', amount: 4650, type: 'debit', categoryId: 'cat-travel', method: 'Credit Card' },
  { monthOffset: 1, day: 14, merchant: 'Zomato', description: 'Dinner with friends', amount: 1120, type: 'debit', categoryId: 'cat-food', method: 'UPI' },
  { monthOffset: 1, day: 16, merchant: 'BigBasket', description: 'Monthly groceries', amount: 2150, type: 'debit', categoryId: 'cat-groceries', method: 'Credit Card' },
  { monthOffset: 1, day: 18, merchant: 'Flipkart', description: 'Backpack & USB-C hub', amount: 2190, type: 'debit', categoryId: 'cat-shopping', method: 'Credit Card' },
  { monthOffset: 1, day: 20, merchant: 'Udemy', description: 'System Design & TypeScript Mastery course', amount: 649, type: 'debit', categoryId: 'cat-education', method: 'Debit Card' },
  { monthOffset: 1, day: 21, merchant: 'BookMyShow', description: 'Comedy show tickets', amount: 950, type: 'debit', categoryId: 'cat-entertainment', method: 'UPI' },
  { monthOffset: 1, day: 22, merchant: 'IndianOil', description: 'Two-wheeler petrol refill', amount: 850, type: 'debit', categoryId: 'cat-transport', method: 'POS' },
  { monthOffset: 1, day: 24, merchant: 'Swiggy', description: 'Biryani & kebab combo', amount: 580, type: 'debit', categoryId: 'cat-food', method: 'UPI' },
  { monthOffset: 1, day: 25, merchant: 'Cult.fit', description: 'Monthly fitness pass', amount: 1490, type: 'debit', categoryId: 'cat-personal', method: 'Credit Card' },
  { monthOffset: 1, day: 26, merchant: 'Freelance Design', description: 'UI audit consulting payout', amount: 6500, type: 'credit', categoryId: 'cat-income', method: 'IMPS' },
  { monthOffset: 1, day: 28, merchant: 'Zepto', description: 'Fruits & snacks restock', amount: 740, type: 'debit', categoryId: 'cat-groceries', method: 'UPI' },

  // ============ TWO MONTHS AGO (monthOffset: 2) ============
  { monthOffset: 2, day: 1, merchant: 'TechNova Pvt Ltd', description: 'NEFT Salary Credit - Oct Payroll', amount: 65000, type: 'credit', categoryId: 'cat-income', method: 'NEFT' },
  { monthOffset: 2, day: 1, merchant: 'NoBroker Rent', description: 'Monthly flat rent', amount: 14000, type: 'debit', categoryId: 'cat-rent', method: 'UPI' },
  { monthOffset: 2, day: 2, merchant: 'Groww SIP', description: 'Monthly Nifty 50 SIP', amount: 5000, type: 'debit', categoryId: 'cat-investments', method: 'UPI' },
  { monthOffset: 2, day: 3, merchant: 'Airtel Fiber', description: 'Broadband bill', amount: 999, type: 'debit', categoryId: 'cat-bills', method: 'UPI' },
  { monthOffset: 2, day: 4, merchant: 'Spotify', description: 'Monthly subscription', amount: 119, type: 'debit', categoryId: 'cat-subscriptions', method: 'Debit Card' },
  { monthOffset: 2, day: 5, merchant: 'Netflix', description: 'Monthly subscription', amount: 499, type: 'debit', categoryId: 'cat-subscriptions', method: 'Credit Card' },
  { monthOffset: 2, day: 7, merchant: 'BESCOM', description: 'Electricity bill', amount: 1350, type: 'debit', categoryId: 'cat-bills', method: 'UPI' },
  { monthOffset: 2, day: 9, merchant: 'BigBasket', description: 'Monthly groceries', amount: 2340, type: 'debit', categoryId: 'cat-groceries', method: 'UPI' },
  { monthOffset: 2, day: 11, merchant: 'Swiggy', description: 'Food delivery', amount: 620, type: 'debit', categoryId: 'cat-food', method: 'UPI' },
  { monthOffset: 2, day: 14, merchant: 'Zomato', description: 'Friday night dinner', amount: 890, type: 'debit', categoryId: 'cat-food', method: 'UPI' },
  { monthOffset: 2, day: 16, merchant: 'Amazon', description: 'Noise cancelling earbuds', amount: 3499, type: 'debit', categoryId: 'cat-shopping', method: 'Credit Card' },
  { monthOffset: 2, day: 18, merchant: 'Ola', description: 'Cab rides', amount: 640, type: 'debit', categoryId: 'cat-transport', method: 'UPI' },
  { monthOffset: 2, day: 20, merchant: '1mg', description: 'Health checkup & supplements', amount: 1290, type: 'debit', categoryId: 'cat-healthcare', method: 'UPI' },
  { monthOffset: 2, day: 22, merchant: 'IRCTC', description: 'Train ticket booking', amount: 1180, type: 'debit', categoryId: 'cat-travel', method: 'NetBanking' },
  { monthOffset: 2, day: 25, merchant: 'Cult.fit', description: 'Monthly fitness pass', amount: 1490, type: 'debit', categoryId: 'cat-personal', method: 'Credit Card' },
  { monthOffset: 2, day: 27, merchant: 'PVR Cinemas', description: 'Movie tickets', amount: 640, type: 'debit', categoryId: 'cat-entertainment', method: 'UPI' },
  { monthOffset: 2, day: 29, merchant: 'Flipkart Refund', description: 'Returned phone case refund', amount: 599, type: 'credit', categoryId: 'cat-income', method: 'Credit Card' },
];

export function createFixtureTransactions(referenceDate = new Date()): Transaction[] {
  const maxDayCurMonth = referenceDate.getDate();

  return FIXTURE_SEEDS.map((seed, idx) => {
    const baseMonth = subMonths(referenceDate, seed.monthOffset);
    const clampedDay =
      seed.monthOffset === 0
        ? Math.min(seed.day, maxDayCurMonth)
        : Math.min(seed.day, 28);
    const dateObj = new Date(
      baseMonth.getFullYear(),
      baseMonth.getMonth(),
      clampedDay
    );
    // Ensure date isn't in future if day === 1 etc.
    const safeDate =
      dateObj > referenceDate ? subDays(referenceDate, idx % 5) : dateObj;
    const txDate = format(safeDate, 'yyyy-MM-dd');

    return {
      id: `fixture-tx-${idx + 1}`,
      user_id: FIXTURE_PROFILE.id,
      merchant: seed.merchant,
      description: seed.description,
      amount: seed.amount,
      transaction_type: seed.type,
      category_id: seed.categoryId,
      payment_method: seed.method,
      transaction_date: txDate,
      reference_id: seed.ref,
      source_type: 'manual' as const,
      confidence_score: seed.confidence ?? 0.96,
      categorization_method: (seed.confidence
        ? 'description'
        : 'merchant') as Transaction['categorization_method'],
      is_reviewed: !seed.needsReview,
      needs_review: Boolean(seed.needsReview),
      created_at: new Date().toISOString(),
    };
  }).sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
}
