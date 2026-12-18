import { useMemo } from 'react';
import { GameGlyph } from '../components/Covers';
import { AppHeader, Avatar, GameCard, TabBar } from '../components/common';
import { Button } from '@/components/ui/button';
import { gameById, GAMES } from '../games/registry';
import { ago, getRecent } from '../lib/recent';
import { href } from '../lib/router';
import { useSettings } from '../lib/settings';

function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function Home() {
  const { name } = useSettings();
  const recent = useMemo(() => getRecent().slice(0, 2), []);
  return (
    <main className="screen with-tabs">
      <div className="wide">
        <AppHeader current="play">
          <Button asChild variant="secondary" size="sm" className="desk-only">
            <a href={href('/rooms')}>Join a room</a>
          </Button>
          <a className="avatar-btn" href={href('/settings')} aria-label="Profile and settings">
            {name ? <Avatar name={name} index={0} size={42} /> : <span aria-hidden="true">?</span>}
          </a>
        </AppHeader>

        <section className="home-hero">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: '1 1 480px' }}>
            <p className="muted" style={{ fontSize: 15, fontWeight: 500 }}>
              {greeting()}
              {name ? `, ${name}` : ''}
            </p>
            <h1 className="display">What are we playing today?</h1>
          </div>
          {recent.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: '0 1 460px' }}>
              <h2 className="eyebrow">Jump back in</h2>
              <div className="recent-grid">
                {recent.map((r) => {
                  const g = gameById(r.gameId);
                  if (!g) return null;
                  return (
                    <a key={r.gameId} className="recent" href={href(`/game/${r.gameId}`)}>
                      <GameGlyph id={r.gameId} />
                      <span style={{ minWidth: 0 }}>
                        <b>{g.title}</b>
                        <span>
                          {r.label} · {ago(r.at)}
                        </span>
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="status-line">
            <h2 className="h2">All games</h2>
            <span className="small">3 games · Local or online</span>
          </div>
          <div className="games-grid">
            {GAMES.map((g) => (
              <GameCard key={g.id} game={g} to={`/game/${g.id}`} />
            ))}
          </div>
        </section>
      </div>
      <TabBar current="play" />
    </main>
  );
}
