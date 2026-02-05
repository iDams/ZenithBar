import Database from 'better-sqlite3';
import fs from 'fs';
import { getAntigravityDbPaths } from '../utils/paths';
import { ProtobufUtils } from '../utils/protobuf';

interface Account {
    id: string;
    email: string;
    name: string;
    token: {
        access_token: string;
        refresh_token: string;
        expiry_timestamp: number;
    };
}

export function injectAccountIntoIDE(account: Account): boolean {
    const dbPaths = getAntigravityDbPaths();
    // Find first existing path
    const dbPath = dbPaths.find((p) => fs.existsSync(p));

    if (!dbPath) {
        console.error(`Injector: Antigravity database not found. Checked: ${dbPaths.join(', ')}`);
        // Maybe throw error so UI knows?
        throw new Error('IDE Database not found. Is Antigravity installed?');
    }

    console.log(`Injector: Using DB at ${dbPath}`);
    const db = new Database(dbPath);
    db.pragma('journal_mode = WAL');

    try {
        const row = db.prepare('SELECT value FROM ItemTable WHERE key = ?')
            .get('jetskiStateSync.agentManagerInitState') as { value: string } | undefined;

        if (!row || !row.value) {
            console.log('Injector: No existing state. Injecting minimal auth state.');

            const authStatus = {
                name: account.name || account.email,
                email: account.email,
                apiKey: account.token.access_token,
            };

            db.prepare('INSERT OR REPLACE INTO ItemTable (key, value) VALUES (?, ?)').run(
                'antigravityAuthStatus',
                JSON.stringify(authStatus),
            );

            db.prepare('INSERT OR REPLACE INTO ItemTable (key, value) VALUES (?, ?)').run(
                'antigravityOnboarding',
                'true',
            );

            db.prepare('DELETE FROM ItemTable WHERE key = ?').run('google.antigravity');

            return true;
        }

        // 1. Decode Base64
        const buffer = Buffer.from(row.value, 'base64');
        const data = new Uint8Array(buffer);

        // 2. Remove Field 6 (Existing OAuth)
        const cleanData = ProtobufUtils.removeField(data, 6);

        // 3. Create New Field 6
        const newField = ProtobufUtils.createOAuthTokenInfo(
            account.token.access_token,
            account.token.refresh_token,
            account.token.expiry_timestamp || (Math.floor(Date.now() / 1000) + 3600),
        );

        // 4. Concatenate
        const finalData = new Uint8Array(cleanData.length + newField.length);
        finalData.set(cleanData, 0);
        finalData.set(newField, cleanData.length);

        // 5. Encode Base64
        const finalB64 = Buffer.from(finalData).toString('base64');

        // 6. Write back
        db.prepare('UPDATE ItemTable SET value = ? WHERE key = ?').run(
            finalB64,
            'jetskiStateSync.agentManagerInitState',
        );

        // 7. Inject Onboarding Flag
        db.prepare('INSERT OR REPLACE INTO ItemTable (key, value) VALUES (?, ?)').run(
            'antigravityOnboarding',
            'true',
        );

        // 8. Update Auth Status
        const authStatus = {
            name: account.name || account.email,
            email: account.email,
            apiKey: account.token.access_token,
        };

        db.prepare('INSERT OR REPLACE INTO ItemTable (key, value) VALUES (?, ?)').run(
            'antigravityAuthStatus',
            JSON.stringify(authStatus),
        );

        // 9. Remove legacy key
        db.prepare('DELETE FROM ItemTable WHERE key = ?').run('google.antigravity');

        console.log(`Injector: Successfully injected ${account.email} into IDE DB.`);
        return true;

    } catch (e: any) {
        console.error('Injector: Failed to inject account:', e);
        throw e;
    } finally {
        db.close();
    }
}
