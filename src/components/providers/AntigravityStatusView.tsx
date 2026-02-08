
import React from 'react';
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
} from '@dnd-kit/sortable';
import type { Account } from '@/types/antigravity';
import { AntigravityAccountItem } from './AntigravityAccountItem';

// Re-export this if needed elsewhere, but mainly purely internal now
export interface AntigravityStatusViewProps {
    accounts: Account[];
    expandedId: string | null;
    loadingId: string | null;
    globalLoading: boolean;
    hideAccountEmails: boolean;
    onToggle: (id: string) => void;
    onRefresh: (e: React.MouseEvent, id: string) => void;
    onReorder?: (accounts: Account[]) => void;
}

export function AntigravityStatusView({
    accounts,
    expandedId,
    loadingId,
    globalLoading,
    hideAccountEmails,
    onToggle,
    onRefresh,
    onReorder
}: AntigravityStatusViewProps) {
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

    function handleDragEnd(event: DragEndEvent) {
        const { active, over } = event;

        if (over && active.id !== over.id && onReorder) {
            const oldIndex = accounts.findIndex(i => i.id === active.id);
            const newIndex = accounts.findIndex(i => i.id === over.id);
            const newOrder = arrayMove(accounts, oldIndex, newIndex);
            onReorder(newOrder);
        }
    }

    if (!accounts.length) {
        return (
            <div className="text-center text-muted-foreground text-[12px] mt-10 opacity-60">
                No accounts connected.
            </div>
        );
    }

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
        >
            <SortableContext
                items={accounts.map(a => a.id)}
                strategy={verticalListSortingStrategy}
            >
                <div className="space-y-3">
                    {accounts.map(account => (
                        <AntigravityAccountItem
                            key={account.id}
                            account={account}
                            isExpanded={expandedId === account.id}
                            loading={loadingId === account.id || globalLoading}
                            hideAccountEmails={hideAccountEmails}
                            onToggle={onToggle}
                            onRefresh={onRefresh}
                        />
                    ))}
                </div>
            </SortableContext>
        </DndContext>
    );
}
