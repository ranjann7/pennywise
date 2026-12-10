import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  MessageSquareText,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
  Sparkles,
  BellRing,
  PieChart,
  CheckCircle2,
  Sun,
  Moon,
  Lock,
} from 'lucide-react';
import { PennywiseLogo } from '@/components/brand/PennywiseLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useFinance } from '@/context/FinanceContext';

export function LandingPage() {
  const { enterDemoMode, theme, toggleTheme, authMode } = useFinance();
  const navigate = useNavigate();

  const handleExploreDemo = () => {
    enterDemoMode();
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-bg-primary/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <PennywiseLogo size="md" />
          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to={authMode === 'guest' ? '/auth' : '/dashboard'}>
                {authMode === 'guest' ? 'Sign In' : 'Open App'}
              </Link>
            </Button>
            <Button size="sm" onClick={handleExploreDemo}>
              Explore Demo
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-6">
            <Badge variant="default" className="px-3 py-1 text-xs">
              Built for Indian UPI, Cards & Bank Statements
            </Badge>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-text-primary leading-[1.12]">
              Your money has a story. Let&apos;s understand it.
            </h1>
            <p className="text-base sm:text-lg text-text-secondary leading-relaxed max-w-xl">
              Automatically organize your transactions, discover spending patterns, and take
              control of your financial future — one rupee at a time.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" asChild>
                <Link to="/auth?mode=signup">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="secondary" onClick={handleExploreDemo}>
                Explore Demo
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                Zero bank login credentials
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                SMS, CSV & PDF statement parsing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                INR (₹) & Indian merchant engine
              </span>
            </div>
          </div>

          {/* Product Preview Card */}
          <div className="lg:col-span-6">
            <Card className="border-border-strong bg-bg-card shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-border-subtle bg-bg-secondary px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                </div>
                <span className="text-[11px] font-medium text-text-muted font-mono">
                  pennywise.app/dashboard
                </span>
                <Badge variant="success" className="text-[10px]">
                  Live Preview
                </Badge>
              </div>

              <CardContent className="p-5 space-y-5">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg border border-border-subtle bg-bg-elevated p-3">
                    <p className="text-[11px] text-text-muted">Monthly Income</p>
                    <p className="mt-1 text-base font-semibold tabular-nums text-emerald-400">
                      ₹68,000
                    </p>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-bg-elevated p-3">
                    <p className="text-[11px] text-text-muted">Expenses</p>
                    <p className="mt-1 text-base font-semibold tabular-nums text-text-primary">
                      ₹34,210
                    </p>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-bg-elevated p-3">
                    <p className="text-[11px] text-text-muted">Savings Rate</p>
                    <p className="mt-1 text-base font-semibold tabular-nums text-accent">
                      49.7%
                    </p>
                  </div>
                </div>

                {/* Category breakdown bars */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text-secondary">
                      December Category Breakdown
                    </span>
                    <span className="text-text-muted tabular-nums">85% of budget</span>
                  </div>
                  {[
                    { name: 'Rent & Housing', amount: '₹14,000', pct: 82, color: '#6366f1' },
                    { name: 'Food & Dining (Swiggy, Zomato)', amount: '₹5,180', pct: 64, color: '#f97316' },
                    { name: 'Shopping (Amazon, Myntra)', amount: '₹9,849', pct: 76, color: '#ec4899' },
                    { name: 'Groceries (Blinkit, Zepto)', amount: '₹3,315', pct: 48, color: '#22c55e' },
                  ].map((row) => (
                    <div key={row.name} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-text-secondary">{row.name}</span>
                        <span className="font-medium tabular-nums text-text-primary">
                          {row.amount}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-bg-elevated overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-300 flex items-center gap-2">
                  <BellRing className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Smart Alert: Food & Dining is at 86% of your ₹6,000 monthly cap.
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Problem Statement */}
      <section className="border-y border-border-subtle bg-bg-secondary/60 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              The Problem
            </p>
            <h2 className="text-2xl font-bold tracking-tight">
              UPI made spending frictionless. Tracking didn&apos;t keep up.
            </h2>
            <p className="text-sm text-text-secondary leading-relaxed">
              Young Indian earners make 40–80 small UPI, card, and wallet payments every month.
              Spreadsheets get abandoned in a week, and bank statements read like cryptic codes
              — leaving you wondering why your balance ran low before the 25th.
            </p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Platform Capabilities
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight">
            Built for clarity, speed, and real Indian transactions
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: MessageSquareText,
              title: 'Multi-Channel Ingestion',
              desc: 'Paste bank/UPI SMS alerts, drag-and-drop CSV statements with smart column mapping, or extract text-based PDF statements.',
            },
            {
              icon: PieChart,
              title: 'Hybrid Categorization Engine',
              desc: 'Recognizes Swiggy, Zomato, Blinkit, Zepto, Uber, IRCTC, Zerodha & more—and remembers your manual corrections.',
            },
            {
              icon: BellRing,
              title: 'Proactive Spending Alerts',
              desc: 'Get notified at 80%/100% budget utilization, category spikes, unusually large debits, and overrun pace projections.',
            },
            {
              icon: Sparkles,
              title: 'Penny AI Assistant',
              desc: 'Ask natural questions about your expenses, savings capacity, and monthly comparisons backed strictly by your real totals.',
            },
            {
              icon: FileSpreadsheet,
              title: 'Duplicate & Review Guardrails',
              desc: 'Detects matching Reference IDs and duplicate rows automatically while flagging uncertain fields for quick human review.',
            },
            {
              icon: FileText,
              title: 'Exportable Monthly Reports',
              desc: 'Compare month-over-month spending trends, track recurring subscriptions, and export crisp CSV or printable PDF reports.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <Card key={feat.title} className="bg-bg-card hover:border-border-strong transition-colors">
                <CardContent className="p-5 space-y-2.5">
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-accent-muted text-accent">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-text-primary">{feat.title}</h3>
                  <p className="text-xs leading-relaxed text-text-secondary">{feat.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border-subtle bg-bg-secondary/50 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-xl font-bold tracking-tight mb-8">How Pennywise works</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Import in seconds',
                body: 'Paste SMS alerts or upload a bank CSV / selectable PDF statement. Review extracted rows before anything is saved.',
              },
              {
                step: '02',
                title: 'Auto-categorize & learn',
                body: 'Deterministic rules classify Indian merchants immediately. Correct any row once and Pennywise remembers it for future imports.',
              },
              {
                step: '03',
                title: 'Act on real insights',
                body: 'Monitor category budgets, catch spending pace overruns early, and ask Penny AI where to save more each month.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-border-subtle bg-bg-card p-5 space-y-2">
                <span className="font-mono text-xs font-semibold text-accent">
                  STEP {item.step}
                </span>
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="text-xs leading-relaxed text-text-secondary">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy-first */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <Card className="border-accent/25 bg-bg-card">
          <CardContent className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
                <ShieldCheck className="h-4 w-4" />
                <span>Privacy-First Architecture</span>
              </div>
              <h2 className="text-xl font-bold">Your financial data stays yours</h2>
              <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                Pennywise never asks for net-banking passwords or OTPs, does not retain raw SMS
                messages after extraction, enforces Supabase Row Level Security per user, and
                never sends account numbers or transaction IDs to external AI APIs.
              </p>
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <div className="inline-flex items-center gap-2 text-xs text-text-secondary">
                <Lock className="h-3.5 w-3.5 text-accent" />
                <span>User-controlled export & deletion</span>
              </div>
              <Button onClick={handleExploreDemo} size="lg">
                Try Demo Now
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t border-border-subtle py-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-xs text-text-muted">
          <PennywiseLogo size="sm" showTagline />
          <p>
            Personal expense management tool — not an official banking service.
          </p>
        </div>
      </footer>
    </div>
  );
}

