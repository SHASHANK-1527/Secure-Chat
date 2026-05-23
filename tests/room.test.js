process.env.MAX_ROOM_OCCUPANCY = '3';

const { joinRoom, leaveRoom, getRoom, broadcast, getOccupants, getRoomForUser } = require('../server/lib/roomManager');

const mockWs = () => ({ readyState: 1, send: jest.fn() });

describe('roomManager', () => {
  test('creates a room when first user joins', () => {
    const ws = mockWs();
    joinRoom('ROOM0001', 'alice', ws);
    expect(getRoom('ROOM0001')).toBeDefined();
    expect(getOccupants('ROOM0001')).toContain('alice');
  });

  test('second user joins existing room', () => {
    const ws1 = mockWs();
    const ws2 = mockWs();
    joinRoom('ROOM0002', 'alice', ws1);
    joinRoom('ROOM0002', 'bob', ws2);
    expect(getOccupants('ROOM0002').length).toBe(2);
  });

  test('rejects join when room is full', () => {
    const ws1 = mockWs();
    const ws2 = mockWs();
    const ws3 = mockWs();
    const ws4 = mockWs();
    joinRoom('ROOM0003', 'u1', ws1);
    joinRoom('ROOM0003', 'u2', ws2);
    joinRoom('ROOM0003', 'u3', ws3);
    expect(() => joinRoom('ROOM0003', 'u4', ws4)).toThrow('ROOM_FULL');
  });

  test('removes user on leaveRoom', () => {
    const ws = mockWs();
    joinRoom('ROOM0004', 'alice', ws);
    leaveRoom('ROOM0004', 'alice');
    expect(getOccupants('ROOM0004').length).toBe(0);
  });

  test('room is deleted when last user leaves', () => {
    const ws = mockWs();
    joinRoom('ROOM0005', 'alice', ws);
    leaveRoom('ROOM0005', 'alice');
    expect(getRoom('ROOM0005')).toBeUndefined();
  });

  test('broadcast sends to all members except sender', () => {
    const [a, b, c] = [mockWs(), mockWs(), mockWs()];
    joinRoom('ROOM0006', 'alice', a);
    joinRoom('ROOM0006', 'bob', b);
    joinRoom('ROOM0006', 'carol', c);
    broadcast('ROOM0006', { type: 'MESSAGE', content: 'hi' }, 'alice');
    expect(a.send).not.toHaveBeenCalled();
    expect(b.send).toHaveBeenCalledTimes(1);
    expect(c.send).toHaveBeenCalledTimes(1);
  });

  test('two rooms do not share messages', () => {
    const [wa, wb] = [mockWs(), mockWs()];
    joinRoom('ROOMAAA', 'alice', wa);
    joinRoom('ROOMBBB', 'bob', wb);
    broadcast('ROOMAAA', { content: 'hello' });
    expect(wb.send).not.toHaveBeenCalled();
  });

  test('getRoomForUser returns correct room and username', () => {
    const ws = mockWs();
    joinRoom('ROOM0008', 'alice', ws);
    expect(getRoomForUser(ws)).toEqual({ roomId: 'ROOM0008', username: 'alice' });
  });

  test('getRoomForUser returns null for unknown ws', () => {
    expect(getRoomForUser(mockWs())).toBeNull();
  });
});
