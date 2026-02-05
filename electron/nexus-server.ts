import express from 'express';
import cors from 'cors';
import { nexusRouter, initializeRouter } from './proxy/nexus-router';
import { exchangeCode, fetchQuota, Account, getAuthUrl } from './google-api';
import { v4 as uuidv4 } from 'uuid';

const serverApp = express();
const PORT = 8888;

export function initializeNexusServer(
    settings: any,
    accounts: Account[],
    onAccountsUpdated: (updated: Account[]) => void,
    saveDb: () => Promise<void>
) {
    initializeRouter(settings);
    serverApp.use(cors());
    serverApp.use(express.json());

    // Nexus gate (runtime toggle)
    serverApp.use('/v1', (req, res, next) => {
        if (!settings.nexusEnabled) {
            return res.status(503).json({
                error: "NEXUS_DISABLED",
                message: "Zenith Nexus is disabled. Enable it in Settings > Providers."
            });
        }
        next();
    });

    serverApp.use('/v1', nexusRouter);

    serverApp.get('/auth', (req, res) => {
        res.redirect(getAuthUrl());
    });

    serverApp.get('/oauth-callback', async (req, res) => {
        const code = req.query.code as string;
        if (!code) return res.status(400).send('No code provided');

        try {
            const tokens: any = await exchangeCode(code);
            const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
                headers: { Authorization: `Bearer ${tokens.access_token}` }
            });
            const user: any = await userRes.json();

            if (tokens.expires_in) {
                tokens.expiry_timestamp = Math.floor(Date.now() / 1000) + tokens.expires_in;
            }

            let acc = accounts.find(a => a.email === user.email);
            if (!acc) {
                acc = { id: uuidv4(), email: user.email, name: user.name, picture: user.picture, token: tokens };
                accounts.push(acc);
            } else {
                acc.token = { ...acc.token, ...tokens };
                if (tokens.refresh_token) {
                    acc.token.refresh_token = tokens.refresh_token;
                }
            }

            try {
                const { quotas, plan } = await fetchQuota(tokens.access_token);
                acc.quota = quotas;
                acc.plan = plan;
            } catch (e) {
                console.error('Initial quota sync failed:', e);
            }

            await saveDb();
            onAccountsUpdated([...accounts]);

            res.send('<h1>Success! You can close this tab.</h1><script>window.close()</script>');
        } catch (e: any) {
            console.error('OAuth Callback Error:', e);
            res.status(500).send(e.message);
        }
    });

    const server = serverApp.listen(PORT, () => console.log(`[Nexus] Server running on port ${PORT}`));
    server.on('error', (e: any) => {
        console.error('Nexus Server Error:', e.message);
    });
    return serverApp;
}
