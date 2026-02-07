import React from 'react';
import { Info } from "lucide-react";
import { AccountsManager } from "./AccountsManager";
import { ProviderConfigLayout } from "./ProviderConfigLayout";

interface ProviderStatus {
    id: string;
    name: string;
    description: string;
    icon: any;
    iconFile?: string;
    enabled: boolean;
    state: 'active' | 'disabled' | 'error' | 'initializing';
    source: string;
    version: string;
    updatedAt?: string;
    statusRequest: 'idle' | 'loading' | 'success' | 'error';
    statusMessage?: string;
}

interface AntigravityConfigViewProps {
    provider: ProviderStatus;
    onToggle: (id: string, checked: boolean) => void;
    accounts: any[];
    loading: boolean;
    onRefresh: () => void;
    onRemove: (id: string) => void;
    onAdd: () => void;
}

export function AntigravityConfigView({
    provider,
    onToggle,
    accounts,
    loading,
    onRefresh,
    onRemove,
    onAdd
}: AntigravityConfigViewProps) {
    return (
        <ProviderConfigLayout provider={provider} onToggle={onToggle}>
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-foreground">Active Accounts</h3>
                </div>

                <AccountsManager
                    accounts={accounts}
                    loading={loading}
                    onRefresh={onRefresh}
                    onRemove={onRemove}
                    onAdd={onAdd}
                />

                <div className="p-3 bg-blue-500/5 dark:bg-blue-500/10 border border-blue-500/20 rounded-lg space-y-1.5">
                    <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                        <Info className="w-4 h-4" />
                        <h4 className="text-[11px] font-semibold uppercase tracking-tight">Antigravity Quota Monitoring</h4>
                    </div>
                    <p className="text-[10px] text-blue-700/80 dark:text-blue-300/70 leading-relaxed px-1">
                        Track quotas and usage. Use this dashboard to monitor token availability.
                    </p>
                </div>
            </div>
        </ProviderConfigLayout>
    );
}
