import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const STORE_KEY = 'peili-theme';
const THEME_COLOR: Record<Theme, string> = {
  light: '#6510ad',
  dark: '#17111e',
};
const ICON_HREF: Record<Theme, string> = {
  light: 'assets/peilike-logo-light-static.svg',
  dark: 'assets/peilike-logo-dark-static.svg',
};

function readStored(): Theme | null {
  try {
    const value = localStorage.getItem(STORE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

let manualOnlyInMemory = false;

function writeStored(theme: Theme): void {
  try {
    localStorage.setItem(STORE_KEY, theme);
    manualOnlyInMemory = false;
  } catch {
    manualOnlyInMemory = true;
  }
}

function systemTheme(): Theme {
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (icon?.getAttribute('href')?.includes('peilike-logo-')) {
    icon.setAttribute('href', ICON_HREF[theme]);
  }
}

let current: Theme = readStored() ?? systemTheme();
let initialized = false;
const listeners = new Set<() => void>();

function update(theme: Theme): void {
  current = theme;
  applyTheme(theme);
  listeners.forEach((listener) => listener());
}

export function initTheme(): void {
  current = readStored() ?? systemTheme();
  applyTheme(current);
  if (initialized) return;
  initialized = true;
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (manualOnlyInMemory || readStored() !== null) return;
    update(e.matches ? 'dark' : 'light');
  });
}

export function getTheme(): Theme {
  return current;
}

export function setTheme(theme: Theme): void {
  writeStored(theme);
  update(theme);
}

export function toggleTheme(): void {
  setTheme(current === 'dark' ? 'light' : 'dark');
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, getTheme);
}
