
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button } from "@/components/ui/button";
import { RefreshCw, ChevronDown, Clock } from "lucide-react";
import { TimeAgo } from "@/components/TimeAgo";
import { ProviderAccountCard } from '@/components/ProviderAccountCard';
import { type QuotaItem } from '@/components/QuotaList';

interface GeminiAccountItemProps {
    account: any;
    isExpanded: boolean;
    onToggle: (id: string) => void;
    loading: boolean;
    onRefresh: (email?: string) => Promise<void>;
    onSetDefault: (email: string) => Promise<void>;
    isDefault: boolean;
}

export function GeminiAccountItem({
    account,
    isExpanded,
    onToggle,
    loading,
    onRefresh,
    onSetDefault,
    isDefault
}: GeminiAccountItemProps) {
    // Generate a consistent ID if not present
    const id = account.accountId || account.accountEmail;

    // Use real name if available, otherwise fallback to email prefix
    const displayName = account.accountName || account.accountEmail?.split('@')[0] || 'Unknown';

    // Fallback avatar if missing
    const avatarUrl = account.accountPicture || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=random`;

    // Sortable
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id });

    const style = {
        transform: CSS.Translate.toString(transform),
        transition: isDragging ? 'none' : transition,
        opacity: isDragging ? 0.8 : 1,
        zIndex: isDragging ? 100 : 1,
        position: 'relative' as const,
    };

    // Map Quotas
    const quotas: QuotaItem[] = (account.modelQuotas || []).map((q: any) => ({
        id: q.modelId,
        label: q.modelId,
        percentage: q.percentLeft,
        resetInfo: q.resetDescription
    }));

    // Calculate insights (avg usage)
    const insights = (quotas.length > 0) ? (() => {
        const avg = quotas.reduce((sum, q) => sum + q.percentage, 0) / quotas.length;
        const usage = Math.round(100 - avg); // usage is inverse of remaining
        return { avg, usage };
    })() : null;

    return (
        <div ref={setNodeRef} style={style} className="mb-2 last:mb-0 w-full mx-auto transition-all duration-300 ease-out max-w-[320px]">
            <ProviderAccountCard
                className="!max-w-none"
                handleProps={{
                    onClick: () => onToggle(id),
                    className: "outline-none cursor-grab active:cursor-grabbing",
                    ...attributes,
                    ...listeners,
                }}
                id={id}
                isExpanded={isExpanded}
                onToggle={onToggle}
                displayName={displayName}
                email={account.accountEmail}
                picture={avatarUrl}
                plan={account.accountPlan}
                lastUpdate={account.lastUpdate}
                error={account.error}
                quotas={quotas} // Pass quotas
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
                actions={
                    <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-1">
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
                                    src="./geminiCLI.png"
                                    alt="Set Default"
                                    className={`h-3.5 w-3.5 transition-all ${isDefault ? 'opacity-100' : 'opacity-30 grayscale'}`}
                                />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onToggle(id);
                                }}
                            >
                                <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                            </Button>
                        </div>
                        <div className="flex items-center gap-1 text-[9px] text-muted-foreground/70">
                            <Clock className="w-3 h-3" />
                            <TimeAgo date={account.lastUpdate} prefix="Sync" />
                        </div>
                    </div>
                }
            />
        </div>
    );
}
