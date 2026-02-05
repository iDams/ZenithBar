import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { v4 as uuidv4 } from 'uuid';
import { encrypt, decrypt } from '../security';

const DB_FILE = path.join(app.getPath('userData'), 'db.json');

export interface ProviderConfig {
    id: string;
    name: string;
    type: 'openai' | 'gemini' | 'anthropic' | 'cerebras' | 'groq' | 'deepseek' | 'qwen' | 'lmstudio' | 'local';
    baseUrl?: string;
    apiKey: string;
    model: string;
    enabled: boolean;
}

// In-memory cache
let providers: ProviderConfig[] = [];

export async function loadProviders() {
    if (fs.existsSync(DB_FILE)) {
        try {
            const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
            if (data.providers && Array.isArray(data.providers)) {
                providers = await Promise.all(
                    data.providers.map(async (p: any) => ({
                        ...p,
                        apiKey: await decrypt(p.apiKey)
                    }))
                );
                console.log(`[NEXUS] Loaded ${providers.length} providers`);
            }
        } catch (e) {
            console.error('[NEXUS] Failed to load providers:', e);
        }
    }
}

export async function saveProviders() {
    try {
        let existingData: any = {};
        if (fs.existsSync(DB_FILE)) {
            existingData = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
        }

        const encryptedProviders = await Promise.all(
            providers.map(async (p) => ({
                ...p,
                apiKey: await encrypt(p.apiKey)
            }))
        );

        existingData.providers = encryptedProviders;
        fs.writeFileSync(DB_FILE, JSON.stringify(existingData, null, 2));
    } catch (e) {
        console.error('[NEXUS] Failed to save providers:', e);
    }
}

// CRUD Operations
export function getProviders() {
    return providers;
}

export function addProvider(config: Omit<ProviderConfig, 'id'>) {
    const newProvider: ProviderConfig = {
        ...config,
        id: uuidv4()
    };
    providers.push(newProvider);
    saveProviders();
    return newProvider;
}

export function updateProvider(id: string, updates: Partial<ProviderConfig>) {
    const index = providers.findIndex(p => p.id === id);
    if (index !== -1) {
        providers[index] = { ...providers[index], ...updates };
        saveProviders();
        return providers[index];
    }
    return null;
}

export function deleteProvider(id: string) {
    providers = providers.filter(p => p.id !== id);
    saveProviders();
    return true;
}

export function toggleProvider(id: string) {
    const p = providers.find(p => p.id === id);
    if (p) {
        p.enabled = !p.enabled;
        saveProviders();
        return p;
    }
    return null;
}

export function getEnabledProviders() {
    return providers.filter(p => p.enabled);
}
