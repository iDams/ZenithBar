import { contextBridge, ipcRenderer } from 'electron';

// Check if we are in development mode (rudimentary check for preload)
const isDev = process.env.NODE_ENV === 'development' || process.argv.some(arg => arg === '--dev');

contextBridge.exposeInMainWorld('electron', {
    isDev,
    ipcRenderer: {
        send: (channel: string, data: any) => {
            const validChannels = [
                'open-settings',
                'open-nexus',
                'start-auth',
                'quit-app',
                'update-accounts-reorder',
                'open-auth',
                'open-devtools',
                'resize-settings'
            ];
            if (validChannels.includes(channel)) {
                ipcRenderer.send(channel, data);
            }
        },
        on: (channel: string, func: (...args: any[]) => void) => {
            const validChannels = [
                'accounts-updated',
                'zai-status-updated',
                'gemini-status-updated',
                'settings-updated',
                'navigate-tab'
            ];
            if (validChannels.includes(channel)) {
                // Deliberately strip event as it includes `sender` 
                ipcRenderer.on(channel, (event, ...args) => func(...args));
            }
        },
        invoke: (channel: string, ...args: any[]) => {
            const validChannels = [
                'get-accounts',
                'refresh-account',
                'remove-account',
                'refresh-all',
                'get-settings',
                'update-settings',
                'get-nexus-key',
                'regenerate-nexus-key',
                'get-providers',
                'add-provider',
                'update-provider',
                'toggle-provider',
                'delete-provider',
                'get-gemini-status',
                'get-gemini-status-cached',
                'refresh-gemini-account',
                'add-gemini-account',
                'remove-gemini-account',
                'set-default-gemini-account',
                'get-zai-status',
                'add-zai-account',
                'remove-zai-account',
                'update-zai-region',
                'refresh-zai-account',
                'refresh-all-zai'
            ];
            if (validChannels.includes(channel)) {
                return ipcRenderer.invoke(channel, ...args);
            }
        },
        removeAllListeners: (channel: string) => {
            const validChannels = [
                'accounts-updated',
                'zai-status-updated',
                'gemini-status-updated',
                'settings-updated',
                'navigate-tab'
            ];
            if (validChannels.includes(channel)) {
                ipcRenderer.removeAllListeners(channel);
            }
        }
    }
});
