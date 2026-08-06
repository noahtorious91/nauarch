// Display settings — the configurator's authored props promoted to real
// preferences (specs/wu-16-settings.md §04). Client-side only, persisted to
// localStorage; WU-16 gives them a UI.

import { useEffect, useState } from 'react';

export interface DisplaySettings {
  compactSidebar: boolean;
  /** Render-frame sprite scale; px = value * 16. */
  previewPixelScale: number;
  showAdvancedByDefault: boolean;
  enableToolsSection: boolean;
}

export const DEFAULT_SETTINGS: DisplaySettings = {
  compactSidebar: false,
  previewPixelScale: 14,
  showAdvancedByDefault: true,
  enableToolsSection: true,
};

const KEY = 'nauarch.display';

export function loadSettings(): DisplaySettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<DisplaySettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next: DisplaySettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('nauarch:settings'));
  } catch {
    /* private browsing — settings simply do not persist */
  }
}

export function useSettings(): DisplaySettings {
  const [settings, setSettings] = useState(loadSettings);
  useEffect(() => {
    const sync = () => setSettings(loadSettings());
    window.addEventListener('nauarch:settings', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('nauarch:settings', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return settings;
}
