
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { AlertCircle } from "lucide-react";
import { TimeAgo } from "./TimeAgo";

interface AccountCardHeaderProps {
    displayName: string;
    email?: string;
    picture?: string;
    plan?: string;
    error?: string;
    subtitle?: string;
    showAvatar?: boolean;
    lastUpdate?: Date | string | number;
}

export function AccountCardHeader({
    displayName,
    email,
    picture,
    plan,
    error,
    subtitle,
    showAvatar = true,
    lastUpdate
}: AccountCardHeaderProps) {

    const getInitials = (name: string) => {
        if (!name) return '??';
        return name
            .split(' ')
            .map(n => n[0])
            .slice(0, 2)
            .join('')
            .toUpperCase();
    };

    // Format plan name for badge to be more compact
    const displayPlan = plan === 'AI PREMIUM' ? 'PAID' : plan;

    return (
        <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
            {showAvatar && (
                <Avatar className="h-9 w-9 border border-white/10 ring-1 ring-black/5 bg-indigo-500/10 transition-all shrink-0">
                    {picture ? (
                        <AvatarImage src={picture} alt={email || displayName} className="object-cover" />
                    ) : (
                        <AvatarFallback className="text-indigo-500 bg-indigo-50 text-xs font-medium">
                            {getInitials(displayName)}
                        </AvatarFallback>
                    )}
                </Avatar>
            )}
            <div className="flex flex-col min-w-0 flex-1 justify-center space-y-0.5">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-[13px] truncate leading-normal tracking-tight">{displayName}</span>
                    {displayPlan && (
                        <Badge className="text-[10px] px-1 py-0 h-4 uppercase font-medium opacity-70 border bg-background/50 pointer-events-none">
                            {displayPlan}
                        </Badge>
                    )}
                </div>

                {/* Email as subtitle */}
                {!error && email && email !== displayName && (
                    <span className="text-[11px] text-muted-foreground truncate opacity-80 leading-normal" title={email}>
                        {email}
                    </span>
                )}

                {/* Last Refresh */}
                {lastUpdate && !error && (
                    <div className="text-[9px] text-muted-foreground/50 flex items-center gap-1 leading-normal font-medium mt-0.5">
                        <span>Last refresh:</span>
                        <TimeAgo date={lastUpdate} prefix="" />
                    </div>
                )}

                {/* Subtitle or Error */}
                {error ? (
                    <p className="text-[10px] text-red-500 flex items-center gap-1 mt-0.5">
                        <AlertCircle className="w-3 h-3" />
                        {error}
                    </p>
                ) : subtitle && !lastUpdate ? (
                    <p className="text-[10px] text-muted-foreground opacity-70 mt-0.5">{subtitle}</p>
                ) : null}
            </div>
        </div>
    );
}
