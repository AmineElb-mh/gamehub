import { ReactNode, useEffect, useState } from 'react';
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

export function TabBar({ current }: { current: Tab }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <a key={t.id} className="tab" href={href(t.path)} aria-current={t.id === current ? 'page' : undefined}>
          <Icon name={t.icon} size={22} />
          {t.label}
        </a>
      ))}
    </nav>
  );
}

export function DeskNav({ current }: { current: Tab }) {
  return (
    <nav className="desk-nav" aria-label="Main">
      {TABS.map((t) => (
        <a key={t.id} href={href(t.path)} aria-current={t.id === current ? 'page' : undefined}>
          {t.id === 'play' ? 'Games' : t.label}
        </a>
      ))}
    </nav>
  );
}

export function TopBar({ title, subtitle, onBack, backLabel = 'Back', backIcon = 'back', right }: { title?: ReactNode; subtitle?: ReactNode; onBack?: () => void; backLabel?: string; backIcon?: 'back' | 'close'; right?: ReactNode }) {
  return (
    <header className="topbar">
      {onBack ? (
        <button className="icon-btn" onClick={onBack} aria-label={backLabel}>
          <Icon name={backIcon} size={backIcon === 'close' ? 18 : 20} strokeWidth={2.2} />
        </button>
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

export function Avatar({ name, index, size = 36 }: { name: string; index: number; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, background: AVATAR_COLORS[index % AVATAR_COLORS.length], fontSize: size * 0.4 }} aria-hidden="true">
      {(name.trim()[0] || '?').toUpperCase()}
    </span>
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
        <span className="body" style={{ fontSize: 15 }}>
          {game.tagline}
        </span>
        <span className="gcard-foot">
          <span className="pill">
            <Icon name="players" size={15} />
            {game.playersLabel}
          </span>
          <span className="gcard-play">Play</span>
        </span>
      </div>
    </a>
  );
}

export function Toast({ notice }: { notice: { text: string; n: number } | null }) {
  const [shown, setShown] = useState<{ text: string; n: number } | null>(null);
  useEffect(() => {
    if (!notice) return;
    setShown(notice);
    const t = setTimeout(() => setShown(null), 2400);
    return () => clearTimeout(t);
  }, [notice]);
  if (!shown) return null;
  return (
    <div className="toast" role="status" key={shown.n}>
      {shown.text}
    </div>
  );
}

export function Confirm({ title, body, confirm, onConfirm, onCancel, danger }: { title: string; body?: string; confirm: string; onConfirm: () => void; onCancel: () => void; danger?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onCancel]);
  return (
    <div className="scrim" onClick={onCancel}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="dlg-title" className="h2">
          {title}
        </h2>
        {body && <p className="body">{body}</p>}
        <div className="actions-row" style={{ marginTop: 8 }}>
          <button className="btn" onClick={onCancel} autoFocus>
            Cancel
          </button>
          <button className={danger ? 'btn danger' : 'btn primary'} onClick={onConfirm}>
            {confirm}
          </button>
        </div>
      </div>
    </div>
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

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className="switch" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />;
}

export function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}
