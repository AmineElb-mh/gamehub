import { GameDef, GameError, Player } from '../types';

export const ROWS = 6;
export const COLS = 7;

export type Cell = -1 | 0 | 1;
export type Outcome = null | 0 | 1 | 'draw';

export interface C4State {
  players: Player[];
  /** board[row][col], row 0 is the top. */
  board: Cell[][];
  turn: 0 | 1;
  starter: 0 | 1;
  outcome: Outcome;
  winLine: [number, number][];
  last: { row: number; col: number } | null;
  moves: number;
  scores: [number, number];
}

export type C4Action = { type: 'drop'; col: number } | { type: 'rematch' };

const emptyBoard = (): Cell[][] => Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(-1));

export function dropRow(board: Cell[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) if (board[r][col] === -1) return r;
  return -1;
}

export function findLine(board: Cell[][], row: number, col: number): [number, number][] | null {
  const p = board[row][col];
  if (p === -1) return null;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (const [dr, dc] of dirs) {
    const line: [number, number][] = [[row, col]];
    for (const s of [1, -1]) {
      let r = row + dr * s;
      let c = col + dc * s;
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r][c] === p) {
        line.push([r, c]);
        r += dr * s;
        c += dc * s;
      }
    }
    if (line.length >= 4) return line;
  }
  return null;
}

function fresh(players: Player[], starter: 0 | 1, scores: [number, number]): C4State {
  return { players, board: emptyBoard(), turn: starter, starter, outcome: null, winLine: [], last: null, moves: 0, scores };
}

export const connectFour: GameDef<C4State, C4Action> = {
  id: 'connect-four',
  minPlayers: 2,
  maxPlayers: 2,
  init(players) {
    if (players.length !== 2) throw new GameError('Connect Four needs exactly 2 players');
    return fresh(players, 0, [0, 0]);
  },
  apply(s, a, actor) {
    if (a.type === 'rematch') {
      if (s.outcome === null) throw new GameError('The game is still going');
      return fresh(s.players, (1 - s.starter) as 0 | 1, s.scores);
    }
    if (a.type !== 'drop') throw new GameError('Unknown action');
    if (s.outcome !== null) throw new GameError('The game is over');
    if (actor !== s.turn) throw new GameError('Not your turn');
    if (!Number.isInteger(a.col) || a.col < 0 || a.col >= COLS) throw new GameError('No such column');
    const row = dropRow(s.board, a.col);
    if (row < 0) throw new GameError('That column is full');
    const board = s.board.map((r) => r.slice());
    board[row][a.col] = s.turn;
    const line = findLine(board, row, a.col);
    const moves = s.moves + 1;
    let outcome: Outcome = null;
    const scores: [number, number] = [s.scores[0], s.scores[1]];
    if (line) {
      outcome = s.turn;
      scores[s.turn] += 1;
    } else if (moves === ROWS * COLS) {
      outcome = 'draw';
    }
    return {
      ...s,
      board,
      moves,
      outcome,
      scores,
      winLine: line ?? [],
      last: { row, col: a.col },
      turn: outcome === null ? ((1 - s.turn) as 0 | 1) : s.turn,
    };
  },
  view: (s) => s,
};
