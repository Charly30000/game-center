export const DEFAULT_ROOM_IDLE_MS = 60 * 60 * 1000;
export const DEFAULT_GAME_IDLE_MS = 4 * 60 * 60 * 1000;

export function readRoomIdleMs(value = process.env.ROOM_IDLE_MS) {
  const ms = Number(value);
  return Number.isSafeInteger(ms) && ms > 0 ? ms : DEFAULT_ROOM_IDLE_MS;
}
