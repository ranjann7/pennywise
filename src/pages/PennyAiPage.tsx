import { useState } from 'react';
import { Sparkles, Send, ShieldCheck, Bot, User, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useFinance } from '@/context/FinanceContext';
import { askPennyAi } from '@/lib/pennyAi';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  highlights?: Array<{ label: string; value: string }>;
  usedServerAi?: boolean;
}

const SUGGESTED_QUESTIONS = [
  'Where did most of my money go this month?',
  'How much did I spend on food delivery?',
  'Compare my expenses with last month',
  'Which category should I reduce?',
  'How much can I realistically save?',
];

function renderFormattedText(text: string) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
        {parts.map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={idx} className="font-semibold text-text-primary">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={idx}>{part}</span>;
        })}
      </p>
    );
  });
}

export function PennyAiPage() {
  const { profile, transactions, categories } = useFinance();
  const [input, setInput] = useState('');
  const [useCloudAi, setUseCloudAi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hi! I am **Penny AI**, your personal financial analyst. Ask me anything about your spending patterns, monthly comparisons, recurring subscriptions, or savings opportunities.',
    },
  ]);

  if (!profile) return null;

  const handleAsk = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const reply = await askPennyAi({
        question: q,
        transactions,
        categories,
        profile,
        useOptionalCloudAi: useCloudAi,
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: reply.answer,
        highlights: reply.highlights,
        usedServerAi: reply.usedServerAi,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent" />
            Penny AI Assistant
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Grounded strictly in your verified transaction aggregates — zero fabricated
            numbers.
          </p>
        </div>

        <div className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-card px-3 py-2">
          <ShieldCheck className="h-4 w-4 text-accent shrink-0" />
          <div className="text-[11px]">
            <p className="font-medium text-text-primary">Optional Server AI Fallback</p>
            <p className="text-text-muted">Only sends anonymized totals</p>
          </div>
          <Switch
            checked={useCloudAi}
            onCheckedChange={setUseCloudAi}
            aria-label="Toggle optional server AI"
          />
        </div>
      </div>

      {/* Suggested Prompts */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => handleAsk(q)}
            className="rounded-full border border-border-subtle bg-bg-card px-3 py-1.5 text-xs text-text-secondary hover:border-accent/40 hover:text-accent transition-colors cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <Card className="flex flex-col min-h-[440px]">
        <CardContent className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[540px]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-muted text-accent border border-accent/25">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs space-y-2 ${
                  m.role === 'user'
                    ? 'bg-accent text-slate-950 font-medium'
                    : 'bg-bg-elevated border border-border-subtle text-text-secondary'
                }`}
              >
                <div className="space-y-1">{renderFormattedText(m.content)}</div>

                {m.highlights && m.highlights.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {m.highlights.map((h) => (
                      <div
                        key={h.label}
                        className="rounded-lg border border-border-subtle bg-bg-card px-2.5 py-1.5"
                      >
                        <p className="text-[10px] text-text-muted">{h.label}</p>
                        <p className="font-mono text-xs font-semibold text-text-primary tabular-nums">
                          {h.value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {m.role === 'assistant' && m.id !== 'welcome' && (
                  <div className="pt-1">
                    <Badge variant="secondary" className="text-[10px]">
                      {m.usedServerAi
                        ? 'Anonymized Cloud AI + Aggregates'
                        : 'Local Deterministic Engine'}
                    </Badge>
                  </div>
                )}
              </div>

              {m.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-bg-elevated border border-border-subtle text-text-secondary">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              <span>Analyzing your financial aggregates...</span>
            </div>
          )}
        </CardContent>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk(input);
          }}
          className="border-t border-border-subtle p-3 flex items-center gap-2"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Penny AI about your spending, budget, or savings..."
            disabled={loading}
          />
          <Button type="submit" disabled={!input.trim() || loading}>
            <Send className="h-4 w-4" />
            Ask
          </Button>
        </form>
      </Card>
    </div>
  );
}

