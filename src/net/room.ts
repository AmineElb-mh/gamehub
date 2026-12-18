import { gameById } from '../games/registry';
import { Ctx, GameError, GameId, GameOptions, Player } from '../games/types';
import { Conn, HostTransport, Transport } from './transport';

export interface Member {
  id: string;
  name: string;
  online: boolean;
  host: boolean;
}

export interface RoomInfo {
  code: string;
  gameId: GameId;
  members: Member[];
  started: boolean;
}

/** Everything a screen needs to draw an online room. */
export interface RoomSnapshot {
  status: 'connecting' | 'lobby' | 'playing' | 'closed' | 'kicked' | 'error';
  role: 'host' | 'guest';
  code: string;
  gameId: GameId;
  myId: string;
  members: Member[];
  /** My index in the game's players, once a game has started. */
  seat: number | null;
  view: unknown;
  /** Host clock minus mine, so timers agree across devices. */
  clockOffset: number;
  error: string | null;
  /** Last rejected action (for example "Not your turn"), with a counter so the same text can show twice. */
  notice: { text: string; n: number } | null;
}

type ToHost = { t: 'hello'; id: string; name: string } | { t: 'action'; action: unknown } | { t: 'leave' };
type ToGuest =
  | { t: 'room'; room: RoomInfo }
  | { t: 'view'; seat: number | null; view: unknown; now: number }
  | { t: 'error'; message: string }
  | { t: 'refused'; reason: string }
  | { t: 'kicked' }
  | { t: 'closed' };

export const MAX_NAME = 20;
export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME) || 'Player';

type Listener = (s: RoomSnapshot) => void;

abstract class RoomBase {
  protected snap: RoomSnapshot;
  private listeners = new Set<Listener>();
  constructor(init: RoomSnapshot) {
    this.snap = init;
  }
  get snapshot() {
    return this.snap;
  }
  subscribe(cb: Listener) {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }
  protected set(patch: Partial<RoomSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((cb) => cb(this.snap));
  }
  protected notify(text: string) {
    this.set({ notice: { text, n: (this.snap.notice?.n ?? 0) + 1 } });
  }
  abstract act(action: unknown): void;
  abstract leave(): void;
}

/** The host owns the true game state, checks every action and sends each player only what they may see. */
export class HostRoom extends RoomBase {
  private conns = new Map<string, Conn>();
  private order: Member[] = [];
  private state: unknown = null;
  private players: Player[] = [];

  private constructor(
    private transport: HostTransport,
    code: string,
    gameId: GameId,
    me: { id: string; name: string },
    private ctx: () => Ctx,
  ) {
    const host: Member = { id: me.id, name: cleanName(me.name), online: true, host: true };
    super({ status: 'lobby', role: 'host', code, gameId, myId: me.id, members: [host], seat: null, view: null, clockOffset: 0, error: null, notice: null });
    this.order = [host];
    transport.onConnection((c) => this.accept(c));
  }

  static async create(t: Transport, gameId: GameId, me: { id: string; name: string }, makeCode: () => string, ctx: () => Ctx) {
    let lastErr: unknown;
    for (let i = 0; i < 5; i++) {
      const code = makeCode();
      try {
        const ht = await t.host(code);
        return new HostRoom(ht, code, gameId, me, ctx);
      } catch (e) {
        lastErr = e;
        if ((e as Error).name !== 'CodeTakenError') throw e;
      }
    }
    throw lastErr;
  }

  private get game() {
    return gameById(this.snap.gameId)!;
  }

  private info(): RoomInfo {
    return { code: this.snap.code, gameId: this.snap.gameId, members: this.order, started: this.state !== null };
  }

  private accept(conn: Conn) {
    let memberId: string | null = null;
    conn.onMessage((raw) => {
      const msg = raw as ToHost;
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'hello') {
        if (typeof msg.id !== 'string' || !msg.id) return;
        const existing = this.order.find((m) => m.id === msg.id);
        if (existing?.host) return conn.send({ t: 'refused', reason: 'That is the host.' } satisfies ToGuest);
        if (!existing) {
          if (this.state !== null) return this.refuse(conn, 'This game has already started.');
          if (this.order.length >= this.game.maxPlayers) return this.refuse(conn, 'This room is full.');
        }
        memberId = msg.id;
        this.conns.get(msg.id)?.close();
        this.conns.set(msg.id, conn);
        if (existing) {
          existing.online = true;
          existing.name = cleanName(msg.name);
          this.order = this.order.slice();
        } else {
          this.order = [...this.order, { id: msg.id, name: cleanName(msg.name), online: true, host: false }];
        }
        this.publish();
      } else if (msg.t === 'action' && memberId) {
        this.handle(memberId, msg.action, conn);
      } else if (msg.t === 'leave' && memberId) {
        this.drop(memberId, this.state === null);
      }
    });
    conn.onClose(() => {
      if (memberId && this.conns.get(memberId) === conn) this.drop(memberId, false);
    });
  }

  private refuse(conn: Conn, reason: string) {
    conn.send({ t: 'refused', reason } satisfies ToGuest);
    setTimeout(() => conn.close(), 200);
  }

  /** Someone went away: in the lobby they leave for good if they asked to; otherwise their seat waits for them. */
  private drop(id: string, remove: boolean) {
    this.conns.delete(id);
    if (remove) this.order = this.order.filter((m) => m.id !== id);
    else this.order = this.order.map((m) => (m.id === id ? { ...m, online: false } : m));
    this.publish();
  }

  private seatOf(id: string) {
    const i = this.players.findIndex((p) => p.id === id);
    return i < 0 ? null : i;
  }

  private handle(id: string, action: unknown, conn: Conn | null) {
    if (this.state === null) return;
    const seat = this.seatOf(id);
    if (seat === null) return;
    try {
      this.state = this.game.def.apply(this.state, action, seat, this.ctx());
      this.publish();
    } catch (e) {
      const message = e instanceof GameError ? e.message : 'Something went wrong';
      if (conn) conn.send({ t: 'error', message } satisfies ToGuest);
      else this.notify(message);
    }
  }

  private publish() {
    const room = this.info();
    const now = this.ctx().now;
    for (const [id, conn] of this.conns) {
      conn.send({ t: 'room', room } satisfies ToGuest);
      if (this.state !== null) {
        const seat = this.seatOf(id);
        conn.send({ t: 'view', seat, view: this.game.def.view(this.state, seat), now } satisfies ToGuest);
      }
    }
    const mySeat = this.state === null ? null : this.seatOf(this.snap.myId);
    this.set({
      members: this.order,
      status: this.state === null ? 'lobby' : 'playing',
      seat: mySeat,
      view: this.state === null ? null : this.game.def.view(this.state, mySeat),
    });
  }

  canStart(): string | null {
    const n = this.order.length;
    const g = this.game;
    if (n < g.minPlayers) return g.minPlayers === g.maxPlayers ? `Waiting for ${g.minPlayers - n} more player${g.minPlayers - n > 1 ? 's' : ''}` : `At least ${g.minPlayers} players needed`;
    if (this.order.some((m) => !m.online)) return 'Someone is offline';
    return null;
  }

  start(options: Omit<GameOptions, 'local'> = {}) {
    const why = this.canStart();
    if (why) throw new GameError(why);
    this.players = this.order.map((m) => ({ id: m.id, name: m.name }));
    this.state = this.game.def.init(this.players, { ...options, local: false }, this.ctx());
    this.publish();
  }

  /** Back to the lobby so people can join or leave, keeping everyone who is here. */
  endGame() {
    this.state = null;
    this.players = [];
    this.order = this.order.filter((m) => m.online);
    this.publish();
  }

  kick(id: string) {
    const m = this.order.find((x) => x.id === id);
    if (!m || m.host) return;
    const conn = this.conns.get(id);
    conn?.send({ t: 'kicked' } satisfies ToGuest);
    this.conns.delete(id);
    this.order = this.order.filter((x) => x.id !== id);
    if (this.state !== null && this.seatOf(id) !== null) {
      // A player left mid-game: the game cannot go on without their seat.
      this.state = null;
      this.players = [];
    }
    setTimeout(() => conn?.close(), 200);
    this.publish();
  }

  act(action: unknown) {
    this.handle(this.snap.myId, action, null);
  }

  leave() {
    for (const conn of this.conns.values()) {
      conn.send({ t: 'closed' } satisfies ToGuest);
      setTimeout(() => conn.close(), 200);
    }
    this.conns.clear();
    this.transport.close();
    this.set({ status: 'closed' });
  }
}

export class GuestRoom extends RoomBase {
  private left = false;
  private constructor(
    private conn: Conn,
    code: string,
    gameId: GameId,
    me: { id: string; name: string },
  ) {
    super({ status: 'connecting', role: 'guest', code, gameId, myId: me.id, members: [], seat: null, view: null, clockOffset: 0, error: null, notice: null });
    conn.onMessage((raw) => this.receive(raw as ToGuest));
    conn.onClose(() => {
      if (this.left) return;
      if (this.snap.status === 'connecting' || this.snap.status === 'lobby' || this.snap.status === 'playing') {
        this.set({ status: 'error', error: 'Lost connection to the host.' });
      }
    });
    conn.send({ t: 'hello', id: me.id, name: cleanName(me.name) } satisfies ToHost);
  }

  static async join(t: Transport, code: string, me: { id: string; name: string }, gameHint: GameId = 'connect-four') {
    const conn = await t.join(code);
    return new GuestRoom(conn, code, gameHint, me);
  }

  private receive(msg: ToGuest) {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.t) {
      case 'room':
        // 'playing' is only set once the first view arrives, so screens never see a started game without a board.
        this.set({
          gameId: msg.room.gameId,
          members: msg.room.members,
          ...(msg.room.started ? (this.snap.view !== null ? { status: 'playing' as const } : {}) : { status: 'lobby' as const, view: null, seat: null }),
        });
        break;
      case 'view':
        this.set({ view: msg.view, seat: msg.seat, status: 'playing', clockOffset: msg.now - Date.now() });
        break;
      case 'error':
        this.notify(msg.message);
        break;
      case 'refused':
        this.left = true;
        this.set({ status: 'error', error: msg.reason });
        break;
      case 'kicked':
        this.left = true;
        this.set({ status: 'kicked' });
        break;
      case 'closed':
        this.left = true;
        this.set({ status: 'closed' });
        break;
    }
  }

  act(action: unknown) {
    this.conn.send({ t: 'action', action } satisfies ToHost);
  }

  leave() {
    this.left = true;
    this.conn.send({ t: 'leave' } satisfies ToHost);
    setTimeout(() => this.conn.close(), 150);
    this.set({ status: 'closed' });
  }
}

export type Room = HostRoom | GuestRoom;

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function makeCode(random: () => number = Math.random) {
  let s = '';
  for (let i = 0; i < 6; i++) s += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return s;
}
export const normalizeCode = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const formatCode = (code: string) => (code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code);
