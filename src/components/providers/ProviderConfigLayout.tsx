import React, { type ReactNode } from 'react';
import { Switch } from "@/components/ui/switch";
import { Settings2 } from "lucide-react";
import { TimeAgo } from '../TimeAgo';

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

interface ProviderConfigLayoutProps {
    provider: ProviderStatus;
    onToggle: (id: string, checked: boolean) => void;
    children: ReactNode;
}

export function ProviderConfigLayout({ provider, onToggle, children }: ProviderConfigLayoutProps) {
    const Icon = provider.icon;

    return (
        <div className="flex flex-col h-full overflow-hidden">
            {/* Header */}
            <div className="p-5 pb-3 border-b border-white/5 bg-background/40 backdrop-blur-sm sticky top-0 z-10 w-full shrink-0">
                <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-4 min-w-0">
                        <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center shadow-lg overflow-hidden shrink-0">
                            {provider.iconFile ? (
                                <img src={provider.iconFile} alt={provider.name} className="w-6 h-6 object-contain brightness-0 dark:invert" />
                            ) : (
                                <Icon className="w-6 h-6 text-indigo-400" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-xl font-semibold tracking-tight truncate">{provider.name}</h2>
                            <div className="flex items-center gap-3 mt-1 text-[10px] text-muted-foreground whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                    <div className={`w-1.5 h-1.5 rounded-full ${provider.enabled ? 'bg-green-500' : 'bg-muted-foreground/30'}`} />
                                    <span className={provider.enabled ? 'text-green-500/90 font-medium' : ''}>
                                        {provider.enabled ? 'Enabled' : 'Disabled'}
                                    </span>
                                </div>
                                <span className="w-px h-2.5 bg-white/10" />
                                <TimeAgo date={provider.updatedAt} />
                                {provider.statusMessage && (
                                    <>
                                        <span className="w-px h-2.5 bg-white/10" />
                                        <span className="text-indigo-400/90 font-medium">{provider.statusMessage}</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center shrink-0 ml-4">
                        <Switch
                            checked={provider.enabled}
                            onCheckedChange={(c) => onToggle(provider.id, c)}
                        />
                    </div>
                </div>
            </div>

            {/* Content Body */}
            <div className="p-6 space-y-6 animate-in fade-in slide-in-from-bottom-1 duration-200 ease-out transform-gpu">
                {provider.enabled ? (
                    children
                ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center opacity-40">
                        <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-3">
                            <Settings2 className="w-5 h-5" />
                        </div>
                        <p className="text-[12px] font-medium">Provider Disabled</p>
                        <p className="text-[10px] max-w-[200px] mt-1">
                            Enable the provider to manage your accounts and view usage metrics.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
