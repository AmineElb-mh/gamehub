import { FormEvent, useState } from 'react';
import { GameGlyph } from '../components/Covers';
import { Icon } from '../components/Icon';
import { Brand, DeskNav, Spinner, TabBar } from '../components/ui';
import { gameById, GAMES } from '../games/registry';
import { cleanName, formatCode, normalizeCode } from '../net/room';
import { roomStore, useRoom } from '../net/roomStore';
import { href, navigate } from '../lib/router';
import { updateSettings, useSettings } from '../lib/settings';

export function Rooms() {
  const settings = useSettings();
  const room = useRoom();
  const [name, setName] = useState(settings.name);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = room && (room.status === 'lobby' || room.status === 'playing') ? room : null;

  const join = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError('Add your name so friends know who joined.');
    const c = normalizeCode(code);
    if (c.length !== 6) return setError('Room codes have 6 characters.');
    updateSettings({ name: cleanName(name) });
    setBusy(true);
    try {
      await roomStore.join(c, name);
      navigate(`/room/${c}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="screen with-tabs">
      <div className="wide" style={{ maxWidth: 1280 }}>
        <header className="home-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 40 }}>
            <Brand />
            <DeskNav current="rooms" />
          </div>
        </header>
        <div className="column" style={{ margin: 0, maxWidth: 560 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="eyebrow">Online</span>
            <h1 className="title">Play together, anywhere</h1>
            <p className="body">Join a friend with their room code, or open a room and invite people.</p>
          </div>

          {active && (
            <a className="recent" href={href(`/room/${active.code}`)} style={{ padding: 16 }}>
              <GameGlyph id={active.gameId} />
              <span style={{ minWidth: 0, flex: 1 }}>
                <b>{gameById(active.gameId)?.title} · {formatCode(active.code)}</b>
                <span>{active.status === 'playing' ? 'Game in progress' : `${active.members.length} in the lobby`}</span>
              </span>
              <Icon name="arrow" size={18} />
            </a>
          )}

          <form className="card" onSubmit={join} style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14, borderRadius: 24 }}>
            <h2 className="h2" style={{ fontSize: 18 }}>
              Join with a code
            </h2>
            <div className="field">
              <label htmlFor="rooms-name">Your name</label>
              <input id="rooms-name" className="input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="How friends will see you" autoComplete="nickname" style={{ background: 'var(--bg)' }} />
            </div>
            <div className="field">
              <label htmlFor="rooms-code">Room code</label>
              <input id="rooms-code" className="input code" value={code} onChange={(e) => setCode(normalizeCode(e.target.value))} placeholder="ABC123" autoComplete="off" autoCapitalize="characters" style={{ background: 'var(--bg)' }} />
            </div>
            <button className="btn primary big block" disabled={busy} type="submit" data-testid="rooms-join">
              {busy && <Spinner />}
              {busy ? 'Joining…' : 'Join room'}
            </button>
            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
          </form>

          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 className="eyebrow">Or open a new room</h2>
            {GAMES.map((g) => (
              <a key={g.id} className="recent" href={href(`/game/${g.id}`)} style={{ padding: 14 }} onClick={() => sessionStorage.setItem('gamehub.prefer-online', '1')}>
                <GameGlyph id={g.id} />
                <span style={{ minWidth: 0, flex: 1 }}>
                  <b>{g.title}</b>
                  <span>{g.playersLabel}</span>
                </span>
                <Icon name="arrow" size={18} />
              </a>
            ))}
          </section>
        </div>
      </div>
      <TabBar current="rooms" />
    </main>
  );
}
