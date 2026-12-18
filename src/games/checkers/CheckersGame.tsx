import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Session } from '../../session/session';
import { buzz } from '../../lib/settings';
import { sfx } from '../../lib/sound';
import { Icon } from '../../components/Icon';
import { CkState, countPieces, legalMoves, Pos } from './engine';
import './checkers.css';

const PIECE = ['violet', 'ivory'] as const;
const eq = (a: Pos | null | undefined, b: Pos | null | undefined) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

export function CheckersGame({ session }: { session: Session }) {
  const s = session.view as CkState;
  const { seat, online } = session;
  const flip = online && seat === 1;
  const over = s.outcome !== null;
  const myTurn = !over && (seat === null || seat === s.turn);
  const moves = useMemo(() => (myTurn ? legalMoves(s) : []), [s, myTurn]);
  const forced = moves.some((m) => m.capture);
  const [sel, setSel] = useState<Pos | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2200);
    return () => clearTimeout(t);
  }, [flash]);
  const selected: Pos | null = s.mustContinue ?? sel;
  const targets = moves.filter((m) => eq(m.from, selected));
  const movable = new Set(moves.map((m) => `${m.from[0]}-${m.from[1]}`));

  const lastKey = s.last ? `${s.last.to[0]}-${s.last.to[1]}-${s.last.from[0]}-${s.last.from[1]}` : '';
  const prevKey = useRef(lastKey);
  useEffect(() => {
    if (lastKey && lastKey !== prevKey.current) {
      if (s.last?.capture) sfx.capture();
      else sfx.move();
      buzz(8);
      if (s.outcome !== null && s.outcome !== 'draw') setTimeout(() => sfx.win(), 300);
    }
    prevKey.current = lastKey;
    setSel(null);
  }, [lastKey, s.outcome, s.last]);

  const tap = (r: number, c: number) => {
    if (!myTurn) return;
    const target = targets.find((m) => eq(m.to, [r, c]));
    if (target && selected) {
      session.act({ type: 'move', from: selected, to: [r, c] }, s.turn);
      return;
    }
    if (s.mustContinue) return;
    if (s.board[r][c]?.p === s.turn && movable.has(`${r}-${c}`)) {
      setSel(eq(sel, [r, c]) ? null : [r, c]);
      sfx.tap();
    } else if (s.board[r][c]?.p === s.turn) {
      setSel(null);
      setFlash(forced ? 'You must capture: pick a glowing piece' : 'That piece has no moves');
    } else {
      setSel(null);
    }
  };

  const bottom = flip ? 1 : 0;
  const top = 1 - bottom;
  const name = (i: number) => (online && seat === i ? 'You' : s.players[i]?.name ?? `Player ${i + 1}`);

  let hint: string;
  if (s.outcome === 'draw') hint = 'Draw: 40 moves each without a capture.';
  else if (over) hint = online ? (s.outcome === seat ? 'You win! Well played.' : `${s.players[s.outcome as number].name} wins.`) : `${s.players[s.outcome as number].name} wins!`;
  else if (!myTurn) hint = `Waiting for ${s.players[s.turn].name}…`;
  else if (s.mustContinue) hint = 'Keep jumping: tap the ringed square';
  else if (selected) hint = targets.some((t) => t.capture) ? 'Capture! Tap the ringed square' : 'Tap a highlighted square to move';
  else if (forced) hint = 'A capture is available — you must take it';
  else hint = `${online ? 'Your' : `${s.players[s.turn].name}’s`} turn: tap a piece`;
  if (flash && myTurn) hint = flash;

  const order = Array.from({ length: 8 }, (_, i) => (flip ? 7 - i : i));

  const card = (i: number) => {
    const active = !over && s.turn === i;
    const lost = 12 - countPieces(s.board, (1 - i) as 0 | 1);
    return (
      <div className="player-card" style={{ background: active ? (i === 0 ? '#1F1D33' : '#1E2030') : undefined, borderColor: active ? (i === 0 ? 'rgba(139,127,217,0.6)' : 'rgba(220,216,234,0.45)') : undefined }}>
        <span className={`swatch pc-${PIECE[i]}`} style={{ boxShadow: 'none' }} />
        <span className="who">
          <b>{name(i)}</b>
          <span>
            {countPieces(s.board, i as 0 | 1)} pieces · {s.scores[i]} {s.scores[i] === 1 ? 'win' : 'wins'}
            {online && !session.memberOnline(i) ? ' · offline' : ''}
          </span>
        </span>
        <span className="ck-captured" aria-label={`${lost} captured`}>
          {Array.from({ length: Math.min(lost, 12) }, (_, k) => (
            <i key={k} className={`pc-${PIECE[1 - i]}`} />
          ))}
        </span>
        {active && <span className="small" style={{ fontWeight: 700, color: i === 0 ? '#B3A9F0' : '#DCD8EA' }}>{online && seat !== i ? 'Thinking…' : 'Turn'}</span>}
      </div>
    );
  };

  return (
    <>
      {card(top)}
      <div className="board-wrap">
        <div className="ck-board">
          <div className="ck-grid" role="grid" aria-label="Checkers board">
            {order.map((r) =>
              order.map((c) => {
                const sq = s.board[r][c];
                const dark = (r + c) % 2 === 1;
                const t = targets.find((m) => eq(m.to, [r, c]));
                const isSel = eq(selected, [r, c]);
                const isLast = eq(s.last?.to, [r, c]);
                const wasFrom = eq(s.last?.from, [r, c]);
                const dx = isLast && s.last ? (s.last.from[1] - c) * (flip ? -1 : 1) : 0;
                const dy = isLast && s.last ? (s.last.from[0] - r) * (flip ? -1 : 1) : 0;
                const canPick = myTurn && sq?.p === s.turn && movable.has(`${r}-${c}`);
                return (
                  <button
                    key={`${r}-${c}`}
                    className={`ck-sq ${dark ? 'd' : 'l'} ${t ? 'target' : ''} ${wasFrom ? 'from' : ''} ${canPick ? 'pick' : ''}`}
                    onClick={() => tap(r, c)}
                    disabled={!dark}
                    aria-label={`${sq ? `${PIECE[sq.p]} ${sq.king ? 'king' : 'piece'}` : t ? 'move here' : 'empty'}, row ${8 - r}, column ${c + 1}`}
                    data-testid={`sq-${r}-${c}`}
                  >
                    {t && <span className={t.capture ? 'ck-dot cap' : 'ck-dot'} />}
                    {sq && (
                      <span
                        key={isLast ? lastKey : 'p'}
                        className={`ck-pc pc-${PIECE[sq.p]} ${isSel ? 'sel' : ''} ${isLast ? 'moved' : ''} ${forced && canPick && !selected ? 'must' : ''}`}
                        style={{ '--dx': dx, '--dy': dy } as CSSProperties}
                      >
                        {sq.king && <Icon name="crown" size={16} strokeWidth={2.2} style={{ color: 'rgba(0,0,0,0.45)' }} />}
                      </span>
                    )}
                  </button>
                );
              }),
            )}
          </div>
        </div>
        <p className="small" style={{ textAlign: 'center' }} aria-live="polite" data-testid="ck-hint">
          {hint}
        </p>
      </div>
      {card(bottom)}
      {over && (
        <Button size="lg" className="w-full" onClick={() => session.act({ type: 'rematch' }, 0)} data-testid="rematch">
          Play again
        </Button>
      )}
    </>
  );
}
