import type { ParsedTransactionCandidate, Transaction } from '@/types/finance';

function normalizeMerchant(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function checkDuplicate(
  candidate: {
    amount: number | null;
    transaction_date: string | null;
    transaction_type: string | null;
    merchant: string;
    reference_id?: string;
  },
  existingTransactions: Transaction[],
  seenBatchKeys?: Set<string>
): { isDuplicate: boolean; reason?: string } {
  if (candidate.reference_id) {
    const refMatch = existingTransactions.find(
      (t) =>
        t.reference_id &&
        t.reference_id.trim().toLowerCase() === candidate.reference_id!.trim().toLowerCase()
    );
    if (refMatch) {
      return {
        isDuplicate: true,
        reason: `Matches existing Reference ID (${candidate.reference_id})`,
      };
    }
  }

  if (candidate.amount !== null && candidate.transaction_date && candidate.transaction_type) {
    const normMerch = normalizeMerchant(candidate.merchant);
    const exactMatch = existingTransactions.find((t) => {
      if (t.transaction_date !== candidate.transaction_date) return false;
      if (Math.abs(t.amount - candidate.amount!) > 0.01) return false;
      if (t.transaction_type !== candidate.transaction_type) return false;
      const existingNorm = normalizeMerchant(t.merchant);
      return (
        normMerch === existingNorm ||
        (normMerch.length >= 4 && existingNorm.includes(normMerch)) ||
        (existingNorm.length >= 4 && normMerch.includes(existingNorm))
      );
    });

    if (exactMatch) {
      return {
        isDuplicate: true,
        reason: `Same date, amount, and merchant as an existing transaction`,
      };
    }

    if (seenBatchKeys) {
      const batchKey = `${candidate.transaction_date}|${candidate.amount.toFixed(2)}|${candidate.transaction_type}|${normMerch}|${candidate.reference_id ?? ''}`;
      if (seenBatchKeys.has(batchKey)) {
        return {
          isDuplicate: true,
          reason: `Duplicate row within this import batch`,
        };
      }
      seenBatchKeys.add(batchKey);
    }
  }

  return { isDuplicate: false };
}

export function markBatchDuplicates(
  candidates: ParsedTransactionCandidate[],
  existingTransactions: Transaction[]
): ParsedTransactionCandidate[] {
  const seen = new Set<string>();
  return candidates.map((c) => {
    const result = checkDuplicate(c, existingTransactions, seen);
    return {
      ...c,
      is_duplicate: result.isDuplicate,
      duplicate_reason: result.reason,
    };
  });
}

