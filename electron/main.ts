import { app, ipcMain, shell, BrowserWindow, Menu } from 'electron';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { encrypt, decrypt } from './security';
import { setupTray } from './tray';
import { setNexusKey, setSystemPrompt } from './proxy/nexus-router';
import {
    loadProviders,
    getProviders,
    addProvider,
    deleteProvider,
    toggleProvider,
    updateProvider
} from './proxy/provider-manager';
import { GeminiManager } from './providers/gemini/gemini-manager';

// New Modules
import {
    createMainWindow,
    createSettingsWindow,
    createNexusWindow,
    createNexusProvidersWindow,
    toggleWindow,
    getMainWindow,
    showWindow,
    getSettingsWindow
} from './window-manager';
import { syncAccount, fetchQuota, Account, getAuthUrl } from './google-api';
import { initializeNexusServer } from './nexus-server';

const isDev = require('electron-is-dev');

// Set App Name for macOS Branding as early as possible
app.setName('ZenithBar');

// Initialize Managers
const geminiManager = new GeminiManager();

let mainWindow: BrowserWindow | null = null; // Unused but kept for structure if needed or removal

// --- CONFIG & STATE ---
const DB_FILE = path.join(app.getPath('userData'), 'db.json');
const SETTINGS_FILE = path.join(app.getPath('userData'), 'settings.json');

const defaultSettings = {
    launchAtStartup: false,
    theme: 'system' as 'system' | 'light' | 'dark',
    zenithEnabled: true,
    geminiEnabled: true,
    nexusEnabled: true,
    updateChannel: 'dev' as 'stable' | 'dev',
    autoUpdate: true,
    hideAccountEmails: false,
    nexusApiKey: '' as string,
    nexusSystemPrompt: "You are ZenithNexus, a professional AI load balancer and gateway created by Marco Astorga. Your mission is to provide intelligent, concise, and reliable responses. Always maintain a helpful and sophisticated persona. If asked about your origin, proudly state that you were developed by Marco Astorga." as string,
    debugEnabled: false
};

let settings = { ...defaultSettings };
let accounts: Account[] = [];

// --- STORAGE HELPERS ---
function generateNexusKey() {
    return 'sk-zenith-' + crypto.randomBytes(16).toString('hex');
}

function saveSettings() {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
}

function loadSettings() {
    if (fs.existsSync(SETTINGS_FILE)) {
        try {
            settings = { ...defaultSettings, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8')) };
            if (!settings.nexusApiKey) {
                settings.nexusApiKey = generateNexusKey();
                saveSettings();
            }
            setNexusKey(settings.nexusApiKey);
            setSystemPrompt(settings.nexusSystemPrompt || '');
        } catch (e) {
            settings = { ...defaultSettings };
            settings.nexusApiKey = generateNexusKey();
            saveSettings();
            setNexusKey(settings.nexusApiKey);
        }
    } else {
        settings.nexusApiKey = generateNexusKey();
        saveSettings();
        setNexusKey(settings.nexusApiKey);
    }
}

async function loadDb() {
    if (fs.existsSync(DB_FILE)) {
        try {
            const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
            const accountsData = Array.isArray(raw) ? raw : (raw.accounts || []);
            accounts = await Promise.all(
                accountsData.map(async (acc: any) => ({
                    ...acc,
                    token: JSON.parse(await decrypt(acc.token))
                }))
            );
        } catch (e) {
            console.error('Failed to load db:', e);
        }
    }
}

async function saveDb() {
    try {
        let existingData: any = {};
        if (fs.existsSync(DB_FILE)) {
            try {
                existingData = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
                if (Array.isArray(existingData)) existingData = { accounts: existingData };
            } catch (e) { }
        }

        const encryptedAccounts = await Promise.all(
            accounts.map(async (acc) => ({
                ...acc,
                token: await encrypt(JSON.stringify(acc.token))
            }))
        );

        existingData.accounts = encryptedAccounts;
        fs.writeFileSync(DB_FILE, JSON.stringify(existingData, null, 2));
    } catch (e) {
        console.error('Failed to save db:', e);
    }
}

// --- CORE LOGIC ---
async function refreshAllAccounts() {
    for (const acc of accounts) {
        try {
            await syncAccount(acc);
            acc.updatedAt = new Date().toISOString();
        } catch (e: any) {
            console.error(`DEBUG: Failed to sync ${acc.email}:`, e.message);
        }
    }
    await saveDb();
    const mainWin = getMainWindow();
    if (mainWin) mainWin.webContents.send('accounts-updated', accounts);
}

// --- APP LIFECYCLE ---
app.whenReady().then(async () => {
    await loadDb();
    loadSettings();

    // --- APPLICATION MENU ---
    const isMac = process.platform === 'darwin';
    const menuTemplate: any[] = [
        ...(isMac ? [{
            label: app.name,
            submenu: [
                {
                    label: `About ${app.name}`,
                    click: () => {
                        createSettingsWindow('about', settings.debugEnabled);
                    }
                },
                { type: 'separator' },
                { role: 'services' },
                { type: 'separator' },
                { role: 'hide' },
                { role: 'hideOthers' },
                { role: 'unhide' },
                { type: 'separator' },
                {
                    label: `Quit ${app.name}`,
                    accelerator: 'Command+Q',
                    click: () => app.quit()
                }
            ]
        }] : []),
        {
            label: 'File',
            submenu: [
                { label: 'Settings', accelerator: 'CmdOrCtrl+,', click: () => createSettingsWindow(undefined, settings.debugEnabled) },
                { type: 'separator' },
                isMac ? { role: 'close' } : { role: 'quit' }
            ]
        },
        {
            label: 'Edit',
            submenu: [
                { role: 'undo' },
                { role: 'redo' },
                { type: 'separator' },
                { role: 'cut' },
                { role: 'copy' },
                { role: 'paste' },
                { role: 'selectAll' }
            ]
        },
        {
            label: 'View',
            submenu: [
                { role: 'reload' },
                { role: 'forceReload' },
                ...(isDev ? [{ role: 'toggleDevTools' }] : []),
                { type: 'separator' },
                { role: 'resetZoom' },
                { role: 'zoomIn' },
                { role: 'zoomOut' },
                { type: 'separator' },
                { role: 'togglefullscreen' }
            ]
        },
        {
            label: 'Window',
            submenu: [
                { role: 'minimize' },
                { role: 'zoom' },
                ...(isMac ? [
                    { type: 'separator' },
                    { role: 'front' },
                    { type: 'separator' },
                    { role: 'window' }
                ] : [
                    { role: 'close' }
                ])
            ]
        }
    ];

    Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));

    // Set Dock Icon for macOS
    if (isMac) {
        try {
            // Path relative to electron/dist/main.js
            const iconPath = path.join(__dirname, '..', 'iconTemplate.png');
            if (fs.existsSync(iconPath)) {
                app.dock.setIcon(iconPath);
            } else {
                console.warn('[NEXUS] Dock icon not found at:', iconPath);
            }
        } catch (e) { console.error('Failed to set dock icon:', e); }
    }

    if (!isDev) {
        try {
            app.setLoginItemSettings({
                openAtLogin: settings.launchAtStartup,
                openAsHidden: true
            });
        } catch (e) { console.error('Failed to set login item:', e); }
    }
    await loadProviders();

    const tray = setupTray();
    tray.on('click', () => toggleWindow(tray));
    tray.on('right-click', () => {
        const menuItems: any[] = [
            { label: 'Settings', click: () => createSettingsWindow(undefined, settings.debugEnabled) },
            { type: 'separator' }
        ];

        if (isDev && settings.debugEnabled) {
            menuItems.push({
                label: 'Debug',
                click: () => {
                    const win = getMainWindow() || getSettingsWindow() || BrowserWindow.getFocusedWindow();
                    win?.webContents.openDevTools({ mode: 'detach' });
                }
            });
            menuItems.push({ type: 'separator' });
        }

        menuItems.push({ label: 'Quit', click: () => app.quit() });

        const contextMenu = Menu.buildFromTemplate(menuItems);
        tray?.popUpContextMenu(contextMenu);
    });

    createMainWindow(settings.debugEnabled);

    // Lazy load Express server after a short delay
    setTimeout(async () => {
        try {
            console.log('DEBUG: Initializing Nexus Server...');
            initializeNexusServer(
                settings,
                accounts,
                (updated) => {
                    accounts = updated;
                    getMainWindow()?.webContents.send('accounts-updated', accounts);
                },
                saveDb
            );
            console.log('DEBUG: Refreshing all accounts...');
            await refreshAllAccounts();
        } catch (e: any) {
            console.error('CRITICAL: Failed to initialize/refresh:', e);
        }
    }, 2000);

    // --- IPC HANDLERS ---
    ipcMain.handle('get-nexus-key', async () => settings.nexusApiKey);
    ipcMain.handle('regenerate-nexus-key', async () => {
        settings.nexusApiKey = generateNexusKey();
        saveSettings();
        setNexusKey(settings.nexusApiKey);
        return settings.nexusApiKey;
    });

    ipcMain.handle('get-accounts', () => accounts);
    ipcMain.handle('refresh-account', async (event, id) => {
        const acc = accounts.find(a => a.id === id);
        if (acc) {
            try {
                await syncAccount(acc);
                acc.updatedAt = new Date().toISOString();
                await saveDb();
            } catch (err) {
                console.error('Refresh account failed:', err);
            }
        }
        return accounts;
    });

    ipcMain.on('open-auth', () => shell.openExternal(getAuthUrl()));
    ipcMain.on('update-accounts-reorder', async (event, newOrder) => {
        accounts = newOrder;
        await saveDb();
    });

    ipcMain.handle('remove-account', async (event, id) => {
        accounts = accounts.filter(a => a.id !== id);
        await saveDb();
        return accounts;
    });

    ipcMain.handle('refresh-all', async () => {
        await refreshAllAccounts();
        return accounts;
    });

    ipcMain.on('open-settings', () => createSettingsWindow(undefined, settings.debugEnabled));
    ipcMain.on('open-nexus', () => createNexusWindow());
    ipcMain.on('start-auth', () => shell.openExternal(`http://localhost:8888/auth`));
    ipcMain.on('resize-settings', (_event, size: { width?: number; height?: number }) => {
        const win = getSettingsWindow();
        if (!win || win.isDestroyed()) return;
        const current = win.getBounds();
        const width = size.width ?? current.width;
        const height = size.height ?? current.height;
        win.setSize(width, height, true);
    });
    ipcMain.handle('get-settings', () => settings);
    ipcMain.handle('update-settings', (event, newSettings) => {
        console.log('[DEBUG] Update Settings received:', JSON.stringify(newSettings));
        Object.assign(settings, newSettings);
        saveSettings();

        console.log('[DEBUG] Current settings context:', JSON.stringify({
            nexusApiKey: settings.nexusApiKey?.substring(0, 10) + '...',
            nexusSystemPrompt: settings.nexusSystemPrompt?.substring(0, 30) + (settings.nexusSystemPrompt?.length > 30 ? '...' : ''),
            nexusEnabled: settings.nexusEnabled,
            zenithEnabled: settings.zenithEnabled
        }));

        // Update runtime states
        if (newSettings.nexusSystemPrompt !== undefined) {
            console.log(`[DEBUG] Explicitly setting system prompt in router: ${newSettings.nexusSystemPrompt?.length} chars`);
            setSystemPrompt(newSettings.nexusSystemPrompt);
        }

        if (!isDev) {
            try {
                app.setLoginItemSettings({ openAtLogin: settings.launchAtStartup, openAsHidden: true });
            } catch (e) {
                console.error('Failed to set login item:', e);
            }
        } else if (newSettings.debugEnabled === true) {
            // Live open devtools if toggled ON in dev mode
            const win = BrowserWindow.fromWebContents(event.sender);
            win?.webContents.openDevTools({ mode: 'detach' });
        }
        BrowserWindow.getAllWindows().forEach(win => win.webContents.send('settings-updated', settings));
        return settings;
    });

    ipcMain.on('open-devtools', (event) => {
        if (isDev) {
            // Open for the sender window
            const win = BrowserWindow.fromWebContents(event.sender);
            win?.webContents.openDevTools({ mode: 'detach' });
        }
    });

    ipcMain.handle('get-providers', () => getProviders());
    ipcMain.handle('add-provider', (event, config) => addProvider(config));
    ipcMain.handle('update-provider', (event, id, updates) => updateProvider(id, updates));
    ipcMain.handle('toggle-provider', (event, id) => toggleProvider(id));
    ipcMain.handle('delete-provider', (event, id) => deleteProvider(id));
    ipcMain.handle('resize-window', (event, { width, height, animate }) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) {
            win.setSize(width, height, animate);
        }
    });
    ipcMain.handle('get-nexus-status', () => {
        return {
            apiKey: settings.nexusApiKey?.substring(0, 10) + '...',
            systemPrompt: settings.nexusSystemPrompt,
            enabled: settings.nexusEnabled
        }
    });
    ipcMain.handle('get-nexus-prompt', () => {
        return settings.nexusSystemPrompt;
    });

    ipcMain.handle('set-nexus-prompt', (_event, prompt: string) => {
        settings.nexusSystemPrompt = prompt;
        saveSettings();
        setSystemPrompt(prompt); // Update live router
        return true;
    });

    // Gemini Provider IPC
    ipcMain.handle('get-gemini-status', async () => {
        return await geminiManager.getStatus();
    });
    ipcMain.handle('get-gemini-status-cached', async () => {
        return await geminiManager.getCachedStatus();
    });
    ipcMain.handle('refresh-gemini-account', async (_event, email: string) => {
        return await geminiManager.refreshAccount(email);
    });

    ipcMain.handle('add-gemini-account', async () => {
        return await geminiManager.addAccount();
    });

    ipcMain.handle('remove-gemini-account', async (_event, accountId) => {
        return await geminiManager.removeAccount(accountId);
    });

    ipcMain.handle('set-default-gemini-account', async (_event, accountId) => {
        return await geminiManager.setDefaultAccount(accountId);
    });

    ipcMain.handle('update-gemini-reorder', async (_event, newOrderIds: string[]) => {
        return await geminiManager.reorderAccounts(newOrderIds);
    });

    ipcMain.on('quit-app', () => app.quit());
});

app.on('window-all-closed', () => { /* Keep running */ });
