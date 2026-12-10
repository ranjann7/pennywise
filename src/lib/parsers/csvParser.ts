import Papa from 'papaparse';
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
import { parseFlexibleDate, parseIndianAmount } from './dateUtils';
import { markBatchDuplicates } from './dedupe';

export interface CsvColumnMapping {
  date: string;
  description: string;
  debit: string;
  credit: string;
  amount: string;
  type: string;
  balance: string;
  reference: string;
}

export interface CsvInspectionResult {
  headers: string[];
  rows: Record<string, string>[];
  previewRows: Record<string, string>[];
  suggestedMapping: CsvColumnMapping;
  headerRowIndex: number;
}

export interface CsvParseResult {
  candidates: ParsedTransactionCandidate[];
  failedRows: Array<{ rowNumber: number; reason: string; raw: string }>;
}

const HEADER_KEYWORDS = [
  'date',
  'narration',
  'description',
  'particulars',
  'remarks',
  'debit',
  'credit',
  'withdrawal',
  'deposit',
  'amount',
  'balance',
];

function findHeaderRowIndex(matrix: string[][]): number {
  let bestIdx = 0;
  let bestScore = -1;
  const maxInspect = Math.min(matrix.length, 15);

  for (let i = 0; i < maxInspect; i++) {
    const row = matrix[i];
    if (!row || row.length < 2) continue;
    const joined = row.map((c) => c.toLowerCase().trim()).join(' ');
    const score = HEADER_KEYWORDS.reduce(
      (acc, kw) => (joined.includes(kw) ? acc + 1 : acc),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestScore >= 2 ? bestIdx : 0;
}

export function autoDetectCsvMapping(headers: string[]): CsvColumnMapping {
  const matchHeader = (patterns: RegExp[]): string => {
    for (const pattern of patterns) {
      const found = headers.find((h) => pattern.test(h.trim()));
      if (found) return found;
    }
    return '';
  };

  return {
    date: matchHeader([
      /^(txn|transaction|value|posting)?\s*date$/i,
      /\bdate\b/i,
    ]),
    description: matchHeader([
      /^(narration|description|particulars|remarks|details|merchant)$/i,
      /\b(narration|description|particulars|remarks|merchant)\b/i,
    ]),
    debit: matchHeader([
      /^(debit|withdrawal|dr|paid|outflow)(\s*(amt|amount))?$/i,
      /\b(debit|withdrawal)\b/i,
    ]),
    credit: matchHeader([
      /^(credit|deposit|cr|received|inflow)(\s*(amt|amount))?$/i,
      /\b(credit|deposit)\b/i,
    ]),
    amount: matchHeader([/^(amount|txn\s*amount|value)$/i, /\bamount\b/i]),
    type: matchHeader([/^(type|dr\/cr|cr\/dr|txn\s*type)$/i, /\b(dr\/cr|type)\b/i]),
    balance: matchHeader([/^(closing\s*)?balance$/i, /\bbalance\b/i]),
    reference: matchHeader([
      /^(chq|cheque|ref|reference|utr|rrn).*$/i,
      /\b(ref|utr|rrn)\b/i,
    ]),
  };
}

export function inspectCsvContent(csvText: string): CsvInspectionResult {
  const parsed = Papa.parse<string[]>(csvText, {
    skipEmptyLines: 'greedy',
  });

  const matrix = (parsed.data ?? []).map((row) =>
    row.map((cell) => (cell ?? '').toString().trim())
  );

  if (matrix.length === 0) {
    return {
      headers: [],
      rows: [],
      previewRows: [],
      suggestedMapping: autoDetectCsvMapping([]),
      headerRowIndex: 0,
    };
  }

  const headerIdx = findHeaderRowIndex(matrix);
  const rawHeaders = matrix[headerIdx].map((h, idx) => h || `Column ${idx + 1}`);
  // Ensure unique header names
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const count = seen.get(h) ?? 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h} (${count + 1})`;
  });

  const rows: Record<string, string>[] = [];
  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const cells = matrix[i];
    if (cells.every((c) => !c)) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, colIdx) => {
      obj[h] = cells[colIdx] ?? '';
    });
    rows.push(obj);
  }

  return {
    headers,
    rows,
    previewRows: rows.slice(0, 6),
    suggestedMapping: autoDetectCsvMapping(headers),
    headerRowIndex: headerIdx,
  };
}

function inferMethodFromDescription(desc: string): PaymentMethod {
  if (/\bupi\b|\bvpa\b|@/i.test(desc)) return 'UPI';
  if (/\bimps\b/i.test(desc)) return 'IMPS';
  if (/\bneft\b/i.test(desc)) return 'NEFT';
  if (/\brtgs\b/i.test(desc)) return 'RTGS';
  if (/\batm\b/i.test(desc)) return 'ATM';
  if (/\bpos\b/i.test(desc)) return 'POS';
  if (/\bcredit\s*card\b|\bcc\b/i.test(desc)) return 'Credit Card';
  if (/\bdebit\s*card\b|\bdc\b/i.test(desc)) return 'Debit Card';
  return 'Bank Transfer';
}

function cleanMerchantFromNarration(narration: string): string {
  // Handle UPI narrations like "UPI/DR/123456/SWIGGY/YESB/..." or "UPI-ZOMATO-..."
  const upiSlash = narration.match(/UPI\/(?:DR|CR|\d+)\/\d+\/([^/]+)/i);
  if (upiSlash?.[1]) return upiSlash[1].trim();

  const upiDash = narration.match(/UPI[-/]([A-Za-z0-9\s&]{2,30})[-/]/i);
  if (upiDash?.[1] && !/^\d+$/.test(upiDash[1].trim())) {
    return upiDash[1].trim();
  }

  return narration.split(/[/|]/)[0].trim().slice(0, 48) || narration.slice(0, 48);
}

export function parseCsvWithMapping(params: {
  rows: Record<string, string>[];
  mapping: CsvColumnMapping;
  categories: Category[];
  merchantRules: MerchantRule[];
  existingTransactions: Transaction[];
}): CsvParseResult {
  const { rows, mapping, categories, merchantRules, existingTransactions } = params;
  const candidates: ParsedTransactionCandidate[] = [];
  const failedRows: Array<{ rowNumber: number; reason: string; raw: string }> = [];

  rows.forEach((row, index) => {
    const rowNum = index + 1;
    const rawDate = mapping.date ? row[mapping.date] ?? '' : '';
    const rawDesc = mapping.description ? row[mapping.description] ?? '' : '';
    const rawDebit = mapping.debit ? row[mapping.debit] ?? '' : '';
    const rawCredit = mapping.credit ? row[mapping.credit] ?? '' : '';
    const rawAmount = mapping.amount ? row[mapping.amount] ?? '' : '';
    const rawType = mapping.type ? row[mapping.type] ?? '' : '';
    const rawRef = mapping.reference ? row[mapping.reference] ?? '' : '';

    // Skip closing/opening balance summary lines
    if (/^(opening|closing)\s+balance/i.test(rawDesc.trim())) {
      failedRows.push({
        rowNumber: rowNum,
        reason: 'Summary balance line skipped',
        raw: rawDesc,
      });
      return;
    }

    const parsedDate = parseFlexibleDate(rawDate);
    if (!parsedDate) {
      failedRows.push({
        rowNumber: rowNum,
        reason: `Invalid or missing date ("${rawDate || 'empty'}")`,
        raw: `${rawDate} ${rawDesc}`.trim(),
      });
      return;
    }

    let amount: number | null = null;
    let txType: TransactionType | null = null;

    const debitAmt = parseIndianAmount(rawDebit);
    const creditAmt = parseIndianAmount(rawCredit);

    if (debitAmt && !creditAmt) {
      amount = debitAmt;
      txType = 'debit';
    } else if (creditAmt && !debitAmt) {
      amount = creditAmt;
      txType = 'credit';
    } else if (rawAmount) {
      const singleAmt = parseIndianAmount(rawAmount);
      if (singleAmt) {
        amount = singleAmt;
        const typeStr = rawType.toLowerCase();
        if (/\b(cr|credit|deposit)\b/i.test(typeStr) || /\bcr\b/i.test(rawAmount)) {
          txType = 'credit';
        } else if (/\b(dr|debit|withdrawal)\b/i.test(typeStr) || rawAmount.trim().startsWith('-')) {
          txType = 'debit';
        } else {
          txType = 'debit';
        }
      }
    }

    if (amount === null || txType === null) {
      failedRows.push({
        rowNumber: rowNum,
        reason: 'Missing or zero transaction amount',
        raw: `${rawDate} | ${rawDesc}`.trim(),
      });
      return;
    }

    const merchantGuess = cleanMerchantFromNarration(rawDesc || 'Bank Transaction');
    const categorization = categorizeTransaction({
      merchant: merchantGuess,
      description: rawDesc,
      transactionType: txType,
      categories,
      merchantRules,
    });

    const finalMerchant =
      categorization.normalized_merchant !== 'Unrecognized Merchant' &&
      categorization.categorization_method === 'merchant'
        ? categorization.normalized_merchant
        : merchantGuess;

    candidates.push({
      tempId: generateId('csv'),
      merchant: finalMerchant,
      description: rawDesc || finalMerchant,
      amount,
      transaction_type: txType,
      payment_method: inferMethodFromDescription(rawDesc),
      transaction_date: parsedDate,
      reference_id: rawRef || undefined,
      source_type: 'csv',
      raw_preview: `${rawDate} | ${rawDesc} | ${txType === 'debit' ? '-' : '+'}${amount}`,
      uncertain_fields: [],
      is_duplicate: false,
      predicted_category_id: categorization.category_id,
      predicted_category_name: categorization.category_name,
      confidence_score: categorization.confidence_score,
      categorization_method: categorization.categorization_method,
      needs_review: categorization.needs_review,
    });
  });

  return {
    candidates: markBatchDuplicates(candidates, existingTransactions),
    failedRows,
  };
}

