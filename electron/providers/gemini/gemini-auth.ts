import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { OAuthCredentials, OAuthClientCredentials } from './gemini-types';

const CREDENTIALS_PATH = '.gemini/oauth_creds.json';
const TOKEN_REFRESH_ENDPOINT = 'https://oauth2.googleapis.com/token';

export class GeminiAuth {
    private homeDir: string;

    constructor() {
        this.homeDir = os.homedir();
    }

    async loadCredentials(customPath?: string): Promise<OAuthCredentials> {
        const credsDetailsPath = customPath || path.join(this.homeDir, CREDENTIALS_PATH);
        if (!fs.existsSync(credsDetailsPath)) {
            throw new Error('NOT_LOGGED_IN');
        }

        try {
            const data = fs.readFileSync(credsDetailsPath, 'utf8');
            const json = JSON.parse(data);
            return {
                accessToken: json.access_token,
                idToken: json.id_token,
                refreshToken: json.refresh_token,
                expiryDate: json.expiry_date
            };
        } catch (e) {
            throw new Error('PARSE_FAILED');
        }
    }

    getStorePath(): string {
        return path.join(this.homeDir, '.gemini/antigravity_store');
    }

    ensureStoreDirectory() {
        const storePath = this.getStorePath();
        if (!fs.existsSync(storePath)) {
            fs.mkdirSync(storePath, { recursive: true });
        }
    }

    async saveToStore(email: string): Promise<string> {
        this.ensureStoreDirectory();
        const sourcePath = path.join(this.homeDir, CREDENTIALS_PATH);
        const safeEmail = email.replace(/[^a-zA-Z0-9@.]/g, '_');
        const destPath = path.join(this.getStorePath(), `creds_${safeEmail}.json`);

        if (fs.existsSync(sourcePath)) {
            fs.copyFileSync(sourcePath, destPath);
            return destPath;
        }
        throw new Error('NO_SOURCE_CREDS');
    }

    async refreshAccessToken(refreshToken: string, customPath?: string): Promise<string> {
        const oauthCreds = this.extractOAuthCredentials();
        if (!oauthCreds) {
            throw new Error('NO_CLI_OAUTH_CONFIG');
        }

        const body = new URLSearchParams({
            client_id: oauthCreds.clientId,
            client_secret: oauthCreds.clientSecret,
            refresh_token: refreshToken,
            grant_type: 'refresh_token'
        });

        try {
            const response = await fetch(TOKEN_REFRESH_ENDPOINT, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: body
            });

            if (!response.ok) {
                throw new Error('REFRESH_FAILED');
            }

            const json = await response.json();
            await this.updateStoredCredentials(json, customPath);
            return json.access_token;
        } catch (error) {
            throw new Error('REFRESH_NETWORK_ERROR');
        }
    }

    private async updateStoredCredentials(response: any, customPath?: string) {
        const credsDetailsPath = customPath || path.join(this.homeDir, CREDENTIALS_PATH);
        if (!fs.existsSync(credsDetailsPath)) return;

        try {
            const data = fs.readFileSync(credsDetailsPath, 'utf8');
            const json = JSON.parse(data);

            if (response.access_token) json.access_token = response.access_token;
            if (response.id_token) json.id_token = response.id_token;
            if (response.expires_in) {
                json.expiry_date = Date.now() + (response.expires_in * 1000);
            }

            fs.writeFileSync(credsDetailsPath, JSON.stringify(json, null, 2));
        } catch (e) {
            console.error('Failed to update credentials file', e);
        }
    }

    private extractOAuthCredentials(): OAuthClientCredentials | null {
        let binPath = '';
        try {
            binPath = require('child_process').execSync('which gemini', { encoding: 'utf8' }).trim();
        } catch (e) {
            console.error('[GeminiAuth] "which gemini" failed:', e);
            // Fallback for NVM or common paths if 'which' fails in non-shell env
            const commonPaths = [
                '/usr/local/bin/gemini',
                path.join(os.homedir(), '.nvm/versions/node/v*/bin/gemini'), // Wildcard handling needed? execSync handles glob if shell=true
                path.join(os.homedir(), '.npm-global/bin/gemini') // Common npm global prefix
            ];
            // We can't easily check wildcards with fs.exists. 
            // Let's rely on the error being thrown if we can't find it.
        }

        if (binPath) {
            try {
                const realPath = fs.realpathSync(binPath);
                const binDir = path.dirname(realPath);
                console.log('[GeminiAuth] Found gemini binary at:', binPath, '=>', realPath);

                // Candidates for global install
                // 1. sibling node_modules (common in npm -g)
                // 2. recursive up checks
                const candidates = [
                    path.join(binDir, '../node_modules/@google/gemini-cli-core/dist/src/code_assist/oauth2.js'),
                    path.join(binDir, '../../gemini-cli-core/dist/src/code_assist/oauth2.js'), // Linked
                    path.join(binDir, '../lib/node_modules/@google/gemini-cli/node_modules/@google/gemini-cli-core/dist/src/code_assist/oauth2.js'), // Alt structure
                    path.join(binDir, '../../lib/node_modules/@google/gemini-cli/node_modules/@google/gemini-cli-core/dist/src/code_assist/oauth2.js') // Alt structure
                ];

                for (const candidate of candidates) {
                    if (fs.existsSync(candidate)) return this.parseOAuthFile(candidate);
                }
                console.error('[GeminiAuth] Gemini binary found but oauth2.js not found in expected locations relative to it.');
            } catch (e) {
                console.error('[GeminiAuth] Error resolving gemini binary path:', e);
            }
        }

        // Hardcoded fallbacks
        const globalCandidates = [
            '/usr/local/lib/node_modules/@google/gemini-cli/node_modules/@google/gemini-cli-core/dist/src/code_assist/oauth2.js',
            path.join(os.homedir(), '.nvm/versions/node/*/lib/node_modules/@google/gemini-cli/node_modules/@google/gemini-cli-core/dist/src/code_assist/oauth2.js') // Won't work with fs.exists directly
        ];

        if (fs.existsSync(globalCandidates[0])) {
            return this.parseOAuthFile(globalCandidates[0]);
        }

        // Final attempt: Try to find NVM versions manually
        try {
            const nvmDir = path.join(os.homedir(), '.nvm/versions/node');
            if (fs.existsSync(nvmDir)) {
                const versions = fs.readdirSync(nvmDir);
                for (const version of versions) {
                    const candidate = path.join(nvmDir, version, 'lib/node_modules/@google/gemini-cli/node_modules/@google/gemini-cli-core/dist/src/code_assist/oauth2.js');
                    if (fs.existsSync(candidate)) return this.parseOAuthFile(candidate);
                }
            }
        } catch (e) { }

        console.error('[GeminiAuth] Could not locate oauth2.js. Please install Gemini CLI using `npm install -g @google/gemini-cli`');
        return null;
    }

    async startOAuthFlow(): Promise<boolean> {
        const oauthCreds = this.extractOAuthCredentials();
        if (!oauthCreds) {
            throw new Error('NO_CLI_OAUTH_CONFIG');
        }

        const PORT = 8889;
        const REDIRECT_URI = `http://localhost:${PORT}/callback`;
        const AUTH_URL = `https://accounts.google.com/o/oauth2/v2/auth?` + new URLSearchParams({
            client_id: oauthCreds.clientId,
            redirect_uri: REDIRECT_URI,
            response_type: 'code',
            scope: 'openid email profile https://www.googleapis.com/auth/cloud-platform',
            access_type: 'offline',
            prompt: 'consent'
        }).toString();

        return new Promise((resolve) => {
            const http = require('http');
            const server = http.createServer(async (req: any, res: any) => {
                const url = new URL(req.url, `http://localhost:${PORT}`);
                if (url.pathname === '/callback') {
                    const code = url.searchParams.get('code');
                    if (code) {
                        try {
                            const tokens = await this.exchangeCodeForTokens(code, REDIRECT_URI, oauthCreds);
                            await this.saveLegacyCredentials(tokens);
                            res.end('Authentication successful! You can close this window.');
                            setTimeout(() => {
                                try { server.close(); } catch (e) { }
                                resolve(true);
                            }, 1000);
                        } catch (e) {
                            res.end('Authentication failed: ' + e);
                            setTimeout(() => {
                                try { server.close(); } catch (e) { }
                                resolve(false);
                            }, 1000);
                        }
                    } else {
                        res.end('Authorization code not found.');
                        setTimeout(() => {
                            try { server.close(); } catch (e) { }
                            resolve(false);
                        }, 1000);
                    }
                }
            });

            server.on('error', (e: any) => {
                console.error('[GeminiAuth] Local server error:', e);
                resolve(false);
            });

            server.listen(PORT, () => {
                require('electron').shell.openExternal(AUTH_URL);
            });

            // Timeout after 5 minutes
            setTimeout(() => {
                server.close();
                resolve(false);
            }, 5 * 60 * 1000);
        });
    }

    private async exchangeCodeForTokens(code: string, redirectUri: string, oauthCreds: OAuthClientCredentials): Promise<any> {
        const body = new URLSearchParams({
            code,
            client_id: oauthCreds.clientId,
            client_secret: oauthCreds.clientSecret,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code'
        });

        const response = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body
        });

        if (!response.ok) {
            const err = await response.text();
            throw new Error('Token exchange failed: ' + err);
        }

        return await response.json();
    }

    private async saveLegacyCredentials(tokens: any) {
        const credsDetailsPath = path.join(this.homeDir, CREDENTIALS_PATH);
        const json = {
            access_token: tokens.access_token,
            id_token: tokens.id_token,
            refresh_token: tokens.refresh_token,
            expiry_date: Date.now() + (tokens.expires_in * 1000)
        };
        fs.writeFileSync(credsDetailsPath, JSON.stringify(json, null, 2));
    }

    private parseOAuthFile(filePath: string): OAuthClientCredentials | null {
        try {
            const content = fs.readFileSync(filePath, 'utf8');
            const clientIdMatch = content.match(/OAUTH_CLIENT_ID\s*=\s*['"]([\w\-\.]+)['"]/);
            const secretMatch = content.match(/OAUTH_CLIENT_SECRET\s*=\s*['"]([\w\-]+)['"]/);

            if (clientIdMatch && secretMatch) {
                return {
                    clientId: clientIdMatch[1],
                    clientSecret: secretMatch[1]
                };
            }
        } catch (e) { }
        return null;
    }
}
