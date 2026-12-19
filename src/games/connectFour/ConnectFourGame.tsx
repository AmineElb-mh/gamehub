import { CSSProperties, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Session } from '../../session/session';
import { buzz, reducedMotion } from '../../lib/settings';
import { sfx } from '../../lib/sound';
import { C4State, COLS, dropRow } from './engine';
import './connectFour.css';

const COLOR = ['red', 'yellow'] as const;
/**
 * The drop animation (connectFour.css: 0.5s, cubic-bezier(.45, 0, .75, 1.3)) first
 * reaches the bottom 83% of the way through, at 415 ms. The tick is timed to that moment.
 */
const LAND_MS = 415;
const LABEL = ['Red', 'Yellow'];

export function ConnectFourGame({ session }: { session: Session }) {
  const s = session.view as C4State;
  const { seat, online } = session;
  const over = s.outcome !== null;
  const myTurn = !over && (seat === null || seat === s.turn);
  const winSet = new Set(s.winLine.map(([r, c]) => `${r}-${c}`));
  const prevMoves = useRef<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const previewRow = myTurn && hover !== null ? dropRow(s.board, hover) : -1;

  useEffect(() => {
    const prev = prevMoves.current;
    prevMoves.current = s.moves;
    // A fresh board: when the game opens (not when resuming one) and after "Play again".
    if (s.moves === 0 && s.outcome === null && (prev === null || prev > 0)) {
      sfx.letsgo();
      return;
    }
    if (prev === null || s.moves <= prev) return;
    const land = reducedMotion() ? 0 : LAND_MS;
    sfx.tick(land);
    const t = setTimeout(() => buzz(10), land);
    if (s.outcome !== null && s.outcome !== 'draw') setTimeout(() => sfx.win(), land + 350);
    return () => clearTimeout(t);
  }, [s.moves, s.outcome]);

  const name = (i: number) => (online && seat === i ? 'You' : s.players[i]?.name ?? LABEL[i]);
  let status: string;
  if (s.outcome === 'draw') status = 'It’s a draw';
  else if (over) status = online ? (s.outcome === seat ? 'You win!' : `${s.players[s.outcome as number].name} wins`) : `${s.players[s.outcome as number].name} wins!`;
  else if (online) status = myTurn ? 'Your turn' : `${s.players[s.turn].name}’s turn`;
  else status = `${s.players[s.turn].name}’s turn`;
  const statusColor = over && s.outcome === 'draw' ? '#fff' : (over ? s.outcome : s.turn) === 0 ? '#FF8077' : '#F5B83D';

  const drop = (col: number) => {
    if (!myTurn) return;
    if (dropRow(s.board, col) < 0) return;
    session.act({ type: 'drop', col }, s.turn);
  };

  return (
    <>
      <div className="players-row">
        {[0, 1].map((i) => {
          const active = !over && s.turn === i;
          const won = s.outcome === i;
          return (
            <div
              key={i}
              className="player-card"
              data-active={active || won}
              style={{
                background: active || won ? (i === 0 ? '#2A1719' : '#2A2215') : undefined,
                borderColor: active || won ? (i === 0 ? 'rgba(229,72,77,0.6)' : 'rgba(245,184,61,0.6)') : undefined,
              }}
            >
              <span className={`swatch disc-${COLOR[i]}`} />
              <span className="who">
                <b>{name(i)}</b>
                <span>
                  {s.scores[i]} {s.scores[i] === 1 ? 'win' : 'wins'}
                  {online && !session.memberOnline(i) ? ' · offline' : ''}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      <div className="board-wrap">
        <div className="status-line">
          <span className="status-text" style={{ color: statusColor }} aria-live="polite" data-testid="c4-status">
            {status}
          </span>
          <span className="small">Move {s.moves}</span>
        </div>

        <div className={`c4-board ${myTurn ? 'can-play' : ''} turn-${COLOR[s.turn]}`}>
          <div className="c4-grid" role="grid" aria-label="Connect Four board">
            {s.board.map((row, r) =>
              row.map((cell, c) => {
                const isLast = s.last?.row === r && s.last?.col === c;
                return (
                  <div className="c4-hole" key={`${r}-${c}`} role="gridcell" aria-label={cell === -1 ? 'empty' : LABEL[cell]}>
                    {cell === -1 && previewRow === r && hover === c && <div className={`c4-disc c4-preview disc-${COLOR[s.turn]}`} />}
                    {cell !== -1 && (
                      <div
                        key={isLast ? `last-${s.moves}` : 'disc'}
                        className={`c4-disc disc-${COLOR[cell]} ${isLast ? 'drop' : ''} ${winSet.has(`${r}-${c}`) ? 'win' : ''}`}
                        style={{ '--r': r } as CSSProperties}
                      />
                    )}
                  </div>
                );
              }),
            )}
          </div>
          <div className="c4-cols">
            {Array.from({ length: COLS }, (_, c) => (
              <button
                key={c}
                className="c4-col"
                onClick={() => drop(c)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(c)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(c)}
                onBlur={() => setHover(null)}
                disabled={!myTurn || dropRow(s.board, c) < 0}
                aria-label={`Drop a disc in column ${c + 1}`}
                data-testid={`c4-col-${c}`}
              >
              </button>
            ))}
          </div>
        </div>
        <p className="small" style={{ textAlign: 'center' }}>
          {over ? 'Four in a row. One winner.' : myTurn ? 'Tap a column to drop a disc' : `Waiting for ${s.players[s.turn].name}…`}
        </p>
      </div>

      {over && (
        <Button size="lg" className="w-full" onClick={() => session.act({ type: 'rematch' }, 0)} data-testid="rematch">
          Play again
        </Button>
      )}
    </>
  );
}
