import { describe, expect, it } from 'vitest';
import { checkers, CkState, legalMoves, Square, countPieces } from './engine';
import { realCtx } from '../types';

const players = [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bob' }];
const empty = (): Square[][] => Array.from({ length: 8 }, () => Array<Square>(8).fill(null));
const withBoard = (board: Square[][], turn: 0 | 1 = 0): CkState => ({ ...checkers.init(players, { local: true }, realCtx()), board, turn });
const mv = (s: CkState, from: [number, number], to: [number, number]) => checkers.apply(s, { type: 'move', from, to }, s.turn, realCtx());

describe('Checkers', () => {
  it('starts with 12 pieces each and 7 opening moves', () => {
    const s = checkers.init(players, { local: true }, realCtx());
    expect(countPieces(s.board, 0)).toBe(12);
    expect(countPieces(s.board, 1)).toBe(12);
    expect(legalMoves(s)).toHaveLength(7);
  });

  it('men only move forward, diagonally', () => {
    const b = empty();
    b[4][3] = { p: 0, king: false };
    b[0][1] = { p: 1, king: false };
    const moves = legalMoves(withBoard(b));
    expect(moves.map((m) => m.to)).toEqual([[3, 2], [3, 4]]);
    expect(() => mv(withBoard(b), [4, 3], [5, 4])).toThrow(/not allowed/);
  });

  it('forces a capture when one exists', () => {
    const b = empty();
    b[5][2] = { p: 0, king: false };
    b[4][3] = { p: 1, king: false };
    b[6][7] = { p: 0, king: false };
    b[0][1] = { p: 1, king: false };
    const s = withBoard(b);
    const moves = legalMoves(s);
    expect(moves).toHaveLength(1);
    expect(moves[0].capture).toEqual([4, 3]);
    expect(() => mv(s, [6, 7], [5, 6])).toThrow(/not allowed/);
    const after = mv(s, [5, 2], [3, 4]);
    expect(after.board[4][3]).toBeNull();
    expect(after.board[3][4]).toEqual({ p: 0, king: false });
  });

  it('keeps the turn during a multi-jump and limits moves to that piece', () => {
    const b = empty();
    b[6][1] = { p: 0, king: false };
    b[5][2] = { p: 1, king: false };
    b[3][4] = { p: 1, king: false };
    b[0][7] = { p: 1, king: false };
    b[7][6] = { p: 0, king: false };
    let s = withBoard(b);
    s = mv(s, [6, 1], [4, 3]);
    expect(s.turn).toBe(0);
    expect(s.mustContinue).toEqual([4, 3]);
    expect(legalMoves(s).every((m) => m.from[0] === 4 && m.from[1] === 3)).toBe(true);
    s = mv(s, [4, 3], [2, 5]);
    expect(s.turn).toBe(1);
    expect(s.mustContinue).toBeNull();
    expect(countPieces(s.board, 1)).toBe(1);
  });

  it('crowns a man on the far row and ends the turn there', () => {
    const b = empty();
    b[1][2] = { p: 0, king: false };
    b[2][7] = { p: 1, king: false };
    let s = withBoard(b);
    s = mv(s, [1, 2], [0, 1]);
    expect(s.board[0][1]).toEqual({ p: 0, king: true });
    expect(s.turn).toBe(1);
    const k = empty();
    k[3][3] = { p: 0, king: true };
    k[0][7] = { p: 1, king: false };
    expect(legalMoves(withBoard(k)).map((m) => m.to)).toHaveLength(4);
  });

  it('wins when the opponent has no pieces or no moves', () => {
    const b = empty();
    b[5][2] = { p: 0, king: false };
    b[4][3] = { p: 1, king: false };
    const s = mv(withBoard(b), [5, 2], [3, 4]);
    expect(s.outcome).toBe(0);
    expect(s.scores).toEqual([1, 0]);

    const blocked = empty();
    blocked[0][1] = { p: 1, king: false };
    blocked[1][0] = { p: 0, king: false };
    blocked[1][2] = { p: 0, king: false };
    blocked[2][3] = { p: 0, king: false };
    blocked[7][0] = { p: 0, king: false };
    const s2 = mv(withBoard(blocked), [7, 0], [6, 1]);
    expect(s2.outcome).toBe(0);
  });

  it('rejects moving out of turn', () => {
    const s = checkers.init(players, { local: true }, realCtx());
    expect(() => checkers.apply(s, { type: 'move', from: [2, 1], to: [3, 0] }, 1, realCtx())).toThrow(/turn/);
  });
});
