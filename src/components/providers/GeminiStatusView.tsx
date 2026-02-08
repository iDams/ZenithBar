
import { useEffect, useState, useMemo } from 'react';
import { Settings2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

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

import { GeminiAccountItem } from './GeminiAccountItem';

interface GeminiStatusViewProps {
    isActive?: boolean;
    geminiStatus: any;
    loading: boolean;
    onRefresh: (email?: string) => Promise<void>;
    onReorder: (newStatus: any) => void;
}

export function GeminiStatusView({
    isActive,
    geminiStatus,
    loading,
    onRefresh,
    onReorder
}: GeminiStatusViewProps) {
    const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

    // IPC
    const ipc = useMemo(() => {
        const w = window as any;
        return w.electron?.ipcRenderer || null;
    }, []);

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

    // Effect to auto-expand if only one account exists
    useEffect(() => {
        if (geminiStatus?.accounts?.length === 1) {
            const id = geminiStatus.accounts[0].accountId || geminiStatus.accounts[0].accountEmail;
            setExpandedIds(prev => {
                const newSet = new Set(prev);
                newSet.add(id);
                return newSet;
            });
        }
    }, [geminiStatus?.accounts?.length]); // Only run when count changes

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
            // Quick update via parent refresh
            onRefresh();
        } catch (e) {
            console.error("Failed to set default", e);
        }
    }

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;

        if (over && active.id !== over.id) {
            const accounts = geminiStatus?.accounts || [];
            const oldIndex = accounts.findIndex((acc: any) => (acc.accountId || acc.accountEmail) === active.id);
            const newIndex = accounts.findIndex((acc: any) => (acc.accountId || acc.accountEmail) === over.id);

            if (oldIndex !== -1 && newIndex !== -1) {
                const newAccounts = arrayMove(accounts, oldIndex, newIndex);
                // Call parent handler
                onReorder({ ...geminiStatus, accounts: newAccounts });

                // Persist order
                const newOrderIds = newAccounts.map((acc: any) => acc.accountId || acc.accountEmail);
                ipc?.send('update-gemini-reorder', newOrderIds);
            }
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
                    onClick={() => onRefresh()}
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
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
        >
            <SortableContext
                items={accounts.map((acc: any) => acc.accountId || acc.accountEmail)}
                strategy={verticalListSortingStrategy}
            >
                <div className="space-y-3">
                    {accounts.map((account: any, index: number) => (
                        <GeminiAccountItem
                            key={account.accountId || index}
                            account={account}
                            isExpanded={expandedIds.has(account.accountId || account.accountEmail)}
                            onToggle={toggleExpand}
                            onSetDefault={handleSetDefault}
                            onRefresh={onRefresh}
                            isDefault={account.isDefault || false}
                            loading={loading}
                        />
                    ))}
                </div>
            </SortableContext>
        </DndContext>
    );
}
