import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Upload,
  PiggyBank,
  LineChart,
  Sparkles,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  RotateCcw,
  FlaskConical,
} from 'lucide-react';
import { PennywiseLogo } from '@/components/brand/PennywiseLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useFinance } from '@/context/FinanceContext';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/import', label: 'Import Data', icon: Upload },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/insights', label: 'Insights', icon: LineChart },
  { to: '/ai', label: 'Penny AI', icon: Sparkles },
  { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

interface SidebarContentProps {
  onNavigate?: () => void;
  isDemoMode: boolean;
  unreadAlertCount: number;
  profileName: string;
  profileEmail: string;
  onResetDemo: () => void;
  onSignOut: () => void;
}

function SidebarContent({
  onNavigate,
  isDemoMode,
  unreadAlertCount,
  profileName,
  profileEmail,
  onResetDemo,
  onSignOut,
}: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-16 items-center justify-between px-4 border-b border-border-subtle">
          <NavLink to="/dashboard" onClick={onNavigate}>
            <PennywiseLogo size="md" />
          </NavLink>
          {onNavigate && (
            <button
              onClick={onNavigate}
              className="rounded-lg p-1.5 text-text-muted hover:bg-bg-elevated lg:hidden cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav className="mt-4 space-y-1 px-3" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-accent-muted text-accent border border-accent/20'
                      : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary border border-transparent'
                  )
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {'showBadge' in item && item.showBadge && unreadAlertCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500/20 px-1.5 text-[11px] font-semibold text-rose-400 tabular-nums">
                    {unreadAlertCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border-subtle p-3 space-y-2.5">
        {isDemoMode && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Simulated Demo Mode</span>
            </div>
            <p className="text-[11px] leading-relaxed text-text-secondary">
              Exploring sample Indian transactions. Changes persist locally.
            </p>
            <Button
              size="sm"
              variant="secondary"
              className="w-full h-7 text-[11px]"
              onClick={onResetDemo}
            >
              <RotateCcw className="h-3 w-3" />
              Reset Demo Data
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between rounded-lg bg-bg-elevated px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-text-primary">
              {profileName}
            </p>
            <p className="truncate text-[11px] text-text-muted">{profileEmail}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-text-muted hover:text-rose-400"
            onClick={onSignOut}
            title="Log out"
            aria-label="Log out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  const {
    profile,
    isDemoMode,
    unreadAlertCount,
    theme,
    toggleTheme,
    resetDemoData,
    signOut,
  } = useFinance();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const sidebarProps = {
    isDemoMode,
    unreadAlertCount,
    profileName: profile?.full_name || 'User',
    profileEmail: profile?.email || (isDemoMode ? 'Demo Account' : 'Signed in'),
    onResetDemo: resetDemoData,
    onSignOut: handleSignOut,
  };

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col border-r border-border-subtle bg-bg-secondary no-print">
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border-subtle bg-bg-secondary">
            <SidebarContent {...sidebarProps} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border-subtle bg-bg-primary/85 px-4 sm:px-6 backdrop-blur-md no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-text-secondary hover:bg-bg-elevated lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <PennywiseLogo size="sm" />
            </div>
            {isDemoMode && (
              <Badge variant="warning" className="hidden sm:inline-flex">
                <FlaskConical className="h-3 w-3" />
                Simulated Demo Data
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => navigate('/import')}
            >
              <Upload className="h-3.5 w-3.5" />
              Import
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/notifications')}
              className="relative"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadAlertCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500" />
              )}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        <footer className="border-t border-border-subtle px-4 py-3 text-center text-[11px] text-text-muted sm:px-6 no-print">
          Pennywise is a personal expense management & analytics tool — not a bank or official banking integration.
        </footer>
      </div>
    </div>
  );
}
