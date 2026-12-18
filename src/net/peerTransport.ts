import Peer, { DataConnection, PeerOptions } from 'peerjs';
import { CodeTakenError, Conn, HostTransport, NetworkError, RoomNotFoundError, Transport } from './transport';

const PREFIX = 'gamehub-v1-';
const TIMEOUT = 15_000;

function peerOptions(): PeerOptions {
  const env = import.meta.env;
  const opts: PeerOptions = { debug: 0 };
  if (env.VITE_PEER_HOST) {
    opts.host = env.VITE_PEER_HOST;
    opts.port = Number(env.VITE_PEER_PORT || 443);
    opts.path = env.VITE_PEER_PATH || '/';
    opts.secure = env.VITE_PEER_SECURE ? env.VITE_PEER_SECURE === 'true' : opts.port === 443;
  }
  return opts;
}

function wrap(dc: DataConnection): Conn {
  const closeCbs: (() => void)[] = [];
  let closed = false;
  const fireClose = () => {
    if (closed) return;
    closed = true;
    closeCbs.forEach((cb) => cb());
  };
  dc.on('close', fireClose);
  dc.on('error', fireClose);
  dc.peerConnection?.addEventListener?.('connectionstatechange', () => {
    const st = dc.peerConnection?.connectionState;
    if (st === 'failed' || st === 'closed') fireClose();
  });
  return {
    send(msg) {
      if (!closed && dc.open) dc.send(msg);
    },
    onMessage: (cb) => void dc.on('data', (d) => cb(d)),
    onClose: (cb) => void closeCbs.push(cb),
    close() {
      dc.close();
      fireClose();
    },
  };
}

function withTimeout<T>(p: Promise<T>, onTimeout: () => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      onTimeout();
      reject(new NetworkError());
    }, TIMEOUT);
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });
}

export const peerTransport: Transport = {
  host(code) {
    const peer = new Peer(PREFIX + code, peerOptions());
    const opened = new Promise<HostTransport>((resolve, reject) => {
      let onConn: (c: Conn) => void = () => {};
      peer.on('open', () =>
        resolve({
          onConnection: (cb) => void (onConn = cb),
          close: () => peer.destroy(),
        }),
      );
      peer.on('connection', (dc) => {
        dc.on('open', () => onConn(wrap(dc)));
      });
      peer.on('disconnected', () => {
        // Lost the signalling server only: existing games keep running peer to peer; reconnect so new players can join.
        if (!peer.destroyed) setTimeout(() => !peer.destroyed && peer.reconnect(), 1000);
      });
      peer.on('error', (err) => {
        const type = (err as { type?: string }).type;
        if (type === 'unavailable-id') {
          peer.destroy();
          reject(new CodeTakenError());
        } else if (!peer.open) {
          peer.destroy();
          reject(new NetworkError());
        }
      });
    });
    return withTimeout(opened, () => peer.destroy());
  },

  join(code) {
    const peer = new Peer(peerOptions());
    const joined = new Promise<Conn>((resolve, reject) => {
      peer.on('open', () => {
        const dc = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        dc.on('open', () => {
          const conn = wrap(dc);
          conn.onClose(() => setTimeout(() => peer.destroy(), 500));
          resolve(conn);
        });
      });
      peer.on('error', (err) => {
        const type = (err as { type?: string }).type;
        peer.destroy();
        reject(type === 'peer-unavailable' ? new RoomNotFoundError() : new NetworkError());
      });
    });
    return withTimeout(joined, () => peer.destroy());
  },
};
