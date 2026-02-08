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
    meta?: React.ReactNode;
    showAvatar?: boolean;

    // State
    isExpanded: boolean;
    onToggle: (id: string) => void;
    id: string; // Used for toggle

    // Actions
    actions?: React.ReactNode;

    // Content
    quotas?: QuotaItem[];
    emptyQuotaMessage?: string;
    expandedContent?: React.ReactNode;

    // Sortable / Shell props
    handleProps?: any;
    className?: string;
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
    meta,
    isExpanded,
    onToggle,
    id,
    actions,
    quotas,
    emptyQuotaMessage,
    expandedContent,
    handleProps,
    className,
    style,
    innerRef,
    showAvatar = true
}: ProviderAccountCardProps) {
    // Separar clases de margen (mb-2, last:mb-0) de las clases de ancho
    const marginClass = className?.includes('mb-') ? className.match(/mb-\d+(\s+last:mb-0)?/)?.[0] : '';

    return (
        <div ref={innerRef} style={style} className={marginClass}>
            <AccountCardShell
                className={className?.replace(/mb-\d+(\s+last:mb-0)?\s*/, '') || ''}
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
                        meta={meta}
                        showAvatar={showAvatar}
                    />
                }
                actions={actions}
                expanded={isExpanded}
                expandedContent={
                    expandedContent ?? <QuotaList items={quotas || []} emptyMessage={emptyQuotaMessage} />
                }
            />
        </div>
    );
}
