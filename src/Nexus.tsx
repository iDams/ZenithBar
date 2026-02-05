import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Settings, ChevronLeft } from "lucide-react";
import { NexusManager } from "@/components/NexusManager";
import './Main.css';

const NEXUS_ENDPOINT = 'http://localhost:8888/v1';

interface NexusSettings {
    nexusEnabled: boolean;
}

function Nexus() {
    const ipc = useMemo(() => {
        const w = window as any;
        if (w?.electron?.ipcRenderer) return w.electron.ipcRenderer;
        try {
            return w?.require?.('electron')?.ipcRenderer ?? null;
        } catch {
            return null;
        }
    }, []);

    const [settings, setSettings] = useState<NexusSettings>({
        nexusEnabled: true
    });

    const [showProviders, setShowProviders] = useState(false);

    useEffect(() => {
        if (!ipc) return;
        ipc.invoke('get-settings').then((s: any) => {
            if (s) setSettings({ nexusEnabled: s.nexusEnabled ?? true });
        });
    }, [ipc]);

    const handleToggle = (val: boolean) => {
        const newSettings = { ...settings, nexusEnabled: val };
        setSettings(newSettings);
        ipc?.invoke('update-settings', { nexusEnabled: val });
    };

    if (showProviders) {
        return (
            <div className="h-screen w-full flex flex-col p-6 app-shell">
                <div className="mb-6">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowProviders(false)}
                        className="mb-3"
                    >
                        <ChevronLeft className="h-4 w-4 mr-1" />
                        Back to Nexus
                    </Button>
                    <h1 className="text-xl font-bold">AI Providers</h1>
                    <p className="text-xs text-muted-foreground mt-1">
                        Manage your AI providers for automatic failover
                    </p>
                </div>

                <div className="flex-1 overflow-auto hide-scrollbar">
                    <NexusManager />
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full flex flex-col p-6 app-shell">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-xl font-bold">Zenith Nexus</h1>
                    <p className="text-xs text-muted-foreground mt-1">
                        AI Provider Gateway with automatic failover
                    </p>
                </div>
            </div>

            <div className="space-y-4">
                {/* Service Toggle */}
                <Card className="bg-background/40 border-muted-foreground/10">
                    <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                            <div className="space-y-1">
                                <p className="text-sm font-semibold">Nexus Service</p>
                                <p className="text-xs text-muted-foreground">
                                    Enable AI provider rotation and failover
                                </p>
                            </div>
                            <Switch
                                id="nexus-service"
                                checked={settings.nexusEnabled}
                                onCheckedChange={handleToggle}
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* Endpoint Info */}
                <Card className="bg-background/40 border-muted-foreground/10">
                    <CardContent className="p-4">
                        <div className="space-y-2">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Local Endpoint
                            </p>
                            <code className="block text-sm bg-black/20 p-2 rounded border border-white/10">
                                {NEXUS_ENDPOINT}
                            </code>
                            <p className="text-xs text-muted-foreground">
                                Use this endpoint in your applications to leverage provider failover.
                            </p>
                        </div>
                    </CardContent>
                </Card>

                {/* Configure Providers Button */}
                <Button
                    onClick={() => setShowProviders(true)}
                    className="w-full"
                    variant="default"
                >
                    <Settings className="h-4 w-4 mr-2" />
                    Configure AI Providers
                </Button>
            </div>
        </div>
    );
}

export default Nexus;
