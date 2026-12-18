import { Ctx, GameDef, GameError, GameOptions, Player } from '../types';
import { ANY_CATEGORY, CATEGORIES, CATEGORY_NAMES } from './words';

export type Phase = 'reveal' | 'discuss' | 'vote' | 'result';

export interface ImposterOptions extends GameOptions {
  /** Discussion length in minutes. */
  minutes: number;
  /** A key of CATEGORIES, or ANY_CATEGORY. */
  category: string;
}

export interface ImpState {
  players: Player[];
  options: ImposterOptions;
  phase: Phase;
  round: number;
  imposter: number;
  word: string;
  category: string;
  usedWords: string[];
  /** Who has looked at their role. */
  seen: boolean[];
  /** Local play: the seat whose turn it is to take the phone. */
  revealTurn: number;
  discussEndsAt: number | null;
  votes: (number | null)[];
  accused: number | null;
  caught: boolean | null;
  tally: number[];
  scores: number[];
}

export type ImpAction =
  | { type: 'seen' }
  | { type: 'startVote' }
  | { type: 'vote'; target: number }
  | { type: 'accuse'; target: number | null }
  | { type: 'next' };

/** What one seat is allowed to know. */
export interface ImpView {
  seat: number | null;
  players: Player[];
  options: ImposterOptions;
  phase: Phase;
  round: number;
  category: string;
  /** null when this seat is the imposter (until the result). */
  word: string | null;
  /** The imposter's seat, when this seat may know it. */
  imposter: number | null;
  seen: boolean[];
  revealTurn: number;
  discussEndsAt: number | null;
  voted: boolean[];
  myVote: number | null;
  /** Every vote, only once the result is in. */
  votes: (number | null)[] | null;
  accused: number | null;
  caught: boolean | null;
  tally: number[] | null;
  scores: number[];
}

const pick = <T,>(list: T[], random: () => number): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))];

function deal(players: Player[], options: ImposterOptions, ctx: Ctx, used: string[]) {
  const category = options.category === ANY_CATEGORY || !CATEGORIES[options.category] ? pick(CATEGORY_NAMES, ctx.random) : options.category;
  const all = CATEGORIES[category];
  const fresh = all.filter((w) => !used.includes(w));
  const word = pick(fresh.length ? fresh : all, ctx.random);
  const imposter = Math.floor(ctx.random() * players.length) % players.length;
  return { category, word, imposter, usedWords: fresh.length ? [...used, word] : [word] };
}

function startRound(prev: Pick<ImpState, 'players' | 'options' | 'usedWords' | 'scores'>, round: number, ctx: Ctx): ImpState {
  const n = prev.players.length;
  const d = deal(prev.players, prev.options, ctx, prev.usedWords);
  return {
    players: prev.players,
    options: prev.options,
    phase: 'reveal',
    round,
    imposter: d.imposter,
    word: d.word,
    category: d.category,
    usedWords: d.usedWords,
    seen: Array(n).fill(false),
    revealTurn: (round - 1) % n,
    discussEndsAt: null,
    votes: Array(n).fill(null),
    accused: null,
    caught: null,
    tally: Array(n).fill(0),
    scores: prev.scores,
  };
}

function resolve(s: ImpState, votes: (number | null)[]): ImpState {
  const tally = Array(s.players.length).fill(0);
  for (const v of votes) if (v !== null) tally[v]++;
  const max = Math.max(...tally);
  const leaders = tally.flatMap((t, i) => (t === max && max > 0 ? [i] : []));
  const accused = leaders.length === 1 ? leaders[0] : null;
  return finish(s, accused, votes, tally);
}

function finish(s: ImpState, accused: number | null, votes: (number | null)[], tally: number[]): ImpState {
  const caught = accused === s.imposter;
  const scores = s.scores.slice();
  if (caught) scores.forEach((_, i) => i !== s.imposter && scores[i]++);
  else scores[s.imposter] += 2;
  return { ...s, phase: 'result', votes, tally, accused, caught, scores };
}

export const imposter: GameDef<ImpState, ImpAction, ImpView> = {
  id: 'imposter',
  minPlayers: 3,
  maxPlayers: 8,
  init(players, options, ctx) {
    if (players.length < 3 || players.length > 8) throw new GameError('Imposter needs 3 to 8 players');
    const opts: ImposterOptions = {
      local: options.local,
      minutes: typeof options.minutes === 'number' && options.minutes > 0 ? options.minutes : 2,
      category: typeof options.category === 'string' ? options.category : ANY_CATEGORY,
    };
    return startRound({ players, options: opts, usedWords: [], scores: Array(players.length).fill(0) }, 1, ctx);
  },
  apply(s, a, actor, ctx) {
    const n = s.players.length;
    switch (a.type) {
      case 'seen': {
        if (s.phase !== 'reveal') throw new GameError('Roles have already been revealed');
        const who = s.options.local ? s.revealTurn : actor;
        if (who < 0 || who >= n) throw new GameError('Unknown player');
        const seen = s.seen.slice();
        seen[who] = true;
        const allSeen = seen.every(Boolean);
        const revealTurn = s.options.local ? (s.revealTurn + 1) % n : s.revealTurn;
        return {
          ...s,
          seen,
          revealTurn,
          phase: allSeen ? 'discuss' : 'reveal',
          discussEndsAt: allSeen ? ctx.now + s.options.minutes * 60_000 : null,
        };
      }
      case 'startVote':
        if (s.phase !== 'discuss') throw new GameError('Voting is not open yet');
        return { ...s, phase: 'vote' };
      case 'vote': {
        if (s.options.local) throw new GameError('Use a group decision on a shared phone');
        if (s.phase !== 'vote') throw new GameError('Voting is not open');
        if (!Number.isInteger(a.target) || a.target < 0 || a.target >= n) throw new GameError('Unknown player');
        if (a.target === actor) throw new GameError('You cannot vote for yourself');
        const votes = s.votes.slice();
        votes[actor] = a.target;
        if (votes.every((v) => v !== null)) return resolve(s, votes);
        return { ...s, votes };
      }
      case 'accuse': {
        if (!s.options.local) throw new GameError('Online games vote one by one');
        if (s.phase !== 'vote') throw new GameError('Voting is not open');
        if (a.target !== null && (!Number.isInteger(a.target) || a.target < 0 || a.target >= n)) throw new GameError('Unknown player');
        const tally = Array(n).fill(0);
        if (a.target !== null) tally[a.target] = 1;
        return finish(s, a.target, s.votes, tally);
      }
      case 'next':
        if (s.phase !== 'result') throw new GameError('The round is not over');
        return startRound(s, s.round + 1, ctx);
      default:
        throw new GameError('Unknown action');
    }
  },
  view(s, seat) {
    const done = s.phase === 'result';
    const isImp = seat !== null && seat === s.imposter;
    return {
      seat,
      players: s.players,
      options: s.options,
      phase: s.phase,
      round: s.round,
      category: s.category,
      word: isImp && !done ? null : s.word,
      imposter: seat === null || done || isImp ? s.imposter : null,
      seen: s.seen,
      revealTurn: s.revealTurn,
      discussEndsAt: s.discussEndsAt,
      voted: s.votes.map((v) => v !== null),
      myVote: seat === null ? null : s.votes[seat],
      votes: done || seat === null ? s.votes : null,
      accused: s.accused,
      caught: s.caught,
      tally: done ? s.tally : null,
      scores: s.scores,
    };
  },
};
