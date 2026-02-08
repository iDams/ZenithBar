import { Globe, Shield } from "lucide-react";

export const SUPPORTED_PROVIDERS = [
    {
        id: "antigravity",
        name: "Antigravity",
        description: "Standard Antigravity account quotas",
        icon: Shield,
        iconFile: "./icon/ProviderIcon-antigravity.svg",
        enabledKey: "zenithEnabled"
    },
    {
        id: "gemini",
        name: "Gemini CLI",
        description: "Google Cloud Code Assisted quotas",
        icon: Globe,
        iconFile: "./icon/ProviderIcon-gemini.svg",
        enabledKey: "geminiEnabled"
    },
    {
        id: "zai",
        name: "z.ai",
        description: "Zhipu AI Monitoring",
        iconFile: "./icon/ProviderIcon-zai.svg",
        enabledKey: "zaiEnabled"
    }
];
