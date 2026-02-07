import { AccountCardShell } from "./AccountCardShell";
import { AccountCardHeader } from "./AccountCardHeader";
import { QuotaList } from "./QuotaList";
import type { QuotaItem } from "./QuotaList";

interface ProviderAccountCardProps {
    displayName: string;
    email?: string;
    picture?: string;
    plan?: string;
    statusText?: string;
    lastUpdate?: Date | string | number;
    error?: string;

    // State
    isExpanded: boolean;
    onToggle: (id: string) => void;
    id: string; // Used for toggle

    // Actions
    actions?: React.ReactNode;

    // Content
    quotas?: QuotaItem[];
    emptyQuotaMessage?: string;

    // Sortable / Shell props
    handleProps?: any;
    className?: string;
    isDragging?: boolean;
    style?: React.CSSProperties;
    innerRef?: React.Ref<HTMLDivElement>;
}

export function ProviderAccountCard({
    displayName,
    email,
    picture,
    plan,
    statusText,
    lastUpdate,
    error,
    isExpanded,
    onToggle,
    id,
    actions,
    quotas,
    emptyQuotaMessage,
    handleProps,
    className,
    isDragging,
    style,
    innerRef
}: ProviderAccountCardProps) {
    return (
        <div ref={innerRef} style={style} className={className}>
            <AccountCardShell
                className={isDragging ? 'z-50 bg-background/80 backdrop-blur-md shadow-xl ring-1 ring-primary/20 scale-[1.02]' : ''}
                handleProps={handleProps}
                headerClassName={!handleProps ? "cursor-pointer" : undefined}
                headerProps={!handleProps ? { onClick: () => onToggle(id) } : undefined}
                header={
                    <AccountCardHeader
                        displayName={displayName}
                        email={email}
                        picture={picture}
                        plan={plan}
                        error={error}
                        subtitle={statusText}
                        lastUpdate={lastUpdate}
                    />
                }
                actions={actions}
                expanded={isExpanded}
                expandedContent={
                    <QuotaList items={quotas || []} emptyMessage={emptyQuotaMessage} />
                }
            />
        </div>
    );
}
