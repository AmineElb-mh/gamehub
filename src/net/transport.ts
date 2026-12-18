/** A message channel between the host and one guest. Messages are plain JSON-able objects. */
export interface Conn {
  send(msg: unknown): void;
  onMessage(cb: (msg: unknown) => void): void;
  onClose(cb: () => void): void;
  close(): void;
}

export interface HostTransport {
  onConnection(cb: (conn: Conn) => void): void;
  close(): void;
}

export interface Transport {
  /** Claim a room code. Rejects with CodeTakenError if someone already has it. */
  host(code: string): Promise<HostTransport>;
  /** Connect to the host of a room. Rejects with RoomNotFoundError if nobody hosts it. */
  join(code: string): Promise<Conn>;
}

export class CodeTakenError extends Error {
  constructor() {
    super('That room code is already in use');
    this.name = 'CodeTakenError';
  }
}

export class RoomNotFoundError extends Error {
  constructor() {
    super('No room with that code. Check the code and try again.');
    this.name = 'RoomNotFoundError';
  }
}

export class NetworkError extends Error {
  constructor(message = 'Could not reach the game server. Check your connection and try again.') {
    super(message);
    this.name = 'NetworkError';
  }
}

/** In-memory transport, for tests. Every instance created from one hub can reach the others. */
export function memoryHub() {
  const hosts = new Map<string, (conn: Conn) => void>();
  const pair = (): [Conn, Conn] => {
    const ends = [0, 1].map(() => ({ msg: [] as ((m: unknown) => void)[], close: [] as (() => void)[], open: true }));
    const make = (me: number): Conn => ({
      send(m) {
        const other = ends[1 - me];
        if (!ends[me].open) return;
        const copy = JSON.parse(JSON.stringify(m));
        queueMicrotask(() => other.msg.forEach((cb) => cb(copy)));
      },
      onMessage: (cb) => void ends[me].msg.push(cb),
      onClose: (cb) => void ends[me].close.push(cb),
      close() {
        if (!ends[me].open) return;
        ends[0].open = ends[1].open = false;
        queueMicrotask(() => ends.forEach((e) => e.close.forEach((cb) => cb())));
      },
    });
    return [make(0), make(1)];
  };
  const transport: Transport = {
    async host(code) {
      if (hosts.has(code)) throw new CodeTakenError();
      let handler: (conn: Conn) => void = () => {};
      hosts.set(code, (c) => handler(c));
      return {
        onConnection: (cb) => void (handler = cb),
        close: () => void hosts.delete(code),
      };
    },
    async join(code) {
      const h = hosts.get(code);
      if (!h) throw new RoomNotFoundError();
      const [guestEnd, hostEnd] = pair();
      h(hostEnd);
      return guestEnd;
    },
  };
  return transport;
}
