import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Plus, RefreshCw, LogOut } from "lucide-react";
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

export function AccountsManager() {
    const ipc = useMemo(() => {
        const w = window as any;
        return w.electron?.ipcRenderer || null;
    }, []);

    const [accounts, setAccounts] = useState<Account[]>([]);
    const [hideAccountEmails, setHideAccountEmails] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!ipc) return;

        loadAccounts();
        ipc.invoke('get-settings').then((s: any) => {
            setHideAccountEmails(s?.hideAccountEmails ?? false);
        });

        ipc.on('accounts-updated', (_: any, updated: Account[]) => {
            setAccounts(updated);
        });
        ipc.on('settings-updated', (s: any) => {
            setHideAccountEmails(s?.hideAccountEmails ?? false);
        });

        return () => {
            ipc.removeAllListeners('accounts-updated');
            ipc.removeAllListeners('settings-updated');
        };
    }, [ipc]);

    const loadAccounts = async () => {
        if (!ipc) return;
        const accs = await ipc.invoke('get-accounts');
        setAccounts(accs || []);
    };

    const handleAddAccount = () => {
        if (!ipc) return;
        ipc.send('start-auth');
    };

    const handleRefresh = async () => {
        if (!ipc) return;
        setLoading(true);
        await ipc.invoke('refresh-all');
        setLoading(false);
    };

    const handleRemove = async (id: string) => {
        if (!ipc) return;
        await ipc.invoke('remove-account', id);
        loadAccounts();
    };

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
                    onClick={handleRefresh}
                    disabled={loading}
                    title="Refresh All"
                >
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </Button>
                <Button
                    variant="default"
                    size="sm"
                    onClick={handleAddAccount}
                    className="h-7 text-[11px] rounded-full px-3"
                >
                    <Plus className="h-3 w-3 mr-1" />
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
                <Card key={acc.id} className="bg-white/60 dark:bg-slate-900/50 border-white/10 dark:border-white/5 hover:bg-white/80 dark:hover:bg-slate-900/60 shadow-none">
                    <CardContent className="p-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <Avatar className="h-9 w-9 border border-white/10">
                                    <AvatarImage src={acc.picture} alt={acc.name} />
                                    <AvatarFallback className="text-xs">
                                        {acc.name.substring(0, 2).toUpperCase()}
                                    </AvatarFallback>
                                </Avatar>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <p className="text-[12px] font-semibold">{acc.name}</p>
                                        {acc.plan && (
                                            <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 uppercase opacity-70">
                                                {acc.plan}
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">
                                        {hideAccountEmails ? maskEmail(acc.email) : acc.email}
                                    </p>
                                </div>
                            </div>

                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-7 w-7">
                                        <LogOut className="h-3.5 w-3.5" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => handleRemove(acc.id)} className="text-destructive focus:text-destructive">
                                        Remove Account
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
