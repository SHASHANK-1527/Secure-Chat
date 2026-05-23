const MAX_ROOM_OCCUPANCY = parseInt(process.env.MAX_ROOM_OCCUPANCY || '10', 10);

const rooms = new Map();

function stripDashes(roomId) {
  return roomId.replace(/-/g, '');
}

function joinRoom(roomId, username, ws, password = null) {
  const cleanRoomId = stripDashes(roomId);
  
  let room = rooms.get(cleanRoomId);
  let created = false;
  
  if (!room) {
    room = {
      roomId: cleanRoomId,
      createdAt: new Date(),
      password: password,
      occupants: new Map()
    };
    rooms.set(cleanRoomId, room);
    created = true;
  } else {
    // Check password if room exists and has password
    if (room.password !== null && room.password !== password) {
      throw new Error('WRONG_PASSWORD');
    }
  }
  
  // Check occupancy
  if (room.occupants.size >= MAX_ROOM_OCCUPANCY) {
    throw new Error('ROOM_FULL');
  }
  
  room.occupants.set(username, ws);
  
  return { room, created };
}

function leaveRoom(roomId, username) {
  const cleanRoomId = stripDashes(roomId);
  const room = rooms.get(cleanRoomId);
  
  if (!room) {
    return null;
  }
  
  room.occupants.delete(username);
  
  if (room.occupants.size === 0) {
    rooms.delete(cleanRoomId);
    return null;
  }
  
  return room;
}

function getRoom(roomId) {
  const cleanRoomId = stripDashes(roomId);
  return rooms.get(cleanRoomId);
}

function broadcast(roomId, message, excludeUsername = null) {
  const cleanRoomId = stripDashes(roomId);
  const room = rooms.get(cleanRoomId);
  
  if (!room) {
    return;
  }
  
  room.occupants.forEach((ws, username) => {
    if (username !== excludeUsername && ws.readyState === 1) {
      ws.send(message);
    }
  });
}

function listRooms() {
  const result = [];
  rooms.forEach((room) => {
    result.push({
      roomId: room.roomId,
      occupantCount: room.occupants.size,
      createdAt: room.createdAt
    });
  });
  return result;
}

function getOccupants(roomId) {
  const cleanRoomId = stripDashes(roomId);
  const room = rooms.get(cleanRoomId);
  
  if (!room) {
    return [];
  }
  
  return Array.from(room.occupants.keys());
}

function getRoomForUser(ws) {
  for (const [roomId, room] of rooms.entries()) {
    for (const [username, userWs] of room.occupants.entries()) {
      if (userWs === ws) {
        return { roomId, username };
      }
    }
  }
  return null;
}

module.exports = {
  joinRoom,
  leaveRoom,
  getRoom,
  broadcast,
  listRooms,
  getOccupants,
  getRoomForUser
};
