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

interface GeminiConfigViewProps {
    provider: ProviderStatus;
    onToggle: (id: string, checked: boolean) => void;
    geminiStatus: any;
    onAddAccount: () => void;
    onRemoveAccount: (id: string) => void;
    onRefresh: () => void;
}

export function GeminiConfigView({
    provider,
    onToggle,
    geminiStatus,
    onAddAccount,
    onRemoveAccount,
    onRefresh
}: GeminiConfigViewProps) {
    // Map Gemini accounts to AccountsManager format
    const accounts = (geminiStatus?.accounts || []).map((acc: any) => ({
        id: acc.accountId || acc.accountEmail,
        email: acc.accountEmail,
        name: acc.accountName || acc.accountEmail?.split('@')[0] || 'Gemini Account',
        picture: acc.accountPicture,
        plan: acc.accountPlan
    }));

    return (
        <ProviderConfigLayout provider={provider} onToggle={onToggle}>
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-foreground">Active Accounts</h3>
                </div>

                <AccountsManager
                    accounts={accounts}
                    loading={false}
                    onRefresh={onRefresh}
                    onRemove={onRemoveAccount}
                    onAdd={onAddAccount}
                />

                <div className="p-3 bg-indigo-500/5 dark:bg-indigo-500/10 border border-indigo-500/20 rounded-lg space-y-1.5">
                    <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                        <Info className="w-4 h-4" />
                        <h4 className="text-[11px] font-semibold uppercase tracking-tight">CLI Credential Warehouse</h4>
                    </div>
                    <p className="text-[10px] text-indigo-700/80 dark:text-indigo-300/70 leading-relaxed px-1">
                        Each account you connect is stored in your <code>~/.gemini/google_accounts.json</code>.
                        ZenithBar cycles through these to show aggregate usage.
                        <i> Adding an account will temporarily spawn a Terminal window.</i>
                    </p>
                </div>
            </div>
        </ProviderConfigLayout>
    );
}
