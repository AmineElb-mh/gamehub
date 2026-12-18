import { useSyncExternalStore } from 'react';

/** Hash routes (#/game/checkers) work on any static host, GitHub Pages included. */
const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const read = () => window.location.hash.replace(/^#\/?/, '');

export function useRoute(): string[] {
  const hash = useSyncExternalStore(subscribe, read, () => '');
  return hash.split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
}

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const target = '#' + (path.startsWith('/') ? path : '/' + path);
  if (opts.replace) {
    history.replaceState(null, '', target);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = target;
  }
}

export const href = (path: string) => '#' + (path.startsWith('/') ? path : '/' + path);
