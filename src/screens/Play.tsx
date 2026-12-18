import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Confirm, GameIntro, Toast, TopBar } from '../components/common';
import { Icon } from '../components/Icon';
import { GameMeta } from '../games/registry';
import { ConnectFourGame } from '../games/connectFour/ConnectFourGame';
import { CheckersGame } from '../games/checkers/CheckersGame';
import { ImposterGame } from '../games/imposter/ImposterGame';
import { formatCode } from '../net/room';
import { roomStore } from '../net/roomStore';
import { navigate } from '../lib/router';
import { Session, useSession } from '../session/session';

export function Play({ game, mode }: { game: GameMeta; mode: 'local' | 'online' }) {
  const session = useSession(game.id, mode);
  const [confirm, setConfirm] = useState(false);

  const missing = 'missing' in session ? session.missing : null;
  useEffect(() => {
    if (missing === 'local') navigate(`/game/${game.id}`, { replace: true });
    if (missing === 'lobby' && roomStore.room) navigate(`/room/${roomStore.room.snapshot.code}`, { replace: true });
    if (missing === 'room') {
      const last = roomStore.lastRoom();
      navigate(last?.role === 'guest' ? `/join/${last.code}` : `/game/${game.id}`, { replace: true });
    }
  }, [missing, game.id]);

  if ('missing' in session) {
    if (session.missing === 'closed' || session.missing === 'kicked' || session.missing === 'error') {
      const text = session.missing === 'kicked' ? 'The host removed you from this room.' : session.missing === 'closed' ? 'The host closed the room.' : session.error || 'Lost connection to the host.';
      return (
        <main className="screen" style={{ ['--tint' as string]: game.tint }}>
          <div className="column" style={{ minHeight: '80dvh', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
            <h1 className="title">{text}</h1>
            <Button size="lg" onClick={() => (roomStore.leave(), navigate('/'))}>
              Back to games
            </Button>
          </div>
        </main>
      );
    }
    return null;
  }

  const s = session as Session;
  const subtitle = s.online ? `Online · Room ${formatCode(s.code ?? '')}` : 'On this device';
  const leave = () => {
    if (s.online) roomStore.leave();
    navigate(`/game/${game.id}`);
  };

  return (
    <main className="screen game" style={{ ['--tint' as string]: game.tint }}>
      <GameIntro game={game} subtitle={s.online ? 'Online match' : 'Get ready'} />
      <div className="column">
        <TopBar
          title={game.title}
          subtitle={subtitle}
          onBack={() => setConfirm(true)}
          backLabel="Leave game"
          backIcon="close"
          right={
            s.online && s.toLobby ? (
              <Button size="icon" variant="ghost" className="bg-card text-foreground" aria-label="Back to lobby" onClick={() => s.toLobby?.()}>
                <Icon name="players" size={18} />
              </Button>
            ) : undefined
          }
        />
        {game.id === 'connect-four' && <ConnectFourGame session={s} />}
        {game.id === 'checkers' && <CheckersGame session={s} />}
        {game.id === 'imposter' && <ImposterGame session={s} />}
      </div>
      <Toast notice={s.notice} />
      {confirm && (
        <Confirm
          title={s.online ? (s.isHost ? 'End the game for everyone?' : 'Leave this game?') : 'Leave this game?'}
          body={s.online ? (s.isHost ? 'You are the host: leaving closes the room.' : 'You can rejoin with the room code while the game is on.') : 'Your progress stays here until you start a new game.'}
          confirm="Leave"
          danger
          onCancel={() => setConfirm(false)}
          onConfirm={leave}
        />
      )}
    </main>
  );
}
