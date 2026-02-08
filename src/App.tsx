import React, { useEffect, useState, useMemo } from 'react';


import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Settings as SettingsIcon, RefreshCw, Home, Sparkles, Network, X } from "lucide-react";
import { TimeAgo } from '@/components/TimeAgo';
import './App.css'; // Keep for drag regions if any

import { GeminiStatusView } from "./components/providers/GeminiStatusView";
import { ZaiStatusView } from "./components/providers/ZaiStatusView";
import { AntigravityStatusView } from "./components/providers/AntigravityStatusView";
import { ProviderSummaryCard } from "./components/providers/ProviderSummaryCard";
import { SUPPORTED_PROVIDERS } from './lib/providers';
import type { Account } from './types/antigravity';
import NexusProviders from './NexusProviders';

// TYPES REMOVED - NOW IN src/types/antigravity.ts
// HELPERS REMOVED - NOW IN src/components/providers/AntigravityStatusView.tsx
// SORTABLE ITEM COMPONENT REMOVED - NOW IN src/components/providers/AntigravityStatusView.tsx

const formatTimeRemaining = (dateStr?: string) => {
  if (!dateStr) return null;
  const targetDate = new Date(dateStr);
  if (isNaN(targetDate.getTime())) return null;
  const now = new Date();
  const seconds = Math.max(0, (targetDate.getTime() - now.getTime()) / 1000);
  if (seconds < 1) return 'Resets now';
  const totalMinutes = Math.max(1, Math.ceil(seconds / 60));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes / 60) % 24);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `Resets in ${days}d ${hours}h` : `Resets in ${days}d`;
  if (hours > 0) return minutes > 0 ? `Resets in ${hours}h ${minutes}m` : `Resets in ${hours}h`;
  return `Resets in ${totalMinutes}m`;
};

// MAIN APP COMPONENT
function App() {
  const ipcRenderer = useMemo(() => (window as any).electron?.ipcRenderer, []);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [zenithEnabled, setZenithEnabled] = useState(true);
  const [hideAccountEmails, setHideAccountEmails] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [activeView, setActiveView] = useState<string>('home');
  const [showNexus, setShowNexus] = useState(false);
  const [enabledProviders, setEnabledProviders] = useState<string[]>(['antigravity']);

  const antigravitySummary = useMemo(() => {
    if (!accounts.length) {
      return { accounts: 0, usage: null as number | null, nextReset: '—' };
    }
    // Compute per-account lowest percentage and earliest reset
    let sumPercent = 0;
    let count = 0;
    let earliestReset: Date | null = null;
    for (const acc of accounts) {
      const quotas = acc.quota ? Object.values(acc.quota) : [];
      for (const q of quotas) {
        sumPercent += q.percentage;
        count += 1;
        const reset = q.resetTime
          ? new Date(/^\d+(\.\d+)?$/.test(String(q.resetTime)) ? parseFloat(String(q.resetTime)) * 1000 : String(q.resetTime))
          : null;
        if (reset && !isNaN(reset.getTime())) {
          if (!earliestReset || reset < earliestReset) earliestReset = reset;
        }
      }
    }
    const avgPercent = count ? sumPercent / count : null;
    const usage = avgPercent === null ? null : Math.max(0, Math.round(100 - avgPercent));
    const nextReset = earliestReset ? formatTimeRemaining(earliestReset.toISOString()) || '—' : '—';
    return { accounts: accounts.length, usage, nextReset };
  }, [accounts]);
  const [geminiStatus, setGeminiStatus] = useState<any>(null);
  const geminiSummary = useMemo(() => {
    if (!geminiStatus?.accounts?.length) {
      return { accounts: 0, usage: null as number | null, nextReset: '—' };
    }
    let sumPercent = 0;
    let count = 0;

    for (const acc of geminiStatus.accounts) {
      const quotas = acc.modelQuotas || [];
      for (const q of quotas) {
        // quota.percentLeft is "remaining". Calculate used.
        // Or if we want to show "Avg. Remaining" like Zai?
        // Let's assume user wants "Avg. Remaining" as quota is usually a limit.
        // Actually, let's mirror Zai: "Avg. Remaining" means avg(percentLeft).
        // Antigravity "Total Usage" means 100 - avg(remaining).
        // Gemini `percentLeft` is explicit.

        // Let's go with "Avg. Remaining" for consistency with Zai/general expectations
        // or "Total Usage" if that's what user prefers?
        // User asked "como pasa con antigravity" (Total Usage) or just "card summary"?
        // Antigravity Summary has "Total Usage".
        // Zai Summary has "Avg. Remaining".
        // Let's use "Avg. Remaining" as a safe bet for quotas, similar to Zai logic which I see below.

        sumPercent += q.percentLeft;
        count += 1;
      }
    }
    const avgPercent = count ? sumPercent / count : null;
    const usage = avgPercent === null ? null : Math.round(avgPercent);
    // Reset time is tricky for Gemini as it's per model, often "Daily".
    // We can just say "Daily" or take the first one?
    // Let's check resetDescription. Usually "Resets daily".
    // For now, let's put "Daily" as placeholder or find a common one.
    // Simplifying to "Daily" for now as most Gemini quotas are daily.
    const nextReset = 'Daily';
    return { accounts: geminiStatus.accounts.length, usage, nextReset };
  }, [geminiStatus]);
  const [loadingGemini, setLoadingGemini] = useState(false);
  const [zaiStatus, setZaiStatus] = useState<any>(null);
  const zaiSummary = useMemo(() => {
    if (!zaiStatus?.accounts?.length) {
      return { accounts: 0, usage: null as number | null, nextReset: '—' };
    }
    let sumPercent = 0;
    let count = 0;
    let earliestReset: Date | null = null;

    for (const acc of zaiStatus.accounts) {
      const quota = acc.quota;
      if (quota?.tokenLimit) {
        // Logic from CodexBar/ZaiStatusView: 'usage' in Zai API seems to be the Total Limit
        const limit = Math.max(0, quota.tokenLimit.usage || 0);
        const remaining = quota.tokenLimit.remaining || 0;
        const currentValue = quota.tokenLimit.currentValue || 0;

        let percentage = 0;
        if (limit > 0) {
          const usedFromRemaining = limit - remaining;
          const used = Math.max(0, Math.min(limit, Math.max(usedFromRemaining, currentValue)));
          percentage = (used / limit) * 100;
        }

        // Invert for "Remaining" percentage
        const remainingPercentage = Math.max(0, 100 - percentage);

        sumPercent += remainingPercentage;
        count += 1;

        const reset = quota.tokenLimit.nextResetTime ? new Date(quota.tokenLimit.nextResetTime) : null;
        if (reset && !isNaN(reset.getTime())) {
          if (!earliestReset || reset < earliestReset) earliestReset = reset;
        }
      }
    }
    const avgPercent = count ? sumPercent / count : null;
    const usage = avgPercent === null ? null : Math.round(avgPercent);
    const nextReset = earliestReset ? formatTimeRemaining(earliestReset.toISOString()) || '—' : '—';
    return { accounts: zaiStatus.accounts.length, usage, nextReset };
  }, [zaiStatus]);

  const [loadingZai, setLoadingZai] = useState(false);




  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!ipcRenderer) return;

    // Theme logic...
    const applyTheme = (theme?: string) => {
      const root = document.documentElement;
      const body = document.body;
      root.classList.remove('light', 'dark');
      body.classList.remove('light', 'dark');

      const resolved = theme || 'system';
      if (resolved === 'system') {
        const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        root.classList.add(systemTheme);
        body.classList.add(systemTheme);
        root.style.colorScheme = systemTheme;
      } else {
        root.classList.add(resolved);
        body.classList.add(resolved);
        root.style.colorScheme = resolved;
      }
    };

    const refreshTheme = () => {
      ipcRenderer.invoke('get-settings').then((s: any) => applyTheme(s?.theme));
    };

    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    refreshTheme();
    ipcRenderer.on('settings-updated', () => refreshTheme());
    mql.addEventListener('change', refreshTheme);

    // Initial Data Load
    ipcRenderer.invoke('get-settings').then((settings: any) => {
      setZenithEnabled(settings?.zenithEnabled ?? true);
      setHideAccountEmails(settings?.hideAccountEmails ?? false);
      const enabled = SUPPORTED_PROVIDERS.filter((p: any) => {
        if (p.id === 'antigravity') return settings?.zenithEnabled ?? true;
        return settings?.[p.enabledKey] ?? true;
      }).map((p: any) => p.id);
      setEnabledProviders(enabled);
      // Trigger initial refresh with known enabled providers
      const refreshPromises = [ipcRenderer.invoke('refresh-all')];
      if (enabled.includes('gemini')) {
        // We can't use handleGeminiRefresh here as it might rely on closure state, 
        // but it's safe to call the IPC directly or the handler if it doesn't use stale state.
        // handleGeminiRefresh uses setLoadingGemini which is fine.
        // Let's call the IPC directly to be safe and avoid closure staleness issues on 'enabledProviders' if we used the wrapper.
        // Actually, let's just use the handlers, they update state.
        // But wait, handleGeminiRefresh doesn't take args for 'all'.
        refreshPromises.push(ipcRenderer.invoke('get-gemini-status').then((s: any) => setGeminiStatus(s)));
      }
      if (enabled.includes('zai')) {
        refreshPromises.push(ipcRenderer.invoke('refresh-all-zai').then((s: any) => setZaiStatus(s)));
      }
    });

    // Load initial accounts (Cached/DB) - Antigravity
    ipcRenderer.invoke('get-accounts').then((data: Account[]) => setAccounts(data));
    // Gemini cached is already called below/parallel usually, but here is fine.
    ipcRenderer.invoke('get-gemini-status-cached').then((data: any) => setGeminiStatus(data));

    // Listeners
    ipcRenderer.on('accounts-updated', (data: any) => setAccounts(data)); // Antigravity updates
    ipcRenderer.on('zai-status-updated', (data: any) => {
      console.log('[App] Zai status broadcast received:', data);
      setZaiStatus(data);
    });
    ipcRenderer.on('gemini-status-updated', (data: any) => {
      console.log('[App] Gemini status broadcast received:', data);
      setGeminiStatus(data);
    });

    ipcRenderer.on('settings-updated', (newSettings: any) => {
      setZenithEnabled(newSettings.zenithEnabled ?? true);
      setHideAccountEmails(newSettings.hideAccountEmails ?? false);
      const enabled = SUPPORTED_PROVIDERS.filter((p: any) => {
        if (p.id === 'antigravity') return newSettings.zenithEnabled ?? true;
        return newSettings[p.enabledKey] ?? true;
      }).map((p: any) => p.id);
      setEnabledProviders(enabled);
    });

    // Fetch Initial Zai Status
    ipcRenderer?.invoke('get-zai-status')?.then((status: any) => {
      setZaiStatus(status);
    });



    return () => {
      ipcRenderer.removeAllListeners('settings-updated');
      mql.removeEventListener('change', refreshTheme);
      ipcRenderer.removeAllListeners('accounts-updated');
      ipcRenderer.removeAllListeners('zai-status-updated');
      ipcRenderer.removeAllListeners('gemini-status-updated');
    };
  }, [ipcRenderer]);


  const toggleExpand = (id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  }

  const handleRefresh = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!ipcRenderer) return;
    setLoadingId(id);
    try {
      const data = await ipcRenderer.invoke('refresh-account', id);
      setAccounts(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingId(null);
    }
  };

  const handleRefreshZai = async (id?: string) => {
    if (!ipcRenderer) return;
    setLoadingZai(true);
    try {
      const status = id
        ? await ipcRenderer.invoke('refresh-zai-account', id)
        : await ipcRenderer.invoke('refresh-all-zai');
      setZaiStatus(status);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingZai(false);
    }
  };

  const handleGeminiRefresh = async (email?: string) => {
    if (!ipcRenderer) return;
    setLoadingGemini(true);
    try {
      if (email) {
        const status = await ipcRenderer.invoke('refresh-gemini-account', email);
        setGeminiStatus(status);
      } else {
        const status = await ipcRenderer.invoke('get-gemini-status');
        setGeminiStatus(status);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingGemini(false);
    }
  };

  const handleRefreshGlobal = async () => {
    if (!ipcRenderer) return;
    setGlobalLoading(true);
    const refreshes = [];

    // Antigravity refresh (implicitly refreshes all via server, but we trigger sync)
    refreshes.push(ipcRenderer.invoke('refresh-all'));

    if (enabledProviders.includes('gemini')) {
      refreshes.push(handleGeminiRefresh());
    }
    if (enabledProviders.includes('zai')) {
      refreshes.push(handleRefreshZai());
    }

    try {
      await Promise.all(refreshes);
    } catch (e) {
      console.error("Global refresh failed:", e);
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleGeminiReorder = (newStatus: any) => {
    setGeminiStatus(newStatus);
  };

  function handleReorder(newAccounts: Account[]) {
    setAccounts(newAccounts);
    ipcRenderer?.send('update-accounts-reorder', newAccounts);
  }

  const handleOpenSettings = () => {
    ipcRenderer?.send('open-settings');
  };

  const handleOpenNexus = () => {
    setShowNexus(true);
  };


  return (
    <div className="h-screen w-full flex box-border overflow-hidden rounded-2xl app-shell">
      {/* SIDEBAR RAIL */}
      <div className="w-[50px] bg-muted/20 dark:bg-black/30 border-r border-white/10 dark:border-white/10 flex flex-col items-center py-3 gap-3 shrink-0 drag-region z-20">
        {/* App Logo / Home */}
        <div className="mb-2 opacity-80 hover:opacity-100 transition-opacity cursor-pointer no-drag-region" onClick={() => setActiveView('home')}>
          <img src="./Zenith.svg" alt="Zenith" className="h-6 w-6 dark:invert dark:brightness-200" />
        </div>

        <div className="flex flex-col gap-2 w-full items-center no-drag-region">
          {SUPPORTED_PROVIDERS.filter((p: any) => enabledProviders.includes(p.id)).map((provider: any) => {
            const isActive = activeView === provider.id;
            const Icon = provider.icon;
            return (
              <button
                key={provider.id}
                onClick={() => setActiveView(provider.id)}
                className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-200 group relative ${isActive ? 'bg-primary/20 text-primary' : 'hover:bg-white/10 text-muted-foreground'}`}
                title={provider.name}
              >
                {provider.iconFile ? (
                  <img src={provider.iconFile} alt={provider.name} className={`w-4 h-4 object-contain transition-all ${isActive ? 'brightness-100 saturate-100' : 'brightness-50 saturate-0 hover:brightness-100 hover:saturate-100'} dark:invert`} />
                ) : (
                  <Icon className="w-4 h-4" />
                )}
              </button>
            )
          })}
        </div>

        <div className="flex-1" />

        {/* Bottom Actions */}
        <div className="flex flex-col gap-2 no-drag-region pb-1">
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl opacity-60 hover:opacity-100" onClick={handleOpenNexus} title="Open Nexus Gateway">
            <Network className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl opacity-60 hover:opacity-100" onClick={handleRefreshGlobal} disabled={globalLoading} title="Refresh All">
            <RefreshCw className={`h-4 w-4 ${globalLoading ? 'animate-spin' : ''}`} />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl opacity-60 hover:opacity-100" onClick={handleOpenSettings} title="Settings">
            <SettingsIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* SUB-HEADER & CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-background/50">
        {/* Header is now just title for the active view, or we can keep it minimal */}
        <header className="flex justify-between items-center px-5 pt-4 pb-2 shrink-0 drag-region">
          <h1 className="text-sm font-semibold tracking-tight opacity-90">
            {activeView === 'home' ? 'Home' :
              activeView === 'antigravity' ? 'Antigravity' :
                activeView === 'gemini' ? 'Gemini CLI' :
                  activeView === 'zai' ? 'z.ai' : 'Dashboard'}
          </h1>
        </header>

        <ScrollArea className="flex-1 w-full hide-scrollbar">
          <div className="pl-5 pr-6 pt-0 pb-20">
            {/* VIEW: HOME */}
            {activeView === 'home' && (
              <div className="grid gap-4">
                <div className="mac-card rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-[12px] font-semibold">
                    <Home className="h-4 w-4 text-indigo-400" />
                    Quick Actions
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" className="rounded-full text-[11px]" onClick={handleRefreshGlobal}>
                      <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh All
                    </Button>
                    <Button size="sm" variant="secondary" className="rounded-full text-[11px]" onClick={handleOpenSettings}>
                      <SettingsIcon className="h-3.5 w-3.5 mr-1" /> Settings
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="mac-card rounded-2xl p-4">
                    <div className="text-[10px] text-muted-foreground">Accounts</div>
                    <div className="text-[16px] font-semibold mt-1">
                      {accounts.length + (geminiStatus?.accounts?.length || 0) + (zaiStatus?.accounts?.length || 0)}
                    </div>
                  </div>
                  <div className="mac-card rounded-2xl p-4">
                    <div className="text-[10px] text-muted-foreground">Provider</div>
                    <div className="text-[12px] font-semibold mt-1">{zenithEnabled ? 'Active' : 'Disabled'}</div>
                  </div>
                  <div className="mac-card rounded-2xl p-4">
                    <div className="text-[10px] text-muted-foreground">Last Sync</div>
                    <div className="text-[12px] font-semibold mt-1">{accounts[0]?.updatedAt ? <TimeAgo date={accounts[0].updatedAt} /> : '—'}</div>
                  </div>
                </div>

                <div className="mac-card rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-[12px] font-semibold">
                    <Sparkles className="h-4 w-4 text-indigo-400" />
                    Coming Soon
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-2">
                    Smart alerts, provider health insights, and a faster quota overview.
                  </p>
                </div>
              </div>
            )}

            {/* VIEW: ANTIGRAVITY */}
            {activeView === 'antigravity' && (
              <div className="flex flex-col gap-3 pt-2">
                {zenithEnabled ? (
                  <>
                    <ProviderSummaryCard
                      totalAccounts={antigravitySummary.accounts}
                      usagePercentage={antigravitySummary.usage}
                      nextReset={antigravitySummary.nextReset}
                      usageLabel="Total Usage"
                    />

                    <AntigravityStatusView
                      accounts={accounts}
                      expandedId={expandedId}
                      loadingId={loadingId}
                      globalLoading={globalLoading}
                      hideAccountEmails={hideAccountEmails}
                      onToggle={toggleExpand}
                      onRefresh={handleRefresh}
                      onReorder={handleReorder}
                    />


                  </>
                ) : (
                  <div className="text-center text-muted-foreground text-[12px] mt-10 opacity-60">
                    Antigravity provider is disabled in settings.
                  </div>
                )}
              </div>
            )}

            {/* VIEW: GEMINI */}
            {activeView === 'gemini' && (
              <div className="flex flex-col gap-3 pt-2">
                <ProviderSummaryCard
                  totalAccounts={geminiSummary.accounts}
                  usagePercentage={geminiSummary.usage}
                  nextReset={geminiSummary.nextReset}
                  usageLabel="Avg. Remaining"
                />

                <GeminiStatusView
                  isActive={true}
                  geminiStatus={geminiStatus}
                  loading={loadingGemini || globalLoading}
                  onRefresh={handleGeminiRefresh}
                  onReorder={handleGeminiReorder}
                />
              </div>
            )}

            {/* VIEW: ZAI */}
            {activeView === 'zai' && (
              <div className="flex flex-col gap-3 pt-2">
                <ProviderSummaryCard
                  totalAccounts={zaiSummary.accounts}
                  usagePercentage={zaiSummary.usage}
                  nextReset={zaiSummary.nextReset}
                  usageLabel="Avg. Remaining"
                />

                <ZaiStatusView
                  zaiStatus={zaiStatus}
                  expandedIds={expandedId ? [expandedId] : []}
                  onToggle={toggleExpand}
                  onRefresh={(_e, id) => {
                    handleRefreshZai(id);
                  }}
                  loading={loadingZai || globalLoading}
                />

                {(!zaiStatus?.accounts || zaiStatus.accounts.length === 0) && (
                  <div className="text-center text-muted-foreground text-[12px] mt-10 opacity-60">
                    No Zai accounts connected.
                  </div>
                )}
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      <div className="hidden">{tick}</div>

      {showNexus && (
        <div className="absolute inset-0 bg-background/95 backdrop-blur-xl z-50 flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="app-header flex items-center justify-between px-4 pt-4 pb-3 shrink-0 drag-region">
            <div className="flex items-center gap-2">
              <Network className="h-5 w-5 text-indigo-400" />
              <h2 className="text-sm font-bold tracking-tight opacity-80">ZenithNexus</h2>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setShowNexus(false)} className="no-drag-region hover:bg-red-500/10 hover:text-red-500 rounded-full h-7 w-7 transition-colors">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <ScrollArea className="flex-1 w-full">
            <div className="px-5 pt-4 pb-6 w-full max-w-[720px] mx-auto">
              <NexusProviders />
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}

export default App;
