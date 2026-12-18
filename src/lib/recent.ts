import { GameId } from '../games/types';

export interface Recent {
  gameId: GameId;
  label: string;
  at: number;
}
const KEY = 'gamehub.recent.v1';

export function getRecent(): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

export function addRecent(gameId: GameId, label: string) {
  try {
    const list = [{ gameId, label, at: Date.now() }, ...getRecent().filter((r) => r.gameId !== gameId)].slice(0, 4);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function ago(at: number, now = Date.now()): string {
  const m = Math.round((now - at) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
