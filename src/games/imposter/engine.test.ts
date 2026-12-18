import { describe, expect, it } from 'vitest';
import { imposter, ImpState } from './engine';
import { Ctx } from '../types';

const ctx = (r = 0.5, now = 1000): Ctx => ({ now, random: () => r });
const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i }));

function online(n = 4): ImpState {
  return imposter.init(people(n), { local: false, minutes: 2, category: 'Food' }, ctx(0.3));
}

describe('Imposter', () => {
  it('deals one imposter and a word from the chosen category', () => {
    const s = online(4);
    expect(s.imposter).toBe(1);
    expect(s.category).toBe('Food');
    expect(s.phase).toBe('reveal');
  });

  it('hides the word from the imposter and the imposter from everyone else', () => {
    const s = online(4);
    const impView = imposter.view(s, s.imposter);
    expect(impView.word).toBeNull();
    expect(impView.imposter).toBe(s.imposter);
    const crew = imposter.view(s, 0);
    expect(crew.word).toBe(s.word);
    expect(crew.imposter).toBeNull();
  });

  it('moves to discussion once everyone has seen their role, with a timer', () => {
    let s = online(3);
    for (let i = 0; i < 3; i++) s = imposter.apply(s, { type: 'seen' }, i, ctx(0.3, 5000));
    expect(s.phase).toBe('discuss');
    expect(s.discussEndsAt).toBe(5000 + 120_000);
  });

  it('counts online votes, keeps them secret, then catches the imposter', () => {
    let s = online(4);
    for (let i = 0; i < 4; i++) s = imposter.apply(s, { type: 'seen' }, i, ctx());
    s = imposter.apply(s, { type: 'startVote' }, 0, ctx());
    expect(() => imposter.apply(s, { type: 'vote', target: 0 }, 0, ctx())).toThrow(/yourself/);
    s = imposter.apply(s, { type: 'vote', target: 1 }, 0, ctx());
    expect(imposter.view(s, 2).votes).toBeNull();
    expect(imposter.view(s, 2).voted).toEqual([true, false, false, false]);
    s = imposter.apply(s, { type: 'vote', target: 1 }, 2, ctx());
    s = imposter.apply(s, { type: 'vote', target: 0 }, 1, ctx());
    s = imposter.apply(s, { type: 'vote', target: 1 }, 3, ctx());
    expect(s.phase).toBe('result');
    expect(s.accused).toBe(1);
    expect(s.caught).toBe(true);
    expect(s.scores).toEqual([1, 0, 1, 1]);
    expect(imposter.view(s, 2).votes).toEqual([1, 0, 1, 1]);
  });

  it('lets the imposter escape on a tie', () => {
    let s = online(4);
    for (let i = 0; i < 4; i++) s = imposter.apply(s, { type: 'seen' }, i, ctx());
    s = imposter.apply(s, { type: 'startVote' }, 0, ctx());
    s = imposter.apply(s, { type: 'vote', target: 2 }, 0, ctx());
    s = imposter.apply(s, { type: 'vote', target: 3 }, 1, ctx());
    s = imposter.apply(s, { type: 'vote', target: 3 }, 2, ctx());
    s = imposter.apply(s, { type: 'vote', target: 2 }, 3, ctx());
    expect(s.accused).toBeNull();
    expect(s.caught).toBe(false);
    expect(s.scores[s.imposter]).toBe(2);
  });

  it('passes one phone around in local play and lets the group accuse', () => {
    let s = imposter.init(people(3), { local: true, minutes: 1, category: 'Mixed' }, ctx(0.1));
    expect(s.revealTurn).toBe(0);
    s = imposter.apply(s, { type: 'seen' }, 0, ctx());
    expect(s.revealTurn).toBe(1);
    s = imposter.apply(s, { type: 'seen' }, 0, ctx());
    s = imposter.apply(s, { type: 'seen' }, 0, ctx());
    expect(s.phase).toBe('discuss');
    s = imposter.apply(s, { type: 'startVote' }, 0, ctx());
    expect(() => imposter.apply(s, { type: 'vote', target: 1 }, 0, ctx())).toThrow();
    s = imposter.apply(s, { type: 'accuse', target: (s.imposter + 1) % 3 }, 0, ctx());
    expect(s.caught).toBe(false);
  });

  it('starts a new round with a fresh word and keeps the scores', () => {
    let s = online(3);
    for (let i = 0; i < 3; i++) s = imposter.apply(s, { type: 'seen' }, i, ctx());
    s = imposter.apply(s, { type: 'startVote' }, 0, ctx());
    const voters = [0, 1, 2].filter((i) => i !== s.imposter);
    for (const v of voters) s = imposter.apply(s, { type: 'vote', target: s.imposter }, v, ctx());
    s = imposter.apply(s, { type: 'vote', target: voters[0] }, s.imposter, ctx());
    const first = s.word;
    const scores = s.scores;
    s = imposter.apply(s, { type: 'next' }, 0, ctx(0.9));
    expect(s.round).toBe(2);
    expect(s.phase).toBe('reveal');
    expect(s.word).not.toBe(first);
    expect(s.scores).toEqual(scores);
  });

  it('refuses fewer than 3 or more than 8 players', () => {
    expect(() => imposter.init(people(2), { local: true }, ctx())).toThrow();
    expect(() => imposter.init(people(9), { local: true }, ctx())).toThrow();
  });
});
