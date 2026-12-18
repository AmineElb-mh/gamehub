import { useCallback, useSyncExternalStore } from 'react';
import { gameById, GameMeta } from '../games/registry';
import { GameError, GameId, GameOptions, Player, realCtx } from '../games/types';
import { roomStore, useRoom } from '../net/roomStore';
import { HostRoom } from '../net/room';

/* ---------- Local play: one device, state kept for this tab ---------- */

interface LocalGame {
  gameId: GameId;
  state: unknown;
}
const KEY = (id: GameId) => `gamehub.local.${id}`;
const locals = new Map<GameId, LocalGame>();
const listeners = new Set<() => void>();
let version = 0;
const emit = () => {
  version++;
  listeners.forEach((cb) => cb());
};

function load(id: GameId): LocalGame | undefined {
  if (locals.has(id)) return locals.get(id);
  try {
    const raw = sessionStorage.getItem(KEY(id));
    if (raw) {
      const g = JSON.parse(raw) as LocalGame;
      locals.set(id, g);
      return g;
    }
  } catch {
    /* ignore */
  }
  return undefined;
}

function save(g: LocalGame) {
  locals.set(g.gameId, g);
  try {
    sessionStorage.setItem(KEY(g.gameId), JSON.stringify(g));
  } catch {
    /* ignore */
  }
  emit();
}

export function startLocal(gameId: GameId, players: Player[], options: Omit<GameOptions, 'local'> = {}) {
  const meta = gameById(gameId)!;
  save({ gameId, state: meta.def.init(players, { ...options, local: true }, realCtx()) });
}

export function hasLocal(gameId: GameId) {
  return !!load(gameId);
}

function useLocal(gameId: GameId) {
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    () => version,
  );
  return load(gameId);
}

/* ---------- One interface for the game screens ---------- */

export interface Session<V = unknown> {
  game: GameMeta;
  online: boolean;
  view: V;
  /** My seat online; null on a shared device. */
  seat: number | null;
  /** Send an action. On a shared device `actor` says whose turn it is acting. Returns an error message, if any. */
  act: (action: unknown, actor?: number) => string | null;
  notice: { text: string; n: number } | null;
  code: string | null;
  isHost: boolean;
  /** Online host: back to the lobby. */
  toLobby?: () => void;
  memberOnline: (seatIndex: number) => boolean;
  /** Host clock minus this device's clock (0 locally). */
  clockOffset: number;
}

let localNotice: { text: string; n: number } | null = null;

export function useSession(gameId: GameId, mode: 'local' | 'online'): Session | { missing: 'local' | 'room' | 'lobby' | 'closed' | 'kicked' | 'error'; error?: string | null } {
  const game = gameById(gameId)!;
  const local = useLocal(gameId);
  const room = useRoom();

  const actLocal = useCallback(
    (action: unknown, actor = 0) => {
      const g = load(gameId);
      if (!g) return 'No game';
      try {
        save({ gameId, state: game.def.apply(g.state, action, actor, realCtx()) });
        return null;
      } catch (e) {
        const text = e instanceof GameError ? e.message : 'Something went wrong';
        localNotice = { text, n: (localNotice?.n ?? 0) + 1 };
        emit();
        return text;
      }
    },
    [gameId, game],
  );

  if (mode === 'local') {
    if (!local) return { missing: 'local' };
    return {
      game,
      online: false,
      view: game.def.view(local.state, null),
      seat: null,
      act: actLocal,
      notice: localNotice,
      code: null,
      isHost: true,
      memberOnline: () => true,
      clockOffset: 0,
    };
  }

  if (!room) return { missing: 'room' };
  if (room.status === 'closed' || room.status === 'kicked' || room.status === 'error') return { missing: room.status, error: room.error };
  if (room.status !== 'playing' || room.gameId !== gameId || room.view === null) return { missing: 'lobby' };
  const r = roomStore.room!;
  const players = (room.view as { players?: Player[] }).players ?? [];
  return {
    game,
    online: true,
    view: room.view,
    seat: room.seat,
    act: (action) => {
      r.act(action);
      return null;
    },
    notice: room.notice,
    code: room.code,
    isHost: room.role === 'host',
    clockOffset: room.clockOffset,
    toLobby: r instanceof HostRoom ? () => r.endGame() : undefined,
    memberOnline: (i) => {
      const id = players[i]?.id;
      return room.members.find((m) => m.id === id)?.online ?? false;
    },
  };
}
