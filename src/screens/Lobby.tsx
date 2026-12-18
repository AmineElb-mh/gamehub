import { FormEvent, useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { Avatar, Confirm, Spinner, TopBar } from '../components/ui';
import { gameById } from '../games/registry';
import { ANY_CATEGORY } from '../games/imposter/words';
import { cleanName, formatCode, HostRoom } from '../net/room';
import { roomStore, useRoom } from '../net/roomStore';
import { navigate } from '../lib/router';
import { buzz, updateSettings, useSettings } from '../lib/settings';
import { ImposterOptions } from './GameSetup';

export function inviteLink(code: string) {
  return `${location.origin}${location.pathname}#/join/${code}`;
}

export function Lobby({ code }: { code: string }) {
  const room = useRoom();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [minutes, setMinutes] = useState(2);
  const [category, setCategory] = useState(ANY_CATEGORY);
  const [copied, setCopied] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const inThisRoom = room && room.code === code;

  useEffect(() => {
    if (inThisRoom && room.status === 'playing') navigate(`/play/${room.gameId}/online`, { replace: true });
  }, [inThisRoom, room?.status, room?.gameId]);

  if (!inThisRoom) return <JoinByLink code={code} />;

  const game = gameById(room.gameId)!;
  const host = roomStore.room instanceof HostRoom ? roomStore.room : null;

  if (room.status === 'closed' || room.status === 'kicked' || room.status === 'error') {
    const text = room.status === 'kicked' ? 'The host removed you from this room.' : room.status === 'closed' ? 'This room has closed.' : room.error || 'Something went wrong.';
    return <Ended text={text} />;
  }

  const share = async () => {
    const url = inviteLink(code);
    const data = { title: `GAME HUB · ${game.title}`, text: `Join my ${game.title} room: ${formatCode(code)}`, url };
    try {
      if (navigator.share) return await navigator.share(data);
    } catch {
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* no clipboard */
    }
  };

  const startGame = () => {
    setStartError(null);
    try {
      host?.start(game.id === 'imposter' ? { minutes, category } : {});
      buzz(20);
    } catch (e) {
      setStartError((e as Error).message);
    }
  };

  const waiting = host?.canStart();

  return (
    <main className="screen" style={{ ['--tint' as string]: game.tint }}>
      <div className="column">
        <TopBar title={game.title} subtitle={room.role === 'host' ? 'Your room' : 'Online room'} onBack={() => setConfirmLeave(true)} backLabel="Leave room" backIcon="close" />

        <div className="room-code">
          <div>
            <div className="eyebrow" style={{ color: '#C4B5FD' }}>
              Room code
            </div>
            <strong data-testid="room-code">{formatCode(code)}</strong>
          </div>
          <button className="btn primary" style={{ height: 44, padding: '0 18px' }} onClick={share}>
            <Icon name={copied ? 'check' : 'share'} size={16} strokeWidth={2.2} />
            {copied ? 'Link copied' : 'Invite'}
          </button>
        </div>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="status-line">
            <h2 className="h2" style={{ fontSize: 17 }}>
              Players
            </h2>
            <span className="small">
              {room.members.length} of {game.maxPlayers}
              {game.minPlayers !== game.maxPlayers ? ` · min ${game.minPlayers}` : ''}
            </span>
          </div>
          <ul className="people one-col" style={{ listStyle: 'none', margin: 0, padding: 0 }} data-testid="members">
            {room.members.map((m, i) => (
              <li className="person" key={m.id}>
                <Avatar name={m.name} index={i} />
                <span className="name">
                  {m.name}
                  {m.id === room.myId ? ' (you)' : ''}
                </span>
                {m.host && (
                  <span className="pill" style={{ height: 24, fontSize: 11 }}>
                    Host
                  </span>
                )}
                <span className="dot" style={{ background: m.online ? '#46C37B' : '#52525B', marginRight: m.host || !host ? 12 : 0 }} title={m.online ? 'Online' : 'Offline'} />
                {host && !m.host && (
                  <button className="icon-btn" style={{ background: 'transparent', color: '#A1A1AA' }} aria-label={`Remove ${m.name}`} onClick={() => host.kick(m.id)}>
                    <Icon name="close" size={16} strokeWidth={2.2} />
                  </button>
                )}
              </li>
            ))}
            {Array.from({ length: Math.max(0, game.minPlayers - room.members.length) }, (_, i) => (
              <li key={`empty-${i}`} className="person" style={{ borderStyle: 'dashed', background: 'transparent', justifyContent: 'center', color: '#71717A' }}>
                <span className="small">Waiting for a player…</span>
              </li>
            ))}
          </ul>
        </section>

        {game.id === 'imposter' &&
          (host ? (
            <ImposterOptions minutes={minutes} setMinutes={setMinutes} category={category} setCategory={setCategory} />
          ) : (
            <p className="small">The host picks the word category and timer.</p>
          ))}

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {host ? (
            <>
              <button className="btn primary big block" onClick={startGame} disabled={!!waiting} data-testid="start-online">
                {waiting ?? 'Start game'}
                {!waiting && <Icon name="arrow" size={18} strokeWidth={2.4} />}
              </button>
              {startError && <p className="error-text">{startError}</p>}
            </>
          ) : (
            <div className="card" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'center' }}>
              <Spinner />
              <span className="small" style={{ color: '#C4C4CC' }}>
                Waiting for the host to start…
              </span>
            </div>
          )}
        </div>
      </div>
      {confirmLeave && (
        <Confirm
          title={host ? 'Close this room?' : 'Leave this room?'}
          body={host ? 'Everyone in the room will be disconnected.' : undefined}
          confirm={host ? 'Close room' : 'Leave'}
          danger
          onCancel={() => setConfirmLeave(false)}
          onConfirm={() => {
            roomStore.leave();
            navigate(`/game/${game.id}`);
          }}
        />
      )}
    </main>
  );
}

function Ended({ text }: { text: string }) {
  return (
    <main className="screen">
      <div className="column" style={{ minHeight: '80dvh', justifyContent: 'center', textAlign: 'center', alignItems: 'center' }}>
        <h1 className="title">{text}</h1>
        <button
          className="btn primary big"
          onClick={() => {
            roomStore.leave();
            navigate('/');
          }}
        >
          Back to games
        </button>
      </div>
    </main>
  );
}

/** Opened from an invite link, or after a reload: ask for a name and join. */
export function JoinByLink({ code }: { code: string }) {
  const settings = useSettings();
  const [name, setName] = useState(settings.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const join = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!name.trim()) return setError('Add your name so friends know who joined.');
    updateSettings({ name: cleanName(name) });
    setBusy(true);
    setError(null);
    try {
      await roomStore.join(code, name);
      navigate(`/room/${code}`, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="screen">
      <form className="column" onSubmit={join}>
        <TopBar onBack={() => navigate('/')} backLabel="Back to games" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 24 }}>
          <span className="eyebrow">You’re invited</span>
          <h1 className="title">Join room {formatCode(code)}</h1>
        </div>
        <div className="field">
          <label htmlFor="join-name">Your name</label>
          <input id="join-name" className="input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="How friends will see you" autoComplete="nickname" autoFocus={!settings.name} />
        </div>
        <button className="btn primary big block" type="submit" disabled={busy} data-testid="join-room">
          {busy && <Spinner />}
          {busy ? 'Joining…' : 'Join room'}
        </button>
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}
