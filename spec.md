# Secure Chat Application — v0 Specs
> Version: 0 | Theme: Foundation — WebSocket Relay Server + Unencrypted Chat

## Overview

A real-time chat application built on WebSockets, deliberately unencrypted in this version. The explicit goal is to demonstrate that the server can read every message in plaintext — establishing the "before" contrast for encrypted versions (v1+).

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js (LTS) |
| WebSocket server | `ws` library |
| HTTP server | Express |
| Frontend | Vanilla HTML/CSS/JS (single file) |
| Testing | Jest |
| Containerisation | Docker + docker-compose |

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | WebSocket + HTTP server port |
| `MAX_ROOM_OCCUPANCY` | `10` | Max users allowed per room |
| `CLIENT_PORT` | `3000` | Port for static file server |

---

## Project Structure/
├── server/
│   └── index.js              # WebSocket + Express server entry point
├── server/lib/
│   ├── roomManager.js        # Pure room management logic (testable)
│   ├── messageHandler.js     # Message parsing and routing
│   └── logger.js             # Plaintext relay logger
├── client/
│   └── index.html            # Single-file frontend (HTML + CSS + JS)
├── tests/
│   └── room.test.js          # Jest unit tests for room logic
├── agent/
│   ├── architecture.md       # Protocol + lifecycle documentation
│   └── context.md            # Running agent context log
├── Dockerfile
├── docker-compose.yml
├── package.json
├── README.md
└── progress.md

---

## WebSocket Message Protocol

### Client → Server

#### JOIN
```json{ "type": "JOIN", "roomId": "ZXRT-4892", "username": "alice" }

#### MESSAGE
```json{ "type": "MESSAGE", "roomId": "ZXRT-4892", "content": "hello world" }

### Server → Client

#### JOIN broadcast
```json{ "type": "JOIN", "username": "alice", "roomId": "ZXRT-4892", "currentOccupants": ["bob", "carol"] }

#### LEAVE broadcast
```json{ "type": "LEAVE", "username": "alice", "roomId": "ZXRT-4892", "currentOccupants": ["bob"] }

#### MESSAGE broadcast
```json{ "type": "MESSAGE", "roomId": "ZXRT-4892", "username": "alice", "content": "hello world", "timestamp": "2025-01-15T14:30:00.000Z" }

#### ERROR
```json{ "type": "ERROR", "code": "ROOM_FULL", "message": "Human-readable description" }

---

## HTTP Endpoints

### GET /rooms
```json[{ "roomId": "ZXRT-4892", "occupantCount": 3, "createdAt": "2025-01-15T14:00:00.000Z" }]

---

## Room LifecycleCREATE (first JOIN to unknown roomId)
→ JOIN (subsequent users join)
→ MESSAGE RELAY (broadcast to room minus sender)
→ LEAVE (user disconnects or closes tab)
→ DESTROY (occupantCount reaches 0)

---

## Server Logging Format[PLAINTEXT LOG] [RELAY] room=ZXRT-4892 from=alice content="hello world"
[WARN] Malformed message from <ip> — closing connection with code 4000

---

## Error Handling Rules

| Scenario | Server Action |
|----------|--------------|
| Missing/invalid `type` field | Log warning, close WebSocket with code `4000` |
| Room at max capacity | Send `ERROR` message to sender, keep connection open |
| Unknown room on MESSAGE | Send `ERROR`, do not crash |
| SIGTERM / SIGINT | Close all connections cleanly, then exit |

---

## Room ID Format
- 8-character alphanumeric, uppercase + digits
- Displayed with dash: `ZXRT-4892` | Stored without: `ZXRT4892`

---

## Reconnection Strategy (Frontend)
- `ws.onclose` → reconnect after 2s initial delay
- Exponential backoff: 2s → 4s → 8s → ... → 30s cap
- Restore room + username state on reconnect