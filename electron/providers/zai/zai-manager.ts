import { app } from 'electron';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { encrypt, decrypt } from '../../security';
import { ZaiAccount, ZaiAPIRegion } from './zai-types';
import { fetchZaiQuota } from './zai-api';

export class ZaiManager {
    private accounts: ZaiAccount[] = [];
    private initialized: Promise<void>;

    private getDbFile() {
        return path.join(app.getPath('userData'), 'zai_accounts.json');
    }

    constructor() {
        this.initialized = this.loadAccounts();
    }

    private async loadAccounts() {
        const dbFile = this.getDbFile();
        console.log('[ZaiManager] Loading accounts from:', dbFile);
        if (fs.existsSync(dbFile)) {
            try {
                const rawContent = fs.readFileSync(dbFile, 'utf-8');
                console.log('[ZaiManager] Raw content length:', rawContent.length);
                if (!rawContent) {
                    this.accounts = [];
                    return;
                }
                const raw = JSON.parse(rawContent);
                if (!Array.isArray(raw)) {
                    console.error('[ZaiManager] DB file is not an array');
                    this.accounts = [];
                    return;
                }

                const loadedAccounts: ZaiAccount[] = [];
                for (const acc of raw) {
                    try {
                        const decryptedKey = await decrypt(acc.apiKey);
                        loadedAccounts.push({ ...acc, apiKey: decryptedKey });
                    } catch (decErr) {
                        console.error(`[ZaiManager] Failed to decrypt key for account ${acc.label}:`, decErr);
                        // Push with empty key or handle as needed - better than losing all accounts
                        loadedAccounts.push({ ...acc, apiKey: '' });
                    }
                }
                this.accounts = loadedAccounts;
                console.log(`[ZaiManager] Successfully loaded ${this.accounts.length} accounts`);
            } catch (e) {
                console.error('[ZaiManager] Failed to load accounts:', e);
                this.accounts = [];
            }
        } else {
            console.log('[ZaiManager] No DB file found at:', dbFile);
        }
    }

    private async saveAccounts() {
        const dbFile = this.getDbFile();
        console.log('[ZaiManager] Saving accounts, count:', this.accounts.length);
        try {
            const encrypted = await Promise.all(
                this.accounts.map(async (acc) => ({
                    ...acc,
                    apiKey: await encrypt(acc.apiKey)
                }))
            );
            const dir = path.dirname(dbFile);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

            fs.writeFileSync(dbFile, JSON.stringify(encrypted, null, 2));
            console.log('[ZaiManager] Successfully saved to:', dbFile);
        } catch (e) {
            console.error('[ZaiManager] Failed to save accounts:', e);
        }
    }

    async getStatus() {
        await this.initialized;
        console.log('[ZaiManager] getStatus called, found accounts:', this.accounts.length);
        return {
            accounts: this.accounts.map(acc => ({
                ...acc,
                apiKey: acc.apiKey.length > 8 ? acc.apiKey.substring(0, 8) + '...' : '********' // Mask key securely
            })),
            loading: false
        };
    }

    async addAccount(label: string, apiKey: string, region: ZaiAPIRegion) {
        await this.initialized;
        console.log(`[ZaiManager] Adding new account: ${label} (${region})`);
        const id = uuidv4();
        const newAccount: ZaiAccount = {
            id,
            label,
            apiKey,
            region,
            updatedAt: new Date().toISOString()
        };
        this.accounts.push(newAccount);
        await this.saveAccounts();

        // Refresh in background but don't block the initial return
        // This makes the UI feel much faster and prevents hangs if the API is slow
        this.refreshAccount(id).catch(err => {
            console.error(`[ZaiManager] Initial background refresh failed for ${label}:`, err);
        });

        console.log('[ZaiManager] Account added and saved, returning status');
        return await this.getStatus();
    }

    async removeAccount(id: string) {
        await this.initialized;
        this.accounts = this.accounts.filter(a => a.id !== id);
        await this.saveAccounts();
        return await this.getStatus();
    }

    async updateRegion(id: string, region: ZaiAPIRegion) {
        await this.initialized;
        const acc = this.accounts.find(a => a.id === id);
        if (acc) {
            acc.region = region;
            await this.saveAccounts();
            await this.refreshAccount(id);
        }
        return await this.getStatus();
    }

    async refreshAccount(id: string) {
        await this.initialized;
        const acc = this.accounts.find(a => a.id === id);
        if (acc) {
            try {
                const quota = await fetchZaiQuota(acc.apiKey, acc.region);
                acc.quota = quota;
                acc.updatedAt = new Date().toISOString();
            } catch (e) {
                console.error(`[ZaiManager] Refresh failed for ${acc.label}:`, e);
            }
        }
        return await this.getStatus();
    }

    async refreshAll() {
        await this.initialized;
        await Promise.all(this.accounts.map(acc => this.refreshAccount(acc.id)));
        return await this.getStatus();
    }
}
