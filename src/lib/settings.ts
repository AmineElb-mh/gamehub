import { useSyncExternalStore } from 'react';

export interface Settings {
  name: string;
  haptics: boolean;
  sounds: boolean;
  /** 'system' follows the device's Reduce Motion setting. */
  motion: 'system' | 'reduced' | 'full';
}

const KEY = 'gamehub.settings.v1';
const ID_KEY = 'gamehub.client-id';
const defaults: Settings = { name: '', haptics: true, sounds: true, motion: 'system' };

function read(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

let current: Settings = typeof window === 'undefined' ? defaults : read();
const listeners = new Set<() => void>();

export function getSettings() {
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode: settings last for this visit */
  }
  applyMotion();
  listeners.forEach((cb) => cb());
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    () => current,
  );
}

/** A per-tab id, so a reload rejoins the same seat while two tabs still count as two players. */
export function clientId(): string {
  try {
    let id = sessionStorage.getItem(ID_KEY);
    if (!id) {
      id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      sessionStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
}

export function identity(name: string) {
  if (name.trim() && name.trim() !== current.name) updateSettings({ name: name.trim() });
  return { id: clientId(), name: name.trim() || current.name || 'Player' };
}

export function reducedMotion(): boolean {
  if (current.motion === 'reduced') return true;
  if (current.motion === 'full') return false;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Mirrors the motion choice onto <html> so CSS can switch animations off. */
export function applyMotion() {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.motion = current.motion;
}

export function buzz(ms = 12) {
  if (current.haptics && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      /* not supported */
    }
  }
}
