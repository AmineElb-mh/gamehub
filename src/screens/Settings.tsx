import { useState } from 'react';
import { Brand, DeskNav, Switch, TabBar } from '../components/ui';
import { cleanName } from '../net/room';
import { Settings as S, updateSettings, useSettings } from '../lib/settings';

export function Settings() {
  const s = useSettings();
  const [name, setName] = useState(s.name);
  return (
    <main className="screen with-tabs">
      <div className="wide">
        <header className="home-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 40 }}>
            <Brand />
            <DeskNav current="settings" />
          </div>
        </header>
        <div className="column" style={{ margin: 0, maxWidth: 560 }}>
          <h1 className="title">Settings</h1>

          <div className="field">
            <label htmlFor="settings-name">Your name</label>
            <input
              id="settings-name"
              className="input"
              value={name}
              maxLength={20}
              placeholder="How friends will see you"
              autoComplete="nickname"
              onChange={(e) => setName(e.target.value)}
              onBlur={() => updateSettings({ name: name.trim() ? cleanName(name) : '' })}
            />
            <span className="small">Used for online rooms and filled in when you set up a game.</span>
          </div>

          <div className="card" style={{ borderRadius: 24, overflow: 'hidden' }}>
            <div className="toggle-row">
              <div>
                <b style={{ fontSize: 15 }}>Sounds</b>
                <div className="small">Soft clicks for drops, moves and wins</div>
              </div>
              <Switch label="Sounds" checked={s.sounds} onChange={(v) => updateSettings({ sounds: v })} />
            </div>
            <div className="toggle-row" style={{ borderTop: '1px solid var(--line)' }}>
              <div>
                <b style={{ fontSize: 15 }}>Vibration</b>
                <div className="small">On phones that support it</div>
              </div>
              <Switch label="Vibration" checked={s.haptics} onChange={(v) => updateSettings({ haptics: v })} />
            </div>
          </div>

          <div className="field">
            <span className="label">Motion</span>
            <div className="segmented" role="group" aria-label="Motion">
              {(
                [
                  ['system', 'Like my device'],
                  ['full', 'Full'],
                  ['reduced', 'Reduced'],
                ] as [S['motion'], string][]
              ).map(([v, label]) => (
                <button key={v} aria-pressed={s.motion === v} onClick={() => updateSettings({ motion: v })}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: 16, borderRadius: 24 }}>
            <b style={{ fontSize: 15 }}>About GAME HUB</b>
            <p className="small" style={{ marginTop: 6, lineHeight: 1.5 }}>
              Connect Four, Checkers and Imposter. Play on one device, or online where each player uses their own phone. Online rooms connect devices directly; no account and no stored data. Tip: add GAME HUB to your Home Screen for a full-screen app.
            </p>
          </div>
        </div>
      </div>
      <TabBar current="settings" />
    </main>
  );
}
