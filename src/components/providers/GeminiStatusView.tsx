import { useEffect, useState, useMemo } from 'react';
import { Settings2, ChevronDown, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProviderAccountCard } from '@/components/ProviderAccountCard';
import { type QuotaItem } from '@/components/QuotaList';

interface GeminiStatusViewProps {
    isActive?: boolean;
}

function GeminiAccountCard({ account, isExpanded, onToggle, loading, onRefresh, onSetDefault, isDefault }: any) {
    // Generate a consistent ID if not present
    const id = account.accountId || account.accountEmail;

    // Use real name if available, otherwise fallback to email prefix
    const displayName = account.accountName || account.accountEmail?.split('@')[0] || 'Unknown';

    // Map Quotas
    const quotas: QuotaItem[] = (account.modelQuotas || []).map((q: any) => ({
        id: q.modelId,
        label: q.modelId,
        percentage: q.percentLeft,
        resetInfo: q.resetDescription
    }));

    // Fallback avatar if missing
    const avatarUrl = account.accountPicture || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=random`;

    return (
        <ProviderAccountCard
            id={id}
            isExpanded={isExpanded}
            onToggle={onToggle}
            displayName={displayName}
            email={account.accountEmail}
            picture={avatarUrl}
            plan={account.accountPlan}
            lastUpdate={account.lastUpdate}
            error={account.error}
            actions={
                <>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={(e) => { e.stopPropagation(); onRefresh(account.accountEmail); }}
                        disabled={loading}
                        title="Refresh Quota"
                    >
                        <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={(e) => { e.stopPropagation(); onSetDefault(account.accountEmail); }}
                        title="Set as Default CLI Account"
                    >
                        <img
                            src="/geminiCLI.png"
                            alt="Set Default"
                            className={`h-3.5 w-3.5 transition-all ${isDefault ? 'opacity-100' : 'opacity-30 grayscale'}`}
                        />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={(e) => { e.stopPropagation(); onToggle(id); }}
                    >
                        <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                    </Button>
                </>
            }
        />
    );
}

export function GeminiStatusView({ isActive }: GeminiStatusViewProps) {
    const [geminiStatus, setGeminiStatus] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

    // IPC
    const ipc = useMemo(() => {
        const w = window as any;
        return w.electron?.ipcRenderer || null;
    }, []);

    const fetchStatus = () => {
        if (ipc) {
            setLoading(true);
            ipc.invoke('get-gemini-status').then((status: any) => {
                setGeminiStatus(status);
                // Auto expand if only one account
                if (status?.accounts?.length === 1) {
                    const id = status.accounts[0].accountId || status.accounts[0].accountEmail;
                    setExpandedIds(prev => new Set(prev).add(id));
                }
            }).catch((err: any) => {
                console.error("Gemini fetch failed", err);
                setGeminiStatus(null);
            }).finally(() => {
                setLoading(false);
            });
        }
    };

    const fetchCachedStatus = () => {
        if (!ipc) return;
        ipc.invoke('get-gemini-status-cached').then((status: any) => {
            setGeminiStatus(status);
            if (status?.accounts?.length === 1) {
                const id = status.accounts[0].accountId || status.accounts[0].accountEmail;
                setExpandedIds(prev => new Set(prev).add(id));
            }
        }).catch((err: any) => {
            console.error("Gemini cached fetch failed", err);
        });
    };

    useEffect(() => {
        // On view entry, load cached accounts (no API call).
        if (isActive && !geminiStatus) {
            fetchCachedStatus();
        } else if (!isActive) {
            setLoading(false);
        }
    }, [isActive]);

    const toggleExpand = (id: string) => {
        setExpandedIds((prev: Set<string>) => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const handleSetDefault = async (email: string) => {
        if (!ipc || !email) return;
        try {
            await ipc.invoke('set-default-gemini-account', email);
            // Quick update without full API refresh
            fetchCachedStatus();
        } catch (e) {
            console.error("Failed to set default", e);
        }
    }

    const handleRefresh = async (email: string) => {
        if (!ipc || !email) return;
        setLoading(true);
        try {
            const status = await ipc.invoke('refresh-gemini-account', email);
            setGeminiStatus(status);
        } catch (e) {
            console.error("Failed to refresh account", e);
        } finally {
            setLoading(false);
        }
    }

    if (!isActive) return null;

    if (loading && !geminiStatus) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-center space-y-3 opacity-60">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                <p className="text-[12px]">Connecting to Gemini CLI...</p>
            </div>
        );
    }

    // If not loading and no status, or status but no accounts, show "Not Connected"
    if (!loading && (!geminiStatus || !geminiStatus.accounts)) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-center opacity-40">
                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-3">
                    <Settings2 className="w-5 h-5" />
                </div>
                <p className="text-[12px] font-medium">Not Connected</p>
                <p className="text-[10px] max-w-[200px] mt-1">
                    Press refresh to load Gemini accounts.
                </p>
                <Button
                    variant="ghost"
                    size="sm"
                    className="mt-3"
                    onClick={fetchStatus}
                    disabled={loading}
                >
                    <RefreshCw className={`h-3.5 w-3.5 mr-2 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                </Button>
            </div>
        );
    }

    const { accounts } = geminiStatus;

    if (accounts.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-center opacity-40">
                <p className="text-[12px]">No accounts configured.</p>
            </div>
        );
    }

    return (
        <>
            {accounts.map((account: any, index: number) => (
                <GeminiAccountCard
                    key={account.accountId || index}
                    account={account}
                    isExpanded={expandedIds.has(account.accountId || account.accountEmail)}
                    onToggle={toggleExpand}
                    onSetDefault={handleSetDefault}
                    onRefresh={handleRefresh}
                    isDefault={account.isDefault || false}
                    loading={loading}
                />
            ))}
        </>
    );
}
