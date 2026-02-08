import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
    RefreshCw,
    Plus,
    KeyRound,
    Globe,
    Trash2
} from "lucide-react";
import { TimeAgo } from '../TimeAgo';
import { type ZaiStatus, type ZaiAPIRegion } from '../../../electron/providers/zai/zai-types';
import { ProviderConfigLayout } from "./ProviderConfigLayout";

interface ZaiConfigViewProps {
    provider: any;
    onToggle: (id: string, checked: boolean) => void;
    zaiStatus: ZaiStatus | null;
    onAddAccount: (label: string, apiKey: string, region: ZaiAPIRegion) => void;
    onRemoveAccount: (id: string) => void;
    onRefresh: (id?: string) => void;
}

export function ZaiConfigView({
    provider,
    onToggle,
    zaiStatus,
    onAddAccount,
    onRemoveAccount,
    onRefresh
}: ZaiConfigViewProps) {
    const [newLabel, setNewLabel] = useState('');
    const [newKey, setNewKey] = useState('');
    const [region, setRegion] = useState<ZaiAPIRegion>('global');
    const [isAdding, setIsAdding] = useState(false);

    const handleAdd = async () => {
        console.log('[ZaiConfigView] handleAdd triggered', { newLabel, region });
        if (!newLabel || !newKey) {
            console.warn('[ZaiConfigView] Missing label or key');
            return;
        }
        setIsAdding(true);
        try {
            console.log('[ZaiConfigView] Calling onAddAccount...');
            await onAddAccount(newLabel, newKey, region);
            console.log('[ZaiConfigView] onAddAccount success, clearing inputs');
            setNewLabel('');
            setNewKey('');
        } catch (err) {
            console.error('[ZaiConfigView] onAddAccount failed:', err);
        } finally {
            setIsAdding(false);
        }
    };

    return (
        <ProviderConfigLayout provider={provider} onToggle={onToggle}>
            <div className="space-y-7 pb-10">
                {/* SETTINGS SECTION */}
                <div className="space-y-3">
                    <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-indigo-400" />
                        <h3 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest">Settings</h3>
                    </div>

                    <Card className="mac-card rounded-2xl border-white/30 bg-white/50 shadow-sm">
                        <CardContent className="p-4 flex items-center justify-between gap-4">
                            <div className="space-y-1">
                                <p className="text-[12px] font-semibold text-slate-800">API region</p>
                                <p className="text-[11px] text-muted-foreground">Select the region for your Zhipu AI endpoints.</p>
                            </div>
                            <div className="flex bg-white/70 p-1 rounded-xl border border-white/40 shadow-inner shrink-0">
                                <button
                                    onClick={() => setRegion('global')}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-medium transition-all ${region === 'global'
                                        ? 'bg-indigo-500/15 text-indigo-700 ring-1 ring-indigo-400/40 shadow-sm'
                                        : 'text-muted-foreground hover:bg-white/60'
                                        }`}
                                >
                                    Global
                                </button>
                                <button
                                    onClick={() => setRegion('bigmodel-cn')}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-medium transition-all ${region === 'bigmodel-cn'
                                        ? 'bg-indigo-500/15 text-indigo-700 ring-1 ring-indigo-400/40 shadow-sm'
                                        : 'text-muted-foreground hover:bg-white/60'
                                        }`}
                                >
                                    China (BigModel)
                                </button>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* TOKENS SECTION */}
                <div className="space-y-3">
                    <div className="flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-indigo-400" />
                        <h3 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest">API Tokens</h3>
                    </div>

                    <div className="space-y-3">
                        {(!zaiStatus?.accounts || zaiStatus.accounts.length === 0) ? (
                            <div className="py-8 text-center bg-white/60 rounded-2xl border border-dashed border-white/40 mac-card">
                                <p className="text-[11px] text-muted-foreground">No API tokens added yet.</p>
                            </div>
                        ) : (
                            zaiStatus.accounts.map(acc => (
                                <Card key={acc.id} className="mac-card rounded-2xl border-white/30 bg-white/50 shadow-sm group">
                                    <CardContent className="p-4 flex items-center justify-between gap-4">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[13px] font-semibold truncate">{acc.label}</span>
                                                <Badge variant="outline" className="text-[9px] px-2 py-0 h-4 uppercase bg-white/70 border-white/40 text-slate-600/80">
                                                    {acc.region === 'global' ? 'Global' : 'CN'}
                                                </Badge>
                                            </div>
                                            <div className="text-[11px] text-muted-foreground/70 font-mono mt-1 flex items-center gap-2">
                                                <span className="opacity-50 tracking-wider font-bold">{acc.apiKey}</span>
                                                <span className="w-1 h-1 rounded-full bg-white/30" />
                                                <TimeAgo date={acc.updatedAt} prefix="Updated" />
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-white/60"
                                                onClick={() => onRefresh(acc.id)}
                                            >
                                                <RefreshCw className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-red-400/80 hover:text-red-500 hover:bg-red-500/10"
                                                onClick={() => onRemoveAccount(acc.id)}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))
                        )}

                        {/* ADD ACCOUNT FORM */}
                        <div className="pt-5 border-t border-white/20">
                            <div className="mac-card rounded-2xl border-white/30 bg-white/50 p-4 space-y-4">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-medium text-muted-foreground px-1 uppercase tracking-tight">Account Label</label>
                                        <Input
                                            placeholder="e.g. Personal Project"
                                            value={newLabel}
                                            onChange={e => setNewLabel(e.target.value)}
                                            className="bg-white/70 border-white/40 h-9 text-[12px] placeholder:text-muted-foreground/30 focus-visible:ring-indigo-500/30"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-medium text-muted-foreground px-1 uppercase tracking-tight">API Key</label>
                                        <Input
                                            placeholder="Paste sk-..."
                                            type="password"
                                            value={newKey}
                                            onChange={e => setNewKey(e.target.value)}
                                            className="bg-white/70 border-white/40 h-9 text-[12px] placeholder:text-muted-foreground/30 focus-visible:ring-indigo-500/30"
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-end">
                                    <Button
                                        size="sm"
                                        disabled={!newLabel || !newKey || isAdding}
                                        onClick={handleAdd}
                                        className="h-7 px-3 text-[11px] rounded-full bg-blue-500/90 hover:bg-blue-600 text-white border-none shadow-sm transition-all font-semibold active:scale-[0.98]"
                                    >
                                        {isAdding ? (
                                            <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin" />
                                        ) : (
                                            <Plus className="w-3 h-3 mr-1 text-white" />
                                        )}
                                        {isAdding ? 'Registering...' : 'Add Account'}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-6 pt-2 text-[11px] text-muted-foreground/60">
                    <button className="hover:text-indigo-500 transition-colors">Open token file</button>
                    <button className="hover:text-indigo-500 transition-colors" onClick={() => onRefresh()}>Reload</button>
                    <div className="flex-1" />
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-3 text-[11px] text-muted-foreground hover:bg-white/60"
                        onClick={() => onRefresh()}
                    >
                        <RefreshCw className="w-3.5 h-3.5 mr-2" /> Sync All Accounts
                    </Button>
                </div>
            </div>
        </ProviderConfigLayout>
    );
}
