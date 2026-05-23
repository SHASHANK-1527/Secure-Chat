const roomManager = require('./roomManager');
const logger = require('./logger');

function send(ws, obj) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(obj));
  }
}

function handleJoin(ws, data) {
  if (!data.roomId || !data.username?.trim()) {
    send(ws, { type: 'ERROR', code: 'INVALID_MESSAGE', message: 'roomId and username required' });
    ws.close(4000);
    return;
  }
  try {
    roomManager.joinRoom(data.roomId, data.username.trim(), ws, data.password || null);
  } catch (e) {
    if (e.message === 'ROOM_FULL') {
      send(ws, { type: 'ERROR', code: 'ROOM_FULL', message: 'Room is at maximum capacity' });
      return;
    }
    if (e.message === 'WRONG_PASSWORD') {
      send(ws, { type: 'ERROR', code: 'WRONG_PASSWORD', message: 'Incorrect room password' });
      ws.close(4000);
      return;
    }
    throw e;
  }
  const occupants = roomManager.getOccupants(data.roomId);
  roomManager.broadcast(data.roomId, { type: 'JOIN', username: data.username.trim(), roomId: data.roomId, currentOccupants: occupants });
  logger.logJoin(data.roomId, data.username.trim());
}

function handleMessage(ws, data) {
  if (!data.roomId || !data.content?.trim()) {
    send(ws, { type: 'ERROR', code: 'INVALID_MESSAGE', message: 'roomId and content required' });
    return;
  }
  const found = roomManager.getRoomForUser(ws);
  if (!found || found.roomId !== data.roomId.replace(/-/g, '')) {
    send(ws, { type: 'ERROR', code: 'INVALID_MESSAGE', message: 'You are not in that room' });
    return;
  }
  const payload = { type: 'MESSAGE', roomId: found.roomId, username: found.username, content: data.content.trim(), timestamp: new Date().toISOString() };
  roomManager.broadcast(found.roomId, payload, found.username);
  logger.logRelay(found.roomId, found.username, data.content.trim());
}

function handleConnection(ws, req) {
  ws.on('message', data => {
    let parsed;
    try {
      parsed = JSON.parse(data.toString());
    } catch (e) {
      logger.logWarn('Invalid JSON received');
      ws.close(4000, 'Invalid JSON');
      return;
    }

    if (!parsed.type || typeof parsed.type !== 'string') {
      logger.logWarn('Missing type field');
      ws.close(4000, 'Missing type');
      return;
    }

    switch (parsed.type) {
      case 'JOIN':
        handleJoin(ws, parsed);
        break;
      case 'MESSAGE':
        handleMessage(ws, parsed);
        break;
      default:
        logger.logWarn(`Unknown message type: ${parsed.type}`);
        ws.close(4000, 'Unknown message type');
    }
  });

  ws.on('close', () => {
    const found = roomManager.getRoomForUser(ws);
    if (!found) return;
    roomManager.leaveRoom(found.roomId, found.username);
    logger.logLeave(found.roomId, found.username);
    const remaining = roomManager.getOccupants(found.roomId);
    if (roomManager.getRoom(found.roomId) || remaining.length > 0) {
      roomManager.broadcast(found.roomId, { type: 'LEAVE', username: found.username, roomId: found.roomId, currentOccupants: remaining });
    }
  });

  ws.on('error', err => {
    console.error('[WS ERROR]', err.message);
    ws.terminate();
  });
}

module.exports = { handleConnection };
