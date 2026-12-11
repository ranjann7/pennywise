import { Link } from 'react-router-dom';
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
  const { theme, toggleTheme, authMode } = useFinance();
  const startPath = authMode === 'guest' ? '/auth?mode=signup' : '/dashboard';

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
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 lg:pt-20">
        <div className="max-w-3xl space-y-6">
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
              <Link to={startPath}>
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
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
              <Button size="lg" asChild>
                <Link to={startPath}>
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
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

