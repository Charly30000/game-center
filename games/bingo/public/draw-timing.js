export function drawDuration(state) {
  return Number.isFinite(state.drawDurationMs) && state.drawDurationMs > 0 ? state.drawDurationMs : 5000;
}

export function drawDeadline(state, now = performance.now()) {
  const duration = drawDuration(state);
  const remaining = Number.isFinite(state.drawRemainingMs)
    ? Math.max(0, Math.min(duration, state.drawRemainingMs))
    : duration;
  return (state.receivedAt ?? now) + remaining;
}
