const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');
const path = require('path');
const roomManager = require('./lib/roomManager');
const messageHandler = require('./lib/messageHandler');

const PORT = parseInt(process.env.PORT || '3001', 10);
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.json());
app.use(express.static(path.join(__dirname, '../client')));
app.get('/rooms', (req, res) => res.json(roomManager.listRooms()));

wss.on('connection', (ws, req) => messageHandler.handleConnection(ws, req));

server.listen(PORT, () => console.log(`[INFO] Server listening on port ${PORT}`));

function shutdown(signal) {
  console.log(`[INFO] ${signal} received — shutting down`);
  console.log(`[INFO] Closing ${wss.clients.size} client connection(s)`);
  wss.clients.forEach(ws => ws.terminate());
  server.close(() => { console.log('[INFO] HTTP server closed. Exiting.'); process.exit(0); });
  setTimeout(() => process.exit(1), 5000);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
