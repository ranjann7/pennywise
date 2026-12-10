import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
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

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  pageCount: number;
  extractedCharCount: number;
  isLikelyScanned: boolean;
  warningMessage?: string;
  candidates: ParsedTransactionCandidate[];
  rawLinesPreview: string[];
}

interface TextItemLike {
  str: string;
  transform: number[];
}

function groupTextItemsIntoLines(items: TextItemLike[]): string[] {
  const rows = new Map<number, Array<{ x: number; text: string }>>();

  for (const item of items) {
    if (!item.str || !item.str.trim()) continue;
    const x = item.transform[4] ?? 0;
    const y = Math.round((item.transform[5] ?? 0) / 3) * 3;
    const existing = rows.get(y) ?? [];
    existing.push({ x, text: item.str.trim() });
    rows.set(y, existing);
  }

  // PDF coordinates start at bottom-left, so sort descending by Y
  const sortedY = Array.from(rows.keys()).sort((a, b) => b - a);
  return sortedY.map((y) => {
    const lineItems = rows.get(y)!.sort((a, b) => a.x - b.x);
    return lineItems.map((i) => i.text).join(' ').replace(/\s+/g, ' ').trim();
  });
}

function inferMethod(text: string): PaymentMethod {
  if (/\bupi\b|@/i.test(text)) return 'UPI';
  if (/\bimps\b/i.test(text)) return 'IMPS';
  if (/\bneft\b/i.test(text)) return 'NEFT';
  if (/\batm\b/i.test(text)) return 'ATM';
  if (/\bpos\b/i.test(text)) return 'POS';
  if (/\bcard\b/i.test(text)) return 'Debit Card';
  return 'Bank Transfer';
}

export async function extractTransactionsFromPdf(params: {
  file: File;
  categories: Category[];
  merchantRules: MerchantRule[];
  existingTransactions: Transaction[];
}): Promise<PdfExtractionResult> {
  const { file, categories, merchantRules, existingTransactions } = params;
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;

  const allLines: string[] = [];
  let totalChars = 0;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const textItems: TextItemLike[] = content.items.flatMap((item) =>
      'str' in item && 'transform' in item
        ? [{ str: item.str, transform: item.transform }]
        : []
    );
    const lines = groupTextItemsIntoLines(textItems);
    for (const line of lines) {
      totalChars += line.length;
      allLines.push(line);
    }
  }

  const avgCharsPerPage = pdf.numPages > 0 ? totalChars / pdf.numPages : 0;
  const isLikelyScanned = avgCharsPerPage < 80;

  if (isLikelyScanned) {
    return {
      pageCount: pdf.numPages,
      extractedCharCount: totalChars,
      isLikelyScanned: true,
      warningMessage:
        'This PDF appears to be a scanned or image-only document (very little selectable text found). Scanned bank statements require OCR before transactions can be extracted. Please export a digital CSV or selectable-text PDF from your bank portal.',
      candidates: [],
      rawLinesPreview: allLines.slice(0, 15),
    };
  }

  const candidates: ParsedTransactionCandidate[] = [];
  const dateAnchorRegex =
    /^(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}[-\s][A-Za-z]{3,9}[-\s,]*\d{2,4}|\d{4}[-/]\d{1,2}[-/]\d{1,2})\b/;

  for (const line of allLines) {
    const dateMatch = line.match(dateAnchorRegex);
    if (!dateMatch) continue;

    const parsedDate = parseFlexibleDate(dateMatch[1]);
    if (!parsedDate) continue;

    // Extract numeric money tokens (with decimals or commas)
    const remainder = line.slice(dateMatch[0].length).trim();
    const amountMatches = Array.from(
      remainder.matchAll(/(?:rs\.?|inr|₹)?\s*(\d{1,3}(?:,\d{2,3})*(?:\.\d{2})|\d+(?:\.\d{2}))/gi)
    );
    if (amountMatches.length === 0) continue;

    // Usually bank PDF rows have [Transaction Amount, Running Balance] at the end
    const firstAmtRaw = amountMatches[0][1];
    const amount = parseIndianAmount(firstAmtRaw);
    if (!amount) continue;

    let txType: TransactionType = 'debit';
    if (/\b(cr|credit|salary|refund|deposit|cashback)\b/i.test(remainder)) {
      txType = 'credit';
    }

    // Description is the text before the first amount token
    const firstAmtIdx = remainder.indexOf(amountMatches[0][0]);
    const description =
      (firstAmtIdx > 0 ? remainder.slice(0, firstAmtIdx) : remainder)
        .replace(/\s+/g, ' ')
        .trim() || 'PDF Statement Entry';

    const merchantGuess = description.split(/[/|]/)[0].trim().slice(0, 44) || description;
    const categorization = categorizeTransaction({
      merchant: merchantGuess,
      description,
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
      tempId: generateId('pdf'),
      merchant: finalMerchant,
      description,
      amount,
      transaction_type: txType,
      payment_method: inferMethod(description),
      transaction_date: parsedDate,
      source_type: 'pdf',
      raw_preview: line,
      uncertain_fields: ['transaction_type'],
      is_duplicate: false,
      predicted_category_id: categorization.category_id,
      predicted_category_name: categorization.category_name,
      confidence_score: Math.min(categorization.confidence_score, 0.85),
      categorization_method: categorization.categorization_method,
      needs_review: true, // Always allow review on PDF extraction
    });
  }

  return {
    pageCount: pdf.numPages,
    extractedCharCount: totalChars,
    isLikelyScanned: false,
    warningMessage:
      candidates.length === 0
        ? 'Text was extracted from the PDF, but no standard date-anchored transaction rows were matched. Try CSV export for guaranteed column accuracy.'
        : undefined,
    candidates: markBatchDuplicates(candidates, existingTransactions),
    rawLinesPreview: allLines.slice(0, 20),
  };
}
