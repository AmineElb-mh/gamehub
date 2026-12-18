import { useSyncExternalStore } from 'react';
import { GameId, realCtx } from '../games/types';
import { identity } from '../lib/settings';
import { peerTransport } from './peerTransport';
import { GuestRoom, HostRoom, makeCode, Room, RoomSnapshot } from './room';
import { Transport } from './transport';

/**
 * The one online room this device is in. It lives outside React so that
 * moving between the lobby and the game screen keeps the connection open.
 */
let room: Room | null = null;
let transport: Transport = peerTransport;
const listeners = new Set<() => void>();
let unsub: (() => void) | null = null;

const emit = () => listeners.forEach((cb) => cb());

const LAST = 'gamehub.last-room';

function adopt(r: Room) {
  unsub?.();
  room = r;
  try {
    sessionStorage.setItem(LAST, JSON.stringify({ code: r.snapshot.code, role: r.snapshot.role }));
  } catch {
    /* ignore */
  }
  unsub = r.subscribe(emit);
  emit();
  return r;
}

export const roomStore = {
  useTransport(t: Transport) {
    transport = t;
  },
  get room() {
    return room;
  },
  /** The room this tab was last in, so a guest can rejoin after a reload. */
  lastRoom(): { code: string; role: 'host' | 'guest' } | null {
    try {
      return JSON.parse(sessionStorage.getItem(LAST) || 'null');
    } catch {
      return null;
    }
  },
  async create(gameId: GameId, name: string) {
    roomStore.leave();
    const me = identity(name);
    return adopt(await HostRoom.create(transport, gameId, me, () => makeCode(), realCtx));
  },
  async join(code: string, name: string, hint?: GameId) {
    roomStore.leave();
    const me = identity(name);
    return adopt(await GuestRoom.join(transport, code, me, hint));
  },
  leave() {
    if (!room) return;
    unsub?.();
    unsub = null;
    const r = room;
    room = null;
    try {
      sessionStorage.removeItem(LAST);
    } catch {
      /* ignore */
    }
    if (r.snapshot.status !== 'closed') r.leave();
    emit();
  },
};

export function useRoom(): RoomSnapshot | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    () => room?.snapshot ?? null,
  );
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    // Close the connection but remember the room, so a reload can rejoin the same seat.
    const r = room;
    room = null;
    if (r && r.snapshot.role === 'host') r.leave();
  });
}
