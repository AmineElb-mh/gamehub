import { ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { Avatar as AvatarRoot, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { GameMeta } from '../games/registry';
import { href } from '../lib/router';
import { reducedMotion } from '../lib/settings';
import { Cover } from './Covers';
import { Icon } from './Icon';

export const AVATAR_COLORS = ['#C4B5FD', '#8FB4FF', '#F5B83D', '#7DD3C0', '#FCA5A5', '#E9D5FF', '#A9B6E8', '#FDE68A'];

export function Brand() {
  return (
    <a className="brand" href={href('/')} aria-label="GAME HUB home">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <rect width="28" height="28" rx="8" fill="#202027" />
        <circle cx="10" cy="10" r="3.2" fill="#E5484D" />
        <circle cx="18" cy="10" r="3.2" fill="#F5B83D" />
        <circle cx="10" cy="18" r="3.2" fill="#7C8FD6" />
        <circle cx="18" cy="18" r="3.2" fill="#9D6CE0" />
      </svg>
      <span className="brand-word">GAME HUB</span>
    </a>
  );
}

type Tab = 'play' | 'rooms' | 'settings';
const TABS: { id: Tab; label: string; path: string; icon: 'play' | 'rooms' | 'settings' }[] = [
  { id: 'play', label: 'Play', path: '/', icon: 'play' },
  { id: 'rooms', label: 'Rooms', path: '/rooms', icon: 'rooms' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: 'settings' },
];

/**
 * The phone tab bar. It is rendered straight into <body> so it stays fixed to the
 * screen: inside a screen, the page-transition animation would make "fixed" relative
 * to that screen instead of the viewport.
 */
export function TabBar({ current }: { current: Tab }) {
  return createPortal(
    <nav className="tabbar" aria-label="Main" data-testid="tabbar">
      {TABS.map((t) => (
        <a key={t.id} className="tab" href={href(t.path)} aria-current={t.id === current ? 'page' : undefined}>
          <Icon name={t.icon} size={22} />
          {t.label}
        </a>
      ))}
    </nav>,
    document.body,
  );
}

/** Top header of the main screens; sticks to the top while the page scrolls. */
export function AppHeader({ current, children }: { current: Tab; children?: ReactNode }) {
  return (
    <header className="app-header" data-testid="app-header">
      <div className="app-header-inner">
        <div className="flex items-center gap-10">
          <Brand />
          <nav className="desk-nav" aria-label="Sections">
            {TABS.map((t) => (
              <a key={t.id} href={href(t.path)} aria-current={t.id === current ? 'page' : undefined}>
                {t.id === 'play' ? 'Games' : t.label}
              </a>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">{children}</div>
      </div>
    </header>
  );
}

export function TopBar({ title, subtitle, onBack, backLabel = 'Back', backIcon = 'back', right }: { title?: ReactNode; subtitle?: ReactNode; onBack?: () => void; backLabel?: string; backIcon?: 'back' | 'close'; right?: ReactNode }) {
  return (
    <header className="topbar">
      {onBack ? (
        <Button size="icon" variant="ghost" className="bg-card text-foreground" onClick={onBack} aria-label={backLabel}>
          <Icon name={backIcon} size={backIcon === 'close' ? 18 : 20} strokeWidth={2.2} />
        </Button>
      ) : (
        <span />
      )}
      <div className="topbar-title">
        {title && <b>{title}</b>}
        {subtitle && <span>{subtitle}</span>}
      </div>
      {right ?? <span />}
    </header>
  );
}

export function Avatar({ name, index, size = 36, className }: { name: string; index: number; size?: number; className?: string }) {
  return (
    <AvatarRoot className={className} style={{ width: size, height: size }} aria-hidden="true">
      <AvatarFallback style={{ background: AVATAR_COLORS[index % AVATAR_COLORS.length], fontSize: size * 0.4 }}>{(name.trim()[0] || '?').toUpperCase()}</AvatarFallback>
    </AvatarRoot>
  );
}

export function GameCard({ game, to }: { game: GameMeta; to: string }) {
  return (
    <a className="gcard" href={href(to)} aria-label={`${game.title}. ${game.tagline} ${game.playersLabel}.`} data-testid={`card-${game.id}`}>
      <Cover id={game.id} />
      <div className="gcard-shade" />
      <div className="gcard-body">
        <span className="eyebrow" style={{ color: game.accent }}>
          {game.eyebrow}
        </span>
        <span className="gcard-title">{game.title}</span>
        <span className="body text-[15px]">{game.tagline}</span>
        <span className="gcard-foot">
          <Badge>
            <Icon name="players" size={15} />
            {game.playersLabel}
          </Badge>
          <span className="gcard-play">Play</span>
        </span>
      </div>
    </a>
  );
}

/** Shows a game's rejection message (for example "Not your turn") as a toast. */
export function Toast({ notice }: { notice: { text: string; n: number } | null }) {
  useEffect(() => {
    if (notice) toast(notice.text, { id: 'game-notice', duration: 2400 });
  }, [notice]);
  return null;
}

export function Confirm({ title, body, confirm, onConfirm, onCancel, danger }: { title: string; body?: string; confirm: string; onConfirm: () => void; onCancel: () => void; danger?: boolean }) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {body ? <AlertDialogDescription>{body}</AlertDialogDescription> : <AlertDialogDescription className="sr-only">{title}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction className={cn(danger && 'bg-destructive text-[#2a0808] hover:bg-destructive/90')} onClick={onConfirm}>
            {confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** A short title card when a game starts. Skipped when motion is reduced. */
export function GameIntro({ game, subtitle }: { game: GameMeta; subtitle: string }) {
  const [on, setOn] = useState(() => !reducedMotion());
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), 1600);
    return () => clearTimeout(t);
  }, [on]);
  if (!on) return null;
  return (
    <div className="intro" aria-hidden="true">
      <div className="intro-art">
        <Cover id={game.id} />
      </div>
      <div className="intro-title">
        <div className="eyebrow" style={{ color: game.accent }}>
          {subtitle}
        </div>
        <div className="display">{game.title}</div>
      </div>
    </div>
  );
}

export function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}
