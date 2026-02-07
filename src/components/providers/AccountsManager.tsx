import { useState, useEffect } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import React from 'react';
import { Button } from "@/components/ui/button";
import { Plus, RefreshCw, LogOut } from "lucide-react";
import { AccountCardShell } from "../AccountCardShell";
import { AccountCardHeader } from "../AccountCardHeader";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface QuotaModel {
    percentage: number;
    resetTime: string;
    displayName: string;
}

interface Account {
    id: string;
    email: string;
    name: string;
    picture: string;
    plan?: string;
    quota?: Record<string, QuotaModel>;
}

interface AccountsManagerProps {
    accounts: Account[];
    loading: boolean;
    onRefresh: () => void;
    onRemove: (id: string) => void;
    onAdd: () => void;
}

export function AccountsManager({
    accounts,
    loading,
    onRefresh,
    onRemove,
    onAdd
}: AccountsManagerProps) {
    const [hideAccountEmails, setHideAccountEmails] = useState(false);

    useEffect(() => {
        const w = window as any;
        const ipc = w.electron?.ipcRenderer;
        if (!ipc) return;

        ipc.invoke('get-settings').then((s: any) => {
            setHideAccountEmails(s?.hideAccountEmails ?? false);
        });

        const handleSettings = (s: any) => {
            setHideAccountEmails(s?.hideAccountEmails ?? false);
        };
        ipc.on('settings-updated', handleSettings);

        return () => {
            ipc?.removeAllListeners('settings-updated');
        };
    }, []);

    const maskEmail = (email: string) => {
        const [user, domain] = email.split('@');
        if (!domain) return email;
        if (user.length <= 2) return `••@${domain}`;
        return `${user.slice(0, 2)}••••@${domain}`;
    };

    return (
        <div className="space-y-3">
            {/* Actions Bar */}
            <div className="flex items-center justify-end gap-2 mb-2">
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full bg-background/40 border border-white/10 hover:bg-white/10"
                    onClick={onRefresh}
                    disabled={loading}
                    title="Refresh All"
                >
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={onAdd}
                    className="h-7 text-[11px] rounded-full px-3 bg-white hover:bg-zinc-50 text-zinc-900 border-zinc-200 shadow-sm"
                >
                    <Plus className="h-3 w-3 mr-1 text-zinc-900" />
                    Add Account
                </Button>
            </div>

            {/* Accounts List */}
            {accounts.length === 0 && (
                <Card className="bg-background/40 border-muted-foreground/10">
                    <CardContent className="p-6 text-center">
                        <p className="text-[12px] text-muted-foreground">No accounts connected.</p>
                        <p className="text-[11px] text-muted-foreground mt-1">Click + to add.</p>
                    </CardContent>
                </Card>
            )}

            {accounts.map(acc => (
                <AccountCardShell
                    key={acc.id}
                    className="bg-white/60 dark:bg-slate-900/50 border-white/10 dark:border-white/5 hover:bg-white/80 dark:hover:bg-slate-900/60 shadow-none"
                    header={
                        <AccountCardHeader
                            displayName={acc.name}
                            email={hideAccountEmails ? maskEmail(acc.email) : acc.email}
                            picture={acc.picture}
                            plan={acc.plan}
                            showAvatar={true}
                        />
                    }
                    actions={
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-7 w-7">
                                    <LogOut className="h-3.5 w-3.5" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => onRemove(acc.id)} className="text-destructive focus:text-destructive">
                                    Remove Account
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    }
                />
            ))}
        </div>
    );
}
