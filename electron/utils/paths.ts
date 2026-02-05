import path from 'path';
import os from 'os';
import fs from 'fs';
import { execSync } from 'child_process';

/**
 * Checks if the current platform is WSL.
 */
export function isWsl(): boolean {
    if (process.platform !== 'linux') return false;
    try {
        const version = fs.readFileSync('/proc/version', 'utf-8').toLowerCase();
        return version.includes('microsoft') && version.includes('wsl');
    } catch {
        return false;
    }
}

let cachedWindowsUser: string | null = null;

function getWindowsUser(): string {
    if (cachedWindowsUser) return cachedWindowsUser;
    try {
        const stdout = execSync('/mnt/c/Windows/System32/cmd.exe /c "echo %USERNAME%"', {
            encoding: 'utf-8',
            stdio: ['ignore', 'pipe', 'ignore'],
        });
        const lines = stdout.trim().split(/\r?\n/);
        const user = lines[lines.length - 1].trim();
        if (user) {
            cachedWindowsUser = user;
            return user;
        }
    } catch { }

    const linuxUser = os.userInfo().username;
    if (fs.existsSync(`/mnt/c/Users/${linuxUser}`)) {
        cachedWindowsUser = linuxUser;
        return linuxUser;
    }
    return 'User';
}

export function getAppDataDir(): string {
    const home = os.homedir();
    if (isWsl()) {
        const winUser = getWindowsUser();
        return `/mnt/c/Users/${winUser}/AppData/Roaming/Antigravity`;
    }
    switch (process.platform) {
        case 'darwin':
            return path.join(home, 'Library', 'Application Support', 'Antigravity');
        case 'win32':
            return path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'Antigravity');
        case 'linux':
            return path.join(home, '.config', 'Antigravity');
        default:
            return path.join(home, '.antigravity');
    }
}

export function getAntigravityDbPaths(): string[] {
    const appData = getAppDataDir();
    const paths: string[] = [];
    const home = os.homedir();

    if (isWsl()) {
        paths.push(path.join(appData, 'User', 'globalStorage', 'state.vscdb'));
        paths.push(path.join(appData, 'User', 'state.vscdb'));
        paths.push(path.join(appData, 'state.vscdb'));
        return paths;
    }

    if (process.platform === 'linux') {
        paths.push(path.join(appData, 'User', 'globalStorage', 'state.vscdb'));
        paths.push(path.join(appData, 'User', 'state.vscdb'));
        paths.push(path.join(appData, 'state.vscdb'));
        return paths;
    }

    if (process.platform === 'darwin') {
        paths.push(path.join(home, 'Library', 'Application Support', 'Antigravity', 'User', 'globalStorage', 'state.vscdb'));
        paths.push(path.join(home, 'Library', 'Application Support', 'Antigravity', 'state.vscdb'));
        return paths;
    }

    // Windows
    paths.push(path.join(appData, 'User', 'globalStorage', 'state.vscdb'));
    paths.push(path.join(appData, 'User', 'state.vscdb'));
    paths.push(path.join(appData, 'state.vscdb'));

    return paths;
}
