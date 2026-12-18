import { FormEvent, useState } from 'react';
import { Cover } from '../components/Covers';
import { Icon } from '../components/Icon';
import { Avatar, Spinner, TopBar } from '../components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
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

        <ToggleGroup
          type="single"
          aria-label="How do you want to play?"
          value={mode}
          onValueChange={(v) => {
            if (!v) return;
            setMode(v as 'local' | 'online');
            setError(null);
          }}
        >
          <ToggleGroupItem value="local">
            <Icon name="phone" size={18} /> On this device
          </ToggleGroupItem>
          <ToggleGroupItem value="online">
            <Icon name="globe" size={18} /> Online
          </ToggleGroupItem>
        </ToggleGroup>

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
                      <Button variant="ghost" size="icon" className="bg-transparent text-muted-foreground" aria-label={`Remove ${n || `player ${i + 1}`}`} onClick={() => setNames((ns) => ns.filter((_, j) => j !== i))}>
                        <Icon name="close" size={16} strokeWidth={2.2} />
                      </Button>
                    )}
                  </div>
                ))}
                {!twoPlayer && names.length < game.maxPlayers && (
                  <Button variant="outline" className="h-14 rounded-2xl border-[1.5px] border-dashed border-white/15 text-sm" onClick={() => setNames((ns) => [...ns, `Player ${ns.length + 1}`])}>
                    <Icon name="plus" size={16} strokeWidth={2.2} /> Add player
                  </Button>
                )}
              </div>
            </section>
            {game.id === 'imposter' && <ImposterOptions minutes={minutes} setMinutes={setMinutes} category={category} setCategory={setCategory} />}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 'auto' }}>
              <Button size="lg" className="w-full" onClick={startLocalGame} data-testid="start-local">
                Start game <Icon name="arrow" size={18} strokeWidth={2.4} />
              </Button>
              {resume && (
                <Button variant="ghost" className="w-full" onClick={() => navigate(`/play/${game.id}/local`)}>
                  Continue the current game
                </Button>
              )}
            </div>
          </>
        ) : (
          <>
            {myRoom && (
              <Button variant="secondary" className="w-full" onClick={() => navigate(`/room/${myRoom.code}`)}>
                Back to room {formatCode(myRoom.code)}
              </Button>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="my-name">Your name</Label>
              <Input id="my-name" value={myName} maxLength={20} placeholder="How friends will see you" onChange={(e) => setMyName(e.target.value)} autoComplete="nickname" />
            </div>
            <Button size="lg" className="w-full" onClick={create} disabled={busy !== null} data-testid="create-room">
              {busy === 'create' ? <Spinner /> : <Icon name="plus" size={18} strokeWidth={2.4} />}
              {busy === 'create' ? 'Creating room…' : 'Create a room'}
            </Button>
            <form onSubmit={join} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Label htmlFor="room-code">Or join a friend’s room</Label>
              <div className="flex gap-2">
                <Input id="room-code" className="text-center text-[22px] font-extrabold uppercase tracking-[0.18em]" value={code} onChange={(e) => setCode(normalizeCode(e.target.value))} placeholder="ABC123" autoComplete="off" autoCapitalize="characters" inputMode="text" />
                <Button variant="secondary" disabled={busy !== null} type="submit">
                  {busy === 'join' ? <Spinner /> : 'Join'}
                </Button>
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
      <div className="flex flex-col gap-2">
        <Label id="time-label">Discussion time</Label>
        <ToggleGroup type="single" variant="chip" aria-labelledby="time-label" value={String(props.minutes)} onValueChange={(v) => v && props.setMinutes(Number(v))} disabled={props.disabled}>
          {[1, 2, 3, 5].map((m) => (
            <ToggleGroupItem key={m} value={String(m)}>
              {m} min
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="flex flex-col gap-2">
        <Label id="words-label">Words</Label>
        <ToggleGroup type="single" variant="chip" aria-labelledby="words-label" value={props.category} onValueChange={(v) => v && props.setCategory(v)} disabled={props.disabled}>
          {[ANY_CATEGORY, ...CATEGORY_NAMES].map((c) => (
            <ToggleGroupItem key={c} value={c}>
              {c}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </section>
  );
}
