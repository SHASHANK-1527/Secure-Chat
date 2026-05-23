# Frontend Specs — Secure Chat v0

## File: `client/index.html`
Single self-contained file. No build step. No framework. All CSS and JS inline.

---

## Aesthetic: Dark Terminal
- Background: `#0a0a0a` | Text: `#00ff41` (phosphor green) | Font: `'Courier New'`, monospace
- System messages: `#ffe600` yellow | Errors: `#ff3131` | Borders: `#1a4d1a` dim / `#00ff41` active
- Scanline overlay: `body::after` repeating-linear-gradient semi-transparent

## CSS Variables
```css
:root {
  --bg:#0a0a0a; --bg-secondary:#111; --bg-input:#0d1a0d;
  --green:#00ff41; --green-dim:#00cc33; --green-muted:#007a1e;
  --yellow:#ffe600; --red:#ff3131;
  --text-muted:#4d8c57; --border:#1a4d1a; --border-active:#00ff41;
  --font:'Courier New','Fira Code',monospace;
}
```

---

## Layout
┌─ SECURE_CHAT://v0 ─── ⚠ UNENCRYPTED ─── ● STATUS ──────────┐
├──────────────────────────────────┬──────────────────────────┤
│ MESSAGE LIST (scrollable, ~75%) │ MEMBERS [N] (~25%)       │
│ [HH:MM:SS] user: message        │ > alice (bold=you)       │
├──────────────────────────────────┴──────────────────────────┤
│ > [message input................................] [SEND]     │
│ ROOM: ZXRT-4892  USER: alice                    [LEAVE]    │
└─────────────────────────────────────────────────────────────┘
── PRE-JOIN PANEL ──
USERNAME [________]  ROOM [-] [GENERATE]  [JOIN ROOM]

---

## JavaScript State
```js
const state = {
  ws: null, username: null, roomId: null,
  reconnectDelay: 2000, reconnectTimer: null, members: []
};
```

## Required Functions

**`generateRoomId()`** — 8 chars from `A-Z0-9`, formatted `XXXX-XXXX`

**`connect()`** — `new WebSocket('ws://' + window.location.host)`, assign all handlers

**`onOpen()`** — setStatus CONNECTED green, reset delay to 2000, auto-send JOIN if state has roomId+username

**`onClose()`** — setStatus RECONNECTING yellow+blink, setTimeout(connect, delay), delay = min(delay*2, 30000)

**`onMessage(event)`** — parse JSON, route by type: MESSAGE→appendMessage, JOIN→updateMembers+systemMsg, LEAVE→updateMembers+systemMsg, ERROR→showError

**`send(obj)`** — `if ws.readyState===1: ws.send(JSON.stringify(obj))`

**`joinRoom()`** — validate, set state, showChatPanel(), connect()

**`leaveRoom()`** — clear state, ws.close(), showJoinPanel(), clear UI

**`sendMessage()`** — validate content, send MESSAGE, clear input

**`appendMessage(msg)`** — create .message-row, format `[time] user: content`, add .message-own if sender, auto-scroll

**`appendSystemMessage(text)`** — .message-system (yellow italic), `[time] *** text ***`, auto-scroll

**`updateMembers(occupants)`** — rebuild #members-list, bold self, update #member-count

**`showError(msg)`** — error banner, auto-hide after 3s

**`setStatus(label, color)`** — update #connection-status, toggle blink CSS class for RECONNECTING

## Event Listeners
- `#generate-btn` click → generateRoomId() → fill #room-input
- `#join-btn` click / Enter in username or room inputs → joinRoom()
- `#leave-btn` click → leaveRoom()
- `#send-btn` click / Enter in #message-input → sendMessage()

## Visual Feedback Table

| Event | Response |
|-------|----------|
| Connected | `● CONNECTED` green |
| Disconnected | `● DISCONNECTED` red |
| Reconnecting | `◌ RECONNECTING...` yellow blink |
| Room full | Red error banner under join form |
| User joins | `*** alice joined the room ***` yellow italic |
| User leaves | `*** alice left the room ***` yellow italic |