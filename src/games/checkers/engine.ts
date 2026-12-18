import { GameDef, GameError, Player } from '../types';

/**
 * American checkers (English draughts) on 8×8.
 * Seat 0 starts at the bottom (rows 5–7) and moves up; seat 1 starts at the top and moves down.
 * Captures are mandatory, a capturing piece must keep jumping while it can,
 * and a man that reaches the far row is crowned and ends its turn there.
 */
export interface Piece {
  p: 0 | 1;
  king: boolean;
}
export type Square = Piece | null;
export type Pos = [number, number];

export interface Move {
  from: Pos;
  to: Pos;
  capture: Pos | null;
}

export type CkOutcome = null | 0 | 1 | 'draw';

export interface CkState {
  players: Player[];
  board: Square[][];
  turn: 0 | 1;
  starter: 0 | 1;
  /** Set while a piece is midway through a multi-jump. */
  mustContinue: Pos | null;
  outcome: CkOutcome;
  last: { from: Pos; to: Pos; capture: Pos | null } | null;
  /** Plies since the last capture or man move; 80 means a draw (40 moves each). */
  quiet: number;
  scores: [number, number];
}

export type CkAction = { type: 'move'; from: Pos; to: Pos } | { type: 'rematch' };

export const DRAW_PLIES = 80;

export function initialBoard(): Square[][] {
  const b: Square[][] = Array.from({ length: 8 }, () => Array<Square>(8).fill(null));
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 !== 1) continue;
      if (r < 3) b[r][c] = { p: 1, king: false };
      if (r > 4) b[r][c] = { p: 0, king: false };
    }
  return b;
}

const inside = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

function dirsFor(piece: Piece): number[] {
  if (piece.king) return [-1, 1];
  return piece.p === 0 ? [-1] : [1];
}

export function jumpsFrom(board: Square[][], r: number, c: number): Move[] {
  const piece = board[r][c];
  if (!piece) return [];
  const out: Move[] = [];
  for (const dr of dirsFor(piece))
    for (const dc of [-1, 1]) {
      const mr = r + dr,
        mc = c + dc,
        tr = r + 2 * dr,
        tc = c + 2 * dc;
      if (!inside(tr, tc)) continue;
      const mid = board[mr][mc];
      if (mid && mid.p !== piece.p && board[tr][tc] === null) out.push({ from: [r, c], to: [tr, tc], capture: [mr, mc] });
    }
  return out;
}

export function stepsFrom(board: Square[][], r: number, c: number): Move[] {
  const piece = board[r][c];
  if (!piece) return [];
  const out: Move[] = [];
  for (const dr of dirsFor(piece))
    for (const dc of [-1, 1]) {
      const tr = r + dr,
        tc = c + dc;
      if (inside(tr, tc) && board[tr][tc] === null) out.push({ from: [r, c], to: [tr, tc], capture: null });
    }
  return out;
}

/** Every legal move for the side to move, honouring forced captures and multi-jumps. */
export function legalMoves(s: Pick<CkState, 'board' | 'turn' | 'mustContinue'>): Move[] {
  if (s.mustContinue) return jumpsFrom(s.board, s.mustContinue[0], s.mustContinue[1]);
  return movesForSide(s.board, s.turn);
}

function movesForSide(board: Square[][], side: 0 | 1): Move[] {
  const jumps: Move[] = [];
  const steps: Move[] = [];
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.p !== side) continue;
      jumps.push(...jumpsFrom(board, r, c));
      steps.push(...stepsFrom(board, r, c));
    }
  return jumps.length ? jumps : steps;
}

export function countPieces(board: Square[][], side: 0 | 1): number {
  let n = 0;
  for (const row of board) for (const sq of row) if (sq?.p === side) n++;
  return n;
}

const same = (a: Pos, b: Pos) => a[0] === b[0] && a[1] === b[1];

function fresh(players: Player[], starter: 0 | 1, scores: [number, number]): CkState {
  return { players, board: initialBoard(), turn: starter, starter, mustContinue: null, outcome: null, last: null, quiet: 0, scores };
}

export const checkers: GameDef<CkState, CkAction> = {
  id: 'checkers',
  minPlayers: 2,
  maxPlayers: 2,
  init(players) {
    if (players.length !== 2) throw new GameError('Checkers needs exactly 2 players');
    return fresh(players, 0, [0, 0]);
  },
  apply(s, a, actor) {
    if (a.type === 'rematch') {
      if (s.outcome === null) throw new GameError('The game is still going');
      return fresh(s.players, (1 - s.starter) as 0 | 1, s.scores);
    }
    if (a.type !== 'move') throw new GameError('Unknown action');
    if (s.outcome !== null) throw new GameError('The game is over');
    if (actor !== s.turn) throw new GameError('Not your turn');
    const move = legalMoves(s).find((m) => same(m.from, a.from) && same(m.to, a.to));
    if (!move) throw new GameError('That move is not allowed');

    const board = s.board.map((row) => row.slice());
    const piece = board[move.from[0]][move.from[1]]!;
    board[move.from[0]][move.from[1]] = null;
    if (move.capture) board[move.capture[0]][move.capture[1]] = null;
    const lastRow = piece.p === 0 ? 0 : 7;
    const crowned = !piece.king && move.to[0] === lastRow;
    board[move.to[0]][move.to[1]] = { p: piece.p, king: piece.king || crowned };

    const quiet = move.capture || !piece.king ? 0 : s.quiet + 1;
    const last = { from: move.from, to: move.to, capture: move.capture };

    if (move.capture && !crowned && jumpsFrom(board, move.to[0], move.to[1]).length) {
      return { ...s, board, mustContinue: move.to, last, quiet };
    }

    const next = (1 - s.turn) as 0 | 1;
    let outcome: CkOutcome = null;
    const scores: [number, number] = [s.scores[0], s.scores[1]];
    if (movesForSide(board, next).length === 0) {
      outcome = s.turn;
      scores[s.turn] += 1;
    } else if (quiet >= DRAW_PLIES) {
      outcome = 'draw';
    }
    return { ...s, board, turn: outcome === null ? next : s.turn, mustContinue: null, outcome, last, quiet, scores };
  },
  view: (s) => s,
};
