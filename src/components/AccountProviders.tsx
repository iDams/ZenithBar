import { useState, useMemo, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
    Info,
    CheckCircle2,
    RefreshCw,
    Server,
    Settings2,
    Zap,
    Cpu,
    Globe,
    ChevronRight,
    Check,
    GripVertical
} from "lucide-react";
import { AccountsManager } from "./AccountsManager"; // We reuse the existing logic
import '../Main.css';

// Provider Types matching CodexBar concepts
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

const MOCK_PROVIDERS: ProviderStatus[] = [
    {
        id: 'antigravity',
        name: 'Antigravity',
        description: 'Quota Monitoring Service',
        icon: Globe,
        iconFile: '/icon/ProviderIcon-antigravity.svg',
        enabled: true,
        state: 'active',
        source: 'service',
        version: '2.0.0',
        updatedAt: 'Just now',
        statusRequest: 'success',
        statusMessage: 'Operational'
    },
    {
        id: 'copilot',
        name: 'Copilot',
        description: 'Disabled — github api usage not fetched yet',
        icon: Server,
        iconFile: '/icon/ProviderIcon-copilot.svg',
        enabled: false,
        state: 'disabled',
        source: 'github api',
        version: 'usage not fetched yet',
        statusRequest: 'idle'
    }
];

// Provider Presets for New Form
const PROVIDER_PRESETS: Record<string, { name: string; icon: any; iconFile?: string; defaultBase: string; defaultModel: string }> = {
    'openai': { name: 'OpenAI', icon: Zap, defaultBase: 'https://api.openai.com/v1', defaultModel: 'gpt-4o' },
    'gemini': { name: 'Gemini', icon: Globe, iconFile: '/icon/ProviderIcon-gemini.svg', defaultBase: 'https://generativelanguage.googleapis.com/v1beta/openai/', defaultModel: 'gemini-2.0-flash-lite' },
    'groq': { name: 'Groq', icon: Cpu, iconFile: '/icon/ProviderIcon-groq.svg', defaultBase: 'https://api.groq.com/openai/v1', defaultModel: 'openai/gpt-oss-120b' },
    'deepseek': { name: 'DeepSeek', icon: Cpu, iconFile: '/icon/ProviderIcon-deepseek.svg', defaultBase: 'https://api.deepseek.com', defaultModel: 'deepseek-chat' },
    'qwen': { name: 'Qwen', icon: Check, iconFile: '/icon/ProviderIcon-qwen.svg', defaultBase: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', defaultModel: 'qwen-flash' },
    'cerebras': { name: 'Cerebras', icon: Zap, iconFile: '/icon/ProviderIcon-cerebras.svg', defaultBase: 'https://api.cerebras.ai/v1', defaultModel: 'gpt-oss-120b' },
    'lmstudio': { name: 'LM Studio', icon: Server, iconFile: '/icon/ProviderIcon-lmstudio.svg', defaultBase: 'http://localhost:1234/v1', defaultModel: 'llama-3.2-1b-instruct' },
    'local': { name: 'Local (Ollama)', icon: Server, iconFile: '/icon/ollama.svg', defaultBase: 'http://localhost:11434/v1', defaultModel: 'llama3' },
    'anthropic': { name: 'Anthropic', icon: Zap, iconFile: '/icon/ProviderIcon-claude.svg', defaultBase: 'https://api.anthropic.com/v1', defaultModel: 'claude-3-opus-20240229' },
};

export function AccountProviders() {
    const ipc = useMemo(() => {
        const w = window as any;
        return w.electron?.ipcRenderer || null;
    }, []);

    const [selectedProviderId, setSelectedProviderId] = useState<string>('antigravity');
    const [providers, setProviders] = useState<ProviderStatus[]>(MOCK_PROVIDERS);
    const [settings, setSettings] = useState<any>({});
    const [draggingId, setDraggingId] = useState<string | null>(null);

    // New Provider Form State
    const defaultPreset = PROVIDER_PRESETS.openai;
    const [newName, setNewName] = useState(defaultPreset.name);
    const [newType, setNewType] = useState<string>('openai');
    const [newKey, setNewKey] = useState('');
    const [newModel, setNewModel] = useState(defaultPreset.defaultModel);
    const [newBaseUrl, setNewBaseUrl] = useState(defaultPreset.defaultBase);

    useEffect(() => {
        if (ipc) {
            ipc.invoke('get-settings').then((s: any) => {
                setSettings(s || {});
                setProviders(prev => prev.map(p =>
                    p.id === 'antigravity' ? { ...p, enabled: s?.zenithEnabled ?? true } : p
                ));
            });

            // Load custom providers if we had them stored (not implemented fully in MOCK yet, but logic placeholder)
            loadProviders();
        }
    }, [ipc]);

    const loadProviders = async () => {
        // Logic to merge real providers with MOCK_PROVIDERS would go here
    };

    const handleToggle = (id: string, checked: boolean) => {
        setProviders(prev => prev.map(p => p.id === id ? { ...p, enabled: checked } : p));
        if (id === 'antigravity' && ipc) {
            ipc.invoke('update-settings', { ...settings, zenithEnabled: checked });
            setSettings({ ...settings, zenithEnabled: checked });
        }
    };

    const handleAddProvider = async () => {
        if (!newName || !newKey || !newModel) return;

        // In a real impl, we'd save to backend. 
        // For now, let's just mock add it to the list or log it.
        // if (ipc) await ipc.invoke('add-provider', ...);

        console.log("Adding provider", { newName, newType, newKey });

        // Reset and switch back to main
        setSelectedProviderId('antigravity'); // Or to the new one
        resetForm();
    };

    const resetForm = () => {
        setNewType('openai');
        setNewName(defaultPreset.name);
        setNewKey('');
        setNewModel(defaultPreset.defaultModel);
        setNewBaseUrl(defaultPreset.defaultBase);
    };

    const applyPreset = (type: string) => {
        setNewType(type);
        const preset = PROVIDER_PRESETS[type as keyof typeof PROVIDER_PRESETS];
        if (preset) {
            setNewName(preset.name);
            setNewModel(preset.defaultModel);
            setNewBaseUrl(preset.defaultBase);
        }
    };

    const selectedProvider = providers.find(p => p.id === selectedProviderId);
    const handleReorder = (targetId: string) => {
        if (!draggingId || draggingId === targetId) return;
        setProviders(prev => {
            const currentIndex = prev.findIndex(p => p.id === draggingId);
            const targetIndex = prev.findIndex(p => p.id === targetId);
            if (currentIndex === -1 || targetIndex === -1) return prev;
            const next = [...prev];
            const [moved] = next.splice(currentIndex, 1);
            next.splice(targetIndex, 0, moved);
            return next;
        });
        setDraggingId(null);
    };

    return (
        <div className="flex h-full gap-0 select-none">
            {/* Sidebar List */}
            <div className="w-[280px] border-r border-white/5 bg-black/10 flex flex-col rounded-l-2xl">
                <ScrollArea className="flex-1 hide-scrollbar">
                    <div className="p-3 pr-4 space-y-1">
                        {providers.map(provider => {
                            const Icon = provider.icon;
                            const isSelected = selectedProviderId === provider.id;
                            const subtitle = provider.description?.split('—')[0]?.trim() || provider.description;
                            return (
                                <button
                                    key={provider.id}
                                    onClick={() => setSelectedProviderId(provider.id)}
                                    draggable
                                    onDragStart={() => setDraggingId(provider.id)}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={() => handleReorder(provider.id)}
                                    className={`w-[calc(100%-8px)] mr-2 flex items-center gap-3 px-3 pr-4 py-2.5 rounded-xl transition-all text-left group border overflow-visible ${isSelected
                                        ? 'bg-indigo-500/10 text-white border-indigo-500/30 ring-1 ring-indigo-500/20'
                                        : 'text-muted-foreground border-transparent hover:bg-white/5 hover:text-foreground'
                                        }`}
                                >
                                    <div className="text-muted-foreground/50 group-hover:text-muted-foreground">
                                        <GripVertical className="w-3.5 h-3.5" />
                                    </div>
                                    <div className={`flex items-center justify-center w-6 h-6 rounded-full overflow-hidden ${isSelected ? 'text-indigo-400 bg-indigo-500/10' : 'text-muted-foreground/60 bg-white/5'}`}>
                                        {provider.iconFile ? (
                                            <img src={provider.iconFile} alt={provider.name} className="w-4 h-4 object-contain brightness-0 dark:invert" />
                                        ) : (
                                            <Icon className="w-4 h-4" />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <span className={`text-[12px] font-medium leading-none ${isSelected ? 'text-indigo-100' : ''}`}>
                                                {provider.name}
                                            </span>
                                            <div className="w-1.5 h-1.5 mr-1">
                                                <div className={`w-1.5 h-1.5 rounded-full transition-opacity ${provider.enabled ? 'bg-green-500 shadow-[0_0_4px_rgba(34,197,94,0.4)] opacity-100' : 'opacity-0'}`} />
                                            </div>
                                        </div>
                                        <p className="text-[10px] opacity-60 truncate mt-1 pr-2 font-normal leading-tight">
                                            {subtitle}
                                        </p>
                                    </div>
                                    <div className="w-3 h-3 ml-1">
                                        <ChevronRight className={`w-3 h-3 transition-opacity ${isSelected ? 'text-indigo-400/50 opacity-100' : 'opacity-0'}`} />
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </ScrollArea>
            </div>

            {/* Detail View */}
            <div className="flex-1 flex flex-col bg-background/20 overflow-y-auto hide-scrollbar">
                {selectedProviderId === 'new' ? (
                    <div className="p-8 space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <div>
                            <h2 className="text-xl font-semibold tracking-tight">New Provider</h2>
                            <p className="text-[12px] text-muted-foreground mt-1">Configure a custom AI provider connection.</p>
                        </div>

                        <div className="bg-background/40 border border-white/5 rounded-xl p-6 max-w-lg space-y-6">
                            {/* Presets */}
                            <div className="space-y-3">
                                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Templates</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {Object.entries(PROVIDER_PRESETS).map(([key, info]) => (
                                        <div
                                            key={key}
                                            onClick={() => applyPreset(key)}
                                            className={`cursor-pointer px-3 py-2 rounded-lg text-[12px] border flex items-center gap-2 transition-all ${newType === key ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-100' : 'border-transparent bg-black/20 hover:bg-black/30 text-muted-foreground'}`}
                                        >
                                            {info.iconFile ? (
                                                <img src={info.iconFile} alt={info.name} className="w-3.5 h-3.5 object-contain brightness-0 dark:invert" />
                                            ) : (
                                                <info.icon className={`w-3.5 h-3.5 ${newType === key ? 'text-indigo-400' : 'opacity-70'}`} />
                                            )}
                                            {info.name}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-medium text-muted-foreground">Provider Name</label>
                                    <Input
                                        placeholder="e.g. My OpenAI"
                                        value={newName}
                                        onChange={e => setNewName(e.target.value)}
                                        className="bg-black/20 border-white/10"
                                    />
                                </div>

                                {newType !== 'local' && newType !== 'lmstudio' && (
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] font-medium text-muted-foreground">API Key</label>
                                        <Input
                                            placeholder="sk-..."
                                            type="password"
                                            value={newKey}
                                            onChange={e => setNewKey(e.target.value)}
                                            className="bg-black/20 border-white/10 font-mono text-[11px]"
                                        />
                                    </div>
                                )}

                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-medium text-muted-foreground">Model ID</label>
                                    <Input
                                        placeholder="e.g. gpt-4"
                                        value={newModel}
                                        onChange={e => setNewModel(e.target.value)}
                                        className="bg-black/20 border-white/10 font-mono text-[11px]"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-medium text-muted-foreground">Base URL <span className="opacity-50">(Optional)</span></label>
                                    <Input
                                        placeholder={defaultPreset.defaultBase}
                                        value={newBaseUrl}
                                        onChange={e => setNewBaseUrl(e.target.value)}
                                        className="bg-black/20 border-white/10 font-mono text-[11px]"
                                    />
                                </div>
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-3">
                                <Button variant="ghost" onClick={() => setSelectedProviderId('antigravity')}>Cancel</Button>
                                <Button onClick={handleAddProvider} className="bg-indigo-600 hover:bg-indigo-500">
                                    <Check className="w-4 h-4 mr-2" /> Save Provider
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : selectedProvider ? (
                    <>
                        {/* Header */}
                        <div className="p-6 pb-4 border-b border-white/5 bg-background/40 backdrop-blur-sm sticky top-0 z-10">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center shadow-lg overflow-hidden">
                                        {(() => {
                                            const Icon = selectedProvider.icon;
                                            return selectedProvider.iconFile ? (
                                                <img src={selectedProvider.iconFile} alt={selectedProvider.name} className="w-6 h-6 object-contain brightness-0 dark:invert" />
                                            ) : (
                                                <Icon className="w-6 h-6 text-indigo-400" />
                                            );
                                        })()}
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-semibold tracking-tight">{selectedProvider.name}</h2>
                                        {selectedProvider.id !== 'antigravity' && (
                                            <p className="text-[12px] text-muted-foreground font-mono mt-0.5 opacity-80">
                                                {selectedProvider.source} • {selectedProvider.version}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-4">
                                    <Button variant="outline" size="sm" className="h-8 rounded-full text-[11px] px-3 gap-2 border-white/10 hover:bg-white/5">
                                        <RefreshCw className="w-3 h-3" />
                                    </Button>
                                    <Switch
                                        checked={selectedProvider.enabled}
                                        onCheckedChange={(c) => handleToggle(selectedProvider.id, c)}
                                    />
                                </div>
                            </div>

                            {/* CodexBar Grid Stats */}
                            <div className="mt-4 grid grid-cols-2 gap-2 text-[10px]">
                                <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/5 px-2 py-1">
                                    <span className="text-muted-foreground">State</span>
                                    {selectedProvider.enabled ? (
                                        <span className="inline-flex items-center gap-1 text-green-400 font-medium">
                                            <CheckCircle2 className="w-3 h-3" /> Enabled
                                        </span>
                                    ) : (
                                        <span className="text-muted-foreground">Disabled</span>
                                    )}
                                </div>

                                {selectedProvider.id !== 'antigravity' && (
                                    <>
                                        <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/5 px-2 py-1">
                                            <span className="text-muted-foreground">Source</span>
                                            <span className="text-muted-foreground font-mono opacity-80">{selectedProvider.source}</span>
                                        </div>
                                        <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/5 px-2 py-1">
                                            <span className="text-muted-foreground">Version</span>
                                            <span className="text-muted-foreground">{selectedProvider.version}</span>
                                        </div>
                                    </>
                                )}

                                <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/5 px-2 py-1">
                                    <span className="text-muted-foreground">Updated</span>
                                    <span className="text-muted-foreground opacity-80">{selectedProvider.updatedAt || 'Not fetched yet'}</span>
                                </div>

                                {selectedProvider.statusMessage && (
                                    <div className="col-span-2 flex items-center justify-between rounded-md border border-indigo-500/20 bg-indigo-500/5 px-2 py-1">
                                        <span className="text-muted-foreground">Status</span>
                                        <span className="text-indigo-300/90 font-medium">{selectedProvider.statusMessage}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Content Body */}
                        <div className="p-8 space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">

                            {/* Zenith Special Content: Accounts Manager */}
                            {selectedProvider.id === 'antigravity' && selectedProvider.enabled && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-[13px] font-semibold text-foreground">Active Accounts</h3>
                                    </div>

                                    <Card className="bg-transparent border-0 shadow-none overflow-visible">
                                        <CardContent className="p-0">
                                            <AccountsManager />
                                        </CardContent>
                                    </Card>

                                    <div className="p-6 bg-blue-500/5 dark:bg-blue-500/10 border border-blue-500/20 rounded-xl space-y-2">
                                        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                                            <Info className="w-4 h-4" />
                                            <h4 className="text-[12px] font-bold uppercase tracking-tight">Antigravity Quota Monitoring</h4>
                                        </div>
                                        <p className="text-[11px] text-blue-700/80 dark:text-blue-300/70 leading-relaxed px-1">
                                            This section is dedicated to monitoring and visualizing your **Antigravity** model quotas and usage limits.
                                            <br /><br />
                                            Note: Use this dashboard to keep track of your available tokens and account status.
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* Generic Provider Settings Placeholder */}
                            {selectedProvider.id !== 'antigravity' && (
                                <div className="flex flex-col items-center justify-center py-12 text-center opacity-40">
                                    <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-3">
                                        <Settings2 className="w-5 h-5" />
                                    </div>
                                    <p className="text-[12px] font-medium">Configuration not available</p>
                                    <p className="text-[10px] max-w-[200px] mt-1">
                                        This provider has not been detected locally or via API connection.
                                    </p>
                                </div>
                            )}
                        </div>
                    </>
                ) : null}
            </div>
        </div>
    );
}
