import React, { useEffect, useState, useMemo } from 'react';

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Settings as SettingsIcon, RefreshCw, Network, X, Home, Sparkles } from "lucide-react";
import NexusProviders from "@/NexusProviders";
import { TimeAgo } from '@/components/TimeAgo';
import './App.css'; // Keep for drag regions if any

import { GeminiStatusView } from "./components/providers/GeminiStatusView";
import { AntigravityStatusView } from "./components/providers/AntigravityStatusView";
import { SUPPORTED_PROVIDERS } from './lib/providers';
import type { Account } from './types/antigravity';

// TYPES REMOVED - NOW IN src/types/antigravity.ts
// HELPERS REMOVED - NOW IN src/components/providers/AntigravityStatusView.tsx
// SORTABLE ITEM COMPONENT REMOVED - NOW IN src/components/providers/AntigravityStatusView.tsx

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
  const [showNexus, setShowNexus] = useState(false);
  const [activeView, setActiveView] = useState<string>('home');
  const [enabledProviders, setEnabledProviders] = useState<string[]>(['antigravity']);

  const [geminiStatus, setGeminiStatus] = useState<any>(null);
  const [loadingGemini, setLoadingGemini] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleRefreshGlobal = async () => {
    if (!ipcRenderer) return;
    setGlobalLoading(true);
    // Fetch both in parallel
    try {
      const [antigravityAccounts, geminiData] = await Promise.all([
        ipcRenderer.invoke('refresh-all'), // Refreshes Antigravity
        ipcRenderer.invoke('get-gemini-status') // Refreshes Gemini (fetches fresh)
      ]);
      setAccounts(antigravityAccounts);
      setGeminiStatus(geminiData);
    } catch (e) {
      console.error("Global refresh failed", e);
    } finally {
      setGlobalLoading(false);
    }
  };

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
    });

    // Load initial accounts (Cached/DB)
    ipcRenderer.invoke('get-accounts').then((data: Account[]) => setAccounts(data));
    ipcRenderer.invoke('get-gemini-status-cached').then((data: any) => setGeminiStatus(data));

    // Listeners
    ipcRenderer.on('accounts-updated', (data: any) => setAccounts(data)); // Antigravity updates

    ipcRenderer.on('settings-updated', (newSettings: any) => {
      setZenithEnabled(newSettings.zenithEnabled ?? true);
      setHideAccountEmails(newSettings.hideAccountEmails ?? false);
      const enabled = SUPPORTED_PROVIDERS.filter((p: any) => {
        if (p.id === 'antigravity') return newSettings.zenithEnabled ?? true;
        return newSettings[p.enabledKey] ?? true;
      }).map((p: any) => p.id);
      setEnabledProviders(enabled);
    });

    // Run a fresh global refresh on mount (user request: "al abrir la app")
    handleRefreshGlobal();

    return () => {
      ipcRenderer.removeAllListeners('settings-updated');
      mql.removeEventListener('change', refreshTheme);
      ipcRenderer.removeAllListeners('accounts-updated');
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

  // Specific Gemini refresh handler for the view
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

  const handleGeminiReorder = (newStatus: any) => {
    setGeminiStatus(newStatus);
  };

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setAccounts((items) => {
        const oldIndex = items.findIndex(i => i.id === active.id);
        const newIndex = items.findIndex(i => i.id === over.id);
        const newList = arrayMove(items, oldIndex, newIndex);
        ipcRenderer?.send('update-accounts-reorder', newList);
        return newList;
      });
    }
  }

  const handleOpenSettings = () => {
    ipcRenderer?.send('open-settings');
  };

  const handleOpenProviders = () => {
    setShowNexus(true);
  };

  return (
    <div className="h-screen w-full flex box-border overflow-hidden rounded-2xl app-shell">
      {/* SIDEBAR RAIL */}
      <div className="w-[50px] bg-muted/20 dark:bg-black/30 border-r border-white/10 dark:border-white/10 flex flex-col items-center py-3 gap-3 shrink-0 drag-region z-20">
        {/* App Logo / Home */}
        <div className="mb-2 opacity-80 hover:opacity-100 transition-opacity cursor-pointer no-drag-region" onClick={() => setActiveView('home')}>
          <img src="/Zenith.svg" alt="Zenith" className="h-6 w-6 dark:invert dark:brightness-200" />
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
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl opacity-60 hover:opacity-100" onClick={handleRefreshGlobal} disabled={globalLoading} title="Refresh All">
            <RefreshCw className={`h-4 w-4 ${globalLoading ? 'animate-spin' : ''}`} />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl opacity-60 hover:opacity-100" onClick={handleOpenProviders} title="Zenith Nexus">
            <Network className="h-4 w-4" />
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
                activeView === 'gemini' ? 'Gemini CLI' : 'Dashboard'}
          </h1>
        </header>

        <ScrollArea className="flex-1 w-full">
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
                    {/* <Button size="sm" variant="secondary" className="rounded-full text-[11px]" onClick={handleAddAccount}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add Account
                    </Button> */}
                    <Button size="sm" variant="secondary" className="rounded-full text-[11px]" onClick={handleRefreshGlobal}>
                      <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh All
                    </Button>
                    <Button size="sm" variant="secondary" className="rounded-full text-[11px]" onClick={handleOpenProviders}>
                      <Network className="h-3.5 w-3.5 mr-1" /> Open Nexus
                    </Button>
                    <Button size="sm" variant="secondary" className="rounded-full text-[11px]" onClick={handleOpenSettings}>
                      <SettingsIcon className="h-3.5 w-3.5 mr-1" /> Settings
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="mac-card rounded-2xl p-4">
                    <div className="text-[10px] text-muted-foreground">Accounts</div>
                    <div className="text-[16px] font-semibold mt-1">{accounts.length + (geminiStatus?.accounts?.length || 0)}</div>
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
              <div className="flex flex-col gap-3">
                {zenithEnabled ? (
                  <>
                    {/* We removed the redundant sub-header 'Antigravity' since it's in main header now, or we can keep for list title */}
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleDragEnd}
                    >
                      <SortableContext
                        items={accounts.map(a => a.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="pr-3"> {/* Margen derecho para evitar que las cards se peguen al borde */}
                        {accounts.map(account => (
                          <AntigravityStatusView
                            key={account.id}
                            account={account}
                            isExpanded={expandedId === account.id}
                            loading={loadingId === account.id || globalLoading}
                            hideAccountEmails={hideAccountEmails}
                            onToggle={toggleExpand}
                            onRefresh={handleRefresh}
                          />
                        ))}
                        </div> {/* Fin del contenedor con margen derecho */}
                      </SortableContext>
                    </DndContext>

                    {accounts.length === 0 && (
                      <div className="text-center text-muted-foreground text-[12px] mt-10 opacity-60">
                        No accounts connected.
                      </div>
                    )}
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
                <GeminiStatusView
                  isActive={true}
                  geminiStatus={geminiStatus}
                  loading={loadingGemini || globalLoading}
                  onRefresh={handleGeminiRefresh}
                  onReorder={handleGeminiReorder}
                />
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
