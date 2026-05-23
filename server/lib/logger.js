function logRelay(roomId, username, content) {
  console.log(`[PLAINTEXT LOG] [RELAY] room=${roomId} from=${username} content="${content}"`);
}

function logJoin(roomId, username) {
  console.log(`[INFO] [JOIN] room=${roomId} user=${username}`);
}

function logLeave(roomId, username) {
  console.log(`[INFO] [LEAVE] room=${roomId} user=${username}`);
}

function logWarn(message) {
  console.log(`[WARN] ${message}`);
}

module.exports = { logRelay, logJoin, logLeave, logWarn };
