const { ipcRenderer } = (window as any).electron;
import { useEffect, useState } from 'react';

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
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Settings as SettingsIcon, RefreshCw, ChevronDown, Network, X } from "lucide-react";
import NexusProviders from "@/NexusProviders";
import { TimeAgo } from '@/components/TimeAgo';
import './App.css'; // Keep for drag regions if any

interface QuotaModel {
  percentage: number;
  resetTime: string;
  displayName: string;
}

interface Account {
  id: string;
  email: string;
  name: string;
  picture: string;
  plan?: string;
  quota?: Record<string, QuotaModel>;
  updatedAt?: string;
}

// FORMAT HELPER
// Helper to clean model names and capitalize
const cleanModelName = (name: string) => {
  // Extract the last part if it has slashes (e.g., /models/...)
  const baseName = name.split('/').pop() || name;

  return baseName
    .replace(/-/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

// Replicating CodexBar's UsageFormatter logic
const formatTimeRemaining = (dateStr?: string) => {
  if (!dateStr) return null;

  let targetDate: Date;

  // Handle Unix timestamp (seconds) as string
  if (/^\d+(\.\d+)?$/.test(dateStr)) {
    targetDate = new Date(parseFloat(dateStr) * 1000);
  } else {
    // Handle ISO string
    targetDate = new Date(dateStr);
  }

  if (isNaN(targetDate.getTime())) return null;

  const now = new Date();
  const seconds = Math.max(0, (targetDate.getTime() - now.getTime()) / 1000);

  if (seconds < 1) return 'Resets now';

  const totalMinutes = Math.max(1, Math.ceil(seconds / 60));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes / 60) % 24);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    if (hours > 0) return `Resets in ${days}d ${hours}h`;
    return `Resets in ${days}d`;
  }
  if (hours > 0) {
    if (minutes > 0) return `Resets in ${hours}h ${minutes}m`;
    return `Resets in ${hours}h`;
  }
  return `Resets in ${totalMinutes}m`;
};

// MASK EMAIL HELPER
const maskEmail = (email: string) => {
  const [user, domain] = email.split('@');
  if (!domain) return email;
  if (user.length <= 2) return `••@${domain}`;
  return `${user.slice(0, 2)}••••@${domain}`;
};

// SORTABLE ITEM COMPONENT
interface SortableAccountProps {
  account: Account;
  isExpanded: boolean;
  loading: boolean;
  hideAccountEmails: boolean;
  onToggle: (id: string) => void;
  onRefresh: (e: React.MouseEvent, id: string) => void;
}

function SortableAccount({ account, isExpanded, loading, hideAccountEmails, onToggle, onRefresh }: SortableAccountProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: account.id });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition: isDragging ? 'none' : transition,
    opacity: isDragging ? 0.8 : 1,
    zIndex: isDragging ? 100 : 1,
    position: 'relative' as const,
  };

  return (
    <div ref={setNodeRef} style={style} className="mb-2 last:mb-0 w-full max-w-[560px] mx-auto">
      <Card className={`w-full overflow-hidden transition-all shadow-sm ${isDragging ? 'z-50 bg-background/80 backdrop-blur-md shadow-xl ring-1 ring-primary/20 scale-[1.02]' : 'hover:shadow-md'}`}>
        <div className="flex items-center p-3">
          {/* Drag Handle & Info */}
          <div
            className="flex flex-1 items-center gap-3 overflow-hidden outline-none cursor-grab active:cursor-grabbing"
            onClick={() => onToggle(account.id)}
            {...attributes}
            {...listeners}
          >
            <div onClick={(e) => e.stopPropagation()}>
              <Avatar className="h-9 w-9 border border-white/10 ring-1 ring-black/5 bg-accent/20 transition-all">
                <AvatarImage src={account.picture} alt={account.name} className="object-cover" />
                <AvatarFallback className="text-xs font-medium text-muted-foreground">
                  {account.name.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-[13px] font-semibold truncate tracking-tight">{account.name}</p>
                {account.plan && (
                  <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 uppercase opacity-70">
                    {account.plan}
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground truncate opacity-80">
                {hideAccountEmails ? maskEmail(account.email) : account.email}
              </p>
              <TimeAgo
                date={account.updatedAt}
                className="text-[9px] text-muted-foreground/50 mt-0.5"
                prefix="Last refresh:"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 ml-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={(e) => onRefresh(e, account.id)}
              disabled={loading}
              title="Refresh Quota"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => onToggle(account.id)}
            >
              <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
            </Button>
          </div>
        </div>

        {isExpanded && (
          <div>
            <Separator />
            <div className="p-3 bg-muted/30">
              {account.quota ? (
                <div className="flex flex-col gap-3">
                  {Object.entries(account.quota)
                    .sort(([keyA], [keyB]) => {
                      const order = [
                        'gemini-3-pro-high',
                        'gemini-3-pro-low',
                        'gemini-3-flash',
                        'gemini-3-pro-image',
                        'claude-sonnet-4-5',
                        'claude-sonnet-4-5-thinking',
                        'claude-opus-4-5-thinking',
                        'gpt-oss-120b-medium'
                      ];
                      const indexA = order.indexOf(keyA);
                      const indexB = order.indexOf(keyB);

                      // If both are in the list, sort by index
                      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
                      // If only A is in list, A comes first
                      if (indexA !== -1) return -1;
                      // If only B is in list, B comes first
                      if (indexB !== -1) return 1;

                      // Fallback: Group by provider (Gemini -> Claude -> GPT -> Others)
                      if (keyA.startsWith('gemini') && !keyB.startsWith('gemini')) return -1;
                      if (!keyA.startsWith('gemini') && keyB.startsWith('gemini')) return 1;
                      if (keyA.startsWith('claude') && !keyB.startsWith('claude')) return -1;
                      if (!keyA.startsWith('claude') && keyB.startsWith('claude')) return 1;

                      return keyA.localeCompare(keyB);
                    })
                    .map(([model, info], idx, arr) => {
                      const timeStr = formatTimeRemaining(info.resetTime);
                      const isLast = idx === arr.length - 1;
                      const colorClass = info.percentage > 80 ? 'bg-green-500' : info.percentage > 40 ? 'bg-yellow-500' : 'bg-red-500';
                      // Progress component uses 'bg-primary' by default. We can override indicator color or use custom class.
                      // Shadcn Progress uses an indicator div with class `bg-primary`. customizing it needs `&>div` or similar, or just inline style.
                      return (
                        <div key={model} className="flex flex-col gap-1.5">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-medium opacity-90 truncate max-w-[200px]" title={model}>
                              {(info as any).displayName || cleanModelName(model)}
                            </span>
                            <div className="flex gap-2 items-center text-muted-foreground">
                              {timeStr && <span className="opacity-80">{timeStr}</span>}
                              <span className="font-mono font-medium text-foreground">{info.percentage}%</span>
                            </div>
                          </div>
                          <Progress value={info.percentage} className="h-1.5" indicatorColor={colorClass} />
                          {!isLast && <Separator className="mt-2 opacity-10" />}
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="text-center py-4 text-xs text-muted-foreground">No usage data available</div>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

// MAIN APP COMPONENT
function App() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [zenithEnabled, setZenithEnabled] = useState(true);
  const [hideAccountEmails, setHideAccountEmails] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [showNexus, setShowNexus] = useState(false);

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

  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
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

    refreshTheme();
    ipcRenderer.on('settings-updated', () => refreshTheme());
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refreshTheme);

    return () => {
      ipcRenderer.removeAllListeners('settings-updated');
      window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', refreshTheme);
    };
  }, []);

  useEffect(() => {
    // Load settings
    ipcRenderer.invoke('get-settings').then((settings: any) => {
      setZenithEnabled(settings?.zenithEnabled ?? true);
      setHideAccountEmails(settings?.hideAccountEmails ?? false);
    });

    // Load accounts
    ipcRenderer.invoke('get-accounts').then((data: Account[]) => {
      setAccounts(data);
      // No auto-expand
    });

    ipcRenderer.on('accounts-updated', (data: any) => {
      console.log('DEBUG: Received accounts-updated:', data);
      setAccounts(data);
      // No auto-expand
    });

    ipcRenderer.on('settings-updated', (newSettings: any) => {
      setZenithEnabled(newSettings.zenithEnabled ?? true);
      setHideAccountEmails(newSettings.hideAccountEmails ?? false);
    });

    return () => {
      ipcRenderer.removeAllListeners('accounts-updated');
      ipcRenderer.removeAllListeners('settings-updated');
    }
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  }

  const handleRefresh = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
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

  const handleRefreshAll = async () => {
    setGlobalLoading(true); // Global loading
    try {
      const data = await ipcRenderer.invoke('refresh-all');
      setAccounts(data);
    } catch (e) {
      console.error(e);
    } finally {
      setGlobalLoading(false);
    }
  };



  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setAccounts((items) => {
        const oldIndex = items.findIndex(i => i.id === active.id);
        const newIndex = items.findIndex(i => i.id === over.id);
        const newList = arrayMove(items, oldIndex, newIndex);
        ipcRenderer.send('update-accounts-reorder', newList);
        return newList;
      });
    }
  }



  const handleOpenSettings = () => {
    ipcRenderer.send('open-settings');
  };

  const handleOpenProviders = () => {
    setShowNexus(true);
  };

  return (
    <div className="h-screen w-full flex flex-col box-border overflow-hidden rounded-2xl app-shell">
      <header className="app-header flex justify-between items-center px-4 pt-3.5 pb-2.5 mb-1 shrink-0 drag-region">
        <div className="flex items-center gap-2">
          <img src="/Zenith.svg" alt="Zenith" className="h-5 w-5 opacity-80 dark:invert dark:opacity-100" />
          <h1 className="text-sm font-bold tracking-tight opacity-80 dark:opacity-100">ZenithBar</h1>
        </div>
        <div className="flex gap-1 no-drag-region">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleRefreshAll} disabled={globalLoading} title="Refresh All">
            <RefreshCw className={`h-4 w-4 ${globalLoading ? 'animate-spin' : ''}`} />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleOpenProviders} title="Zenith Nexus">
            <Network className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleOpenSettings} title="Settings">
            <SettingsIcon className="h-4 w-4" />
          </Button>

        </div>
      </header>

      <ScrollArea className="flex-1 w-full">
        <div className="flex w-full flex-col gap-3 px-5 pt-3 pb-20 items-stretch">
          {zenithEnabled ? (
            <>
              <div className="flex items-center justify-between mb-2 px-1">
                <h3 className="text-[12px] font-bold text-muted-foreground uppercase tracking-wider">Antigravity</h3>
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={accounts.map(a => a.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {accounts.map(account => (
                    <SortableAccount
                      key={account.id}
                      account={account}
                      isExpanded={expandedId === account.id}
                      loading={loadingId === account.id || globalLoading}
                      hideAccountEmails={hideAccountEmails}
                      onToggle={toggleExpand}
                      onRefresh={handleRefresh}
                    />
                  ))}
                </SortableContext>
              </DndContext>

              {accounts.length === 0 && (
                <div className="text-center text-muted-foreground text-[12px] mt-10 opacity-60">
                  No accounts connected.
                </div>
              )}
            </>
          ) : null}
        </div>
      </ScrollArea>
      <div className="hidden">{tick}</div>

      {showNexus && (
        <div className="absolute inset-0 bg-background/95 backdrop-blur-xl z-50 flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="app-header flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <div className="flex items-center gap-2">
              <Network className="h-5 w-5 text-indigo-400" />
              <h2 className="text-sm font-bold tracking-tight opacity-80">ZenithNexus</h2>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setShowNexus(false)}>
              <X className="h-5 w-5" />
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
