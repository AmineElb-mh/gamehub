import { useState } from 'react';
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { AppHeader, TabBar } from '../components/common';
import { cleanName } from '../net/room';
import { Settings as S, updateSettings, useSettings } from '../lib/settings';

const MOTION: [S['motion'], string][] = [
  ['system', 'Like my device'],
  ['full', 'Full'],
  ['reduced', 'Reduced'],
];

function ToggleRow({ id, title, hint, checked, onChange, first }: { id: string; title: string; hint: string; checked: boolean; onChange: (v: boolean) => void; first?: boolean }) {
  return (
    <div className={`flex min-h-[60px] items-center justify-between gap-4 px-4 py-2.5 ${first ? '' : 'border-t border-border'}`}>
      <div>
        <Label htmlFor={id} className="text-[15px] font-bold text-foreground">
          {title}
        </Label>
        <div className="text-[13px] text-muted-foreground">{hint}</div>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

export function Settings() {
  const s = useSettings();
  const [name, setName] = useState(s.name);
  return (
    <main className="screen with-tabs">
      <div className="wide">
        <AppHeader current="settings" />
        <div className="column" style={{ margin: 0, maxWidth: 560 }}>
          <h1 className="title">Settings</h1>

          <div className="flex flex-col gap-2">
            <Label htmlFor="settings-name">Your name</Label>
            <Input
              id="settings-name"
              value={name}
              maxLength={20}
              placeholder="How friends will see you"
              autoComplete="nickname"
              onChange={(e) => setName(e.target.value)}
              onBlur={() => updateSettings({ name: name.trim() ? cleanName(name) : '' })}
            />
            <span className="text-[13px] text-muted-foreground">Used for online rooms and filled in when you set up a game.</span>
          </div>

          <Card className="overflow-hidden">
            <ToggleRow id="sounds" first title="Sounds" hint="Soft clicks for drops, moves and wins" checked={s.sounds} onChange={(v) => updateSettings({ sounds: v })} />
            <ToggleRow id="haptics" title="Vibration" hint="On phones that support it" checked={s.haptics} onChange={(v) => updateSettings({ haptics: v })} />
          </Card>

          <div className="flex flex-col gap-2">
            <Label id="motion-label">Motion</Label>
            <ToggleGroup type="single" aria-labelledby="motion-label" value={s.motion} onValueChange={(v) => v && updateSettings({ motion: v as S['motion'] })}>
              {MOTION.map(([v, label]) => (
                <ToggleGroupItem key={v} value={v}>
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <Card>
            <CardContent className="flex flex-col gap-1.5 p-4">
              <CardTitle className="text-[15px]">About GAME HUB</CardTitle>
              <CardDescription className="leading-relaxed">
                Connect Four, Checkers and Imposter. Play on one device, or online where each player uses their own phone. Online rooms connect devices directly; no account and no stored data. Tip: add GAME HUB to your Home Screen for a full-screen app.
              </CardDescription>
            </CardContent>
          </Card>
        </div>
      </div>
      <TabBar current="settings" />
    </main>
  );
}
