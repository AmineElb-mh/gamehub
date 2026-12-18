import { connectFour } from './connectFour/engine';
import { checkers } from './checkers/engine';
import { imposter } from './imposter/engine';
import { GameDef, GameId } from './types';

export interface GameMeta {
  id: GameId;
  def: GameDef<any, any, any>;
  title: string;
  eyebrow: string;
  tagline: string;
  playersLabel: string;
  minPlayers: number;
  maxPlayers: number;
  /** Text-safe accent for small labels on dark ground. */
  accent: string;
  /** Soft background tint for the game's screens. */
  tint: string;
}

export const GAMES: GameMeta[] = [
  {
    id: 'connect-four',
    def: connectFour,
    title: 'Connect Four',
    eyebrow: 'Classic strategy',
    tagline: 'Four in a row. One winner.',
    playersLabel: '2 players',
    minPlayers: 2,
    maxPlayers: 2,
    accent: '#F5B83D',
    tint: '#2A1214',
  },
  {
    id: 'checkers',
    def: checkers,
    title: 'Checkers',
    eyebrow: 'Timeless tactics',
    tagline: 'Think ahead. Outsmart your opponent.',
    playersLabel: '2 players',
    minPlayers: 2,
    maxPlayers: 2,
    accent: '#A9B6E8',
    tint: '#1C2140',
  },
  {
    id: 'imposter',
    def: imposter,
    title: 'Imposter',
    eyebrow: 'Party · Social deduction',
    tagline: 'Everyone knows the word. Except one.',
    playersLabel: '3–8 players',
    minPlayers: 3,
    maxPlayers: 8,
    accent: '#8FB4FF',
    tint: '#24143D',
  },
];

export const gameById = (id: string | undefined): GameMeta | undefined => GAMES.find((g) => g.id === id);
