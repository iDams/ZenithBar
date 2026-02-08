import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { app } from 'electron';
import { GeminiAuth } from './gemini-auth';
import { GeminiApi } from './gemini-api';
import { GeminiStatusSnapshot } from './gemini-types';
import { getMainWindow } from '../../window-manager';

export class GeminiManager {
    private auth: GeminiAuth;
    private api: GeminiApi;

    constructor() {
        this.auth = new GeminiAuth();
        this.api = new GeminiApi();
    }

    private getCachePath(): string {
        return path.join(app.getPath('userData'), 'gemini_cache.json');
    }

    private readCache(): Record<string, any> {
        try {
            const raw = fs.readFileSync(this.getCachePath(), 'utf-8');
            return JSON.parse(raw);
        } catch {
            return {};
        }
    }

    private writeCache(cache: Record<string, any>): void {
        try {
            fs.writeFileSync(this.getCachePath(), JSON.stringify(cache, null, 2));
        } catch (e) {
            console.error('[GeminiManager] Failed to write cache', e);
        }
    }

    private updateCache(account: {
        accountEmail?: string;
        accountName?: string;
        accountPicture?: string;
        accountPlan?: string;
        lastUpdate?: number;
        modelQuotas?: any[]; // Add persistence for quotas
        rawText?: string;
        error?: string;
    }): void {
        if (!account.accountEmail) return;
        const cache = this.readCache();
        const existing = cache[account.accountEmail] || {};
        const incomingQuotas = account.modelQuotas || [];
        const keepExistingQuotas = incomingQuotas.length === 0 && Array.isArray(existing.modelQuotas) && existing.modelQuotas.length > 0;

        cache[account.accountEmail] = {
            ...existing, // Preserve existing data like order if mixed
            accountName: account.accountName ?? existing.accountName,
            accountPicture: account.accountPicture ?? existing.accountPicture,
            accountPlan: account.accountPlan ?? existing.accountPlan,
            lastUpdate: account.lastUpdate ?? Date.now(),
            modelQuotas: keepExistingQuotas ? existing.modelQuotas : incomingQuotas,
            rawText: (account.rawText && account.rawText.length > 0) ? account.rawText : (existing.rawText || ''),
            error: account.error ?? existing.error
        };
        this.writeCache(cache);
    }

    public async reorderAccounts(accountIds: string[]): Promise<void> {
        const cache = this.readCache();
        cache._order = accountIds;
        this.writeCache(cache);
    }

    private parseIdToken(idToken?: string): { email?: string; name?: string; picture?: string; hostedDomain?: string } {
        if (!idToken) return {};
        const parts = idToken.split('.');
        if (parts.length <= 1) return {};
        try {
            const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
            return {
                email: payload.email,
                name: payload.name,
                picture: payload.picture,
                hostedDomain: payload.hd
            };
        } catch {
            return {};
        }
    }

    async getCachedStatus(): Promise<any> {
        // Read local credentials and return accounts without API calls.
        this.auth.ensureStoreDirectory();

        const storePath = this.auth.getStorePath();
        const files = fs.readdirSync(storePath).filter(f => f.startsWith('creds_') && f.endsWith('.json'));

        if (files.length === 0) {
            return { accounts: [] };
        }

        const cache = this.readCache();
        const legacyPath = path.join(os.homedir(), '.gemini/oauth_creds.json');
        let defaultEmail: string | undefined;
        if (fs.existsSync(legacyPath)) {
            try {
                const defaultCreds = await this.auth.loadCredentials(legacyPath);
                const parsed = this.parseIdToken(defaultCreds.idToken);
                defaultEmail = parsed.email;
            } catch (e) {
                console.error('[GeminiManager] Failed to read default account', e);
            }
        }

        const accounts = await Promise.all(files.map(async (file) => {
            const fullPath = path.join(storePath, file);
            try {
                const creds = await this.auth.loadCredentials(fullPath);
                const parsed = this.parseIdToken(creds.idToken);
                const stats = fs.statSync(fullPath);
                const cached = parsed.email ? cache[parsed.email] : undefined;
                return {
                    accountEmail: parsed.email,
                    accountName: parsed.name || cached?.accountName,
                    accountPicture: parsed.picture || cached?.accountPicture,
                    accountId: parsed.email || file,
                    accountPlan: cached?.accountPlan,
                    modelQuotas: cached?.modelQuotas || [], // Restore quotas/rawText
                    rawText: cached?.rawText || '',
                    lastUpdate: cached?.lastUpdate ?? stats.mtimeMs,
                    isDefault: parsed.email === defaultEmail
                };
            } catch (e) {
                console.error(`[GeminiManager] Failed to read cached account ${file}`, e);
                return {
                    modelQuotas: [],
                    rawText: '',
                    error: 'Failed to load',
                    accountId: file,
                    isDefault: false
                };
            }
        }));

        return { accounts };
    }

    async getStatus(): Promise<any> { // Returns GeminiMultiAccountStatus
        // 1. Ensure store exists
        this.auth.ensureStoreDirectory();

        const storePath = this.auth.getStorePath();
        const files = fs.readdirSync(storePath).filter(f => f.startsWith('creds_') && f.endsWith('.json'));

        if (files.length === 0) {
            // Check legacy path once, migrate if found? 
            // For now, if no accounts, return empty list
            return { accounts: [] };
        }

        // 2. Determine which account is the default (active) one
        const legacyPath = path.join(os.homedir(), '.gemini/oauth_creds.json');
        let defaultEmail: string | undefined;
        if (fs.existsSync(legacyPath)) {
            try {
                const defaultCreds = await this.auth.loadCredentials(legacyPath);
                if (defaultCreds.idToken) {
                    const parts = defaultCreds.idToken.split('.');
                    if (parts.length > 1) {
                        const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
                        defaultEmail = payload.email;
                    }
                }
            } catch (e) {
                console.error('[GeminiManager] Failed to read default account', e);
            }
        }

        const accounts = await Promise.all(files.map(async (file) => {
            const fullPath = path.join(storePath, file);
            try {
                const account = await this.fetchAccountStatus(fullPath);
                // Mark as default if email matches
                account.isDefault = account.accountEmail === defaultEmail;
                return account;
            } catch (e) {
                console.error(`[GeminiManager] Failed to fetch for ${file}`, e);
                return {
                    modelQuotas: [],
                    rawText: '',
                    error: 'Failed to load',
                    accountId: file,
                    isDefault: false
                };
            }
        }));

        return { accounts };
    }

    async refreshAccount(email: string): Promise<any> {
        if (!email) return { accounts: [] };
        this.auth.ensureStoreDirectory();

        const storePath = this.auth.getStorePath();
        const files = fs.readdirSync(storePath).filter(f => f.startsWith('creds_') && f.endsWith('.json'));
        if (files.length === 0) return { accounts: [] };

        const cache = this.readCache();
        const legacyPath = path.join(os.homedir(), '.gemini/oauth_creds.json');
        let defaultEmail: string | undefined;
        if (fs.existsSync(legacyPath)) {
            try {
                const defaultCreds = await this.auth.loadCredentials(legacyPath);
                const parsed = this.parseIdToken(defaultCreds.idToken);
                defaultEmail = parsed.email;
            } catch (e) {
                console.error('[GeminiManager] Failed to read default account', e);
            }
        }

        const accounts = await Promise.all(files.map(async (file) => {
            const fullPath = path.join(storePath, file);
            try {
                const creds = await this.auth.loadCredentials(fullPath);
                const parsed = this.parseIdToken(creds.idToken);
                const isDefault = parsed.email === defaultEmail;

                if (parsed.email && parsed.email.toLowerCase() === email.toLowerCase()) {
                    const account = await this.fetchAccountStatus(fullPath);
                    const cached = parsed.email ? cache[parsed.email] : undefined;
                    if ((!account.modelQuotas || account.modelQuotas.length === 0) && cached?.modelQuotas?.length) {
                        account.modelQuotas = cached.modelQuotas;
                        account.rawText = cached.rawText || '';
                    }
                    account.isDefault = isDefault;
                    return account;
                }

                const stats = fs.statSync(fullPath);
                const cached = parsed.email ? cache[parsed.email] : undefined;
                return {
                    accountEmail: parsed.email,
                    accountName: parsed.name || cached?.accountName,
                    accountPicture: parsed.picture || cached?.accountPicture,
                    accountId: parsed.email || file,
                    accountPlan: cached?.accountPlan,
                    modelQuotas: cached?.modelQuotas || [],
                    rawText: cached?.rawText || '',
                    lastUpdate: cached?.lastUpdate ?? stats.mtimeMs,
                    isDefault
                };
            } catch (e) {
                console.error(`[GeminiManager] Failed to read cached account ${file}`, e);
                return {
                    modelQuotas: [],
                    rawText: '',
                    error: 'Failed to load',
                    accountId: file,
                    isDefault: false
                };
            }
        }));

        return { accounts };
    }

    private async fetchAccountStatus(credsPath: string): Promise<GeminiStatusSnapshot> {
        // 1. Load Credentials
        let creds = await this.auth.loadCredentials(credsPath);

        // 2. Check Expiry and Refresh if needed
        const now = Date.now();
        if (creds.expiryDate && creds.expiryDate < now && creds.refreshToken) {
            try {
                // console.log('[GeminiManager] Token expired, refreshing...', credsPath);
                const newToken = await this.auth.refreshAccessToken(creds.refreshToken, credsPath);
                creds.accessToken = newToken;
            } catch (e) {
                console.error('[GeminiManager] Token refresh failed', e);
                throw new Error('NOT_LOGGED_IN');
            }
        }

        if (!creds.accessToken) {
            throw new Error('NOT_LOGGED_IN');
        }

        // 3. Get Tier and Project Info
        const codeAssist = await this.api.loadCodeAssistStatus(creds.accessToken);

        // 4. Resolve Project ID
        let projectId = codeAssist.projectId;
        if (!projectId) {
            projectId = await this.api.discoverGeminiProjectId(creds.accessToken);
        }

        // 5. Get Quota
        const snapshot = await this.api.retrieveUserQuota(creds.accessToken, projectId);

        // 6. Enrich
        const parsed = this.parseIdToken(creds.idToken);

        // READ CACHE TO PREVENT DATA LOSS (User bug: Name disappears on refresh)
        const cache = this.readCache();

        let lookupEmail = parsed.email;
        if (!lookupEmail) {
            try {
                const basename = path.basename(credsPath);
                const match = basename.match(/^creds_(.+)\.json$/);
                if (match) {
                    const safe = match[1];
                    const cacheKeys = Object.keys(cache);
                    lookupEmail = cacheKeys.find(k => k.replace(/[^a-zA-Z0-9@.]/g, '_') === safe);
                }
            } catch (e) {
                // Ignore filename parsing errors
            }
        }

        const cached = lookupEmail ? cache[lookupEmail] : undefined;

        let email: string | undefined = parsed.email || lookupEmail;
        let name: string | undefined = parsed.name || cached?.accountName;
        let picture: string | undefined = parsed.picture || cached?.accountPicture;
        let hostedDomain: string | undefined = parsed.hostedDomain;

        if (!email && cached) email = cached.accountEmail; // Fallback for email too if possible

        // Plan display strings with tier mapping (from CodexBar):
        // - standard-tier: Paid subscription (AI Pro, AI Ultra, Code Assist Standard/Enterprise)
        // - free-tier + hd claim: Workspace account (Gemini included free since Jan 2025)
        // - free-tier: Personal free account (1000 req/day limit)
        // - legacy-tier: Unknown legacy/grandfathered tier
        // - nil (API failed): Leave blank
        // Plan detection based on API dump analysis:
        // 1. "paidTier" object exists -> Paid (AI Premium / Google One AI Pro)
        // 2. "currentTier.id" == "standard-tier" -> Paid (Standard/Enterprise)
        // 3. "currentTier.id" == "free-tier" -> Free
        let planName: string | undefined;

        if (codeAssist['paidTier']) {
            planName = 'PAID'; // Can also use codeAssist.paidTier.name
            // console.log('[GeminiManager] Detected Paid Tier via paidTier object');
        } else if (codeAssist['currentTier'] && codeAssist['currentTier'].id === 'standard-tier') {
            planName = 'PAID';
            // console.log('[GeminiManager] Detected Standard Tier via currentTier');
        } else if (codeAssist['currentTier'] && codeAssist['currentTier'].id === 'free-tier') {
            if (hostedDomain) {
                planName = 'WORKSPACE';
            } else {
                planName = 'FREE';
            }
        } else if (codeAssist.tier === 'standard-tier') { // Legacy fallback
            planName = 'PAID';
        } else if (codeAssist.tier === 'free-tier') { // Legacy fallback
            planName = 'FREE';
        } else {
            // Fallback to raw values if available, or expose null
            const raw = codeAssist.tier || (codeAssist['currentTier'] ? codeAssist['currentTier'].id : null);
            if (raw) {
                planName = String(raw).toUpperCase();
            } else {
                planName = 'UNKNOWN'; // Expose that we got nothing
            }
            // console.log('[GeminiManager] Tier detection failed/unknown, using raw:', planName);
        }


        const result = {
            ...snapshot,
            accountEmail: email,
            accountName: name, // User's real name or undefined
            accountPlan: planName, // This is what UI uses for badge
            accountId: email, // Use email as ID if available
            accountPicture: picture,
            lastUpdate: Date.now(),
            modelQuotas: snapshot.modelQuotas,
            rawText: snapshot.rawText
        };
        // console.log('[GeminiManager] Fetch result:', result.accountPlan);
        this.updateCache(result);
        return result;
    }

    async addAccount(): Promise<boolean> {
        // 1. Clean existing legacy creds to force prompt
        const legacyPath = path.join(os.homedir(), '.gemini/oauth_creds.json');
        if (fs.existsSync(legacyPath)) {
            const backupPath = legacyPath + '.bak';
            fs.copyFileSync(legacyPath, backupPath);
            fs.unlinkSync(legacyPath);
        }

        // 2. Start OAuth Flow (In-app, browser-based)
        try {
            const success = await this.auth.startOAuthFlow();
            if (!success) {
                const wins = [getMainWindow()]; // Add settings window if needed
                wins.forEach(w => w?.webContents.send('gemini-error', 'OAuth Flow failed to start or complete. Check terminal logs if available.'));
                return false;
            }

            // 3. Post-process (Save to warehouse)
            // Note: startOAuthFlow already writes to legacyPath
            return await this.processNewCredentials(legacyPath);
        } catch (e: any) {
            console.error('[GeminiManager] Add Account failed:', e);
            const wins = [getMainWindow()];
            wins.forEach(w => w?.webContents.send('gemini-error', `Failed to add account: ${e.message || e}`));
            return false;
        }
    }

    private async processNewCredentials(credsPath: string): Promise<boolean> {
        try {
            // Load it to get email
            const creds = await this.auth.loadCredentials(credsPath);
            let email = 'unknown_user';
            if (creds.idToken) {
                const parts = creds.idToken.split('.');
                if (parts.length > 1) {
                    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
                    if (payload.email) email = payload.email;
                }
            }

            // Save to store
            await this.auth.saveToStore(email);
            return true;
        } catch (e) {
            console.error("Error processing new creds", e);
            return false;
        }
    }


    async removeAccount(accountId: string): Promise<boolean> {
        // accountId is the email usually, or we can use filename.
        // Let's assume passed ID is the email.
        const safeEmail = accountId.replace(/[^a-zA-Z0-9@.]/g, '_');
        const storePath = this.auth.getStorePath();
        const fullPath = path.join(storePath, `creds_${safeEmail}.json`);

        if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
            return true;
        }
        return false;
    }

    async setDefaultAccount(accountId: string): Promise<boolean> {
        // accountId is email
        console.log('[GeminiManager] Setting default account:', accountId);
        const safeEmail = accountId.replace(/[^a-zA-Z0-9@.]/g, '_');
        const storePath = this.auth.getStorePath();
        const fullPath = path.join(storePath, `creds_${safeEmail}.json`);

        if (!fs.existsSync(fullPath)) {
            console.error('[GeminiManager] Credential file not found for default:', fullPath);
            return false;
        }

        const legacyPath = path.join(os.homedir(), '.gemini/oauth_creds.json');
        try {
            fs.copyFileSync(fullPath, legacyPath);
            console.log('[GeminiManager] Successfully set default account to:', legacyPath);

            // ALSO update google_accounts.json to match CLI behavior
            const googleAccountsPath = path.join(os.homedir(), '.gemini/google_accounts.json');
            if (fs.existsSync(googleAccountsPath)) {
                try {
                    const content = JSON.parse(fs.readFileSync(googleAccountsPath, 'utf-8'));
                    // Update active field
                    content.active = accountId;
                    // Ensure it's in old list if not present, or just leave it? 
                    // CLI seems to rotate them. Let's just update active for now.
                    fs.writeFileSync(googleAccountsPath, JSON.stringify(content, null, 2));
                    console.log('[GeminiManager] Updated google_accounts.json active field:', accountId);
                } catch (err) {
                    console.error('[GeminiManager] Failed to update google_accounts.json', err);
                }
            } else {
                // Create if missing?
                const content = { active: accountId, old: [] };
                fs.writeFileSync(googleAccountsPath, JSON.stringify(content, null, 2));
            }

            return true;
        } catch (e) {
            console.error("[GeminiManager] Failed to set default account", e);
            return false;
        }
    }
}
