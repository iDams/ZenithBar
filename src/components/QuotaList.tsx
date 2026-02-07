import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";

export interface QuotaItem {
    id: string;
    label: string;
    percentage: number;
    resetInfo?: string | null;
}

interface QuotaListProps {
    items: QuotaItem[];
    emptyMessage?: string;
}

export function QuotaList({ items, emptyMessage = "No usage data available" }: QuotaListProps) {
    if (!items || items.length === 0) {
        return <div className="text-center py-4 text-xs text-muted-foreground italic">{emptyMessage}</div>;
    }

    return (
        <ScrollArea className="h-[240px] pr-3 -mr-3">
            <div className="flex flex-col gap-3 min-w-0 pb-1">
                {items.map((item, idx) => {
                    const isLast = idx === items.length - 1;
                    const colorClass = item.percentage > 80 ? 'bg-green-500' : item.percentage > 40 ? 'bg-yellow-500' : 'bg-red-500';

                    return (
                        <div key={item.id} className="flex flex-col gap-1.5 min-w-0">
                            <div className="flex justify-between items-center text-xs gap-2 min-w-0">
                                <span className="font-medium opacity-90 truncate flex-1 min-w-0" title={item.label}>
                                    {item.label}
                                </span>
                                <div className="flex gap-2 items-center text-muted-foreground flex-shrink-0">
                                    {item.resetInfo && (
                                        <span className="opacity-80 text-[10px] whitespace-nowrap">
                                            {item.resetInfo}
                                        </span>
                                    )}
                                    <span className="font-mono font-medium text-foreground whitespace-nowrap">
                                        {Math.round(item.percentage)}%
                                    </span>
                                </div>
                            </div>
                            <Progress
                                value={item.percentage}
                                className="h-1.5"
                                indicatorColor={colorClass}
                            />
                            {!isLast && <Separator className="mt-2 opacity-5" />}
                        </div>
                    );
                })}
            </div>
        </ScrollArea>
    );
}
