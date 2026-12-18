import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Session } from '../../session/session';
import { Avatar } from '../../components/common';
import { Icon } from '../../components/Icon';
import { buzz, reducedMotion } from '../../lib/settings';
import { sfx } from '../../lib/sound';
import { ImpView } from './engine';
import './imposter.css';

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

const Silhouette = ({ size = 96 }: { size?: number }) => (
  <svg width={size} height={size * 1.15} viewBox="-80 -40 160 190" aria-hidden="true">
    <defs>
      <linearGradient id="imp-rim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#9CC2FF" />
        <stop offset="1" stopColor="#8E4EC6" stopOpacity="0" />
      </linearGradient>
    </defs>
    <circle r="30" fill="#060609" stroke="url(#imp-rim)" strokeWidth="2" />
    <path d="M-72 150V110C-72 62-42 44 0 44s72 18 72 66v40z" fill="#060609" stroke="url(#imp-rim)" strokeWidth="2" />
  </svg>
);

export function ImposterGame({ session }: { session: Session }) {
  const v = session.view as ImpView;
  const online = session.online;
  const me = session.seat;

  if (v.phase === 'reveal') return online ? <OnlineReveal v={v} session={session} /> : <LocalReveal v={v} session={session} />;
  if (v.phase === 'discuss') return <Discuss v={v} session={session} />;
  if (v.phase === 'vote') return online ? <OnlineVote v={v} session={session} me={me!} /> : <LocalVote v={v} session={session} />;
  return <Result v={v} session={session} />;
}

type P = { v: ImpView; session: Session };

function RoleCard({ v, revealed, onReveal, isImposter }: { v: ImpView; revealed: boolean; onReveal: () => void; isImposter: boolean }) {
  if (!revealed)
    return (
      <button className="role-card covered" onClick={onReveal} data-testid="reveal">
        <span className="role-eye">
          <Icon name="eye" size={48} strokeWidth={1.6} style={{ color: '#B9D2FF' }} />
        </span>
        <span style={{ fontSize: 20, fontWeight: 800 }}>Tap to reveal your role</span>
        <span className="small">Only you should look</span>
      </button>
    );
  if (isImposter)
    return (
      <div className="role-card imposter" data-testid="role">
        <Silhouette />
        <span className="eyebrow" style={{ color: '#C4B5FD' }}>
          Your role
        </span>
        <span className="role-word" style={{ fontSize: 38 }}>
          You’re the Imposter
        </span>
        <span className="body" style={{ maxWidth: 270 }}>
          Everyone else knows the word. The category is <b style={{ color: '#fff' }}>{v.category}</b>. Listen closely and blend in.
        </span>
      </div>
    );
  return (
    <div className="role-card word" data-testid="role">
      <span className="eyebrow" style={{ color: '#8FB4FF' }}>
        Your secret word
      </span>
      <span className="role-word">{v.word}</span>
      <Badge>{v.category}</Badge>
      <span className="body" style={{ maxWidth: 270, marginTop: 16 }}>
        Describe it without saying it. Someone at the table doesn’t know the word.
      </span>
    </div>
  );
}

function Dots({ v, current }: { v: ImpView; current: number }) {
  return (
    <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }} aria-label={`Player ${current + 1} of ${v.players.length}`}>
      {v.players.map((_, i) => (
        <span key={i} style={{ width: i === current ? 22 : 6, height: 6, borderRadius: 3, background: v.seen[i] ? '#8FB4FF' : i === current ? '#fff' : '#2A2A33', transition: 'width .3s, background .3s' }} />
      ))}
    </div>
  );
}

function LocalReveal({ v, session }: P) {
  const [revealed, setRevealed] = useState(false);
  const who = v.revealTurn;
  const name = v.players[who].name;
  const left = v.seen.filter((x) => !x).length;
  const nextIdx = (who + 1) % v.players.length;
  const isLast = left === 1;
  return (
    <>
      <Dots v={v} current={who} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="eyebrow" style={{ color: '#C4B5FD' }}>
          Round {v.round} · Private reveal
        </span>
        <h1 className="title" style={{ fontSize: 32 }} data-testid="reveal-name">
          {revealed ? `${name}, remember this` : `Pass the phone to ${name}`}
        </h1>
        <p className="muted" style={{ fontSize: 15 }}>
          Make sure no one else can see the screen.
        </p>
      </div>
      <RoleCard v={v} revealed={revealed} onReveal={() => (setRevealed(true), sfx.reveal(), buzz(20))} isImposter={v.imposter === who} />
      <Button
        size="lg"
        className="w-full"
        disabled={!revealed}
        onClick={() => {
          setRevealed(false);
          session.act({ type: 'seen' }, 0);
        }}
        data-testid="pass"
      >
        {revealed ? (isLast ? 'Hide and start the discussion' : `Hide and pass to ${v.players[nextIdx].name}`) : 'Reveal first'}
      </Button>
    </>
  );
}

function OnlineReveal({ v, session }: P) {
  const me = session.seat!;
  const [revealed, setRevealed] = useState(false);
  const done = v.seen[me];
  const ready = v.seen.filter(Boolean).length;
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="eyebrow" style={{ color: '#C4B5FD' }}>
          Round {v.round} · Your role
        </span>
        <h1 className="title" style={{ fontSize: 32 }}>
          {done ? 'Waiting for the others' : 'Check your role in private'}
        </h1>
        <p className="muted" style={{ fontSize: 15 }}>
          {ready} of {v.players.length} ready
        </p>
      </div>
      <RoleCard v={v} revealed={revealed || done} onReveal={() => (setRevealed(true), sfx.reveal(), buzz(20))} isImposter={v.word === null} />
      {!done && (
        <Button size="lg" className="w-full" disabled={!revealed} onClick={() => session.act({ type: 'seen' })} data-testid="ready">
          {revealed ? 'Got it, I’m ready' : 'Reveal first'}
        </Button>
      )}
    </>
  );
}

function useCountdown(endsAt: number, offset: number) {
  const now = useNow(true) + offset;
  const leftMs = Math.max(0, endsAt - now);
  const secs = Math.ceil(leftMs / 1000);
  const m = Math.floor(secs / 60);
  const s = String(secs % 60).padStart(2, '0');
  return { leftMs, label: `${m}:${s}` };
}

function Discuss({ v, session }: P) {
  const offset = session.clockOffset;
  const duration = v.options.minutes * 60_000;
  const { leftMs, label } = useCountdown(v.discussEndsAt ?? Date.now(), offset);
  const frac = Math.min(1, Math.max(0, leftMs / duration));
  const [peek, setPeek] = useState(false);
  const fired = useRef(false);
  const starter = v.players[(v.round - 1) % v.players.length].name;
  const me = session.seat;
  const canAuto = !session.online || session.isHost;

  useEffect(() => {
    if (leftMs === 0 && canAuto && !fired.current) {
      fired.current = true;
      buzz(40);
      session.act({ type: 'startVote' }, 0);
    }
  }, [leftMs, canAuto, session]);

  const C = 2 * Math.PI * 64;
  return (
    <>
      <div className="discuss-head">
        <div className="timer" role="timer" aria-label={`${label} left to discuss`}>
          <svg width="148" height="148" viewBox="0 0 148 148" aria-hidden="true">
            <defs>
              <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#3E8BFF" />
                <stop offset="1" stopColor="#8E4EC6" />
              </linearGradient>
            </defs>
            <circle cx="74" cy="74" r="64" fill="none" stroke="#202027" strokeWidth="8" />
            <circle className="timer-ring" cx="74" cy="74" r="64" fill="none" stroke="url(#ring)" strokeWidth="8" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 74 74)" />
          </svg>
          <div className="timer-label">
            <b data-testid="timer">{label}</b>
            <span>left</span>
          </div>
        </div>
      </div>
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 className="title">Talk it out</h1>
        <p className="body">
          Go around the table: each player says one thing about the word. <b style={{ color: '#fff' }}>{starter}</b> starts.
        </p>
      </div>
      {session.online && me !== null && (
        <button className="card peek" onClick={() => setPeek((p) => !p)} aria-pressed={peek}>
          <Icon name="eye" size={18} />
          {peek ? (v.word === null ? <span>You’re the Imposter · {v.category}</span> : <span>Your word: <b>{v.word}</b></span>) : <span>Peek at your role</span>}
        </button>
      )}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Button size="lg" className="w-full" onClick={() => session.act({ type: 'startVote' }, 0)} data-testid="vote-now">
          We’re ready to vote
        </Button>
      </div>
    </>
  );
}

function PeopleList({ v, chosen, onPick, disabledSeat, testid }: { v: ImpView; chosen: number | null; onPick: (i: number) => void; disabledSeat?: number | null; testid: string }) {
  return (
    <div role="radiogroup" aria-label="Choose a player" className="vote-list" data-testid={testid}>
      {v.players.map((p, i) => {
        const on = chosen === i;
        const self = disabledSeat === i;
        return (
          <button key={p.id} role="radio" aria-checked={on} disabled={self} className={`vote-row ${on ? 'on' : ''}`} onClick={() => (onPick(i), sfx.tap())}>
            <Avatar name={p.name} index={i} />
            <span className="name">{p.name}</span>
            {self && <span className="small">You</span>}
            {v.voted[i] && v.seat !== null && <span className="small">voted</span>}
            <span className="radio">{on && <Icon name="check" size={12} strokeWidth={3.5} />}</span>
          </button>
        );
      })}
    </div>
  );
}

function LocalVote({ v, session }: P) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="eyebrow" style={{ color: '#C4B5FD' }}>
          Decide together
        </span>
        <h1 className="title">Who’s the imposter?</h1>
      </div>
      <PeopleList v={v} chosen={pick} onPick={setPick} testid="accuse-list" />
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Button size="lg" className="w-full" disabled={pick === null} onClick={() => session.act({ type: 'accuse', target: pick }, 0)} data-testid="accuse">
          {pick === null ? 'Pick a player' : `Accuse ${v.players[pick].name}`}
        </Button>
        <Button variant="ghost" className="w-full" onClick={() => session.act({ type: 'accuse', target: null }, 0)}>
          We can’t agree
        </Button>
      </div>
    </>
  );
}

function OnlineVote({ v, session, me }: P & { me: number }) {
  const [pick, setPick] = useState<number | null>(v.myVote);
  const votedCount = v.voted.filter(Boolean).length;
  const locked = v.myVote !== null;
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="eyebrow" style={{ color: '#C4B5FD' }}>
          {votedCount} of {v.players.length} voted
        </span>
        <h1 className="title">{locked ? 'Vote locked in' : 'Who’s the imposter?'}</h1>
        <p className="muted" style={{ fontSize: 15 }}>
          {locked ? 'Waiting for everyone else…' : 'Votes stay secret until everyone has voted.'}
        </p>
      </div>
      <PeopleList v={v} chosen={pick} onPick={(i) => !locked && setPick(i)} disabledSeat={me} testid="vote-list" />
      <Button size="lg" className="mt-auto w-full" disabled={pick === null || locked} onClick={() => pick !== null && session.act({ type: 'vote', target: pick })} data-testid="lock-vote">
        {locked ? `You voted for ${v.players[v.myVote!].name}` : pick === null ? 'Pick a player' : `Lock in vote for ${v.players[pick].name}`}
      </Button>
    </>
  );
}

function Result({ v, session }: P) {
  const imp = v.imposter!;
  const [stage, setStage] = useState(() => (reducedMotion() ? 2 : 0));
  useEffect(() => {
    if (reducedMotion()) return;
    sfx.reveal();
    buzz(30);
    const t1 = setTimeout(() => setStage(1), 900);
    const t2 = setTimeout(() => (setStage(2), v.caught ? sfx.win() : sfx.capture()), 1800);
    return () => (clearTimeout(t1), clearTimeout(t2));
  }, [v.round, v.caught]);
  const verdict = v.caught ? 'Caught! The crew wins this round.' : v.accused === null ? 'No decision. The imposter slips away.' : `${v.players[v.accused].name} was innocent. The imposter wins.`;
  const ranking = v.players.map((p, i) => ({ p, i, score: v.scores[i] })).sort((a, b) => b.score - a.score);
  const canNext = !session.online || session.isHost;
  return (
    <div className="result">
      <div className="result-hero">
        <div className="rise">
          <Silhouette size={110} />
        </div>
        <span className="eyebrow rise" style={{ color: '#C4B5FD' }}>
          The imposter was
        </span>
        <span className="result-name" data-testid="imposter-name">
          {v.players[imp].name}
        </span>
        <p className="body result-after" style={{ opacity: stage >= 1 ? 1 : 0 }}>
          {verdict} The word was <b style={{ color: '#fff' }}>{v.word}</b>.
        </p>
      </div>
      <div className="card result-scores" style={{ opacity: stage >= 2 ? 1 : 0 }}>
        <span className="eyebrow" style={{ padding: '14px 16px 6px' }}>
          Scores after round {v.round}
        </span>
        {ranking.map(({ p, i, score }) => (
          <div key={p.id} className="score-row">
            <Avatar name={p.name} index={i} size={28} />
            <span className="name">
              {p.name}
              {i === imp ? ' · imposter' : ''}
            </span>
            {v.tally && session.online && <span className="small">{v.tally[i]} votes</span>}
            <b>{score}</b>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {canNext ? (
          <Button size="lg" className="w-full" onClick={() => session.act({ type: 'next' }, 0)} data-testid="next-round">
            Next round
          </Button>
        ) : (
          <p className="small" style={{ textAlign: 'center' }}>
            Waiting for the host to start the next round…
          </p>
        )}
      </div>
    </div>
  );
}
