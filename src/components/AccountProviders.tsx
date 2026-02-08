import { useState, useMemo, useEffect } from "react";
import { Button } from "@/components/ui/button";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
    Server,
    Settings2,
    Zap,
    Cpu,
    Globe,
    ChevronRight,
    Check,
    GripVertical
} from "lucide-react";

import { AntigravityConfigView } from "./providers/AntigravityConfigView";
import { GeminiConfigView } from "./providers/GeminiConfigView";
import { ZaiConfigView } from "./providers/ZaiConfigView";
import { TimeAgo } from './TimeAgo';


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
        iconFile: './icon/ProviderIcon-antigravity.svg',
        enabled: true,
        state: 'active',
        source: 'service',
        version: '2.0.0',
        updatedAt: undefined,
        statusRequest: 'success',
        statusMessage: 'Operational'
    },
    {
        id: 'gemini',
        name: 'Gemini CLI',
        description: 'Multi-account Google Cloud assistance',
        icon: Globe,
        iconFile: './icon/ProviderIcon-gemini.svg',
        enabled: true,
        state: 'active',
        source: 'system',
        version: '1.0.0',
        statusRequest: 'success'
    },
    {
        id: 'zai',
        name: 'z.ai',
        description: 'Zhipu AI monitor',
        icon: Globe,
        iconFile: './icon/ProviderIcon-zai.svg',
        enabled: true,
        state: 'active',
        source: 'api',
        version: '1.0.0',
        statusRequest: 'success'
    }
];

// Provider Presets for New Form
const PROVIDER_PRESETS: Record<string, { name: string; icon: any; iconFile?: string; defaultBase: string; defaultModel: string }> = {
    'openai': { name: 'OpenAI', icon: Zap, defaultBase: 'https://api.openai.com/v1', defaultModel: 'gpt-4o' },
    'gemini': { name: 'Gemini', icon: Globe, iconFile: './icon/ProviderIcon-gemini.svg', defaultBase: 'https://generativelanguage.googleapis.com/v1beta/openai/', defaultModel: 'gemini-2.0-flash-lite' },
    'groq': { name: 'Groq', icon: Cpu, iconFile: './icon/ProviderIcon-groq.svg', defaultBase: 'https://api.groq.com/openai/v1', defaultModel: 'openai/gpt-oss-120b' },
    'deepseek': { name: 'DeepSeek', icon: Cpu, iconFile: './icon/ProviderIcon-deepseek.svg', defaultBase: 'https://api.deepseek.com', defaultModel: 'deepseek-chat' },
    'qwen': { name: 'Qwen', icon: Check, iconFile: './icon/ProviderIcon-qwen.svg', defaultBase: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', defaultModel: 'qwen-flash' },
    'cerebras': { name: 'Cerebras', icon: Zap, iconFile: './icon/ProviderIcon-cerebras.svg', defaultBase: 'https://api.cerebras.ai/v1', defaultModel: 'gpt-oss-120b' },
    'lmstudio': { name: 'LM Studio', icon: Server, iconFile: './icon/ProviderIcon-lmstudio.svg', defaultBase: 'http://localhost:1234/v1', defaultModel: 'llama-3.2-1b-instruct' },
    'local': { name: 'Local (Ollama)', icon: Server, iconFile: './icon/ollama.svg', defaultBase: 'http://localhost:11434/v1', defaultModel: 'llama3' },
    'anthropic': { name: 'Anthropic', icon: Zap, iconFile: './icon/ProviderIcon-claude.svg', defaultBase: 'https://api.anthropic.com/v1', defaultModel: 'claude-3-opus-20240229' },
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
    const [geminiStatus, setGeminiStatus] = useState<any>(null);
    const [zaiStatus, setZaiStatus] = useState<any>(null);
    const [accounts, setAccounts] = useState<any[]>([]);
    const [loadingAccounts, setLoadingAccounts] = useState(false);

    // New Provider Form State
    const defaultPreset = PROVIDER_PRESETS.openai;
    const [newName, setNewName] = useState(defaultPreset.name);
    const [newType, setNewType] = useState<string>('openai');
    const [newKey, setNewKey] = useState('');
    const [newModel, setNewModel] = useState(defaultPreset.defaultModel);
    const [newBaseUrl, setNewBaseUrl] = useState(defaultPreset.defaultBase);

    useEffect(() => {
        if (ipc) {
            ipc.invoke('get-settings')?.then((s: any) => {
                setSettings(s || {});
                setProviders(prev => prev.map(p =>
                    p.id === 'antigravity' ? { ...p, enabled: s?.zenithEnabled ?? true } : p
                ));
            });

            ipc.invoke('get-accounts')?.then((accs: any[]) => {
                setAccounts(accs || []);
                updateAntigravityTimestamp(accs);
            });

            // Fetch Gemini Status
            ipc.invoke('get-gemini-status')?.then((status: any) => {
                setGeminiStatus(status);
            });

            // Fetch Zai Status
            ipc.invoke('get-zai-status')?.then((status: any) => {
                setZaiStatus(status);
            });

            const updateAntigravityTimestamp = (accs: any[]) => {
                if (accs && accs.length > 0) {
                    const latest = accs.reduce((prev, curr) =>
                        (new Date(curr.updatedAt || 0) > new Date(prev.updatedAt || 0)) ? curr : prev
                        , accs[0]);
                    if (latest.updatedAt) {
                        setProviders(prev => prev.map(p =>
                            p.id === 'antigravity' ? { ...p, updatedAt: latest.updatedAt } : p
                        ));
                    }
                }
            };

            const handleAccountsUpdate = (_event: any, accs: any[]) => {
                setAccounts(accs || []);
                updateAntigravityTimestamp(accs);
            };

            ipc.on('accounts-updated', handleAccountsUpdate);

            ipc.on('zai-status-updated', (status: any) => {
                console.log('[AccountProviders] Zai status broadcast received:', status);
                setZaiStatus(status);
            });

            ipc.on('gemini-status-updated', (status: any) => {
                console.log('[AccountProviders] Gemini status broadcast received:', status);
                setGeminiStatus(status);
            });

            // Load custom providers if we had them stored
            loadProviders();

            return () => {
                ipc?.removeAllListeners('accounts-updated');
                ipc?.removeAllListeners('zai-status-updated');
                ipc?.removeAllListeners('gemini-status-updated');
            };
        }
    }, [ipc]);

    const handleRefreshAccounts = async () => {
        if (!ipc) return;
        setLoadingAccounts(true);
        try {
            await ipc.invoke('refresh-all');
            const accs = await ipc.invoke('get-accounts');
            setAccounts(accs || []);
        } finally {
            setLoadingAccounts(false);
        }
    };

    const handleRemoveAccount = async (id: string) => {
        if (!ipc) return;
        await ipc.invoke('remove-account', id);
        const accs = await ipc.invoke('get-accounts');
        setAccounts(accs || []);
    };

    const handleStartAuth = () => {
        if (!ipc) return;
        ipc.send('start-auth');
    };

    const handleAddGeminiAccount = async () => {
        if (!ipc) return;
        try {
            await ipc.invoke('add-gemini-account');
            const status = await ipc.invoke('get-gemini-status');
            setGeminiStatus(status);
        } catch (e) {
            console.error("Failed to add gemini account", e);
        }
    };

    const handleRemoveGeminiAccount = async (accountId: string) => {
        if (!ipc) return;
        try {
            await ipc.invoke('remove-gemini-account', accountId);
            const status = await ipc.invoke('get-gemini-status');
            setGeminiStatus(status);
        } catch (e) {
            console.error("Failed to remove gemini account", e);
        }
    };

    const handleAddZaiAccount = async (label: string, apiKey: string, region: any) => {
        console.log('[AccountProviders] handleAddZaiAccount called', { label, region });
        if (!ipc) {
            console.error('[AccountProviders] IPC not available');
            return;
        }
        try {
            const status = await ipc.invoke('add-zai-account', { label, apiKey, region });
            console.log('[AccountProviders] add-zai-account status received:', status);
            setZaiStatus(status);
        } catch (e) {
            console.error("[AccountProviders] Failed to add zai account", e);
        }
    };

    const handleRemoveZaiAccount = async (id: string) => {
        if (!ipc) return;
        try {
            const status = await ipc.invoke('remove-zai-account', id);
            setZaiStatus(status);
        } catch (e) {
            console.error("Failed to remove zai account", e);
        }
    };


    const handleRefreshZai = async (id?: string) => {
        if (!ipc) return;
        try {
            const status = id
                ? await ipc.invoke('refresh-zai-account', id)
                : await ipc.invoke('refresh-all-zai');
            setZaiStatus(status);
        } catch (e) {
            console.error("Failed to refresh zai", e);
        }
    };

    const loadProviders = async () => {
        // Logic to merge real providers with MOCK_PROVIDERS would go here
    };

    const handleToggle = (id: string, checked: boolean) => {
        setProviders(prev => prev.map(p => p.id === id ? { ...p, enabled: checked } : p));
        if (id === 'antigravity' && ipc) {
            ipc.invoke('update-settings', { ...settings, zenithEnabled: checked });
            setSettings({ ...settings, zenithEnabled: checked });
        } else if (id === 'gemini' && ipc) {
            ipc.invoke('update-settings', { ...settings, geminiEnabled: checked });
            setSettings({ ...settings, geminiEnabled: checked });
        } else if (id === 'zai' && ipc) {
            ipc.invoke('update-settings', { ...settings, zaiEnabled: checked });
            setSettings({ ...settings, zaiEnabled: checked });
        }
    };

    // UNUSED - Función esqueleto para agregar nuevos proveedores
    // TODO: Implementar funcionalidad completa de agregar proveedores personalizados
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
            <div className="w-[280px] border-r border-white/10 bg-white/70 dark:bg-slate-900/70 flex flex-col rounded-l-2xl shadow-inner">
                <ScrollArea className="flex-1 hide-scrollbar">
                    <div className="p-3 pr-4 space-y-1">
                        {providers.map(provider => {
                            const Icon = provider.icon;
                            const isSelected = selectedProviderId === provider.id;
                            const statusText = provider.enabled ? 'Connected' : 'Not detected';
                            return (
                                <button
                                    key={provider.id}
                                    onClick={() => setSelectedProviderId(provider.id)}
                                    draggable
                                    onDragStart={() => setDraggingId(provider.id)}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={() => handleReorder(provider.id)}
                                    className={`w-[calc(100%-12px)] mr-3 flex items-center gap-3 px-3 pr-5 py-2.5 rounded-xl transition-all text-left group border overflow-visible ${isSelected
                                        ? 'bg-white/90 dark:bg-indigo-500/20 text-slate-900 dark:text-indigo-100 border-indigo-500/40 ring-1 ring-indigo-500/30 shadow-sm'
                                        : 'text-slate-600 dark:text-slate-400 border-transparent hover:bg-white/70 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-slate-200'
                                        }`}
                                >
                                    <div className="text-muted-foreground/50 group-hover:text-muted-foreground">
                                        <GripVertical className="w-3.5 h-3.5" />
                                    </div>
                                    <div className={`flex items-center justify-center w-6 h-6 rounded-full overflow-hidden ${isSelected ? 'text-indigo-500 bg-indigo-500/15' : 'text-muted-foreground/70 bg-white/30'}`}>
                                        {provider.iconFile ? (
                                            <img src={provider.iconFile} alt={provider.name} className="w-4 h-4 object-contain brightness-0 dark:invert" />
                                        ) : (
                                            <Icon className="w-4 h-4" />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0 pr-2">
                                        <div className="flex items-center justify-between">
                                            <span className={`text-[12px] font-medium leading-none ${isSelected ? 'text-slate-900 dark:text-indigo-100' : ''}`}>
                                                {provider.name}
                                            </span>
                                            <div className="w-1.5 h-1.5 mr-1">
                                                <div className={`w-1.5 h-1.5 rounded-full transition-opacity ${provider.enabled ? 'bg-green-500 shadow-[0_0_4px_rgba(34,197,94,0.4)] opacity-100' : 'opacity-0'}`} />
                                            </div>
                                        </div>
                                        <div className={`text-[10px] mt-1 pr-2 font-normal leading-tight flex items-center gap-2 ${isSelected ? 'text-slate-600 dark:text-indigo-300/60' : 'opacity-70'}`}>
                                            <span className={provider.enabled ? 'text-green-600/80 dark:text-green-400/80' : ''}>
                                                {statusText}
                                            </span>
                                            <span className="w-px h-2.5 bg-white/10" />
                                            <TimeAgo date={provider.updatedAt} className="opacity-80" prefix="Updated" />
                                        </div>
                                    </div>
                                    <div className="w-3 h-3 ml-1 flex items-center justify-center shrink-0">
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
                {/* UNUSED - UI esqueleto para agregar nuevos proveedores (funcionalidad no implementada) */}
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
                        {/* Zenith/Antigravity Config View */}
                        {selectedProvider.id === 'antigravity' && (
                            <AntigravityConfigView
                                provider={selectedProvider}
                                onToggle={handleToggle}
                                accounts={accounts}
                                loading={loadingAccounts}
                                onRefresh={handleRefreshAccounts}
                                onRemove={handleRemoveAccount}
                                onAdd={handleStartAuth}
                            />
                        )}

                        {/* Gemini Config View */}
                        {selectedProvider.id === 'gemini' && (
                            <GeminiConfigView
                                provider={selectedProvider}
                                onToggle={handleToggle}
                                geminiStatus={geminiStatus}
                                onAddAccount={handleAddGeminiAccount}
                                onRemoveAccount={handleRemoveGeminiAccount}
                                onRefresh={() => {
                                    if (ipc) ipc.invoke('get-gemini-status').then(setGeminiStatus);
                                }}
                            />
                        )}

                        {/* Zai Config View */}
                        {selectedProvider.id === 'zai' && (
                            <ZaiConfigView
                                provider={selectedProvider}
                                onToggle={handleToggle}
                                zaiStatus={zaiStatus}
                                onAddAccount={handleAddZaiAccount}
                                onRemoveAccount={handleRemoveZaiAccount}
                                onRefresh={handleRefreshZai}
                            />
                        )}

                        {/* Generic Provider Settings Placeholder */}
                        {selectedProvider.id !== 'antigravity' && selectedProvider.id !== 'gemini' && selectedProvider.id !== 'zai' && (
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
                    </>
                ) : null}
            </div>
        </div>
    );
}
