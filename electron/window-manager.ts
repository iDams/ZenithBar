
import { BrowserWindow, screen, Tray, App } from 'electron';
import path from 'path';
import isDev from 'electron-is-dev';

let mainWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let nexusWindow: BrowserWindow | null = null;
let nexusProvidersWindow: BrowserWindow | null = null;

const WINDOW_WIDTH = 400;
const WINDOW_HEIGHT = 600;

export function getMainWindow() {
    return mainWindow;
}

export function getSettingsWindow() {
    return settingsWindow;
}

export function getNexusWindow() {
    return nexusWindow;
}

export function getNexusProvidersWindow() {
    return nexusProvidersWindow;
}

export function createMainWindow(debugEnabled: boolean = false) {
    mainWindow = new BrowserWindow({
        width: WINDOW_WIDTH,
        height: WINDOW_HEIGHT,
        show: false,
        frame: false,
        resizable: false,
        fullscreenable: false,
        movable: false, // Fix: Prevent moving
        transparent: true,
        backgroundColor: '#00000000',
        hasShadow: true,
        vibrancy: 'under-window',
        visualEffectState: 'active',
        title: 'ZenithBar',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    const startURL = isDev ? 'http://localhost:5173' : `file://${path.join(__dirname, '../../dist/index.html')}`;
    mainWindow.loadURL(startURL);
    mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
        console.error(`[CRITICAL] Failed to load URL: ${validatedURL}`);
        console.error(`Error: ${errorDescription} (${errorCode})`);
    });

    // Only set ready state, do not auto-show to prevent centering
    // The window will be shown by tray click (showWindow) which handles positioning
    mainWindow.on('ready-to-show', () => {
        // Ready
        /*
        if (debugEnabled) {
            mainWindow?.webContents.openDevTools({ mode: 'detach' });
        }
        */
    });

    mainWindow.on('blur', () => {
        // Delay check to see if focus moved to a sub-window
        setTimeout(() => {
            if (!BrowserWindow.getFocusedWindow()) {
                mainWindow?.hide();
            }
        }, 150);
    });

    return mainWindow;
}

const handleSubWindowBlur = () => {
    setTimeout(() => {
        if (!BrowserWindow.getFocusedWindow()) {
            mainWindow?.hide();
        }
    }, 150);
};

export function createSettingsWindow(tab?: string, debugEnabled: boolean = false) {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
        settingsWindow.show();
        settingsWindow.focus();
        if (tab) {
            settingsWindow.webContents.send('navigate-tab', tab);
        }
        return settingsWindow;
    }

    settingsWindow = new BrowserWindow({
        width: 500,
        height: 600,
        show: false,
        resizable: false,
        minimizable: false,
        maximizable: false,
        vibrancy: 'under-window',
        visualEffectState: 'active',
        transparent: true,
        backgroundColor: '#00000000',
        titleBarStyle: 'hidden',
        title: 'ZenithBar',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    const startURL = isDev
        ? 'http://localhost:5173/#settings'
        : `file://${path.join(__dirname, '../../dist/index.html')}#settings`;

    settingsWindow.loadURL(startURL);


    // FORCE Open DevTools for debugging if enabled
    /*
    if (debugEnabled) {
        setTimeout(() => {
            settingsWindow?.webContents.openDevTools({ mode: 'detach' });
        }, 1000);
    }
    */
    if (tab) {
        settingsWindow.webContents.once('did-finish-load', () => {
            settingsWindow?.webContents.send('navigate-tab', tab);
        });
    }

    settingsWindow.on('ready-to-show', () => {
        settingsWindow?.show();
    });

    settingsWindow.on('blur', handleSubWindowBlur);

    settingsWindow.on('closed', () => {
        settingsWindow = null;
    });

    return settingsWindow;
}


export function createNexusWindow() {
    if (nexusWindow && !nexusWindow.isDestroyed()) {
        nexusWindow.show();
        nexusWindow.focus();
        return nexusWindow;
    }

    nexusWindow = new BrowserWindow({
        width: 450,
        height: 400,
        minWidth: 450,
        minHeight: 400,
        show: false,
        resizable: true,
        vibrancy: 'under-window',
        visualEffectState: 'active',
        transparent: true,
        backgroundColor: '#00000000',
        titleBarStyle: 'hidden',
        title: 'ZenithBar',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    const startURL = isDev
        ? 'http://localhost:5173/#nexus'
        : `file://${path.join(__dirname, '../../dist/index.html')}#nexus`;

    nexusWindow.loadURL(startURL);

    nexusWindow.on('ready-to-show', () => {
        nexusWindow?.show();
    });

    nexusWindow.on('blur', handleSubWindowBlur);

    nexusWindow.on('closed', () => {
        nexusWindow = null;
    });

    return nexusWindow;
}

export function createNexusProvidersWindow() {
    if (nexusProvidersWindow && !nexusProvidersWindow.isDestroyed()) {
        nexusProvidersWindow.show();
        nexusProvidersWindow.focus();
        return nexusProvidersWindow;
    }

    nexusProvidersWindow = new BrowserWindow({
        width: 900,
        height: 600,
        show: false,
        resizable: true,
        vibrancy: 'under-window',
        visualEffectState: 'active',
        transparent: true,
        backgroundColor: '#00000000',
        titleBarStyle: 'hidden',
        title: 'ZenithBar',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    const startURL = isDev
        ? 'http://localhost:5173/#nexus-providers'
        : `file://${path.join(__dirname, '../../dist/index.html')}#nexus-providers`;

    nexusProvidersWindow.loadURL(startURL);

    nexusProvidersWindow.on('ready-to-show', () => {
        nexusProvidersWindow?.show();
    });

    nexusProvidersWindow.on('blur', handleSubWindowBlur);

    nexusProvidersWindow.on('closed', () => {
        nexusProvidersWindow = null;
    });

    return nexusProvidersWindow;
}

export function toggleWindow(tray: Tray) {
    if (mainWindow?.isVisible()) {
        mainWindow.hide();
    } else {
        showWindow(tray);
    }
}

export function showWindow(tray: Tray) {
    if (!mainWindow) return;
    const position = getWindowPosition(tray);
    mainWindow.setPosition(position.x, position.y, false);
    mainWindow.show();
    mainWindow.focus();
}

function getWindowPosition(tray: Tray) {
    const windowBounds = mainWindow!.getBounds();
    const trayBounds = tray.getBounds();

    const x = Math.round(trayBounds.x + (trayBounds.width / 2) - (windowBounds.width / 2));
    const y = Math.round(trayBounds.y + trayBounds.height + 4);

    return { x, y };
}
