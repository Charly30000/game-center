export function identifyDevice(payload, player) {
  if (!player) return payload.role;
  if (payload.host === true) player.hostMode ??= 'player';
  else if (payload.host === false || !payload.token) delete player.hostMode;
  return player.hostMode ?? 'player';
}

export function setHostDevice(client, player, mode) {
  if (!player?.hostMode) return;
  player.hostMode = mode;
  if (client) client.role = mode;
}

export function showHostResults(players, clients) {
  for (const player of players.values()) {
    setHostDevice(clients.get(player.clientId), player, 'tv');
  }
}
