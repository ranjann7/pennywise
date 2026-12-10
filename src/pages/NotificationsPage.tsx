import { useState } from 'react';
import {
  Bell,
  AlertTriangle,
  Info,
  CheckCheck,
  X,
  SlidersHorizontal,
  CheckCircle2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFinance } from '@/context/FinanceContext';

export function NotificationsPage() {
  const {
    alerts,
    profile,
    unreadAlertCount,
    markAlertRead,
    markAllAlertsRead,
    dismissAlert,
    updateProfile,
  } = useFinance();

  const [showConfig, setShowConfig] = useState(false);
  const [warnPct, setWarnPct] = useState(String(profile?.alert_budget_warning_pct ?? 80));
  const [largeTx, setLargeTx] = useState(String(profile?.alert_large_tx_threshold ?? 5000));
  const [spikePct, setSpikePct] = useState(String(profile?.alert_category_spike_pct ?? 30));
  const [savedMsg, setSavedMsg] = useState(false);

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      alert_budget_warning_pct: Math.min(100, Math.max(10, Number(warnPct) || 80)),
      alert_large_tx_threshold: Math.max(500, Number(largeTx) || 5000),
      alert_category_spike_pct: Math.min(200, Math.max(5, Number(spikePct) || 30)),
    });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            Smart Spending Alerts
            {unreadAlertCount > 0 && (
              <Badge variant="danger">{unreadAlertCount} unread</Badge>
            )}
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Proactive monitoring for budget thresholds, spending pace overruns, category
            spikes, and items requiring verification.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowConfig((v) => !v)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Configure Thresholds
          </Button>
          {unreadAlertCount > 0 && (
            <Button size="sm" variant="outline" onClick={markAllAlertsRead}>
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      {showConfig && (
        <Card>
          <CardHeader>
            <CardTitle>Alert Threshold Preferences</CardTitle>
            <CardDescription>
              Customize when Pennywise triggers budget and verification alerts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveThresholds} className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="warn-pct">Budget Warning (%)</Label>
                <Input
                  id="warn-pct"
                  type="number"
                  min={10}
                  max={100}
                  value={warnPct}
                  onChange={(e) => setWarnPct(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="large-tx">Large Transaction Threshold (₹)</Label>
                <Input
                  id="large-tx"
                  type="number"
                  min={500}
                  value={largeTx}
                  onChange={(e) => setLargeTx(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="spike-pct">Category Spike Alert (%)</Label>
                <Input
                  id="spike-pct"
                  type="number"
                  min={5}
                  max={200}
                  value={spikePct}
                  onChange={(e) => setSpikePct(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3 flex items-center justify-end gap-3">
                {savedMsg && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Thresholds updated
                  </span>
                )}
                <Button type="submit" size="sm">
                  Save Alert Settings
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {alerts.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center space-y-2">
            <Bell className="h-8 w-8 text-accent mx-auto opacity-80" />
            <p className="text-sm font-medium">All clear — no active alerts</p>
            <p className="text-xs text-text-muted">
              Your current spending is well within configured thresholds.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const isCritical = alert.severity === 'critical';
            const isWarning = alert.severity === 'warning';

            return (
              <Card
                key={alert.id}
                className={`transition-colors ${
                  !alert.is_read ? 'border-accent/35 bg-bg-card' : 'opacity-80'
                }`}
              >
                <CardContent className="p-4 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        isCritical
                          ? 'border-rose-500/30 bg-rose-500/15 text-rose-400'
                          : isWarning
                          ? 'border-amber-500/30 bg-amber-500/15 text-amber-400'
                          : 'border-sky-500/30 bg-sky-500/15 text-sky-400'
                      }`}
                    >
                      {isCritical || isWarning ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <Info className="h-4 w-4" />
                      )}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-text-primary">
                          {alert.title}
                        </h3>
                        {!alert.is_read && <Badge variant="default">New</Badge>}
                        <Badge
                          variant={
                            isCritical ? 'danger' : isWarning ? 'warning' : 'info'
                          }
                        >
                          {alert.alert_type.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-text-secondary">
                        {alert.message}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!alert.is_read && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => markAlertRead(alert)}
                        title="Mark as read"
                      >
                        Mark read
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => dismissAlert(alert)}
                      className="rounded-md p-1.5 text-text-muted hover:bg-bg-elevated hover:text-text-primary cursor-pointer"
                      aria-label="Dismiss alert"
                      title="Dismiss alert"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

