import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button } from "@/components/ui/button";
import { RefreshCw, ChevronDown, Clock } from "lucide-react";
import { ProviderAccountCard } from '@/components/ProviderAccountCard';
import { QuotaList } from '@/components/QuotaList';
import { TimeAgo } from "@/components/TimeAgo";
import { type ZaiAccount, type ZaiStatus } from '../../../electron/providers/zai/zai-types';

interface ZaiStatusViewProps {
    zaiStatus: ZaiStatus | null;
    expandedIds: string[];
    onToggle: (id: string) => void;
    onRefresh: (e: React.MouseEvent, id: string) => void;
    loading?: boolean;
}

export function ZaiStatusView({
    zaiStatus,
    expandedIds,
    onToggle,
    onRefresh,
    loading
}: ZaiStatusViewProps) {
    if (!zaiStatus?.accounts.length) return null;

    return (
        <div className="space-y-3">
            {zaiStatus.accounts.map(acc => (
                <ZaiAccountItem
                    key={acc.id}
                    account={acc}
                    isExpanded={expandedIds.includes(acc.id)}
                    onToggle={onToggle}
                    onRefresh={onRefresh}
                    loading={loading}
                />
            ))}
        </div>
    );
}

function ZaiAccountItem({
    account,
    isExpanded,
    onToggle,
    onRefresh,
    loading
}: {
    account: ZaiAccount;
    isExpanded: boolean;
    onToggle: (id: string) => void;
    onRefresh: (e: React.MouseEvent, id: string) => void;
    loading?: boolean;
}) {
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
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    const quota = account.quota;
    const quotas: Array<{
        id: string;
        label: string;
        usage: number;
        limit: number;
        percentage: number;
        unit: string;
        resetTime?: string;
    }> = [];
    const usagePercentages: number[] = [];
    const resetTimes: string[] = [];

    const calculateStats = (limitEntry?: {
        usage?: number;
        remaining?: number;
        currentValue?: number;
    }) => {
        if (!limitEntry) return { usage: 0, limit: 0, percentage: 0 };
        const usage = limitEntry.usage || 0;
        const remaining = limitEntry.remaining || 0;
        const currentValue = limitEntry.currentValue || 0;

        // Logic from CodexBar: 'usage' in Zai API seems to be the Total Limit (Quota)
        const limit = Math.max(0, usage);
        if (limit === 0) return { usage: 0, limit: 0, percentage: 0 };

        const usedFromRemaining = limit - remaining;
        const used = Math.max(0, Math.min(limit, Math.max(usedFromRemaining, currentValue)));
        const percentage = (used / limit) * 100;

        return {
            usage: used,
            limit: limit,
            percentage: Math.min(100, Math.max(0, Math.round(percentage)))
        };
    };

    if (quota) {
        if (quota.tokenLimit) {
            const stats = calculateStats(quota.tokenLimit);
            usagePercentages.push(stats.percentage);
            if (quota.tokenLimit.nextResetTime) resetTimes.push(quota.tokenLimit.nextResetTime);

            quotas.push({
                id: 'zai-tokens',
                label: 'Tokens Remaining',
                usage: stats.usage,
                limit: stats.limit,
                percentage: Math.max(0, 100 - stats.percentage), // Inverted for "Remaining" view
                unit: 'tokens',
                resetTime: quota.tokenLimit.nextResetTime
            });
        }

        if (quota.timeLimit) {
            const stats = calculateStats(quota.timeLimit);
            usagePercentages.push(stats.percentage);
            if (quota.timeLimit.nextResetTime) resetTimes.push(quota.timeLimit.nextResetTime);

            quotas.push({
                id: 'zai-time',
                label: 'Time Limit Remaining',
                usage: stats.usage,
                limit: stats.limit,
                percentage: Math.max(0, 100 - stats.percentage), // Inverted for "Remaining" view
                unit: 'ms',
                resetTime: quota.timeLimit.nextResetTime
            });
        }
    }

    const avgUsage = usagePercentages.length
        ? Math.round(usagePercentages.reduce((sum, v) => sum + v, 0) / usagePercentages.length)
        : null;
    const nextReset = resetTimes.length
        ? resetTimes
            .map(ts => new Date(ts))
            .filter(d => !isNaN(d.getTime()))
            .sort((a, b) => a.getTime() - b.getTime())[0]
        : null;

    return (
        <div ref={setNodeRef} style={style} className="mb-2 last:mb-0 w-full mx-auto transition-all duration-300 ease-out max-w-[320px]">
            <ProviderAccountCard
                className="!max-w-none"
                handleProps={{ ...attributes, ...listeners }}
                isExpanded={isExpanded}
                onToggle={() => onToggle(account.id)}
                // Picture removed as per user request (no avatar available)
                showAvatar={false}
                displayName={account.label}
                plan={quota?.planName || 'Standard'}
                id={account.id}
                quotas={quotas}
                meta={
                    avgUsage !== null ? (
                        <div className="mt-2">
                            <div className="h-1 rounded-full bg-muted/30 overflow-hidden">
                                <div
                                    className={`h-full ${avgUsage > 80 ? 'bg-red-500' : avgUsage > 50 ? 'bg-yellow-500' : 'bg-green-500'}`}
                                    style={{ width: `${Math.max(2, Math.min(100, avgUsage))}%` }}
                                />
                            </div>
                        </div>
                    ) : null
                }
                expandedContent={
                    <div className="flex flex-col gap-2">
                        {avgUsage !== null || nextReset ? (
                            <div className="flex flex-wrap gap-2">
                                {avgUsage !== null ? (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted/40 text-muted-foreground border border-white/10">
                                        Usage {avgUsage}%
                                    </span>
                                ) : null}
                                {nextReset ? (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted/40 text-muted-foreground border border-white/10">
                                        Resets {nextReset.toLocaleDateString()}
                                    </span>
                                ) : null}
                            </div>
                        ) : null}
                        <div className="rounded-lg bg-background/50 border border-white/10 p-2">
                            <QuotaList items={quotas || []} />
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
