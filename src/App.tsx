import { ReactElement, useEffect } from 'react';
import { gameById } from './games/registry';
import { useRoute, navigate } from './lib/router';
import { normalizeCode } from './net/room';
import { GameSetup } from './screens/GameSetup';
import { Home } from './screens/Home';
import { JoinByLink, Lobby } from './screens/Lobby';
import { Play } from './screens/Play';
import { Rooms } from './screens/Rooms';
import { Settings } from './screens/Settings';
import { Toaster } from '@/components/ui/sonner';

export function App() {
  const route = useRoute();
  const key = route.join('/');
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);

  const [first, a, b] = route;
  let screen: ReactElement | null = null;
  if (!first) screen = <Home />;
  else if (first === 'rooms') screen = <Rooms />;
  else if (first === 'settings') screen = <Settings />;
  else if (first === 'game' && gameById(a)) screen = <GameSetup key={a} game={gameById(a)!} />;
  else if (first === 'play' && gameById(a) && (b === 'local' || b === 'online')) screen = <Play key={a + b} game={gameById(a)!} mode={b} />;
  else if (first === 'room' && a) screen = <Lobby key={a} code={normalizeCode(a)} />;
  else if (first === 'join' && a) screen = <JoinByLink key={a} code={normalizeCode(a)} />;

  useEffect(() => {
    if (!screen) navigate('/', { replace: true });
  }, [screen]);

  return (
    <>
      <div key={key}>{screen}</div>
      <Toaster />
    </>
  );
}
