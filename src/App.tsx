import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { FinanceProvider, useFinance } from '@/context/FinanceContext';
import { AuthPage } from '@/pages/AuthPage';
import { BudgetsPage } from '@/pages/BudgetsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ImportPage } from '@/pages/ImportPage';
import { InsightsPage } from '@/pages/InsightsPage';
import { LandingPage } from '@/pages/LandingPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { PennyAiPage } from '@/pages/PennyAiPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { TransactionsPage } from '@/pages/TransactionsPage';

function ProtectedApp({ children }: { children: React.ReactNode }) {
  const { authMode, loading, profile } = useFinance();

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center text-sm text-text-muted">
        Loading Pennywise workspace...
      </div>
    );
  }

  if (authMode === 'guest' || !profile) {
    return <Navigate to="/auth" replace />;
  }

  if (!profile.onboarding_completed) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

function OnboardingGuard({ children }: { children: React.ReactNode }) {
  const { authMode, loading, profile } = useFinance();

  if (loading) return null;
  if (authMode === 'guest' || !profile) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <FinanceProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/onboarding"
            element={
              <OnboardingGuard>
                <OnboardingPage />
              </OnboardingGuard>
            }
          />

          <Route
            element={
              <ProtectedApp>
                <AppShell />
              </ProtectedApp>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/import" element={<ImportPage />} />
            <Route path="/budgets" element={<BudgetsPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/ai" element={<PennyAiPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </FinanceProvider>
  );
}

export default App;
