import { useId } from 'react';
import { GameId } from '../games/types';

/** Game artwork, drawn in SVG/CSS so it stays sharp at any size and needs no downloads. */
export function ConnectFourCover() {
  const u = useId().replace(/:/g, '');
  const empty = [
    [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0],
    [0, 1], [1, 1], [3, 1], [4, 1], [5, 1],
    [0, 2], [3, 2], [4, 2], [5, 2],
    [4, 3], [5, 3],
    [5, 4],
  ];
  const yellow = [[2, 1], [2, 2], [0, 3], [3, 3], [1, 4], [3, 4]];
  const red = [[1, 2], [1, 3], [2, 3], [0, 4], [2, 4], [4, 4]];
  const at = ([c, r]: number[]) => ({ cx: 32 + c * 43, cy: 32 + r * 43 });
  return (
    <div className="cover">
      <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMin slice" role="img" aria-label="A tilted Connect Four board with red and yellow discs">
        <defs>
          <radialGradient id={`${u}bg`} cx="0.72" cy="0.18" r="0.95">
            <stop offset="0" stopColor="#5A1E24" />
            <stop offset="0.45" stopColor="#22100F" />
            <stop offset="1" stopColor="#0B0B0F" />
          </radialGradient>
          <radialGradient id={`${u}warm`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#F5B83D" stopOpacity="0.35" />
            <stop offset="1" stopColor="#F5B83D" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${u}r`} cx="0.36" cy="0.3" r="0.75">
            <stop offset="0" stopColor="#FF9A8E" />
            <stop offset="0.45" stopColor="#E5484D" />
            <stop offset="1" stopColor="#8E1C27" />
          </radialGradient>
          <radialGradient id={`${u}y`} cx="0.36" cy="0.3" r="0.75">
            <stop offset="0" stopColor="#FFE9A8" />
            <stop offset="0.45" stopColor="#F5B83D" />
            <stop offset="1" stopColor="#A86614" />
          </radialGradient>
          <linearGradient id={`${u}board`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2C2C36" />
            <stop offset="1" stopColor="#18181F" />
          </linearGradient>
          <filter id={`${u}sh`} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#000" floodOpacity="0.6" />
          </filter>
          <filter id={`${u}blur`}>
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <rect width="400" height="500" fill={`url(#${u}bg)`} />
        <circle cx="300" cy="80" r="150" fill={`url(#${u}warm)`} />
        <g transform="translate(66 92) rotate(-11 140 118)" filter={`url(#${u}sh)`}>
          <rect width="279" height="236" rx="24" fill={`url(#${u}board)`} stroke="rgba(255,255,255,0.08)" />
          {empty.map((p) => <circle key={`e${p}`} {...at(p)} r="16" fill="#0D0D12" />)}
          {yellow.map((p) => <circle key={`y${p}`} {...at(p)} r="16" fill={`url(#${u}y)`} />)}
          {red.map((p) => <circle key={`r${p}`} {...at(p)} r="16" fill={`url(#${u}r)`} />)}
        </g>
        <g filter={`url(#${u}sh)`}>
          <circle cx="318" cy="62" r="40" fill={`url(#${u}y)`} />
          <circle cx="318" cy="62" r="28" fill="none" stroke="#7A4A0E" strokeOpacity="0.35" strokeWidth="2" />
        </g>
        <g filter={`url(#${u}blur)`} opacity="0.9">
          <circle cx="52" cy="352" r="58" fill={`url(#${u}r)`} />
        </g>
      </svg>
    </div>
  );
}

const CK_LAYOUT = ['.i.i.i.i', 'i.i...i.', '.i...i.i', '........', '...v.i..', 'v...v.V.', '.v.v.v.v', 'v.v...v.'];

export function CheckersCover() {
  return (
    <div className="cover ck-cover" role="img" aria-label="A checkerboard in perspective with violet and ivory pieces">
      <div className="ck-cover-glow" />
      <div className="ck-cover-board">
        <div className="ck-cover-grid">
          {CK_LAYOUT.flatMap((row, r) =>
            row.split('').map((ch, c) => (
              <i key={`${r}-${c}`} style={{ background: (r + c) % 2 ? '#1B1E30' : '#3A4266' }}>
                {ch !== '.' && <b className={ch === 'i' ? 'pc-ivory' : 'pc-violet'} />}
              </i>
            )),
          )}
        </div>
      </div>
      <div
        className="pc-violet"
        style={{ position: 'absolute', right: '9%', top: '8%', width: 70, height: 70, borderRadius: '50%', boxShadow: '0 8px 0 #2F2766, 0 24px 30px rgba(0,0,0,0.6)' }}
      />
    </div>
  );
}

const Figure = (props: { transform: string; fill: string; stroke?: string }) => (
  <g transform={props.transform}>
    <circle r="30" fill={props.fill} stroke={props.stroke} strokeWidth={props.stroke ? 1.6 : 0} />
    <path d="M-72 260V110C-72 62-42 44 0 44s72 18 72 66v150z" fill={props.fill} stroke={props.stroke} strokeWidth={props.stroke ? 1.6 : 0} />
  </g>
);

export function ImposterCover() {
  const u = useId().replace(/:/g, '');
  return (
    <div className="cover">
      <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMin slice" role="img" aria-label="Shadowy figures; the one in the middle is outlined in cold blue light">
        <defs>
          <radialGradient id={`${u}bg`} cx="0.5" cy="0.3" r="0.85">
            <stop offset="0" stopColor="#3E1F66" />
            <stop offset="0.5" stopColor="#170E2C" />
            <stop offset="1" stopColor="#0B0B0F" />
          </radialGradient>
          <radialGradient id={`${u}glow`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#3E8BFF" stopOpacity="0.75" />
            <stop offset="0.55" stopColor="#5B4BE0" stopOpacity="0.25" />
            <stop offset="1" stopColor="#8E4EC6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${u}rim`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9CC2FF" />
            <stop offset="0.5" stopColor="#3E8BFF" />
            <stop offset="1" stopColor="#8E4EC6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${u}fade`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2A1C42" />
            <stop offset="1" stopColor="#120C1E" />
          </linearGradient>
        </defs>
        <rect width="400" height="500" fill={`url(#${u}bg)`} />
        <g opacity="0.7">
          <Figure transform="translate(62 214) scale(0.72)" fill={`url(#${u}fade)`} />
          <Figure transform="translate(338 214) scale(0.72)" fill={`url(#${u}fade)`} />
        </g>
        <Figure transform="translate(124 200) scale(0.88)" fill="#1A1230" />
        <Figure transform="translate(276 200) scale(0.88)" fill="#1A1230" />
        <ellipse cx="200" cy="200" rx="150" ry="140" fill={`url(#${u}glow)`} />
        <Figure transform="translate(200 168) scale(1.22)" fill="#060609" stroke={`url(#${u}rim)`} />
        <g fill="#fff" opacity="0.5">
          <circle cx="70" cy="70" r="1.2" />
          <circle cx="330" cy="54" r="1" />
          <circle cx="300" cy="120" r="1.4" />
          <circle cx="110" cy="130" r="0.9" />
          <circle cx="240" cy="40" r="1" />
        </g>
      </svg>
    </div>
  );
}

export function Cover({ id }: { id: GameId }) {
  if (id === 'connect-four') return <ConnectFourCover />;
  if (id === 'checkers') return <CheckersCover />;
  return <ImposterCover />;
}

export function GameGlyph({ id, size = 44 }: { id: GameId; size?: number }) {
  if (id === 'connect-four')
    return (
      <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
        <rect width="44" height="44" rx="12" fill="#2A1316" />
        <circle cx="16" cy="26" r="8" fill="#E5484D" />
        <circle cx="28" cy="18" r="8" fill="#F5B83D" />
      </svg>
    );
  if (id === 'checkers')
    return (
      <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
        <rect width="44" height="44" rx="12" fill="#1A1D33" />
        <rect x="10" y="10" width="12" height="12" fill="#394165" />
        <rect x="22" y="22" width="12" height="12" fill="#394165" />
        <circle cx="28" cy="16" r="6" fill="#8B7FD9" />
        <circle cx="16" cy="28" r="6" fill="#DCD8EA" />
      </svg>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
      <rect width="44" height="44" rx="12" fill="#1E1433" />
      <circle cx="22" cy="17" r="6" fill="#8FB4FF" />
      <path d="M10 38c0-8 5-12 12-12s12 4 12 12z" fill="#8FB4FF" />
    </svg>
  );
}
