import { useState } from 'react';
import { format } from 'date-fns';
import { AlertTriangle, CheckCircle2, CopyCheck, Sparkles, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatINR } from '@/lib/format';
import type { Category, ParsedTransactionCandidate, TransactionType } from '@/types/finance';

interface ImportReviewTableProps {
  candidates: ParsedTransactionCandidate[];
  onChangeCandidates: (next: ParsedTransactionCandidate[]) => void;
  categories: Category[];
  onConfirmImport: (selected: ParsedTransactionCandidate[], rememberRules: boolean) => Promise<void>;
  importing: boolean;
}

export function ImportReviewTable({
  candidates,
  onChangeCandidates,
  categories,
  onConfirmImport,
  importing,
}: ImportReviewTableProps) {
  const [excludedIds, setExcludedIds] = useState<Set<string>>(
    () => new Set(candidates.filter((c) => c.is_duplicate).map((c) => c.tempId))
  );
  const [rememberRules, setRememberRules] = useState(true);

  const toggleInclude = (tempId: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tempId)) next.delete(tempId);
      else next.add(tempId);
      return next;
    });
  };

  const updateRow = (tempId: string, patch: Partial<ParsedTransactionCandidate>) => {
    onChangeCandidates(
      candidates.map((c) => {
        if (c.tempId !== tempId) return c;
        const updated = { ...c, ...patch };
        // Recalculate uncertain fields
        const uncertain: string[] = [];
        if (updated.amount === null || updated.amount <= 0) uncertain.push('amount');
        if (!updated.transaction_type) uncertain.push('transaction_type');
        if (!updated.transaction_date) uncertain.push('transaction_date');
        if (!updated.merchant.trim() || updated.merchant === 'Verify Merchant') {
          uncertain.push('merchant');
        }
        updated.uncertain_fields = uncertain;
        updated.needs_review = uncertain.length > 0;
        return updated;
      })
    );
  };

  const removeRow = (tempId: string) => {
    onChangeCandidates(candidates.filter((c) => c.tempId !== tempId));
  };

  const includedRows = candidates.filter((c) => !excludedIds.has(c.tempId));
  const readyRows = includedRows.filter(
    (c) =>
      c.amount !== null &&
      c.amount > 0 &&
      c.transaction_type !== null &&
      Boolean(c.transaction_date) &&
      c.merchant.trim().length > 0
  );
  const duplicateCount = candidates.filter((c) => c.is_duplicate).length;
  const incompleteCount = includedRows.length - readyRows.length;

  if (candidates.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-bg-secondary p-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Badge variant="success">
            <CheckCircle2 className="h-3 w-3" />
            {readyRows.length} ready to import
          </Badge>
          {duplicateCount > 0 && (
            <Badge variant="warning">
              <CopyCheck className="h-3 w-3" />
              {duplicateCount} duplicate{duplicateCount > 1 ? 's' : ''} auto-skipped
            </Badge>
          )}
          {incompleteCount > 0 && (
            <Badge variant="danger">
              <AlertTriangle className="h-3 w-3" />
              {incompleteCount} missing required fields (verify below)
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={rememberRules}
              onChange={(e) => setRememberRules(e.target.checked)}
              className="rounded border-border-strong accent-teal-500"
            />
            <span>Remember category edits for future imports</span>
          </label>
          <Button
            onClick={() => onConfirmImport(readyRows, rememberRules)}
            disabled={readyRows.length === 0 || importing}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {importing ? 'Saving...' : `Confirm & Import (${readyRows.length})`}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border-subtle bg-bg-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-subtle bg-bg-secondary text-[11px] uppercase tracking-wider text-text-muted">
            <tr>
              <th className="px-3 py-2.5">Import</th>
              <th className="px-3 py-2.5">Date</th>
              <th className="px-3 py-2.5">Merchant</th>
              <th className="px-3 py-2.5">Type</th>
              <th className="px-3 py-2.5">Amount (₹)</th>
              <th className="px-3 py-2.5">Category</th>
              <th className="px-3 py-2.5">Method / Ref</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {candidates.map((row) => {
              const isIncluded = !excludedIds.has(row.tempId);
              const missingDate = !row.transaction_date;
              const missingAmt = row.amount === null || row.amount <= 0;
              const missingType = row.transaction_type === null;

              return (
                <tr
                  key={row.tempId}
                  className={
                    !isIncluded
                      ? 'opacity-50 bg-bg-secondary/30'
                      : row.needs_review
                      ? 'bg-amber-500/[0.03]'
                      : ''
                  }
                >
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={isIncluded}
                      onChange={() => toggleInclude(row.tempId)}
                      className="accent-teal-500 cursor-pointer"
                      aria-label="Include transaction"
                    />
                  </td>

                  <td className="px-3 py-2.5 min-w-[138px]">
                    <Input
                      type="date"
                      value={row.transaction_date ?? ''}
                      onChange={(e) =>
                        updateRow(row.tempId, {
                          transaction_date: e.target.value || null,
                        })
                      }
                      className={`h-8 text-xs font-mono ${
                        missingDate ? 'border-rose-500/60' : ''
                      }`}
                    />
                    {missingDate && (
                      <button
                        type="button"
                        onClick={() =>
                          updateRow(row.tempId, {
                            transaction_date: format(new Date(), 'yyyy-MM-dd'),
                          })
                        }
                        className="mt-1 text-[10px] text-accent hover:underline cursor-pointer"
                      >
                        Use today&apos;s date
                      </button>
                    )}
                  </td>

                  <td className="px-3 py-2.5 min-w-[170px]">
                    <Input
                      value={row.merchant}
                      onChange={(e) =>
                        updateRow(row.tempId, { merchant: e.target.value })
                      }
                      className="h-8 text-xs"
                    />
                    <p
                      className="mt-1 truncate max-w-[200px] text-[10px] text-text-muted"
                      title={row.raw_preview}
                    >
                      {row.raw_preview}
                    </p>
                  </td>

                  <td className="px-3 py-2.5 min-w-[100px]">
                    <select
                      value={row.transaction_type ?? ''}
                      onChange={(e) =>
                        updateRow(row.tempId, {
                          transaction_type: (e.target.value || null) as TransactionType | null,
                        })
                      }
                      className={`h-8 w-full rounded-lg border bg-bg-elevated px-2 text-xs text-text-primary ${
                        missingType ? 'border-rose-500/60' : 'border-border-subtle'
                      }`}
                    >
                      <option value="">Select...</option>
                      <option value="debit">Debit (-)</option>
                      <option value="credit">Credit (+)</option>
                    </select>
                  </td>

                  <td className="px-3 py-2.5 min-w-[115px]">
                    <Input
                      type="number"
                      step="0.01"
                      value={row.amount ?? ''}
                      onChange={(e) =>
                        updateRow(row.tempId, {
                          amount: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className={`h-8 text-xs font-mono tabular-nums ${
                        missingAmt ? 'border-rose-500/60' : ''
                      }`}
                    />
                    {row.amount !== null && (
                      <span className="mt-0.5 block text-[10px] text-text-muted tabular-nums">
                        {formatINR(row.amount, { decimals: 2 })}
                      </span>
                    )}
                  </td>

                  <td className="px-3 py-2.5 min-w-[155px]">
                    <select
                      value={row.predicted_category_id}
                      onChange={(e) => {
                        const cat = categories.find((c) => c.id === e.target.value);
                        updateRow(row.tempId, {
                          predicted_category_id: e.target.value,
                          predicted_category_name: cat?.name ?? 'Other',
                          categorization_method: 'manual',
                          confidence_score: 1,
                        });
                      }}
                      className="h-8 w-full rounded-lg border border-border-subtle bg-bg-elevated px-2 text-xs text-text-primary"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                    <span className="mt-0.5 block text-[10px] text-text-muted">
                      {Math.round(row.confidence_score * 100)}% ({row.categorization_method})
                    </span>
                  </td>

                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-medium text-text-secondary">
                      {row.payment_method}
                    </div>
                    {row.account_ref && (
                      <div className="text-[10px] text-text-muted">A/c {row.account_ref}</div>
                    )}
                    {row.reference_id && (
                      <div className="text-[10px] font-mono text-text-muted">
                        Ref: {row.reference_id}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2.5">
                    {row.is_duplicate ? (
                      <Badge variant="warning" title={row.duplicate_reason}>
                        Duplicate
                      </Badge>
                    ) : row.uncertain_fields.length > 0 ? (
                      <Badge
                        variant="danger"
                        title={`Verify: ${row.uncertain_fields.join(', ')}`}
                      >
                        Verify fields
                      </Badge>
                    ) : row.needs_review ? (
                      <Badge variant="warning">Needs review</Badge>
                    ) : (
                      <Badge variant="success">Ready</Badge>
                    )}
                  </td>

                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(row.tempId)}
                      className="rounded-md p-1.5 text-text-muted hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                      aria-label="Remove row"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

