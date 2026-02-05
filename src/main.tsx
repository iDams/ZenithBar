import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './Main.css'
import Settings from './Settings.tsx'
import Nexus from './Nexus.tsx'
import NexusProviders from './NexusProviders.tsx'
import App from './App.tsx'

function Root() {
  const [route, setRoute] = useState(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#settings')) return 'settings';
    if (hash.startsWith('#nexus-providers')) return 'nexus-providers';
    if (hash.startsWith('#nexus')) return 'nexus';
    return 'app';
  });

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#settings')) setRoute('settings');
      else if (hash.startsWith('#nexus-providers')) setRoute('nexus-providers');
      else if (hash.startsWith('#nexus')) setRoute('nexus');
      else setRoute('app');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  if (route === 'settings') return <Settings />;
  if (route === 'nexus') return <Nexus />;
  if (route === 'nexus-providers') return <NexusProviders />;
  return <App />;
}

// Apply theme globally
const getIpcRenderer = () => {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  if (w?.electron?.ipcRenderer) return w.electron.ipcRenderer;
  try {
    return w?.require?.('electron')?.ipcRenderer ?? null;
  } catch {
    return null;
  }
};

const ipcRenderer = getIpcRenderer();

const applyTheme = (theme?: string) => {
  const root = document.documentElement;
  const body = document.body;
  root.classList.remove('light', 'dark');
  body.classList.remove('light', 'dark');

  const resolved = theme || 'system';
  if (resolved === 'system') {
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    root.classList.add(systemTheme);
    body.classList.add(systemTheme);
    root.style.colorScheme = systemTheme;
  } else {
    root.classList.add(resolved);
    body.classList.add(resolved);
    root.style.colorScheme = resolved;
  }
};

const refreshThemeFromSettings = () => {
  if (!ipcRenderer) return;
  ipcRenderer.invoke('get-settings').then((s: any) => applyTheme(s?.theme));
};

if (ipcRenderer) {
  refreshThemeFromSettings();
  ipcRenderer.on('settings-updated', (s: any) => {
    applyTheme(s?.theme);
  });
}

// Listen to system theme changes dynamically
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  refreshThemeFromSettings();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
