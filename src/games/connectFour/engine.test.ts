import { describe, expect, it } from 'vitest';
import { connectFour, C4State } from './engine';
import { realCtx } from '../types';

const players = [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bob' }];
const play = (cols: number[], s: C4State = connectFour.init(players, { local: true }, realCtx())) =>
  cols.reduce((st, col) => connectFour.apply(st, { type: 'drop', col }, st.turn, realCtx()), s);

describe('Connect Four', () => {
  it('stacks discs from the bottom and alternates turns', () => {
    const s = play([3, 3]);
    expect(s.board[5][3]).toBe(0);
    expect(s.board[4][3]).toBe(1);
    expect(s.turn).toBe(0);
    expect(s.last).toEqual({ row: 4, col: 3 });
  });

  it('detects a horizontal win and scores it', () => {
    const s = play([0, 0, 1, 1, 2, 2, 3]);
    expect(s.outcome).toBe(0);
    expect(s.winLine).toHaveLength(4);
    expect(s.scores).toEqual([1, 0]);
  });

  it('detects vertical and both diagonal wins', () => {
    expect(play([0, 1, 0, 1, 0, 1, 0]).outcome).toBe(0);
    // rising diagonal for seat 0: (5,0)(4,1)(3,2)(2,3)
    expect(play([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]).outcome).toBe(0);
    // falling diagonal for seat 0: (5,6)(4,5)(3,4)(2,3)
    expect(play([6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3]).outcome).toBe(0);
  });

  it('rejects moves out of turn, into a full column, or after the end', () => {
    const s = play([]);
    expect(() => connectFour.apply(s, { type: 'drop', col: 0 }, 1, realCtx())).toThrow(/turn/);
    const full = play([0, 0, 0, 0, 0, 0]);
    expect(() => connectFour.apply(full, { type: 'drop', col: 0 }, full.turn, realCtx())).toThrow(/full/);
    const won = play([0, 1, 0, 1, 0, 1, 0]);
    expect(() => connectFour.apply(won, { type: 'drop', col: 4 }, won.turn, realCtx())).toThrow(/over/);
    expect(() => connectFour.apply(s, { type: 'drop', col: 7 }, 0, realCtx())).toThrow(/column/);
  });

  it('calls a full board with no line a draw', () => {
    let s = connectFour.init(players, { local: true }, realCtx());
    const draw = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6];
    s = play(draw, s);
    expect(s.moves).toBe(42);
    expect(s.outcome).toBe('draw');
  });

  it('rematch keeps scores and swaps the starting player', () => {
    const won = play([0, 1, 0, 1, 0, 1, 0]);
    const again = connectFour.apply(won, { type: 'rematch' }, 1, realCtx());
    expect(again.scores).toEqual([1, 0]);
    expect(again.turn).toBe(1);
    expect(again.moves).toBe(0);
    expect(() => connectFour.apply(again, { type: 'rematch' }, 0, realCtx())).toThrow();
  });
});
