import { categorizeTransaction } from '@/lib/categorizer';
import { generateId } from '@/lib/utils';
import type {
  Category,
  MerchantRule,
  ParsedTransactionCandidate,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '@/types/finance';
import { extractTimeFromText, parseFlexibleDate, parseIndianAmount } from './dateUtils';
import { markBatchDuplicates } from './dedupe';

/**
 * Splits a pasted block of text containing one or more Indian bank/UPI SMS alerts.
 */
export function splitSmsMessages(rawInput: string): string[] {
  const normalized = rawInput.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  // Split on blank lines first; if single block has multiple currency lines, split line-by-line
  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const messages: string[] = [];
  for (const para of paragraphs) {
    const lines = para.split('\n').map((l) => l.trim()).filter(Boolean);
    const currencyLineCount = lines.filter((l) =>
      /(?:rs\.?|inr|₹)\s*[\d,]+/i.test(l)
    ).length;

    if (lines.length > 1 && currencyLineCount === lines.length) {
      messages.push(...lines);
    } else {
      messages.push(para);
    }
  }

  return messages;
}

function detectPaymentMethod(msg: string): PaymentMethod {
  if (/\bupi\b|@ok|@ybl|@ibl|@axl|vpa/i.test(msg)) return 'UPI';
  if (/\bcredit\s*card\b|\bcc\b|\bcard\s+ending\b/i.test(msg)) {
    return /\bdebit\s*card\b/i.test(msg) ? 'Debit Card' : 'Credit Card';
  }
  if (/\bdebit\s*card\b|\bdc\b/i.test(msg)) return 'Debit Card';
  if (/\batm\b/i.test(msg)) return 'ATM';
  if (/\bpos\b/i.test(msg)) return 'POS';
  if (/\bimps\b/i.test(msg)) return 'IMPS';
  if (/\bneft\b/i.test(msg)) return 'NEFT';
  if (/\brtgs\b/i.test(msg)) return 'RTGS';
  if (/\bnet\s*banking\b/i.test(msg)) return 'NetBanking';
  return 'Bank Transfer';
}

function detectTransactionType(msg: string): TransactionType | null {
  const isDebit =
    /\b(debited|spent|paid|withdrawn|deducted|sent|purchase|charged|dr)\b/i.test(msg);
  const isCredit =
    /\b(credited|received|deposited|refund|cashback|reversed|cr)\b/i.test(msg);

  if (isDebit && !isCredit) return 'debit';
  if (isCredit && !isDebit) return 'credit';
  // If both appear (e.g. "debited... for refund" or "credited by"), pick the primary verb near start
  if (isDebit && isCredit) {
    const debitIdx = msg.search(/\b(debited|spent|paid|withdrawn|deducted|sent|purchase|charged)\b/i);
    const creditIdx = msg.search(/\b(credited|received|deposited|refund|cashback)\b/i);
    return debitIdx >= 0 && (creditIdx < 0 || debitIdx < creditIdx) ? 'debit' : 'credit';
  }
  return null;
}

function extractAmount(msg: string): number | null {
  // Priority 1: explicit currency prefix
  const prefixMatch = msg.match(
    /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (prefixMatch) {
    return parseIndianAmount(prefixMatch[1]);
  }
  // Priority 2: amount followed by debited/credited
  const verbMatch = msg.match(
    /([\d,]+(?:\.\d{1,2})?)\s*(?:has been|is)?\s*(?:debited|credited|spent|paid)/i
  );
  if (verbMatch) {
    return parseIndianAmount(verbMatch[1]);
  }
  return null;
}

function extractAccountRef(msg: string): string | undefined {
  const acMatch = msg.match(
    /(?:a\/c|acct|account|card)\s*(?:no\.?|number|ending\s*(?:with|in)?|xx+|\*+)?\s*([xX*\d]{2,}\d{3,4}|\d{4})\b/i
  );
  if (acMatch) {
    const digits = acMatch[1].slice(-4);
    return `XX${digits}`;
  }
  return undefined;
}

function extractReferenceId(msg: string): string | undefined {
  const refMatch = msg.match(
    /(?:upi\s*ref(?:\s*no\.?)?|ref(?:\s*no\.?)?|rrn|utr|txn\s*id|transaction\s*id)[:\s#-]*([A-Za-z0-9]{6,22})/i
  );
  return refMatch ? refMatch[1] : undefined;
}

function extractMerchant(msg: string, txType: TransactionType | null): string {
  // Pattern 1: "to MERCHANT." / "at MERCHANT on" / "towards MERCHANT" / "by MERCHANT" / "from MERCHANT"
  const patterns = [
    /\b(?:at|to|towards)\s+([A-Za-z0-9][A-Za-z0-9\s&'._/-]{1,36}?)(?=\s*(?:\.|,|\bon\b|\bvia\b|\bthrough\b|\busing\b|\bupi\b|\bref\b|\bavl\b|\bbal\b|\bif\s+not|\bfor\b|$))/i,
    /\b(?:vpa|upi\s*id)\s*[:\s-]*([a-z0-9._-]+@[a-z]+)/i,
    /\bfrom\s+([A-Za-z0-9][A-Za-z0-9\s&'._-]{1,32}?)(?=\s*(?:\.|,|\bon\b|\bvia\b|\bthrough\b|\bupi\b|\bref\b|$))/i,
    /\binfo[:\s-]+([A-Za-z0-9\s&'._/-]{2,32}?)(?=\s*(?:\.|,|\bref|\bon|$))/i,
  ];

  for (const regex of patterns) {
    const match = msg.match(regex);
    if (match?.[1]) {
      const candidate = match[1].trim().replace(/^[-:]+|[-:]+$/g, '');
      // Skip generic phrases like "your account" or "A/c XX1234"
      if (
        candidate &&
        !/^(?:your|my|the)?\s*(?:a\/c|acct|account|bank|card|upi)\b/i.test(candidate)
      ) {
        return candidate;
      }
    }
  }

  if (/\batm\b/i.test(msg)) return 'ATM Withdrawal';
  if (txType === 'credit' && /\bupi\b/i.test(msg)) return 'UPI Credit';
  if (txType === 'debit' && /\bupi\b/i.test(msg)) return 'UPI Payment';
  return '';
}

export function parseSmsBatch(params: {
  rawText: string;
  categories: Category[];
  merchantRules: MerchantRule[];
  existingTransactions: Transaction[];
}): ParsedTransactionCandidate[] {
  const { rawText, categories, merchantRules, existingTransactions } = params;
  const messages = splitSmsMessages(rawText);

  const candidates: ParsedTransactionCandidate[] = messages.map((msg) => {
    const amount = extractAmount(msg);
    const txType = detectTransactionType(msg);
    const paymentMethod = detectPaymentMethod(msg);
    const parsedDate = parseFlexibleDate(msg);
    const parsedTime = extractTimeFromText(msg);
    const accountRef = extractAccountRef(msg);
    const referenceId = extractReferenceId(msg);
    const rawMerchant = extractMerchant(msg, txType);

    const uncertainFields: string[] = [];
    if (amount === null) uncertainFields.push('amount');
    if (txType === null) uncertainFields.push('transaction_type');
    if (!parsedDate) uncertainFields.push('transaction_date');
    if (!rawMerchant) uncertainFields.push('merchant');

    const categorization = categorizeTransaction({
      merchant: rawMerchant,
      description: msg,
      transactionType: txType ?? 'debit',
      categories,
      merchantRules,
    });

    const finalMerchant =
      categorization.categorization_method === 'merchant' &&
      categorization.normalized_merchant !== 'Unrecognized Merchant'
        ? categorization.normalized_merchant
        : rawMerchant ||
          (categorization.normalized_merchant !== 'Unrecognized Merchant'
            ? categorization.normalized_merchant
            : '');

    // Sanitized concise description (does not store raw SMS alert text permanently)
    const sanitizedDescription = [
      paymentMethod,
      finalMerchant ? `to ${finalMerchant}` : 'Transaction',
      accountRef ? `(${accountRef})` : '',
    ]
      .filter(Boolean)
      .join(' ');

    return {
      tempId: generateId('sms'),
      merchant: finalMerchant || 'Verify Merchant',
      description: sanitizedDescription,
      amount,
      transaction_type: txType,
      payment_method: paymentMethod,
      transaction_date: parsedDate,
      transaction_time: parsedTime,
      reference_id: referenceId,
      account_ref: accountRef,
      source_type: 'sms',
      raw_preview: msg,
      uncertain_fields: uncertainFields,
      is_duplicate: false,
      predicted_category_id: categorization.category_id,
      predicted_category_name: categorization.category_name,
      confidence_score: categorization.confidence_score,
      categorization_method: categorization.categorization_method,
      needs_review: categorization.needs_review || uncertainFields.length > 0,
    };
  });

  return markBatchDuplicates(candidates, existingTransactions);
}
