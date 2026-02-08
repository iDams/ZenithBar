import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Settings as SettingsIcon, LayoutGrid, SlidersHorizontal, Info, Github, Globe, Mail, RefreshCw, Trash2, HardDriveDownload, FileText, Monitor } from "lucide-react";
import { AccountProviders } from "@/components/AccountProviders";
import { Slider } from "@/components/ui/slider";
import releasesData from "../RELEASES.json";
import './Main.css';

interface Settings {
    launchAtStartup: boolean;
    theme: 'system' | 'light' | 'dark';
    zenithEnabled: boolean;
    nexusEnabled: boolean;
    updateChannel: 'stable' | 'dev';
    autoUpdate: boolean;
    hideAccountEmails: boolean;
    alwaysOnTop: boolean;
    windowOpacity: number;
    debugEnabled?: boolean;
}

type Tab = 'general' | 'providers' | 'display' | 'advanced' | 'about';
type AboutPanel = 'notes' | 'support' | null;
const APP_VERSION = __APP_VERSION__;
const APP_AUTHOR = __APP_AUTHOR__;
const APP_DESCRIPTION = __APP_DESCRIPTION__;
const APP_NAME_RAW = __APP_NAME__;
const APP_PRODUCT_NAME = __APP_PRODUCT_NAME__;
const APP_REPO = __APP_REPO__;
const APP_HOMEPAGE = __APP_HOMEPAGE__;
const APP_SUPPORT_EMAIL = __APP_SUPPORT_EMAIL__;


const formatDisplayName = (rawName: string) => {
    if (!rawName) return "App";
    return rawName
        .replace(/[-_]+/g, " ")
        .split(" ")
        .filter(Boolean)
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
};

const getPrereleaseLabel = (version: string) => {
    if (!import.meta.env.DEV) return "";
    const parts = version.split("-");
    if (parts.length < 2) return "";
    const tag = parts[1].split(".")[0];
    return tag ? tag.toUpperCase() : "";
};

const getDisplayVersion = (version: string) => {
    if (!version) return "";
    if (!import.meta.env.DEV) {
        return version.split("-")[0];
    }
    return version;
};

function Settings() {
    const ipcRenderer = useMemo(() => {
        const w = window as any;
        return w.electron?.ipcRenderer || null;
    }, []);
    const getInitialTab = (): Tab => {
        const hash = window.location.hash || '';
        const queryIndex = hash.indexOf('?');
        if (queryIndex === -1) return 'general';
        const query = hash.slice(queryIndex + 1);
        const params = new URLSearchParams(query);
        const tab = params.get('tab') as Tab | null;
        if (!tab) return 'general';
        return (['general', 'providers', 'display', 'advanced', 'about'] as Tab[]).includes(tab) ? tab : 'general';
    };

    const [settings, setSettings] = useState<Settings>({
        launchAtStartup: false,
        theme: 'system',
        zenithEnabled: true,
        nexusEnabled: true,
        updateChannel: 'stable',
        autoUpdate: true,
        hideAccountEmails: false,
        alwaysOnTop: false,
        windowOpacity: 1.0,
        debugEnabled: false
    });
    const [activeTab, setActiveTab] = useState<Tab>(getInitialTab());
    const [aboutPanel, setAboutPanel] = useState<AboutPanel>(null);

    useEffect(() => {
        if (!ipcRenderer) return;
        ipcRenderer.invoke('get-settings').then((s: Settings | undefined) => {
            if (s) {
                const normalized = {
                    ...s,
                    updateChannel: (s.updateChannel as any) === 'beta' ? 'dev' : s.updateChannel,
                    windowOpacity: s.windowOpacity ?? 1.0,
                    alwaysOnTop: s.alwaysOnTop ?? false
                } as Settings;
                setSettings(normalized);
            }
        });
        ipcRenderer.on('settings-updated', (newSettings: Settings | undefined) => {
            if (newSettings) setSettings(newSettings);
        });
        ipcRenderer.on('navigate-tab', (tab: Tab) => {
            if (tab) setActiveTab(tab);
        });
        return () => {
            ipcRenderer.removeAllListeners('settings-updated');
            ipcRenderer.removeAllListeners('navigate-tab');
        };
    }, []);

    useEffect(() => {
        if (!ipcRenderer) return;
        if (activeTab === 'providers') {
            ipcRenderer.send('resize-settings', { width: 760, height: 720 });
        } else if (activeTab === 'about') {
            ipcRenderer.send('resize-settings', { width: 540, height: 700 });
        } else {
            ipcRenderer.send('resize-settings', { width: 520, height: 640 });
        }
    }, [activeTab, ipcRenderer]);

    const handleChange = (key: keyof Settings, value: any) => {
        const newSettings = { ...settings, [key]: value };
        setSettings(newSettings);
        if (key === 'theme') {
            const root = document.documentElement;
            const body = document.body;
            root.classList.remove('light', 'dark');
            body.classList.remove('light', 'dark');
            const resolved = value || 'system';
            if (resolved === 'system') {
                const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                root.classList.add(systemTheme);
                body.classList.add(systemTheme);
                root.style.colorScheme = systemTheme;
            } else {
                root.classList.add(resolved);
                body.classList.add(resolved);
                root.style.colorScheme = resolved;
            }
        }
        ipcRenderer?.invoke('update-settings', newSettings);
    };

    const handleQuit = () => {
        ipcRenderer?.send('quit-app');
    };

    const handleFactoryReset = async () => {
        if (!ipcRenderer) return;
        await ipcRenderer.invoke('factory-reset');
    };

    const handleExportData = async () => {
        if (!ipcRenderer) return;
        await ipcRenderer.invoke('export-data');
    };

    const handleOpenLogs = () => {
        ipcRenderer?.invoke('open-logs');
    };

    const tabs = [
        { id: 'general', label: 'General', icon: SettingsIcon },
        { id: 'providers', label: 'Providers', icon: LayoutGrid },
        { id: 'display', label: 'Display', icon: Monitor },
        { id: 'advanced', label: 'Advanced', icon: SlidersHorizontal },
        { id: 'about', label: 'About', icon: Info },
    ];


    return (
        <div className="h-screen w-full flex flex-col box-border overflow-hidden rounded-2xl app-shell select-none">
            {/* Native-style Toolbar */}
            <div className="app-header flex flex-col items-center pt-7 pb-3 drag-region shrink-0">
                <div className="flex gap-1.5 no-drag-region">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id as Tab)}
                                className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg transition-all ${isActive
                                    ? 'bg-background/70 text-foreground shadow-sm ring-1 ring-black/5'
                                    : 'text-muted-foreground hover:bg-background/60 hover:text-foreground'
                                    }`}
                            >
                                <Icon className={`h-[22px] w-[22px] ${isActive ? 'stroke-[2.25px]' : 'stroke-[1.5px]'}`} />
                                <span className="text-[10px] font-semibold tracking-tight leading-none">{tab.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Content Area */}
            <div className={`flex-1 overflow-y-auto hide-scrollbar animate-in fade-in duration-300 ${activeTab === 'providers' ? 'p-4' : 'p-6 space-y-8'}`}>
                {!ipcRenderer && (
                    <div className="text-sm text-muted-foreground">
                        Settings not available. IPC bridge not found.
                    </div>
                )}
                {activeTab === 'general' && (
                    <>
                        <div className="space-y-4">
                            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest pl-1">System</h3>
                            <Card className="bg-background/40 border-muted-foreground/10">
                                <CardContent className="p-4 flex items-center justify-between">
                                    <div className="space-y-1">
                                        <Label htmlFor="startup" className="text-[12px] font-semibold">Start at Login</Label>
                                        <p className="text-[11px] text-muted-foreground">Automatically opens ZenithBar when you start your Mac.</p>
                                    </div>
                                    <Switch
                                        id="startup"
                                        checked={settings.launchAtStartup}
                                        onCheckedChange={(val) => handleChange('launchAtStartup', val)}
                                    />
                                </CardContent>
                            </Card>
                        </div>

                        <div className="space-y-4">
                            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest pl-1">Appearance</h3>
                            <Card className="bg-background/40 border-muted-foreground/10">
                                <CardContent className="p-4 flex items-center justify-between">
                                    <Label htmlFor="theme" className="text-[12px] font-semibold">Current Theme</Label>
                                    <Select
                                        value={settings.theme}
                                        onValueChange={(val) => handleChange('theme', val)}
                                    >
                                        <SelectTrigger id="theme" className="w-[160px] h-9 text-[11px] bg-background/60">
                                            <SelectValue placeholder="Select theme" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="system">System Default</SelectItem>
                                            <SelectItem value="light">Light Mode</SelectItem>
                                            <SelectItem value="dark">Dark Mode</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </CardContent>
                            </Card>
                        </div>
                        <Separator className="opacity-20 my-2" />
                    </>
                )}

                {activeTab === 'display' && (
                    <div className="space-y-4">
                        <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest pl-1">Window</h3>
                        <Card className="bg-background/40 border-muted-foreground/10">
                            <CardContent className="p-4 flex items-center justify-between">
                                <div className="space-y-1">
                                    <Label className="text-[12px] font-semibold">Always on Top</Label>
                                    <p className="text-[11px] text-muted-foreground">Keep the window visible above other apps.</p>
                                </div>
                                <Switch
                                    checked={settings.alwaysOnTop}
                                    onCheckedChange={(val) => handleChange('alwaysOnTop', val)}
                                />
                            </CardContent>
                        </Card>

                        <div className="space-y-4 pt-2">
                            <div className="flex items-center justify-between px-1">
                                <Label className="text-[12px] font-semibold">Window Opacity</Label>
                                <span className="text-[11px] text-muted-foreground font-mono">{Math.round(settings.windowOpacity * 100)}%</span>
                            </div>
                            <Card className="bg-background/40 border-muted-foreground/10">
                                <CardContent className="p-4 py-6">
                                    <Slider
                                        min={0.2}
                                        max={1.0}
                                        step={0.05}
                                        value={settings.windowOpacity || 1.0}
                                        onChange={(e: any) => handleChange('windowOpacity', parseFloat(e.target.value))}
                                    />
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                )}

                {activeTab === 'advanced' && (
                    <div className="space-y-6">
                        {/* Privacy Section */}
                        <div className="space-y-4">
                            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest pl-1">Privacy</h3>
                            <Card className="bg-background/40 border-muted-foreground/10">
                                <CardContent className="p-4 flex items-center justify-between">
                                    <div className="space-y-1">
                                        <Label className="text-[12px] font-semibold">Hide account emails</Label>
                                        <p className="text-[11px] text-muted-foreground">Obscure email addresses in the interface.</p>
                                    </div>
                                    <Switch
                                        checked={settings.hideAccountEmails}
                                        onCheckedChange={(val) => handleChange('hideAccountEmails', val)}
                                    />
                                </CardContent>
                            </Card>
                        </div>

                        {/* Data Management */}
                        <div className="space-y-4">
                            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest pl-1">Data Management</h3>
                            <Card className="bg-background/40 border-muted-foreground/10">
                                <CardContent className="p-4 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <div className="space-y-0.5">
                                            <Label className="text-[12px] font-semibold">Export Data</Label>
                                            <p className="text-[11px] text-muted-foreground">Save a backup of your accounts and settings.</p>
                                        </div>
                                        <Button variant="outline" size="sm" onClick={handleExportData} className="h-8 text-[11px]">
                                            <HardDriveDownload className="w-3.5 h-3.5 mr-2" />
                                            Export JSON
                                        </Button>
                                    </div>
                                    <Separator className="opacity-10" />
                                    <div className="flex items-center justify-between">
                                        <div className="space-y-0.5">
                                            <Label className="text-[12px] font-semibold text-red-500/80">Factory Reset</Label>
                                            <p className="text-[11px] text-muted-foreground">Erase all data and reset to default.</p>
                                        </div>
                                        <Button variant="destructive" size="sm" onClick={handleFactoryReset} className="h-8 text-[11px]">
                                            <Trash2 className="w-3.5 h-3.5 mr-2" />
                                            Reset App
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Troubleshooting */}
                        <div className="space-y-4">
                            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest pl-1">Troubleshooting</h3>
                            <Card className="bg-background/40 border-muted-foreground/10">
                                <CardContent className="p-4 flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label className="text-[12px] font-semibold">Logs</Label>
                                        <p className="text-[11px] text-muted-foreground">Open the application data folder.</p>
                                    </div>
                                    <Button variant="secondary" size="sm" onClick={handleOpenLogs} className="h-8 text-[11px]">
                                        <FileText className="w-3.5 h-3.5 mr-2" />
                                        Open Folder
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>

                        {import.meta.env.DEV && (
                            <div className="space-y-4">
                                <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest pl-1">Development</h3>
                                <Card className="bg-background/40 border-muted-foreground/10">
                                    <CardContent className="p-4 flex items-center justify-between">
                                        <div className="space-y-1">
                                            <Label className="text-[12px] font-semibold">Enable Debug Mode</Label>
                                            <p className="text-[11px] text-muted-foreground">Access dev tools and debug menus.</p>
                                        </div>
                                        <Switch
                                            checked={settings.debugEnabled || false}
                                            onCheckedChange={(val) => handleChange('debugEnabled', val)}
                                        />
                                    </CardContent>
                                </Card>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'about' && (
                    <div className="flex flex-col items-center text-center gap-4 pt-2">
                        <div className="flex flex-col items-center gap-3">
                            <div className="h-12 w-12 rounded-2xl bg-white/70 dark:bg-white/10 shadow-inner border border-white/60 dark:border-white/20 flex items-center justify-center">
                                <img src="./Zenith.svg" alt="ZenithBar" className="h-8 w-8 opacity-90 dark:invert" />
                            </div>
                            <div className="space-y-1">
                                <h2 className="text-lg font-semibold tracking-tight">
                                    {APP_PRODUCT_NAME || formatDisplayName(APP_NAME_RAW)}
                                </h2>
                                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                                    <span>v{getDisplayVersion(APP_VERSION)}</span>
                                    {getPrereleaseLabel(APP_VERSION) && (
                                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 text-[10px] font-semibold uppercase tracking-wide">
                                            {getPrereleaseLabel(APP_VERSION)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <Card className="w-full max-w-md bg-background/40 border-muted-foreground/10">
                            <CardContent className="p-4 space-y-3 text-left">
                                {APP_AUTHOR && (
                                    <>
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-muted-foreground">Developer</span>
                                            <span
                                                className="font-medium text-blue-500 hover:text-blue-400 hover:underline cursor-pointer transition-colors"
                                                onClick={() => (window as any).electron.shell.openExternal('https://github.com/iDams')}
                                            >
                                                {APP_AUTHOR}
                                            </span>
                                        </div>
                                        <Separator className="opacity-20" />
                                    </>
                                )}
                                <div className="flex items-center justify-between text-[12px]">
                                    <span className="text-muted-foreground">Channel</span>
                                    <span className="font-medium">{getPrereleaseLabel(APP_VERSION) || "RELEASE"}</span>
                                </div>
                                {APP_DESCRIPTION && (
                                    <>
                                        <Separator className="opacity-20" />
                                        <div className="text-[11px] text-muted-foreground leading-relaxed">
                                            {APP_DESCRIPTION}
                                        </div>
                                    </>
                                )}
                            </CardContent>
                        </Card>

                        {(APP_REPO || APP_HOMEPAGE || APP_SUPPORT_EMAIL) && (
                            <Card className="w-full max-w-md bg-background/40 border-muted-foreground/10">
                                <CardContent className="p-4 space-y-2 text-left">
                                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest">Links</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {APP_REPO && (
                                            <a
                                                href={APP_REPO}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/40 hover:bg-white/60 dark:bg-black/20 dark:hover:bg-black/30 px-3 py-2 text-[12px]"
                                            >
                                                <Github className="w-4 h-4" />
                                                GitHub
                                            </a>
                                        )}
                                        {APP_HOMEPAGE && (
                                            <a
                                                href={APP_HOMEPAGE}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/40 hover:bg-white/60 dark:bg-black/20 dark:hover:bg-black/30 px-3 py-2 text-[12px]"
                                            >
                                                <Globe className="w-4 h-4" />
                                                Website
                                            </a>
                                        )}
                                        {APP_SUPPORT_EMAIL && (
                                            <a
                                                href={`mailto:${APP_SUPPORT_EMAIL}`}
                                                className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/40 hover:bg-white/60 dark:bg-black/20 dark:hover:bg-black/30 px-3 py-2 text-[12px]"
                                            >
                                                <Mail className="w-4 h-4" />
                                                Email
                                            </a>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        <Card className="w-full max-w-md bg-background/40 border-muted-foreground/10">
                            <CardContent className="p-4 space-y-3 text-left">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-[12px] font-semibold">Updates</p>
                                        <p className="text-[11px] text-muted-foreground">Receive stable or dev releases.</p>
                                    </div>
                                    <Switch
                                        checked={settings.autoUpdate}
                                        onCheckedChange={(val) => handleChange('autoUpdate', val)}
                                    />
                                </div>
                                <div className="flex items-center justify-between">
                                    <Label className="text-[11px] text-muted-foreground">Update Channel</Label>
                                    <Select
                                        value={import.meta.env.DEV ? settings.updateChannel : 'stable'}
                                        onValueChange={(val) => handleChange('updateChannel', val)}
                                        disabled={!import.meta.env.DEV}
                                    >
                                        <SelectTrigger className="w-[140px] h-8 text-[11px] bg-background/60">
                                            <SelectValue placeholder="Channel" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="stable">Stable</SelectItem>
                                            {import.meta.env.DEV ? <SelectItem value="dev">Dev</SelectItem> : null}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex flex-col items-center gap-2">
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        className="rounded-full text-[11px] h-8 px-4"
                                        onClick={() => {
                                            alert('Updates are coming soon. For the latest version, visit GitHub.');
                                            window.open('https://github.com/iDams/ZenithBar', '_blank');
                                        }}
                                    >
                                        <RefreshCw className="w-3.5 h-3.5 mr-1" />
                                        Check for Updates
                                    </Button>
                                    <p className="text-[10px] text-muted-foreground">
                                        Coming soon. For the latest version, visit GitHub.
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        <div className="flex items-center gap-2">
                            <Button
                                variant={aboutPanel === 'notes' ? "default" : "secondary"}
                                size="sm"
                                className="rounded-full px-4 h-8 text-[11px]"
                                onClick={() => setAboutPanel(prev => prev === 'notes' ? null : 'notes')}
                            >
                                Release Notes
                            </Button>
                            <Button
                                variant={aboutPanel === 'support' ? "default" : "secondary"}
                                size="sm"
                                className="rounded-full px-4 h-8 text-[11px]"
                                onClick={() => setAboutPanel(prev => prev === 'support' ? null : 'support')}
                            >
                                Support
                            </Button>
                        </div>

                        {aboutPanel === 'notes' && (
                            <Card className="w-full max-w-md bg-background/40 border-muted-foreground/10">
                                <CardContent className="p-4 space-y-3 text-left">
                                    <div>
                                        <p className="text-[12px] font-semibold">What's New in v{APP_VERSION}</p>
                                        <p className="text-[11px] text-muted-foreground">
                                            Recent updates focused on stability, clarity, and macOS aesthetics.
                                        </p>
                                    </div>
                                    <Separator className="opacity-20" />
                                    <ul className="text-[11px] text-muted-foreground list-disc pl-5 space-y-1">
                                        {(releasesData.find((r: any) => r.version === APP_VERSION)?.notes || releasesData[0].notes).map((note: string, i: number) => (
                                            <li key={i}>{note}</li>
                                        ))}
                                    </ul>
                                </CardContent>
                            </Card>
                        )}

                        {aboutPanel === 'support' && (
                            <Card className="w-full max-w-md bg-background/40 border-muted-foreground/10">
                                <CardContent className="p-4 space-y-3 text-left">
                                    <div>
                                        <p className="text-[12px] font-semibold">Support</p>
                                        <p className="text-[11px] text-muted-foreground">
                                            Need help? Here are the standard support steps.
                                        </p>
                                    </div>
                                    <Separator className="opacity-20" />
                                    <div className="text-[11px] text-muted-foreground space-y-1">
                                        <p>1. Check service status and try again.</p>
                                        <p>2. Use “Refresh All” to update your quotas.</p>
                                        <p>3. If the issue persists, collect logs and contact support.</p>
                                        <p>4. Report bugs or request features on GitHub.</p>
                                    </div>
                                    <div className="pt-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-7 text-[10px] rounded-full border-blue-500/30 text-blue-400 hover:bg-blue-500/10"
                                            onClick={() => (window as any).electron.shell.openExternal('https://github.com/iDams/ZenithBar/issues')}
                                        >
                                            Report a Bug on GitHub
                                        </Button>
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">
                                        Tip: Include your version ({APP_VERSION}) and channel ({getPrereleaseLabel(APP_VERSION) || "RELEASE"}).
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        <p className="text-[11px] text-muted-foreground">© {new Date().getFullYear()} {formatDisplayName(APP_NAME_RAW)}. MIT License.</p>
                    </div>
                )}

                {activeTab === 'providers' && (
                    <div className="h-full">
                        <AccountProviders />
                    </div>
                )}

                {activeTab !== 'general' && activeTab !== 'about' && activeTab !== 'providers' && activeTab !== 'display' && activeTab !== 'advanced' && (
                    <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                        <p className="text-sm">{(activeTab as string).charAt(0).toUpperCase() + (activeTab as string).slice(1)} settings coming soon...</p>
                    </div>
                )}
            </div>

            {/* Footer with Quit Button (General only) */}
            {activeTab === 'general' && (
                <div className="p-6 pt-0 mt-auto shrink-0 flex justify-end">
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleQuit}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-normal rounded-full px-6 py-0 shadow-lg disabled:opacity-60"
                    >
                        Quit ZenithBar
                    </Button>
                </div>
            )}
        </div>
    );
}

export default Settings;
