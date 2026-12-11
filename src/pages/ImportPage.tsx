import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquareText,
  FileSpreadsheet,
  FileText,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Shield,
  Sparkles,
} from 'lucide-react';
import { ImportReviewTable } from '@/components/import/ImportReviewTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFinance } from '@/context/FinanceContext';
import {
  inspectCsvContent,
  parseCsvWithMapping,
  type CsvColumnMapping,
  type CsvInspectionResult,
} from '@/lib/parsers/csvParser';
import { extractTransactionsFromPdf, type PdfExtractionResult } from '@/lib/parsers/pdfParser';
import { parseSmsBatch } from '@/lib/parsers/smsParser';
import type { ParsedTransactionCandidate } from '@/types/finance';

const MAX_CSV_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function ImportPage() {
  const {
    categories,
    merchantRules,
    transactions,
    bulkImportTransactions,
    addMerchantRule,
  } = useFinance();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'sms' | 'csv' | 'pdf'>('sms');
  const [candidates, setCandidates] = useState<ParsedTransactionCandidate[]>([]);
  const [importing, setImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // SMS state
  const [smsText, setSmsText] = useState('');

  // CSV state
  const [csvInspection, setCsvInspection] = useState<CsvInspectionResult | null>(null);
  const [csvMapping, setCsvMapping] = useState<CsvColumnMapping | null>(null);
  const [csvFailedRows, setCsvFailedRows] = useState<
    Array<{ rowNumber: number; reason: string; raw: string }>
  >([]);

  // PDF state
  const [pdfResult, setPdfResult] = useState<PdfExtractionResult | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const resetMessages = () => {
    setErrorMsg(null);
    setImportSuccess(null);
  };

  // ---------------- SMS HANDLERS ----------------
  const handleParseSms = () => {
    resetMessages();
    if (!smsText.trim()) {
      setErrorMsg('Paste one or more bank or UPI SMS alerts before parsing.');
      return;
    }
    const parsed = parseSmsBatch({
      rawText: smsText,
      categories,
      merchantRules,
      existingTransactions: transactions,
    });
    if (parsed.length === 0) {
      setErrorMsg('No SMS messages could be detected in the pasted text.');
      return;
    }
    setCandidates(parsed);
  };

  // ---------------- CSV HANDLERS ----------------
  const processCsvText = (text: string) => {
    resetMessages();
    const inspected = inspectCsvContent(text);
    if (inspected.headers.length === 0 || inspected.rows.length === 0) {
      setErrorMsg('CSV appears empty or missing readable rows.');
      return;
    }
    setCsvInspection(inspected);
    setCsvMapping(inspected.suggestedMapping);

    const parsed = parseCsvWithMapping({
      rows: inspected.rows,
      mapping: inspected.suggestedMapping,
      categories,
      merchantRules,
      existingTransactions: transactions,
    });
    setCsvFailedRows(parsed.failedRows);
    setCandidates(parsed.candidates);
  };

  const handleCsvFile = async (file: File) => {
    resetMessages();
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setErrorMsg('Unsupported file type. Please upload a .csv bank statement.');
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setErrorMsg('CSV file exceeds the 5 MB safety limit.');
      return;
    }
    const text = await file.text();
    processCsvText(text);
  };

  const handleApplyCsvMapping = (nextMapping: CsvColumnMapping) => {
    setCsvMapping(nextMapping);
    if (!csvInspection) return;
    const parsed = parseCsvWithMapping({
      rows: csvInspection.rows,
      mapping: nextMapping,
      categories,
      merchantRules,
      existingTransactions: transactions,
    });
    setCsvFailedRows(parsed.failedRows);
    setCandidates(parsed.candidates);
  };

  // ---------------- PDF HANDLERS ----------------
  const handlePdfFile = async (file: File) => {
    resetMessages();
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg('Unsupported file type. Please upload a .pdf bank statement.');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setErrorMsg('PDF file exceeds the 10 MB safety limit.');
      return;
    }

    setPdfBusy(true);
    try {
      const result = await extractTransactionsFromPdf({
        file,
        categories,
        merchantRules,
        existingTransactions: transactions,
      });
      setPdfResult(result);
      setCandidates(result.candidates);
    } catch {
      setErrorMsg(
        'Unable to read this PDF. Ensure it is not password-protected or corrupted.'
      );
    } finally {
      setPdfBusy(false);
    }
  };

  // ---------------- CONFIRM IMPORT ----------------
  const handleConfirmImport = async (
    selected: ParsedTransactionCandidate[],
    rememberRules: boolean
  ) => {
    setImporting(true);
    resetMessages();
    try {
      if (rememberRules) {
        for (const item of selected) {
          if (item.categorization_method === 'manual' && item.merchant.trim()) {
            await addMerchantRule(item.merchant.trim(), item.predicted_category_id);
          }
        }
      }

      const toSave = selected.map((c) => ({
        merchant: c.merchant.trim(),
        description: c.description.trim() || c.merchant.trim(),
        amount: c.amount!,
        transaction_type: c.transaction_type!,
        category_id: c.predicted_category_id,
        payment_method: c.payment_method,
        transaction_date: c.transaction_date!,
        transaction_time: c.transaction_time,
        reference_id: c.reference_id,
        account_ref: c.account_ref,
        source_type: c.source_type,
        confidence_score: c.confidence_score,
        categorization_method: c.categorization_method,
        is_reviewed: !c.needs_review,
        needs_review: c.needs_review,
      }));

      const count = await bulkImportTransactions(toSave);
      setCandidates([]);
      setSmsText('');
      setCsvInspection(null);
      setPdfResult(null);
      setImportSuccess(
        `Successfully imported ${count} transaction${count === 1 ? '' : 's'} into your ledger.`
      );
    } catch {
      setErrorMsg('Could not save your transactions. Please try again.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Import Transactions</h1>
          <p className="text-sm text-text-muted mt-0.5">
            Ingest Indian bank/UPI SMS alerts, CSV statements, or text-based PDF statements
            with automatic categorization and duplicate detection.
          </p>
        </div>
        <Badge variant="default" className="py-1 px-2.5">
          <Shield className="h-3.5 w-3.5" />
          Raw SMS text is discarded after parsing
        </Badge>
      </div>

      {importSuccess && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{importSuccess}</span>
          </div>
          <Button size="sm" variant="secondary" onClick={() => navigate('/transactions')}>
            View Transactions
          </Button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v as 'sms' | 'csv' | 'pdf');
          setCandidates([]);
          resetMessages();
        }}
      >
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="sms">
            <MessageSquareText className="h-3.5 w-3.5" />
            SMS Alerts
          </TabsTrigger>
          <TabsTrigger value="csv">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            CSV Statement
          </TabsTrigger>
          <TabsTrigger value="pdf">
            <FileText className="h-3.5 w-3.5" />
            PDF Statement
          </TabsTrigger>
        </TabsList>

        {/* METHOD 1: SMS PARSER */}
        <TabsContent value="sms" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Indian Bank & UPI SMS Parser</CardTitle>
              <CardDescription>
                Paste one or multiple SMS alerts (HDFC, ICICI, SBI, Axis, Kotak, UPI,
                Card alerts). Missing fields are flagged for verification—never guessed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Label htmlFor="sms-input">Paste SMS Messages</Label>
              <Textarea
                id="sms-input"
                rows={6}
                value={smsText}
                onChange={(e) => setSmsText(e.target.value)}
                className="font-mono text-xs"
              />
              <div className="flex justify-end">
                <Button onClick={handleParseSms}>
                  <Sparkles className="h-4 w-4" />
                  Parse SMS Messages
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* METHOD 2: CSV STATEMENT */}
        <TabsContent value="csv" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>CSV Bank Statement Upload</CardTitle>
              <CardDescription>
                Auto-detects header rows and maps Indian bank columns (Date, Narration,
                Debit, Credit, Balance). You can adjust mappings manually below.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleCsvFile(file);
                }}
                className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border-strong bg-bg-elevated/50 p-8 text-center hover:border-accent/60 transition-colors cursor-pointer"
              >
                <UploadCloud className="h-8 w-8 text-accent mb-2" />
                <p className="text-sm font-medium">
                  Drag & drop your bank CSV file here, or click to browse
                </p>
                <p className="text-xs text-text-muted mt-1">
                  Supports HDFC, SBI, ICICI, Axis, Kotak & custom CSV formats (max 5 MB)
                </p>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleCsvFile(file);
                  }}
                />
              </label>

              {csvInspection && csvMapping && (
                <div className="space-y-4 pt-2">
                  <div className="rounded-xl border border-border-subtle bg-bg-secondary p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        Column Mapping (Auto-detected, editable)
                      </h4>
                      <span className="text-xs text-text-muted">
                        {csvInspection.rows.length} data rows detected
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      {(
                        [
                          ['date', 'Date *'],
                          ['description', 'Description *'],
                          ['debit', 'Debit / Withdrawal'],
                          ['credit', 'Credit / Deposit'],
                          ['amount', 'Single Amount'],
                          ['reference', 'Ref / UTR'],
                        ] as const
                      ).map(([field, label]) => (
                        <div key={field} className="space-y-1">
                          <Label className="text-[11px]">{label}</Label>
                          <select
                            value={csvMapping[field]}
                            onChange={(e) =>
                              handleApplyCsvMapping({
                                ...csvMapping,
                                [field]: e.target.value,
                              })
                            }
                            className="h-8 w-full rounded-lg border border-border-subtle bg-bg-card px-2 text-xs text-text-primary"
                          >
                            <option value="">-- Not mapped --</option>
                            {csvInspection.headers.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Preview raw rows */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-text-secondary">
                      Raw File Preview (First {csvInspection.previewRows.length} rows)
                    </p>
                    <div className="overflow-x-auto rounded-lg border border-border-subtle">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-bg-secondary text-text-muted">
                          <tr>
                            {csvInspection.headers.map((h) => (
                              <th key={h} className="px-2.5 py-1.5 font-medium">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {csvInspection.previewRows.map((row, idx) => (
                            <tr key={idx}>
                              {csvInspection.headers.map((h) => (
                                <td key={h} className="px-2.5 py-1.5 text-text-secondary truncate max-w-[180px]">
                                  {row[h]}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {csvFailedRows.length > 0 && (
                    <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-300 space-y-1">
                      <p className="font-semibold">
                        {csvFailedRows.length} row(s) skipped or failed during parsing:
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                        {csvFailedRows.slice(0, 5).map((f) => (
                          <li key={f.rowNumber}>
                            Row {f.rowNumber}: {f.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* METHOD 3: PDF STATEMENT */}
        <TabsContent value="pdf" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>PDF Bank Statement Extractor (PDF.js)</CardTitle>
              <CardDescription>
                Extracts selectable text from digital bank statements in your browser. Scanned
                image-only PDFs require OCR and will be flagged instead of silently failing.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handlePdfFile(file);
                }}
                className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border-strong bg-bg-elevated/50 p-8 text-center hover:border-accent/60 transition-colors cursor-pointer"
              >
                <FileText className="h-8 w-8 text-accent mb-2" />
                <p className="text-sm font-medium">
                  {pdfBusy
                    ? 'Extracting text with PDF.js...'
                    : 'Drag & drop a digital PDF statement, or click to select'}
                </p>
                <p className="text-xs text-text-muted mt-1">
                  Processed locally in your browser (max 10 MB)
                </p>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handlePdfFile(file);
                  }}
                />
              </label>

              {pdfResult && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge variant="secondary">{pdfResult.pageCount} page(s)</Badge>
                    <Badge variant="secondary">
                      {pdfResult.extractedCharCount} characters extracted
                    </Badge>
                    {pdfResult.isLikelyScanned && (
                      <Badge variant="danger">OCR Required (Scanned PDF)</Badge>
                    )}
                  </div>

                  {pdfResult.warningMessage && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-300 flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{pdfResult.warningMessage}</span>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Shared Review & Confirmation Screen */}
      <ImportReviewTable
        candidates={candidates}
        onChangeCandidates={setCandidates}
        categories={categories}
        onConfirmImport={handleConfirmImport}
        importing={importing}
      />
    </div>
  );
}
