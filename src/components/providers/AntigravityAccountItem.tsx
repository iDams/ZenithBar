
import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button } from "@/components/ui/button";
import { RefreshCw, ChevronDown, Clock } from "lucide-react";
import { ProviderAccountCard } from '@/components/ProviderAccountCard';
import { QuotaList, type QuotaItem } from '@/components/QuotaList';
import type { Account } from '@/types/antigravity';
import { TimeAgo } from "@/components/TimeAgo";

// HELPERS (kept here as they are specific to Antigravity's data format representation in the card)
const cleanModelName = (name: string) => {
    const baseName = name.split('/').pop() || name;
    return baseName
        .replace(/-/g, ' ')
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
};

const formatTimeRemaining = (dateStr?: string) => {
    if (!dateStr) return null;
    let targetDate: Date;
    if (/^\d+(\.\d+)?$/.test(dateStr)) {
        targetDate = new Date(parseFloat(dateStr) * 1000);
    } else {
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

const maskEmail = (email: string) => {
    const [user, domain] = email.split('@');
    if (!domain) return email;
    if (user.length <= 2) return `••@${domain}`;
    return `${user.slice(0, 2)}••••@${domain}`;
};

export interface AntigravityAccountItemProps {
    account: Account;
    isExpanded: boolean;
    loading: boolean;
    hideAccountEmails: boolean;
    onToggle: (id: string) => void;
    onRefresh: (e: React.MouseEvent, id: string) => void;
}

export function AntigravityAccountItem({
    account,
    isExpanded,
    loading,
    hideAccountEmails,
    onToggle,
    onRefresh
}: AntigravityAccountItemProps) {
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

    // Prepare Quotas
    const quotas: QuotaItem[] = React.useMemo(() => {
        if (!account.quota) return [];
        return Object.entries(account.quota)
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
                if (indexA !== -1 && indexB !== -1) return indexA - indexB;
                if (indexA !== -1) return -1;
                if (indexB !== -1) return 1;
                if (keyA.startsWith('gemini') && !keyB.startsWith('gemini')) return -1;
                if (!keyA.startsWith('gemini') && keyB.startsWith('gemini')) return 1;
                if (keyA.startsWith('claude') && !keyB.startsWith('claude')) return -1;
                if (!keyA.startsWith('claude') && keyB.startsWith('claude')) return 1;
                return keyA.localeCompare(keyB);
            })
            .map(([model, info]: [string, any]) => ({
                id: model,
                label: info.displayName || cleanModelName(model),
                percentage: info.percentage,
                resetInfo: formatTimeRemaining(info.resetTime)
            }));
    }, [account.quota]);

    const insights = React.useMemo(() => {
        if (!quotas.length) return null;
        const lowest = quotas.reduce((min, q) => (q.percentage < min.percentage ? q : min), quotas[0]);
        const avg = quotas.reduce((sum, q) => sum + q.percentage, 0) / quotas.length;
        const usage = Math.round(100 - avg);
        return { lowest, avg, usage };
    }, [quotas]);

    return (
        <div ref={setNodeRef} style={style} className={`mb-2 last:mb-0 w-full mx-auto transition-all duration-300 ease-out ${isExpanded ? 'max-w-[400px]' : 'max-w-[320px]'}`}>
            <ProviderAccountCard
                className="!max-w-none"
                handleProps={{
                    onClick: () => onToggle(account.id),
                    className: "outline-none cursor-grab active:cursor-grabbing",
                    ...attributes,
                    ...listeners,
                }}
                displayName={account.name}
                email={hideAccountEmails ? maskEmail(account.email) : account.email}
                picture={account.picture}
                plan={account.plan || 'Free'}
                lastUpdate={account.updatedAt}
                isExpanded={isExpanded}
                onToggle={onToggle}
                id={account.id}
                quotas={quotas}
                meta={
                    insights ? (
                        <div className="mt-2">
                            <div className="h-1 rounded-full bg-muted/30 overflow-hidden">
                                <div
                                    className={`h-full ${insights.avg > 80 ? 'bg-green-500' : insights.avg > 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                    style={{ width: `${Math.max(2, Math.min(100, insights.avg))}%` }}
                                />
                            </div>
                        </div>
                    ) : null
                }
                expandedContent={
                    <div className="flex flex-col gap-2">
                        {insights ? (
                            <div className="flex flex-wrap gap-2">
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted/40 text-muted-foreground border border-white/10">
                                    Usage {insights.usage}%
                                </span>
                                {insights.lowest.resetInfo ? (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted/40 text-muted-foreground border border-white/10">
                                        {insights.lowest.resetInfo}
                                    </span>
                                ) : null}
                            </div>
                        ) : null}
                        <div>
                            <div className="rounded-lg bg-background/50 border border-white/10 p-2">
                                <QuotaList items={quotas || []} />
                            </div>
                        </div>
                    </div>
                }
                actions={
                    <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-1">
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
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onToggle(account.id);
                                }}
                            >
                                <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                            </Button>
                        </div>
                        <div className="flex items-center gap-1 text-[9px] text-muted-foreground/70">
                            <Clock className="w-3 h-3" />
                            <TimeAgo date={account.updatedAt} prefix="Sync" />
                        </div>
                    </div>
                }
            />
        </div>
    );
}
