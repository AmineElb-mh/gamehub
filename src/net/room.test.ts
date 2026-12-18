import { describe, expect, it } from 'vitest';
import { GuestRoom, HostRoom, makeCode, RoomSnapshot } from './room';
import { memoryHub } from './transport';
import { realCtx } from '../games/types';
import type { C4State } from '../games/connectFour/engine';
import type { ImpView } from '../games/imposter/engine';

const tick = () => new Promise((r) => setTimeout(r, 5));
let n = 0;
const code = () => 'ROOM' + String(++n).padStart(2, '0');

async function setup(gameId: 'connect-four' | 'imposter', guests: string[]) {
  const hub = memoryHub();
  const host = await HostRoom.create(hub, gameId, { id: 'h', name: 'Host' }, code, realCtx);
  const rooms: GuestRoom[] = [];
  for (const g of guests) rooms.push(await GuestRoom.join(hub, host.snapshot.code, { id: g, name: g.toUpperCase() }));
  await tick();
  return { hub, host, rooms };
}

describe('Online rooms', () => {
  it('lets guests join a lobby and see everyone', async () => {
    const { host, rooms } = await setup('imposter', ['a', 'b']);
    expect(host.snapshot.members.map((m) => m.name)).toEqual(['Host', 'A', 'B']);
    expect(rooms[1].snapshot.status).toBe('lobby');
    expect(rooms[1].snapshot.gameId).toBe('imposter');
    expect(rooms[0].snapshot.members).toHaveLength(3);
  });

  it('refuses a join to a full room or a room that does not exist', async () => {
    const { hub, host } = await setup('connect-four', ['a']);
    const late = await GuestRoom.join(hub, host.snapshot.code, { id: 'c', name: 'C' });
    await tick();
    expect(late.snapshot.status).toBe('error');
    expect(late.snapshot.error).toMatch(/full/);
    await expect(GuestRoom.join(hub, 'NOPE00', { id: 'x', name: 'X' })).rejects.toThrow(/No room/);
  });

  it('only starts with enough players', async () => {
    const { host } = await setup('imposter', ['a']);
    expect(host.canStart()).toMatch(/3 players/);
    expect(() => host.start()).toThrow();
  });

  it('plays Connect Four: the host checks turns and both sides see the same board', async () => {
    const { host, rooms } = await setup('connect-four', ['g']);
    const guest = rooms[0];
    host.start();
    await tick();
    expect(guest.snapshot.status).toBe('playing');
    expect(guest.snapshot.seat).toBe(1);
    guest.act({ type: 'drop', col: 0 }); // not their turn
    await tick();
    expect(guest.snapshot.notice?.text).toMatch(/turn/);
    host.act({ type: 'drop', col: 3 });
    await tick();
    guest.act({ type: 'drop', col: 3 });
    await tick();
    const hv = host.snapshot.view as C4State;
    const gv = guest.snapshot.view as C4State;
    expect(gv.board).toEqual(hv.board);
    expect(hv.board[5][3]).toBe(0);
    expect(hv.board[4][3]).toBe(1);
  });

  it('keeps Imposter secrets per player', async () => {
    const { host, rooms } = await setup('imposter', ['a', 'b', 'c']);
    host.start({ minutes: 1, category: 'Animals' });
    await tick();
    const all: { snapshot: RoomSnapshot }[] = [host, ...rooms];
    const views = all.map((r) => r.snapshot.view as ImpView);
    const imposters = views.filter((v) => v.word === null);
    expect(imposters).toHaveLength(1);
    const crew = views.filter((v) => v.word !== null);
    expect(new Set(crew.map((v) => v.word)).size).toBe(1);
    expect(crew.every((v) => v.imposter === null)).toBe(true);
  });

  it('runs a full Imposter round across four devices', async () => {
    const { host, rooms } = await setup('imposter', ['a', 'b', 'c']);
    host.start({ minutes: 1, category: 'Food' });
    await tick();
    const all = [host, ...rooms];
    all.forEach((r) => r.act({ type: 'seen' }));
    await tick();
    expect((rooms[2].snapshot.view as ImpView).phase).toBe('discuss');
    rooms[0].act({ type: 'startVote' });
    await tick();
    const impSeat = all.findIndex((r) => (r.snapshot.view as ImpView).word === null);
    all.forEach((r, i) => r.act({ type: 'vote', target: i === impSeat ? (impSeat + 1) % 4 : impSeat }));
    await tick();
    const v = rooms[1].snapshot.view as ImpView;
    expect(v.phase).toBe('result');
    expect(v.caught).toBe(true);
    expect(v.imposter).toBe(impSeat);
  });

  it('lets the host kick someone from the lobby', async () => {
    const { host, rooms } = await setup('imposter', ['a', 'b']);
    host.kick('a');
    await tick();
    expect(rooms[0].snapshot.status).toBe('kicked');
    expect(host.snapshot.members.map((m) => m.id)).toEqual(['h', 'b']);
    expect(rooms[1].snapshot.members).toHaveLength(2);
  });

  it('lets a dropped player rejoin their seat mid-game', async () => {
    const { hub, host, rooms } = await setup('connect-four', ['g']);
    host.start();
    await tick();
    rooms[0]['conn'].close();
    await tick();
    expect(host.snapshot.members[1].online).toBe(false);
    const back = await GuestRoom.join(hub, host.snapshot.code, { id: 'g', name: 'G' });
    await tick();
    expect(back.snapshot.status).toBe('playing');
    expect(back.snapshot.seat).toBe(1);
    expect(host.snapshot.members[1].online).toBe(true);
  });

  it('tells guests when the host closes the room', async () => {
    const { host, rooms } = await setup('connect-four', ['g']);
    host.leave();
    await tick();
    await new Promise((r) => setTimeout(r, 250));
    expect(rooms[0].snapshot.status).toBe('closed');
  });

  it('makes readable 6-character codes', () => {
    const c = makeCode();
    expect(c).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  });
});
