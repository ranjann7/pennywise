import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Upload,
  Download,
  ArrowUpDown,
  Tag,
  AlertCircle,
  CheckCircle2,
  CopyCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CategoryIcon } from '@/components/ui/category-icon';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFinance } from '@/context/FinanceContext';
import { categorizeTransaction } from '@/lib/categorizer';
import { formatINR } from '@/lib/format';
import type { PaymentMethod, Transaction } from '@/types/finance';

const txSchema = z.object({
  merchant: z.string().min(1, 'Merchant is required'),
  description: z.string().optional(),
  amount: z.number().positive('Amount must be greater than 0'),
  transaction_type: z.enum(['debit', 'credit']),
  category_id: z.string().min(1, 'Select a category'),
  payment_method: z.string().min(1),
  transaction_date: z.string().min(8, 'Date is required'),
  reference_id: z.string().optional(),
  rememberRule: z.boolean().optional(),
});

type TxFormValues = z.infer<typeof txSchema>;

const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Debit Card',
  'Credit Card',
  'NetBanking',
  'IMPS',
  'NEFT',
  'RTGS',
  'ATM',
  'POS',
  'Wallet',
  'Cash',
  'Bank Transfer',
];

export function TransactionsPage() {
  const {
    transactions,
    categories,
    merchantRules,
    profile,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    bulkUpdateCategory,
    addCategory,
  } = useFinance();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'debit' | 'credit'>('all');
  const [reviewOnly, setReviewOnly] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amt_desc' | 'amt_asc'>(
    'date_desc'
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategoryId, setBulkCategoryId] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#14b8a6');
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((t) => {
      if (q) {
        const matches =
          t.merchant.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          (t.reference_id ?? '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (catFilter !== 'all' && t.category_id !== catFilter) return false;
      if (typeFilter !== 'all' && t.transaction_type !== typeFilter) return false;
      if (reviewOnly && !t.needs_review && t.confidence_score >= 0.7) return false;
      if (dateFrom && t.transaction_date < dateFrom) return false;
      if (dateTo && t.transaction_date > dateTo) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return a.transaction_date.localeCompare(b.transaction_date);
      if (sortBy === 'amt_desc') return b.amount - a.amount;
      if (sortBy === 'amt_asc') return a.amount - b.amount;
      return b.transaction_date.localeCompare(a.transaction_date);
    });
  }, [transactions, search, catFilter, typeFilter, reviewOnly, dateFrom, dateTo, sortBy]);

  const form = useForm<TxFormValues>({
    resolver: zodResolver(txSchema),
    defaultValues: {
      merchant: '',
      description: '',
      amount: 0,
      transaction_type: 'debit',
      category_id: categories[0]?.id ?? 'cat-other',
      payment_method: 'UPI',
      transaction_date: format(new Date(), 'yyyy-MM-dd'),
      reference_id: '',
      rememberRule: true,
    },
  });

  const openAddModal = () => {
    setEditingTx(null);
    form.reset({
      merchant: '',
      description: '',
      amount: 0,
      transaction_type: 'debit',
      category_id: categories[0]?.id ?? 'cat-other',
      payment_method: 'UPI',
      transaction_date: format(new Date(), 'yyyy-MM-dd'),
      reference_id: '',
      rememberRule: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    form.reset({
      merchant: tx.merchant,
      description: tx.description,
      amount: tx.amount,
      transaction_type: tx.transaction_type,
      category_id: tx.category_id,
      payment_method: tx.payment_method,
      transaction_date: tx.transaction_date,
      reference_id: tx.reference_id ?? '',
      rememberRule: true,
    });
    setModalOpen(true);
  };

  const handleAutoPredictOnBlur = () => {
    if (editingTx) return;
    const merchantVal = form.getValues('merchant');
    const descVal = form.getValues('description') ?? '';
    const txType = form.getValues('transaction_type');
    if (!merchantVal.trim()) return;
    const predicted = categorizeTransaction({
      merchant: merchantVal,
      description: descVal,
      transactionType: txType,
      categories,
      merchantRules,
    });
    form.setValue('category_id', predicted.category_id);
  };

  const onSubmitTx = async (values: TxFormValues) => {
    if (editingTx) {
      await updateTransaction(
        editingTx.id,
        {
          merchant: values.merchant.trim(),
          description: (values.description ?? '').trim() || values.merchant.trim(),
          amount: values.amount,
          transaction_type: values.transaction_type,
          category_id: values.category_id,
          payment_method: values.payment_method as PaymentMethod,
          transaction_date: values.transaction_date,
          reference_id: values.reference_id?.trim() || undefined,
          categorization_method: 'manual',
          confidence_score: 1,
        },
        Boolean(values.rememberRule)
      );
    } else {
      await addTransaction({
        merchant: values.merchant.trim(),
        description: (values.description ?? '').trim() || values.merchant.trim(),
        amount: values.amount,
        transaction_type: values.transaction_type,
        category_id: values.category_id,
        payment_method: values.payment_method as PaymentMethod,
        transaction_date: values.transaction_date,
        reference_id: values.reference_id?.trim() || undefined,
        source_type: 'manual',
        confidence_score: 1,
        categorization_method: 'manual',
        is_reviewed: true,
        needs_review: false,
      });
    }
    setModalOpen(false);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((t) => t.id)));
    }
  };

  const handleBulkCategorize = async () => {
    if (!bulkCategoryId || selectedIds.size === 0) return;
    await bulkUpdateCategory(Array.from(selectedIds), bulkCategoryId);
    setSelectedIds(new Set());
    setBulkCategoryId('');
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await addCategory({ name: newCatName.trim(), color: newCatColor });
    setNewCatName('');
    setCatModalOpen(false);
  };

  const handleScanDuplicates = () => {
    const seen = new Map<string, string>();
    const dupIds: string[] = [];
    for (const t of transactions) {
      const key = `${t.transaction_date}|${t.amount.toFixed(2)}|${t.transaction_type}|${t.merchant.toLowerCase()}`;
      if (seen.has(key)) {
        dupIds.push(t.id);
      } else {
        seen.set(key, t.id);
      }
    }
    if (dupIds.length === 0) {
      setDuplicateNotice('No duplicate transactions found across your ledger.');
    } else {
      setSelectedIds(new Set(dupIds));
      setDuplicateNotice(
        `Detected ${dupIds.length} potential duplicate transaction(s) and selected them in the table.`
      );
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Date',
      'Merchant',
      'Description',
      'Category',
      'Type',
      'Amount',
      'Payment Method',
      'Reference ID',
      'Source',
    ];
    const rows = filtered.map((t) => [
      t.transaction_date,
      `"${t.merchant.replace(/"/g, '""')}"`,
      `"${t.description.replace(/"/g, '""')}"`,
      `"${(catMap.get(t.category_id)?.name ?? 'Other').replace(/"/g, '""')}"`,
      t.transaction_type,
      t.amount.toFixed(2),
      t.payment_method,
      t.reference_id ?? '',
      t.source_type,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pennywise-transactions-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currency = profile?.currency ?? 'INR';
  const needsReviewCount = transactions.filter(
    (t) => t.needs_review || t.confidence_score < 0.7
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
          <p className="text-sm text-text-muted mt-0.5">
            Search, categorize, audit, and manage all {transactions.length} transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleScanDuplicates}>
            <CopyCheck className="h-3.5 w-3.5" />
            Find Duplicates
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setCatModalOpen(true)}>
            <Tag className="h-3.5 w-3.5" />
            New Category
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/import">
              <Upload className="h-3.5 w-3.5" />
              Bulk Import
            </Link>
          </Button>
          <Button size="sm" onClick={openAddModal}>
            <Plus className="h-3.5 w-3.5" />
            Add Transaction
          </Button>
        </div>
      </div>

      {duplicateNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-300">
          <span>{duplicateNotice}</span>
          <button
            onClick={() => setDuplicateNotice(null)}
            className="text-sky-200 underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant, description, or ref ID..."
                className="pl-9"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="h-9 w-full rounded-lg border border-border-subtle bg-bg-elevated px-2.5 text-xs text-text-primary"
                aria-label="Filter by category"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | 'debit' | 'credit')}
                className="h-9 w-full rounded-lg border border-border-subtle bg-bg-elevated px-2.5 text-xs text-text-primary"
                aria-label="Filter by type"
              >
                <option value="all">All Types</option>
                <option value="debit">Expenses (Debit)</option>
                <option value="credit">Income (Credit)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="From date"
                className="text-xs"
              />
            </div>

            <div className="md:col-span-2">
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="To date"
                className="text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setReviewOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  reviewOnly
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    : 'border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary'
                }`}
              >
                <AlertCircle className="h-3.5 w-3.5" />
                Needs Review ({needsReviewCount})
              </button>

              {(search || catFilter !== 'all' || typeFilter !== 'all' || dateFrom || dateTo || reviewOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCatFilter('all');
                    setTypeFilter('all');
                    setDateFrom('');
                    setDateTo('');
                    setReviewOnly(false);
                  }}
                  className="text-xs text-accent hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <ArrowUpDown className="h-3.5 w-3.5 text-text-muted" />
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as 'date_desc' | 'date_asc' | 'amt_desc' | 'amt_asc'
                  )
                }
                className="h-8 rounded-lg border border-border-subtle bg-bg-elevated px-2 text-xs text-text-primary"
                aria-label="Sort transactions"
              >
                <option value="date_desc">Newest First</option>
                <option value="date_asc">Oldest First</option>
                <option value="amt_desc">Highest Amount</option>
                <option value="amt_asc">Lowest Amount</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-muted px-4 py-2.5 text-xs">
          <span className="font-semibold text-accent">
            {selectedIds.size} transaction{selectedIds.size > 1 ? 's' : ''} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkCategoryId}
              onChange={(e) => setBulkCategoryId(e.target.value)}
              className="h-8 rounded-lg border border-border-subtle bg-bg-card px-2.5 text-xs text-text-primary"
            >
              <option value="">Assign category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={!bulkCategoryId}
              onClick={handleBulkCategorize}
            >
              Apply Category
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={async () => {
                for (const id of selectedIds) {
                  await deleteTransaction(id);
                }
                setSelectedIds(new Set());
              }}
            >
              Delete Selected
            </Button>
          </div>
        </div>
      )}

      {/* Transactions Table */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <CardContent className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-text-secondary">
              No transactions match your current filters.
            </p>
            <div className="flex justify-center gap-2">
              <Button size="sm" onClick={openAddModal}>
                Add Manual Transaction
              </Button>
              <Button size="sm" variant="secondary" asChild>
                <Link to="/import">Import SMS / CSV / PDF</Link>
              </Button>
            </div>
          </CardContent>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-subtle bg-bg-secondary text-[11px] uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="px-4 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === filtered.length && filtered.length > 0}
                      onChange={toggleSelectAllVisible}
                      className="accent-teal-500 cursor-pointer"
                      aria-label="Select all transactions"
                    />
                  </th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Merchant & Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((tx) => {
                  const cat = catMap.get(tx.category_id);
                  const isNeedsReview = tx.needs_review || tx.confidence_score < 0.7;

                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-bg-elevated/40 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(tx.id)}
                          onChange={() => toggleSelect(tx.id)}
                          className="accent-teal-500 cursor-pointer"
                          aria-label={`Select ${tx.merchant}`}
                        />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-text-secondary">
                        {tx.transaction_date}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-text-primary">{tx.merchant}</div>
                        <div className="text-[11px] text-text-muted truncate max-w-[260px]">
                          {tx.description}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <CategoryIcon
                            icon={cat?.icon ?? 'tag'}
                            color={cat?.color ?? '#94a3b8'}
                            withContainer
                          />
                          <span className="font-medium text-text-secondary">
                            {cat?.name ?? 'Other'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-text-secondary">
                        <div>{tx.payment_method}</div>
                        {tx.reference_id && (
                          <div className="text-[10px] font-mono text-text-muted">
                            {tx.reference_id}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isNeedsReview ? (
                          <Badge variant="warning">Needs review</Badge>
                        ) : (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" />
                            Verified
                          </Badge>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 whitespace-nowrap text-right font-mono font-semibold tabular-nums ${
                          tx.transaction_type === 'credit'
                            ? 'text-emerald-400'
                            : 'text-text-primary'
                        }`}
                      >
                        {tx.transaction_type === 'credit' ? '+' : '-'}
                        {formatINR(tx.amount, { decimals: 2, currency })}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            className="rounded-md p-1.5 text-text-muted hover:bg-bg-elevated hover:text-text-primary cursor-pointer"
                            title="Edit & categorize"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTransaction(tx.id)}
                            className="rounded-md p-1.5 text-text-muted hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                            title="Delete transaction"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / Edit Transaction Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingTx ? 'Edit Transaction' : 'Add Manual Transaction'}
            </DialogTitle>
            <DialogDescription>
              {editingTx
                ? 'Update details or correct category. Pennywise can remember this merchant for future imports.'
                : 'Enter a manual cash, UPI, or card transaction.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmitTx)} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tx-merchant">Merchant / Recipient</Label>
                <Input
                  id="tx-merchant"
                  placeholder="e.g. Swiggy, Metro, Rohan"
                  {...form.register('merchant')}
                  onBlur={handleAutoPredictOnBlur}
                />
                {form.formState.errors.merchant && (
                  <p className="text-[11px] text-rose-400">
                    {form.formState.errors.merchant.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-amount">Amount (₹)</Label>
                <Input
                  id="tx-amount"
                  type="number"
                  step="0.01"
                  {...form.register('amount', { valueAsNumber: true })}
                />
                {form.formState.errors.amount && (
                  <p className="text-[11px] text-rose-400">
                    {form.formState.errors.amount.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-type">Type</Label>
                <select
                  id="tx-type"
                  {...form.register('transaction_type')}
                  className="h-9 w-full rounded-lg border border-border-subtle bg-bg-elevated px-2.5 text-sm text-text-primary"
                >
                  <option value="debit">Expense (Debit)</option>
                  <option value="credit">Income / Refund (Credit)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-category">Category</Label>
                <select
                  id="tx-category"
                  {...form.register('category_id')}
                  className="h-9 w-full rounded-lg border border-border-subtle bg-bg-elevated px-2.5 text-sm text-text-primary"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-method">Payment Method</Label>
                <select
                  id="tx-method"
                  {...form.register('payment_method')}
                  className="h-9 w-full rounded-lg border border-border-subtle bg-bg-elevated px-2.5 text-sm text-text-primary"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-date">Date</Label>
                <Input
                  id="tx-date"
                  type="date"
                  {...form.register('transaction_date')}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-ref">UPI / Ref ID (Optional)</Label>
                <Input id="tx-ref" {...form.register('reference_id')} />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tx-desc">Description / Note</Label>
                <Input
                  id="tx-desc"
                  placeholder="Optional details"
                  {...form.register('description')}
                />
              </div>
            </div>

            {editingTx && (
              <label className="flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-elevated p-2.5 text-xs text-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  {...form.register('rememberRule')}
                  className="accent-teal-500"
                />
                <span>
                  Always categorize future <strong>{form.watch('merchant')}</strong>{' '}
                  transactions under this category
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                {editingTx ? 'Save Changes' : 'Add Transaction'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Custom Category Modal */}
      <Dialog open={catModalOpen} onOpenChange={setCatModalOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Create Custom Category</DialogTitle>
            <DialogDescription>
              Add a custom expense or savings category to organize your spending.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-cat-name">Category Name</Label>
              <Input
                id="new-cat-name"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. Side Hustle, Pet Care"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-cat-color">Accent Color</Label>
              <div className="flex items-center gap-3">
                <input
                  id="new-cat-color"
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="h-9 w-12 rounded-md border border-border-subtle bg-transparent cursor-pointer"
                />
                <span className="font-mono text-xs text-text-muted">{newCatColor}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setCatModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Category</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
