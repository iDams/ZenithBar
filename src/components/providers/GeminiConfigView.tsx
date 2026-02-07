import React from 'react';
import { Button } from "@/components/ui/button";
import { Info, Plus, LogOut } from "lucide-react";
import { AccountCardShell } from "../AccountCardShell";
import { AccountCardHeader } from "../AccountCardHeader";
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
}

export function GeminiConfigView({
    provider,
    onToggle,
    geminiStatus,
    onAddAccount,
    onRemoveAccount
}: GeminiConfigViewProps) {
    return (
        <ProviderConfigLayout provider={provider} onToggle={onToggle}>
            <div className="space-y-6">
                <div className="flex justify-between items-center">
                    <h3 className="text-[12px] font-bold text-muted-foreground uppercase tracking-wider">Connected Accounts</h3>
                    <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px] rounded-full px-3 bg-white hover:bg-zinc-50 text-zinc-900 border-zinc-200 shadow-sm gap-1.5"
                        onClick={onAddAccount}
                    >
                        <Plus className="w-3 h-3 text-zinc-900" />
                        Add Account
                    </Button>
                </div>

                {geminiStatus && geminiStatus.accounts && geminiStatus.accounts.length > 0 ? (
                    <div className="space-y-3">
                        {geminiStatus.accounts.map((acc: any) => (
                            <AccountCardShell
                                key={acc.accountId}
                                className="bg-white/60 dark:bg-slate-900/50 border-white/10 dark:border-white/5 hover:bg-white/80 dark:hover:bg-slate-900/60 shadow-none p-1"
                                header={
                                    <AccountCardHeader
                                        displayName={acc.accountName || (acc.accountEmail ? acc.accountEmail.split('@')[0] : 'Gemini Account')}
                                        email={acc.accountEmail}
                                        picture={acc.accountPicture}
                                        plan={acc.accountPlan}
                                        error={acc.error ? 'Error loading quota' : undefined}
                                        subtitle={!acc.error ? 'Google Cloud Code' : undefined}
                                        lastUpdate={acc.lastUpdate}
                                    />
                                }
                                actions={
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                                        onClick={() => onRemoveAccount(acc.accountId)}
                                    >
                                        <LogOut className="w-3.5 h-3.5" />
                                    </Button>
                                }
                            />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-8 text-muted-foreground">
                        <p className="text-[13px] mb-2">No Gemini accounts connected.</p>
                        <p className="text-[11px] opacity-60 max-w-[280px] mx-auto">
                            Click "Add Account" to launch the Gemini CLI authentication flow in your Terminal.
                        </p>
                    </div>
                )}

                <div className="p-4 bg-indigo-500/5 dark:bg-indigo-500/10 border border-indigo-500/20 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                        <Info className="w-4 h-4" />
                        <h4 className="text-[12px] font-bold uppercase tracking-tight">CLI Credential Warehouse</h4>
                    </div>
                    <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/70 leading-relaxed">
                        Each account you connect is stored in your <code>~/.gemini/google_accounts.json</code>.
                        ZenithBar cycles through these to show aggregate usage.
                        <i>Note: Adding an account will temporarily spawn a Terminal window.</i>
                    </p>
                </div>
            </div>
        </ProviderConfigLayout>
    );
}
