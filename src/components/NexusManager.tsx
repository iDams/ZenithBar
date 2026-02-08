import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
    Trash2,
    Power,
    Server,
    Check,
    Cpu,
    Zap,
    Globe,
    Settings,

    Copy,
    RefreshCw,
    Eye,
    EyeOff,
    KeyRound,
    MessageSquare,
    FileCode
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ProviderConfig {
    id: string;
    name: string;
    type: 'openai' | 'gemini' | 'anthropic' | 'cerebras' | 'groq' | 'deepseek' | 'qwen' | 'lmstudio' | 'local';
    baseUrl?: string;
    apiKey: string;
    model: string;
    enabled: boolean;
}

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

export function NexusManager() {
    const [providers, setProviders] = useState<ProviderConfig[]>([]);

    const ipc = useMemo(() => {
        const w = window as any;
        return w.electron?.ipcRenderer || null;
    }, []);

    // Form State
    const defaultPreset = PROVIDER_PRESETS.openai;
    const [newName, setNewName] = useState(defaultPreset.name);
    const [newType, setNewType] = useState<string>('openai');
    const [newKey, setNewKey] = useState('');
    const [newModel, setNewModel] = useState(defaultPreset.defaultModel);
    const [newBaseUrl, setNewBaseUrl] = useState(defaultPreset.defaultBase);

    const [showConnection, setShowConnection] = useState(false);
    const [nexusKey, setNexusKey] = useState<string>('Loading...');
    const [showKey, setShowKey] = useState(false);
    const [activeExample, setActiveExample] = useState<string>('curl');

    const [nexusEnabled, setNexusEnabled] = useState(true);

    // New Features State
    const [activeTab, setActiveTab] = useState<'providers' | 'playground' | 'config'>('providers');
    const [systemPrompt, setSystemPromptState] = useState('');
    const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
    const [chatInput, setChatInput] = useState('');
    const [isChatting, setIsChatting] = useState(false);

    useEffect(() => {
        loadSettings();
        loadProviders();
        loadNexusKey();
    }, []);

    const loadSettings = async () => {
        if (!ipc) return;
        const settings = await ipc.invoke('get-settings');
        setNexusEnabled(settings.nexusEnabled ?? true);
        setSystemPromptState(settings.nexusSystemPrompt || '');
    };

    const handleSavePrompt = async () => {
        if (!ipc) return;
        await ipc.invoke('update-settings', { nexusSystemPrompt: systemPrompt });
    };

    const handleSendMessage = async () => {
        if (!chatInput.trim() || isChatting) return;

        const newUserMsg = { role: 'user' as const, content: chatInput };
        const newHistory = [...chatMessages, newUserMsg];

        setChatMessages(newHistory);
        setChatInput('');
        setIsChatting(true);

        console.log(`[DEBUG] Sending Playground message to Nexus Gateway...`);
        try {
            const response = await fetch('http://localhost:8888/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${nexusKey}`
                },
                body: JSON.stringify({
                    model: 'nexus',
                    messages: newHistory
                })
            });
            console.log(`[DEBUG] Playground Response status: ${response.status}`);

            const data = await response.json();
            if (data.error) throw new Error(data.error.message || 'Unknown error');

            const assistantMsg = data.choices?.[0]?.message;
            if (assistantMsg) {
                setChatMessages(prev => [...prev, { role: 'assistant', content: assistantMsg.content }]);
            }
        } catch (e: any) {
            setChatMessages(prev => [...prev, { role: 'assistant', content: `Error: ${e.message}` }]);
        } finally {
            setIsChatting(false);
        }
    };

    const handleToggleNexus = async () => {
        if (!ipc) return;
        const newStatus = !nexusEnabled;
        setNexusEnabled(newStatus);
        await ipc.invoke('update-settings', { nexusEnabled: newStatus });
    };

    const loadNexusKey = async () => {
        if (!ipc) return;
        const key = await ipc.invoke('get-nexus-key');
        setNexusKey(key || 'sk-zenith-default');
    };

    const handleRegenerateKey = async () => {
        if (!ipc) return;
        if (!confirm('Regenerate API Key? This will invalidate the old key immediately.')) return;
        const key = await ipc.invoke('regenerate-nexus-key');
        setNexusKey(key);
    };

    const loadProviders = async () => {
        if (!ipc) return;
        const list = await ipc.invoke('get-providers');
        setProviders(list || []);
    };

    const handleAdd = async () => {
        if (!newName || !newKey || !newModel) return;

        if (!ipc) return;
        await ipc.invoke('add-provider', {
            name: newName,
            type: newType,
            apiKey: newKey,
            model: newModel,
            baseUrl: newBaseUrl,
            enabled: true
        });

        resetForm();
        loadProviders();
    };

    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!ipc) return;
        await ipc.invoke('delete-provider', id);
        loadProviders();
    };

    const handleToggle = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!ipc) return;
        await ipc.invoke('toggle-provider', id);
        loadProviders();
    };

    const resetForm = () => {
        setNewType('openai');
        setNewName(defaultPreset.name);
        setNewKey('');
        setNewModel(defaultPreset.defaultModel);
        setNewBaseUrl(defaultPreset.defaultBase);
    }

    const applyPreset = (type: string) => {
        setNewType(type);
        const preset = PROVIDER_PRESETS[type as keyof typeof PROVIDER_PRESETS];
        if (preset) {
            setNewName(preset.name);
            setNewModel(preset.defaultModel);
            setNewBaseUrl(preset.defaultBase);
        }
    };

    return (
        <div className="flex flex-col gap-4 w-full select-none h-full">
            {/* Top Navigation Tabs */}
            <div className="flex items-center gap-1 bg-white/60 dark:bg-black/30 p-1 rounded-full w-fit mx-auto border border-white/10 shadow-sm">
                <button
                    onClick={() => setActiveTab('providers')}
                    className={`px-4 py-1.5 rounded-full text-[11px] font-medium transition-all flex items-center gap-2 ${activeTab === 'providers' ? 'bg-white/80 dark:bg-black/40 shadow-sm text-foreground' : 'text-muted-foreground hover:bg-white/40 dark:hover:bg-black/20'}`}
                >
                    <Server className="w-3.5 h-3.5" />
                    Providers
                </button>
                <button
                    onClick={() => setActiveTab('playground')}
                    className={`px-4 py-1.5 rounded-full text-[11px] font-medium transition-all flex items-center gap-2 ${activeTab === 'playground' ? 'bg-white/80 dark:bg-black/40 shadow-sm text-foreground' : 'text-muted-foreground hover:bg-white/40 dark:hover:bg-black/20'}`}
                >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Playground
                </button>
                <button
                    onClick={() => setActiveTab('config')}
                    className={`px-4 py-1.5 rounded-full text-[11px] font-medium transition-all flex items-center gap-2 ${activeTab === 'config' ? 'bg-white/80 dark:bg-black/40 shadow-sm text-foreground' : 'text-muted-foreground hover:bg-white/40 dark:hover:bg-black/20'}`}
                >
                    <FileCode className="w-3.5 h-3.5" />
                    Prompt
                </button>
            </div>

            {activeTab === 'providers' && (
                <div className="grid gap-4 w-full lg:grid-cols-[1.05fr_0.95fr] animate-in fade-in slide-in-from-bottom-2 duration-300">
                    {/* Providers List (Existing logic) */}
                    <Card className="bg-background/40 border-muted-foreground/10">
                        <div className="px-4 pt-4 pb-0 space-y-4">
                            {/* Header Controls */}
                            <div className="flex items-center justify-between border-b border-white/5 pb-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-[13px] font-semibold tracking-tight">Nexus Gateway</h2>
                                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-4 border-0 ${nexusEnabled ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                                            {nexusEnabled ? 'ONLINE' : 'OFFLINE'}
                                        </Badge>
                                    </div>
                                    <p className="text-[11px] text-muted-foreground mt-0.5">Local API Server Port 8888</p>
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleToggleNexus}
                                    className={`h-7 text-[11px] gap-2 border-white/10 ${nexusEnabled ? 'hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20' : 'hover:bg-indigo-500/10 hover:text-indigo-400 hover:border-indigo-500/20'}`}
                                >
                                    <Power className="w-3 h-3" />
                                    {nexusEnabled ? 'Stop Service' : 'Start Service'}
                                </Button>
                            </div>

                            {/* Providers Title */}
                            <div className="flex items-center justify-between pt-1">
                                <div>
                                    <p className="text-[12px] font-semibold tracking-tight">Configured Providers</p>
                                    <p className="text-[10px] text-muted-foreground opacity-80">Fallbacks for Nexus requests.</p>
                                </div>
                                <Badge variant="secondary" className="text-[10px] px-2 py-0.5 opacity-60 font-mono">
                                    {providers.length} Active
                                </Badge>
                            </div>
                        </div>
                        <CardContent className="p-4 pt-2 space-y-2">
                            {providers.length === 0 && (
                                <div className="text-center p-6 opacity-60 text-[12px]">
                                    No providers configured.<br />Add one to start using Nexus.
                                </div>
                            )}

                            {providers.map(p => {
                                const preset = PROVIDER_PRESETS[p.type as keyof typeof PROVIDER_PRESETS];
                                const PresetIcon = preset?.icon || Server;
                                const iconFile = preset?.iconFile;

                                return (
                                    <Card key={p.id} className={`p-3 relative group overflow-hidden transition-all border border-white/10 shadow-sm hover:shadow-md hover:bg-white/60 dark:hover:bg-black/30 ${!p.enabled ? 'opacity-60 grayscale' : 'bg-white/60 dark:bg-black/20'}`}>
                                        <div className="flex justify-between items-start">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${p.enabled ? 'bg-indigo-500/10' : 'bg-gray-500/10'}`}>
                                                    {iconFile ? (
                                                        <img src={iconFile} alt={p.name} className="w-5 h-5 object-contain brightness-0 dark:invert" />
                                                    ) : (
                                                        <PresetIcon className={`w-4 h-4 ${p.enabled ? 'text-indigo-400' : 'text-gray-400'}`} />
                                                    )}
                                                </div>
                                                <div>
                                                    <div className="font-semibold text-[12px] flex items-center gap-2">
                                                        {p.name}
                                                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 uppercase opacity-60">
                                                            {p.type}
                                                        </Badge>
                                                    </div>
                                                    <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                                                        {p.model}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className={`h-7 w-7 transition-colors ${p.enabled ? 'text-green-400 hover:text-green-300' : 'text-gray-500 hover:text-gray-400'}`}
                                                    onClick={(e) => handleToggle(p.id, e)}
                                                    title={p.enabled ? "Disable Provider" : "Enable Provider"}
                                                >
                                                    <Power className="w-3.5 h-3.5" />
                                                </Button>

                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <Settings className="w-3.5 h-3.5" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem onClick={(e) => handleDelete(p.id, e)} className="text-destructive focus:text-destructive">
                                                            <Trash2 className="mr-2 h-4 w-4" />
                                                            Delete
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </div>

                                        {p.enabled && (
                                            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent opacity-50" />
                                        )}
                                    </Card>
                                );
                            })}
                        </CardContent>
                    </Card>

                    {/* New Provider Form */}
                    <Card className="bg-background/40 border-muted-foreground/10">
                        <CardContent className="p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-[12px] font-semibold tracking-tight">New Provider</p>
                                    <p className="text-[11px] text-muted-foreground">Agrega tus credenciales de forma clara.</p>
                                </div>
                                <Button variant="ghost" size="sm" className="text-[11px] px-2 h-7" onClick={resetForm}>
                                    Clear
                                </Button>
                            </div>

                            <div className="bg-muted/60 p-1 rounded-lg">
                                <div className="grid grid-cols-2 gap-1">
                                    {Object.entries(PROVIDER_PRESETS).map(([key, info]) => (
                                        <div
                                            key={key}
                                            onClick={() => applyPreset(key)}
                                            className={`cursor-pointer px-2 py-1.5 rounded-md text-[11px] border flex items-center gap-2 transition-all ${newType === key ? 'bg-background/90 border-border shadow-sm' : 'border-transparent hover:bg-background/70'}`}
                                        >
                                            {info.iconFile ? (
                                                <img src={info.iconFile} alt={info.name} className="w-3 h-3 object-contain brightness-0 dark:invert" />
                                            ) : (
                                                <info.icon className="w-3 h-3" />
                                            )}
                                            {info.name}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <Input
                                placeholder="Provider Name"
                                value={newName}
                                onChange={e => setNewName(e.target.value)}
                                className="bg-background/70 border-white/10 h-9 text-[12px]"
                            />

                            {/* API Key Input - Hidden for Local Providers */}
                            {newType !== 'local' && newType !== 'lmstudio' && (
                                <Input
                                    placeholder="API Key"
                                    type="password"
                                    value={newKey}
                                    onChange={e => setNewKey(e.target.value)}
                                    className="bg-background/70 border-white/10 h-9 text-[12px]"
                                />
                            )}

                            <div className="flex gap-2">
                                <Input
                                    placeholder="Model ID (e.g. gpt-4)"
                                    value={newModel}
                                    onChange={e => setNewModel(e.target.value)}
                                    className="bg-background/70 border-white/10 h-9 text-[12px] w-full"
                                />
                            </div>

                            <Input
                                placeholder="Base URL (Optional)"
                                value={newBaseUrl}
                                onChange={e => setNewBaseUrl(e.target.value)}
                                className="bg-background/70 border-white/10 h-9 text-[11px] font-mono opacity-80"
                            />

                            <Button onClick={handleAdd} className="w-full h-9 rounded-full" disabled={!newName || ((newType !== 'local' && newType !== 'lmstudio') && !newKey)}>
                                <Check className="w-4 h-4 mr-2" /> Save Provider
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Connection Info */}
                    <Card className="bg-background/40 border-muted-foreground/10">
                        <CardContent className="p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="p-1.5 rounded-md bg-indigo-500/10 text-indigo-400">
                                        <KeyRound className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-[12px] font-semibold tracking-tight">Connection</p>
                                        <p className="text-[11px] text-muted-foreground">Endpoint y API key de Nexus</p>
                                    </div>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-[11px] px-2 h-7"
                                    onClick={() => setShowConnection(v => !v)}
                                >
                                    {showConnection ? 'Hide' : 'Show'}
                                </Button>
                            </div>

                            {showConnection && (
                                <div className="space-y-3">
                                    <div className="text-[11px] text-muted-foreground">
                                        Endpoint: <code className="bg-muted px-1 rounded">http://localhost:8888/v1</code>
                                    </div>

                                    <div className="bg-muted/40 p-2 rounded-md border border-white/5 flex items-center justify-between">
                                        <div className="flex items-center gap-2 overflow-hidden">
                                            <span className="text-[10px] font-medium text-muted-foreground w-12">API Key:</span>
                                            <code className="text-[11px] font-mono tracking-wide opacity-80 truncate max-w-[160px]">
                                                {showKey ? nexusKey : '•'.repeat(24)}
                                            </code>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowKey(!showKey)} title={showKey ? "Hide" : "Show"}>
                                                {showKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                            </Button>
                                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => navigator.clipboard.writeText(nexusKey)} title="Copy Key">
                                                <Copy className="w-3 h-3" />
                                            </Button>
                                            <Button variant="ghost" size="icon" className="h-6 w-6 text-indigo-400 hover:text-indigo-300" onClick={handleRegenerateKey} title="Regenerate Key">
                                                <RefreshCw className="w-3 h-3" />
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between px-1">
                                        <div className="bg-muted/60 p-1 rounded-lg">
                                            <div className="grid grid-cols-3 gap-1">
                                                {([
                                                    { id: 'curl', label: 'cURL' },
                                                    { id: 'python', label: 'Python' },
                                                    { id: 'node', label: 'Node' },
                                                ] as const).map((opt) => (
                                                    <button
                                                        key={opt.id}
                                                        onClick={() => setActiveExample(opt.id)}
                                                        className={`px-2 py-1 rounded-md text-[10px] font-medium transition-all ${activeExample === opt.id ? 'bg-background/90 border border-border shadow-sm' : 'border border-transparent hover:bg-background/70'}`}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-5 text-[10px] px-2 hover:bg-white/10"
                                            onClick={() => {
                                                const codeMap: Record<string, string> = {
                                                    curl: `curl http://localhost:8888/v1/chat/completions \\\n  -H "Authorization: Bearer ${nexusKey}" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "model": "nexus",\n    "messages": [{"role": "user", "content": "Hello!"}]\n  }'`,
                                                    python: `from openai import OpenAI\n\nclient = OpenAI(\n    base_url="http://localhost:8888/v1",\n    api_key="${nexusKey}"\n)\n\nresponse = client.chat.completions.create(\n    model="nexus",\n    messages=[{"role": "user", "content": "Hello!"}]\n)\nprint(response.choices[0].message.content)`,
                                                    node: `import OpenAI from "openai";\n\nconst client = new OpenAI({\n  baseURL: "http://localhost:8888/v1",\n  apiKey: "${nexusKey}"\n});\n\nconst response = await client.chat.completions.create({\n  model: "nexus",\n  messages: [{ role: "user", content: "Hello!" }]\n});\n\nconsole.log(response.choices[0].message.content);`
                                                };
                                                navigator.clipboard.writeText(codeMap[activeExample]);
                                            }}
                                        >
                                            <Copy className="w-3 h-3 mr-1" /> Copy
                                        </Button>
                                    </div>
                                    <div className="bg-black/85 rounded-md p-2.5 border border-white/15 overflow-x-auto">
                                        {activeExample === 'curl' && (
                                            <pre className="text-[10px] font-mono text-slate-100 whitespace-pre">
                                                <span className="text-indigo-300">curl</span> http://localhost:8888/v1/chat/completions \<br />
                                                {'  '}-H <span className="text-emerald-300">"Authorization: Bearer {nexusKey.substring(0, 8)}..."</span> \<br />
                                                {'  '}-H <span className="text-emerald-300">"Content-Type: application/json"</span> \<br />
                                                {'  '}-d <span className="text-amber-300">'{'{'}"model": "nexus", "messages": [...] {'}'}'</span>
                                            </pre>
                                        )}
                                        {activeExample === 'python' && (
                                            <pre className="text-[10px] font-mono text-slate-100 whitespace-pre">
                                                <span className="text-pink-300">from</span> openai <span className="text-pink-300">import</span> OpenAI<br />
                                                <br />
                                                client = OpenAI(<br />
                                                {'    '}base_url=<span className="text-emerald-300">"http://localhost:8888/v1"</span>,<br />
                                                {'    '}api_key=<span className="text-emerald-300">"{nexusKey.substring(0, 8)}..."</span><br />
                                                )<br />
                                            </pre>
                                        )}
                                        {activeExample === 'node' && (
                                            <pre className="text-[10px] font-mono text-slate-100 whitespace-pre">
                                                <span className="text-sky-300">import</span> OpenAI <span className="text-sky-300">from</span> "openai";<br />
                                                <br />
                                                <span className="text-sky-300">const</span> client = <span className="text-sky-300">new</span> OpenAI({"{"}<br />
                                                {'  '}baseURL: <span className="text-emerald-300">"http://localhost:8888/v1"</span>,<br />
                                                {'  '}apiKey: <span className="text-emerald-300">"{nexusKey.substring(0, 8)}..."</span><br />
                                                {"}"});<br />
                                            </pre>
                                        )}
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            )}

            {activeTab === 'playground' && (
                <div className="flex-1 flex flex-col min-h-[400px] border border-white/10 rounded-2xl bg-background/40 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300 shadow-sm">
                    <div className="p-4 border-b border-white/10 flex items-center justify-between bg-white/30 dark:bg-black/20">
                        <div>
                            <h3 className="text-[13px] font-semibold">Nexus Playground</h3>
                            <p className="text-[10px] text-muted-foreground">Test providers using the standard chat completion endpoint.</p>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => setChatMessages([])} className="h-7 text-[10px] opacity-70 hover:opacity-100">Reset</Button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 bg-white/40 dark:bg-black/10 hide-scrollbar">
                        {chatMessages.length === 0 && (
                            <div className="h-full flex flex-col items-center justify-center opacity-30 gap-2">
                                <MessageSquare className="w-8 h-8" />
                                <p className="text-[12px]">Say something to test the Nexus Router.</p>
                            </div>
                        )}
                        {chatMessages.map((msg, idx) => (
                            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-[12px] leading-relaxed shadow-sm ${msg.role === 'user'
                                    ? 'bg-blue-600 text-white rounded-tr-sm'
                                    : 'bg-white/90 dark:bg-slate-800 text-foreground rounded-tl-sm border border-black/5 dark:border-white/10'
                                    }`}>
                                    {msg.content}
                                </div>
                            </div>
                        ))}
                        {isChatting && (
                            <div className="flex justify-start">
                                <div className="bg-white/90 dark:bg-slate-800 px-4 py-2 rounded-2xl rounded-tl-sm animate-pulse text-[12px] text-muted-foreground border border-black/5 dark:border-white/10">
                                    Thinking...
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="p-3 bg-white/40 dark:bg-black/20 border-t border-white/10 flex gap-2">
                        <Input
                            placeholder="Ask Nexus something..."
                            value={chatInput}
                            onChange={e => setChatInput(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
                            className="bg-white/80 dark:bg-black/30 border-white/10 h-8 text-[11px] px-3"
                        />
                        <Button onClick={handleSendMessage} disabled={!chatInput.trim() || isChatting} className="rounded-full px-3 h-8 text-[11px]">
                            <Zap className="w-3.5 h-3.5 mr-1" />
                            Send
                        </Button>
                    </div>
                </div>
            )}

            {activeTab === 'config' && (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <Card className="bg-background/40 border-muted-foreground/10">
                        <CardContent className="p-6 space-y-6">
                            <div>
                                <h3 className="text-lg font-semibold tracking-tight">Global Prompt</h3>
                                <p className="text-[12px] text-muted-foreground mt-1">
                                    This prompt will be injected at the START of every request processed by Nexus.
                                    Use it to set a global persona, coding style, or safety instructions.
                                </p>
                            </div>

                            <div className="space-y-3">
                                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Configuration</label>
                                <textarea
                                    className="w-full h-[180px] bg-white/80 dark:bg-black/30 border border-white/10 rounded-xl p-4 text-[11px] font-mono leading-relaxed focus:outline-none focus:ring-1 focus:ring-indigo-500/50 resize-none transition-all"
                                    placeholder="e.g. You are a professional AI assistant created by Marco Astorga..."
                                    value={systemPrompt}
                                    onChange={e => setSystemPromptState(e.target.value)}
                                />
                                <div className="flex items-center justify-end">
                                    <Button onClick={handleSavePrompt} className="gap-2 bg-indigo-600 hover:bg-indigo-500 rounded-full px-5">
                                        <Check className="w-4 h-4" /> Save Prompt
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-start gap-4">
                        <div className="p-2 bg-amber-500/20 rounded-lg">
                            <Zap className="w-5 h-5 text-amber-600" />
                        </div>
                        <div className="space-y-1">
                            <p className="text-[13px] font-semibold text-amber-700">How it works</p>
                            <p className="text-[12px] text-amber-700/80 leading-relaxed">
                                When Nexus receives a request, it prepends this prompt as a <code className="bg-amber-500/15 px-1.5 py-0.5 rounded text-amber-800">system</code> message.
                                Most models prioritize the first system message for behavioral context.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
