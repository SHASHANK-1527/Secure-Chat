# Architecture — Secure Chat v0

## System Overview
┌─────────────────────────────────────────────────────────────┐
│                     CLIENT (browser)                        │
│  client/index.html — HTML + CSS + JS, no build step         │
│  State: { ws, username, roomId, members, reconnectDelay }   │
│  WebSocket ←──────────────────────────────────────────────┐ │
└───────────────────────────────────────────────────────────┼─┘
ws://host:PORT                        │
┌───────────────────────────────────────────────────────────┼─┐
│                  SERVER (Node.js)                          │ │
│  server/index.js                                           │ │
│  ├─ Express: GET /rooms, static → ../client/              │ │
│  └─ WebSocketServer ───────────────────────────────────────┘ │
│      └─ on 'connection' → messageHandler.handleConnection()  │
│                                                              │
│  server/lib/roomManager.js                                   │
│  └─ rooms: Map<roomId, { occupants: Map<username, ws> }>     │
│                                                              │
│  server/lib/messageHandler.js                                │
│  ├─ on 'message': parse → JOIN | MESSAGE                     │
│  └─ on 'close': leaveRoom → broadcast LEAVE                  │
│                                                              │
│  server/lib/logger.js → [PLAINTEXT LOG] to stdout           │
└──────────────────────────────────────────────────────────────┘

## Room Lifecycle

CREATE  — first JOIN to unknown roomId → new entry in rooms Map
JOIN    — subsequent JOIN → check capacity → add occupant → broadcast JOIN
RELAY   — MESSAGE → broadcast to room excluding sender → [PLAINTEXT LOG]
LEAVE   — ws 'close' event → leaveRoom → broadcast LEAVE to remaining
DESTROY — occupants.size === 0 → rooms.delete(roomId)


## Reconnection Protocol
ws closes → onClose → setTimeout(connect, delay) → delay = min(delay*2, 30000)
connect() → onOpen → if state.roomId: auto-send JOIN → reset delay=2000

## Logging Contract
[PLAINTEXT LOG] [RELAY] room=X from=Y content="Z"
[INFO] [JOIN]  room=X user=Y
[INFO] [LEAVE] room=X user=Y
[WARN] Malformed message from ::1 — closing with code 4000

## Docker
docker-compose → service:app → build Dockerfile → ports 3000:3001
Single container: WebSocket + static files + /rooms API all on PORT=3001
WS URL in client: ws://${window.location.host}  ← works on both 3001 (local) and 3000 (docker)

## Intentional Security Weaknesses (v0 baseline for v1+ contrast)
| Weakness | Intent |
|----------|--------|
| No TLS (WS not WSS) | Cleartext on network |
| No auth | Any username joins any room |
| [PLAINTEXT LOG] | Proves server reads everything |
| No message signing | Wire spoofing possible |
| Passwords in plaintext (stretch) | Will be replaced by crypto in v1 |