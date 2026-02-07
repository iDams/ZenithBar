import { Globe, Shield, Server, Zap } from "lucide-react";

export const SUPPORTED_PROVIDERS = [
    {
        id: "antigravity",
        name: "Antigravity",
        description: "Standard Antigravity account quotas",
        icon: Shield,
        iconFile: "/googleAntigravity.png",
        enabledKey: "zenithEnabled"
    },
    {
        id: "gemini",
        name: "Gemini CLI",
        description: "Google Cloud Code Assisted quotas",
        icon: Globe,
        iconFile: "/icon/ProviderIcon-gemini.svg",
        enabledKey: "geminiEnabled"
    },
    {
        id: "lmstudio",
        name: "LM Studio",
        description: "Local Inference Provider",
        icon: Server,
        iconFile: "/icon/ProviderIcon-lmstudio.svg",
        enabledKey: "lmstudioEnabled"
    },
    {
        id: "openai",
        name: "OpenAI",
        description: "Official OpenAI quotas",
        icon: Zap,
        enabledKey: "openaiEnabled"
    }
];
