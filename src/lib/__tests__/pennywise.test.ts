import { describe, expect, it } from 'vitest';
import {
  FIXTURE_PROFILE,
  createFixtureBudgets,
  createFixtureCategories,
  createFixtureMerchantRules,
  createFixtureTransactions,
} from './fixtures/finance';
import {
  buildDateRangeFromPreset,
  computeFinancialAnalytics,
  filterTransactionsByDateRange,
  generateSmartAlerts,
} from '@/lib/analytics';
import { categorizeTransaction } from '@/lib/categorizer';
import { formatINR } from '@/lib/format';
import { inspectCsvContent, parseCsvWithMapping } from '@/lib/parsers/csvParser';
import { parseSmsBatch } from '@/lib/parsers/smsParser';
import { askPennyAi } from '@/lib/pennyAi';

describe('Indian currency formatting', () => {
  it('formats numbers using en-IN grouping', () => {
    expect(formatINR(125450)).toBe('₹1,25,450');
    expect(formatINR(450.5, { decimals: 2 })).toBe('₹450.50');
  });
});

describe('SMS ingestion parser', () => {
  const categories = createFixtureCategories();
  const rules = createFixtureMerchantRules();

  it('extracts debit, credit, UPI ref, card ending, and flags missing dates', () => {
    const raw = [
      'Rs.450.00 debited from A/c XX1234 on 10-Dec-2026 to SWIGGY. UPI Ref: 123456789012.',
      'INR 1,200.00 spent on your card ending 4567 at AMAZON on 09-Dec-2026.',
      'Rs.5000 credited to your account through UPI.',
    ].join('\n');

    const parsed = parseSmsBatch({
      rawText: raw,
      categories,
      merchantRules: rules,
      existingTransactions: [],
    });

    expect(parsed).toHaveLength(3);

    expect(parsed[0].amount).toBe(450);
    expect(parsed[0].transaction_type).toBe('debit');
    expect(parsed[0].merchant).toBe('Swiggy');
    expect(parsed[0].transaction_date).toBe('2026-12-10');
    expect(parsed[0].account_ref).toBe('XX1234');
    expect(parsed[0].reference_id).toBe('123456789012');
    expect(parsed[0].predicted_category_name).toBe('Food & Dining');

    expect(parsed[1].amount).toBe(1200);
    expect(parsed[1].payment_method).toBe('Credit Card');
    expect(parsed[1].merchant).toBe('Amazon');
    expect(parsed[1].predicted_category_name).toBe('Shopping');

    expect(parsed[2].amount).toBe(5000);
    expect(parsed[2].transaction_type).toBe('credit');
    expect(parsed[2].transaction_date).toBeNull();
    expect(parsed[2].uncertain_fields).toContain('transaction_date');
    expect(parsed[2].needs_review).toBe(true);
  });

  it('detects duplicates matching existing reference_id', () => {
    const existing = createFixtureTransactions(new Date('2026-12-10T10:00:00'));
    const parsed = parseSmsBatch({
      rawText:
        'Rs.450.00 debited from A/c XX1234 on 10-Dec-2026 to SWIGGY. UPI Ref: 123456789012.',
      categories,
      merchantRules: rules,
      existingTransactions: existing,
    });

    expect(parsed[0].is_duplicate).toBe(true);
  });
});

describe('CSV statement ingestion', () => {
  const categories = createFixtureCategories();
  const rules = createFixtureMerchantRules();

  it('auto-detects header row past metadata lines and maps columns', () => {
    const csv = `Account Statement - HDFC Bank
Account No: XX1234

Txn Date,Narration,Ref No,Debit,Credit,Closing Balance
09/12/2026,UPI/DR/634312/ZOMATO/YESB,634312001,640.00,,42150.00
05/12/2026,NEFT/CR/SALARY PAYOUT,NEFT88210,,50000.00,42790.00`;

    const inspected = inspectCsvContent(csv);
    expect(inspected.headers).toContain('Txn Date');
    expect(inspected.suggestedMapping.date).toBe('Txn Date');
    expect(inspected.suggestedMapping.debit).toBe('Debit');
    expect(inspected.suggestedMapping.credit).toBe('Credit');

    const result = parseCsvWithMapping({
      rows: inspected.rows,
      mapping: inspected.suggestedMapping,
      categories,
      merchantRules: rules,
      existingTransactions: [],
    });

    expect(result.candidates).toHaveLength(2);
    expect(result.candidates[0].transaction_type).toBe('debit');
    expect(result.candidates[0].predicted_category_name).toBe('Food & Dining');
    expect(result.candidates[1].transaction_type).toBe('credit');
    expect(result.candidates[1].predicted_category_name).toBe('Income');
  });
});

describe('Hybrid categorization & merchant rules', () => {
  const categories = createFixtureCategories();

  it('prioritizes user-defined merchant rules over built-in patterns', () => {
    const customRule = [
      {
        id: 'r1',
        merchant_pattern: 'Swiggy',
        category_id: 'cat-groceries',
      },
    ];

    const res = categorizeTransaction({
      merchant: 'Swiggy',
      description: 'Swiggy order',
      transactionType: 'debit',
      categories,
      merchantRules: customRule,
    });

    expect(res.category_id).toBe('cat-groceries');
    expect(res.categorization_method).toBe('user_rule');
    expect(res.confidence_score).toBe(0.99);
  });

  it('marks unknown UPI P2P transfers as needing review', () => {
    const res = categorizeTransaction({
      merchant: 'Rohan Verma',
      description: 'UPI payment to rohan@okicici',
      transactionType: 'debit',
      categories,
      merchantRules: [],
    });

    expect(res.needs_review).toBe(true);
    expect(res.confidence_score).toBeLessThan(0.75);
  });
});

describe('Analytics, alerts, and Penny AI', () => {
  const refDate = new Date('2026-12-10T10:00:00');
  const categories = createFixtureCategories();
  const transactions = createFixtureTransactions(refDate);
  const budgets = createFixtureBudgets(refDate);

  it('calculates totals, category breakdown, and alerts for the fixture ledger', () => {
    const range = buildDateRangeFromPreset('this_month', refDate);
    const filtered = filterTransactionsByDateRange(transactions, range);

    const summary = computeFinancialAnalytics({
      allTransactions: transactions,
      filteredTransactions: filtered,
      categories,
      profile: FIXTURE_PROFILE,
      range,
      referenceDate: refDate,
    });

    expect(summary.totalIncome).toBeGreaterThan(60000);
    expect(summary.totalExpenses).toBeGreaterThan(25000);
    expect(summary.categoryBreakdown.length).toBeGreaterThan(5);
    expect(summary.recurringExpenses.length).toBeGreaterThan(0);

    const alerts = generateSmartAlerts({
      allTransactions: transactions,
      categories,
      budgets,
      profile: FIXTURE_PROFILE,
      existingAlerts: [],
      referenceDate: refDate,
    });

    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts.some((a) => a.alert_type === 'large_transaction')).toBe(true);
  });

  it('answers financial questions deterministically without fabricating data', async () => {
    const reply = await askPennyAi({
      question: 'Where did most of my money go this month?',
      transactions,
      categories,
      profile: FIXTURE_PROFILE,
      useOptionalCloudAi: false,
    });

    expect(reply.usedServerAi).toBe(false);
    expect(reply.answer).toContain('₹');
    expect(reply.highlights && reply.highlights.length).toBeGreaterThan(0);
  });
});

