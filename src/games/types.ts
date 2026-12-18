export type GameId = 'connect-four' | 'checkers' | 'imposter';

export interface Player {
  /** Stable id: a client id online, a generated id locally. */
  id: string;
  name: string;
}

export interface Ctx {
  /** Milliseconds since epoch, supplied by whoever applies the action (the host online). */
  now: number;
  /** Returns a float in [0, 1). Injected so tests are deterministic. */
  random: () => number;
}

export interface GameOptions {
  /** True when everyone shares one device. */
  local: boolean;
  [key: string]: unknown;
}

/**
 * A game is a pure state machine. `apply` throws a GameError for an illegal action,
 * so the host can reject a cheating or out-of-date client without corrupting state.
 */
export interface GameDef<S, A, V = S> {
  id: GameId;
  minPlayers: number;
  maxPlayers: number;
  init(players: Player[], options: GameOptions, ctx: Ctx): S;
  apply(state: S, action: A, actor: number, ctx: Ctx): S;
  /** What one seat may see. `null` = a shared local device, which sees everything. */
  view(state: S, seat: number | null): V;
}

export class GameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameError';
  }
}

export const realCtx = (): Ctx => ({ now: Date.now(), random: Math.random });
