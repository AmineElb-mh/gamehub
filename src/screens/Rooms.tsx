import { FormEvent, useState } from 'react';
import { GameGlyph } from '../components/Covers';
import { Icon } from '../components/Icon';
import { AppHeader, Spinner, TabBar } from '../components/common';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
        <AppHeader current="rooms" />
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

          <Card>
            <form onSubmit={join}>
              <CardContent className="flex flex-col gap-3.5">
                <CardTitle>Join with a code</CardTitle>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="rooms-name">Your name</Label>
                  <Input id="rooms-name" className="bg-background" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="How friends will see you" autoComplete="nickname" />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="rooms-code">Room code</Label>
                  <Input id="rooms-code" className="bg-background text-center text-[22px] font-extrabold uppercase tracking-[0.18em]" value={code} onChange={(e) => setCode(normalizeCode(e.target.value))} placeholder="ABC123" autoComplete="off" autoCapitalize="characters" />
                </div>
                <Button size="lg" className="w-full" disabled={busy} type="submit" data-testid="rooms-join">
                  {busy && <Spinner />}
                  {busy ? 'Joining…' : 'Join room'}
                </Button>
                {error && (
                  <p className="error-text" role="alert">
                    {error}
                  </p>
                )}
              </CardContent>
            </form>
          </Card>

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
