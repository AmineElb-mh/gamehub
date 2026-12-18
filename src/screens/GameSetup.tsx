import { FormEvent, useState } from 'react';
import { Cover } from '../components/Covers';
import { Icon } from '../components/Icon';
import { Avatar, Spinner, TopBar } from '../components/ui';
import { GameMeta } from '../games/registry';
import { ANY_CATEGORY, CATEGORY_NAMES } from '../games/imposter/words';
import { Player } from '../games/types';
import { cleanName, formatCode, normalizeCode } from '../net/room';
import { roomStore, useRoom } from '../net/roomStore';
import { addRecent } from '../lib/recent';
import { navigate } from '../lib/router';
import { buzz, getSettings, updateSettings, useSettings } from '../lib/settings';
import { hasLocal, startLocal } from '../session/session';

const NAMES_KEY = (id: string) => `gamehub.names.${id}`;
const SWATCH = { 'connect-four': ['disc-red', 'disc-yellow'], checkers: ['pc-violet', 'pc-ivory'] } as const;

function savedNames(game: GameMeta): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(NAMES_KEY(game.id)) || 'null');
    if (Array.isArray(raw) && raw.length >= game.minPlayers) return raw.slice(0, game.maxPlayers);
  } catch {
    /* ignore */
  }
  const me = getSettings().name;
  return Array.from({ length: game.minPlayers }, (_, i) => (i === 0 && me ? me : `Player ${i + 1}`));
}

export function GameSetup({ game }: { game: GameMeta }) {
  const settings = useSettings();
  const room = useRoom();
  const [mode, setMode] = useState<'local' | 'online'>(() => {
    try {
      if (sessionStorage.getItem('gamehub.prefer-online')) {
        sessionStorage.removeItem('gamehub.prefer-online');
        return 'online';
      }
    } catch {
      /* ignore */
    }
    return 'local';
  });
  const [names, setNames] = useState<string[]>(() => savedNames(game));
  const [minutes, setMinutes] = useState(2);
  const [category, setCategory] = useState(ANY_CATEGORY);
  const [myName, setMyName] = useState(settings.name);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resume = hasLocal(game.id);
  const myRoom = room && room.gameId === game.id && (room.status === 'lobby' || room.status === 'playing') ? room : null;

  const startLocalGame = () => {
    const players: Player[] = names.map((n, i) => ({ id: `local-${i}`, name: cleanName(n || `Player ${i + 1}`) }));
    try {
      localStorage.setItem(NAMES_KEY(game.id), JSON.stringify(players.map((p) => p.name)));
    } catch {
      /* ignore */
    }
    startLocal(game.id, players, game.id === 'imposter' ? { minutes, category } : {});
    addRecent(game.id, `${players.length} players`);
    buzz(15);
    navigate(`/play/${game.id}/local`);
  };

  const needName = () => {
    if (!myName.trim()) {
      setError('Add your name so friends know who joined.');
      return true;
    }
    updateSettings({ name: cleanName(myName) });
    return false;
  };

  const create = async () => {
    setError(null);
    if (needName()) return;
    setBusy('create');
    try {
      const r = await roomStore.create(game.id, myName);
      addRecent(game.id, 'Online');
      navigate(`/room/${r.snapshot.code}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const join = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (needName()) return;
    const c = normalizeCode(code);
    if (c.length !== 6) return setError('Room codes have 6 characters.');
    setBusy('join');
    try {
      await roomStore.join(c, myName, game.id);
      addRecent(game.id, 'Online');
      navigate(`/room/${c}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const setName = (i: number, v: string) => setNames((ns) => ns.map((n, j) => (j === i ? v : n)));
  const twoPlayer = game.maxPlayers === 2;

  return (
    <main className="screen" style={{ ['--tint' as string]: game.tint }}>
      <div className="column">
        <TopBar onBack={() => navigate('/')} backLabel="Back to games" />
        <section className="setup-hero">
          <Cover id={game.id} />
          <div className="gcard-shade" />
          <div className="gcard-body">
            <span className="eyebrow" style={{ color: game.accent }}>
              {game.eyebrow}
            </span>
            <h1 className="title">{game.title}</h1>
            <p className="body">{game.tagline}</p>
          </div>
        </section>

        <div className="segmented" role="group" aria-label="How do you want to play?">
          <button aria-pressed={mode === 'local'} onClick={() => (setMode('local'), setError(null))}>
            <Icon name="phone" size={18} /> On this device
          </button>
          <button aria-pressed={mode === 'online'} onClick={() => (setMode('online'), setError(null))}>
            <Icon name="globe" size={18} /> Online
          </button>
        </div>

        {mode === 'local' ? (
          <>
            <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="status-line">
                <h2 className="h2" style={{ fontSize: 17 }}>
                  Players
                </h2>
                <span className="small">{twoPlayer ? 'Take turns on one screen' : `${names.length} of ${game.maxPlayers} · min ${game.minPlayers}`}</span>
              </div>
              <div className={twoPlayer ? 'people one-col' : 'people'}>
                {names.map((n, i) => (
                  <div className="person" key={i}>
                    {twoPlayer ? <span className={`swatch ${SWATCH[game.id as 'checkers'][i]}`} /> : <Avatar name={n || `P${i + 1}`} index={i} />}
                    <label className="sr-only" htmlFor={`name-${i}`}>
                      Player {i + 1} name
                    </label>
                    <input id={`name-${i}`} value={n} maxLength={20} placeholder={`Player ${i + 1}`} onChange={(e) => setName(i, e.target.value)} autoComplete="off" />
                    {!twoPlayer && names.length > game.minPlayers && (
                      <button className="icon-btn" style={{ background: 'transparent' }} aria-label={`Remove ${n || `player ${i + 1}`}`} onClick={() => setNames((ns) => ns.filter((_, j) => j !== i))}>
                        <Icon name="close" size={16} strokeWidth={2.2} />
                      </button>
                    )}
                  </div>
                ))}
                {!twoPlayer && names.length < game.maxPlayers && (
                  <button className="add-person" onClick={() => setNames((ns) => [...ns, `Player ${ns.length + 1}`])}>
                    <Icon name="plus" size={16} strokeWidth={2.2} /> Add player
                  </button>
                )}
              </div>
            </section>
            {game.id === 'imposter' && <ImposterOptions minutes={minutes} setMinutes={setMinutes} category={category} setCategory={setCategory} />}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 'auto' }}>
              <button className="btn primary big block" onClick={startLocalGame} data-testid="start-local">
                Start game <Icon name="arrow" size={18} strokeWidth={2.4} />
              </button>
              {resume && (
                <button className="btn ghost block" onClick={() => navigate(`/play/${game.id}/local`)}>
                  Continue the current game
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            {myRoom && (
              <button className="btn block" onClick={() => navigate(`/room/${myRoom.code}`)}>
                Back to room {formatCode(myRoom.code)}
              </button>
            )}
            <div className="field">
              <label htmlFor="my-name">Your name</label>
              <input id="my-name" className="input" value={myName} maxLength={20} placeholder="How friends will see you" onChange={(e) => setMyName(e.target.value)} autoComplete="nickname" />
            </div>
            <button className="btn primary big block" onClick={create} disabled={busy !== null} data-testid="create-room">
              {busy === 'create' ? <Spinner /> : <Icon name="plus" size={18} strokeWidth={2.4} />}
              {busy === 'create' ? 'Creating room…' : 'Create a room'}
            </button>
            <form onSubmit={join} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label className="label" htmlFor="room-code">
                Or join a friend’s room
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input id="room-code" className="input code" value={code} onChange={(e) => setCode(normalizeCode(e.target.value))} placeholder="ABC123" autoComplete="off" autoCapitalize="characters" inputMode="text" />
                <button className="btn" style={{ height: 52, flex: 'none' }} disabled={busy !== null} type="submit">
                  {busy === 'join' ? <Spinner /> : 'Join'}
                </button>
              </div>
            </form>
            <p className="small">Everyone plays on their own phone. Rooms connect directly between devices; nothing is stored.</p>
          </>
        )}
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}

export function ImposterOptions(props: { minutes: number; setMinutes: (n: number) => void; category: string; setCategory: (c: string) => void; disabled?: boolean }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="field">
        <span className="label">Discussion time</span>
        <div className="chips" role="group" aria-label="Discussion time">
          {[1, 2, 3, 5].map((m) => (
            <button key={m} className="chip-btn" aria-pressed={props.minutes === m} disabled={props.disabled} onClick={() => props.setMinutes(m)}>
              {m} min
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span className="label">Words</span>
        <div className="chips" role="group" aria-label="Word category">
          {[ANY_CATEGORY, ...CATEGORY_NAMES].map((c) => (
            <button key={c} className="chip-btn" aria-pressed={props.category === c} disabled={props.disabled} onClick={() => props.setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
