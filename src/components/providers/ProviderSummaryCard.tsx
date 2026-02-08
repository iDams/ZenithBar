

interface ProviderSummaryCardProps {
    totalAccounts: number;
    usagePercentage: number | null;
    nextReset: string;
    usageLabel?: string;
}

export function ProviderSummaryCard({
    totalAccounts,
    usagePercentage,
    nextReset,
    usageLabel = "Total Usage"
}: ProviderSummaryCardProps) {
    return (
        <div className="mac-card rounded-2xl p-4">
            <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest">
                Summary
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-background/60 border border-white/10 p-3">
                    <div className="text-[10px] text-muted-foreground">Accounts</div>
                    <div className="text-[14px] font-semibold mt-1">{totalAccounts}</div>
                </div>
                <div className="rounded-xl bg-background/60 border border-white/10 p-3">
                    <div className="text-[10px] text-muted-foreground">{usageLabel}</div>
                    <div className="text-[14px] font-semibold mt-1">
                        {usagePercentage === null ? '—' : `${usagePercentage}%`}
                    </div>
                </div>
                <div className="rounded-xl bg-background/60 border border-white/10 p-3">
                    <div className="text-[10px] text-muted-foreground">Next Reset</div>
                    <div className="text-[12px] font-semibold mt-1">{nextReset}</div>
                </div>
            </div>
        </div>
    );
}
