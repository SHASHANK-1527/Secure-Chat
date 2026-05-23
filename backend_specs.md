# Backend Specs — Secure Chat v0

## Entry Point: `server/index.js`

Responsibilities:
1. Create Express app + attach `ws` WebSocketServer to same HTTP server instance
2. Listen on `PORT` (env, default `3001`)
3. Serve static files from `../client/`
4. Register `GET /rooms` route
5. Bootstrap graceful shutdown on `SIGTERM` / `SIGINT`

---

## Module: `server/lib/roomManager.js`

**Purpose:** Pure in-memory room state. Zero WebSocket imports. Fully testable.

### Internal Data Structure
```js
const rooms = new Map();
// Key: roomId (string, no dash)
// Value: { roomId, createdAt: Date, password: string|null, occupants: Map }
```

### Exports

**`joinRoom(roomId, username, ws, password=null)`**
- Strip dashes from roomId
- Create room if not exists
- Throw `'ROOM_FULL'` if occupants >= MAX_ROOM_OCCUPANCY
- Throw `'WRONG_PASSWORD'` if password mismatch
- Add username→ws to occupants
- Return `{ room, created: boolean }`

**`leaveRoom(roomId, username)`**
- Remove user; if occupants=0, delete room (garbage collect)
- Return updated room or null if destroyed

**`getRoom(roomId)`** → room | undefined

**`broadcast(roomId, message, excludeUsername=null)`**
- Send JSON to all occupants with readyState===1, skip excludeUsername

**`listRooms()`** → `[{ roomId, occupantCount, createdAt }]`

**`getOccupants(roomId)`** → `string[]`

**`getRoomForUser(ws)`** → `{ roomId, username } | null` (reverse-lookup by ws reference)

---

## Module: `server/lib/messageHandler.js`

**Export:** `handleConnection(ws, req)`

### on 'message':
1. JSON.parse — fail → logWarn + `ws.close(4000)`
2. Validate `type` is non-empty string — fail → logWarn + `ws.close(4000)`
3. Route: `JOIN` → handleJoin | `MESSAGE` → handleMessage | default → close(4000)

### handleJoin(ws, data):
- Validate roomId + username non-empty strings
- Call `roomManager.joinRoom()`
  - ROOM_FULL → send ERROR, keep connection open
  - WRONG_PASSWORD → send ERROR, close(4000)
- On success: broadcast JOIN with currentOccupants to ALL in room, logJoin

### handleMessage(ws, data):
- Validate roomId + content non-empty
- Verify sender is in declared room via `getRoomForUser(ws)`
- Broadcast `{ type:'MESSAGE', roomId, username, content, timestamp }` excluding sender
- logRelay

### on 'close':
- `getRoomForUser(ws)` → leaveRoom → broadcast LEAVE to remaining → logLeave

### on 'error':
- `console.error` + `ws.terminate()`

### Private helper:
```js
function send(ws, obj) { if (ws.readyState === 1) ws.send(JSON.stringify(obj)) }
```

---

## Module: `server/lib/logger.js`

```js
logRelay(roomId, username, content)
// → [PLAINTEXT LOG] [RELAY] room=X from=Y content="Z"

logJoin(roomId, username)   // → [INFO] [JOIN]  room=X user=Y
logLeave(roomId, username)  // → [INFO] [LEAVE] room=X user=Y
logWarn(message)            // → [WARN] 
```

---

## Graceful Shutdown

```js
function shutdown(signal) {
  wss.clients.forEach(ws => ws.terminate());
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000); // force after 5s
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
```

---

## Rate Limiter (Stretch — on ws object)

```js
// Init on connect:
ws._msgCount = 0; ws._msgWindowStart = Date.now();

// On each MESSAGE:
const now = Date.now();
if (now - ws._msgWindowStart > 1000) { ws._msgCount = 0; ws._msgWindowStart = now; }
ws._msgCount++;
if (ws._msgCount > 10) { send(ws, { type:'ERROR', code:'RATE_LIMITED' }); return; }
```

---

## Tests: `tests/room.test.js` (Jest)

| # | Test |
|---|------|
| 1 | Creates room on first join |
| 2 | Second user joins existing room |
| 3 | Rejects when room full (ROOM_FULL thrown) |
| 4 | Removes user on leaveRoom |
| 5 | Room auto-deleted when last user leaves |
| 6 | Broadcast excludes sender |
| 7 | Two rooms don't share messages |
| 8 | getRoomForUser returns correct {roomId, username} |
| 9 | getRoomForUser returns null for unknown ws |

```json
"scripts": {
  "start": "node server/index.js",
  "test": "jest --testPathPattern=tests/ --forceExit"
}
```