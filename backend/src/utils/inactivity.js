const { getIO } = require('./socket');

// Map of deviceId -> timeout handle
const timers = new Map();

function getTimeoutMs() {
  const ms = parseInt(process.env.DEVICE_INACTIVE_TIMEOUT_MS || '300000', 10);
  return Number.isFinite(ms) ? ms : 300000;
}

function clearTimer(deviceId) {
  const t = timers.get(deviceId);
  if (t) {
    clearTimeout(t);
    timers.delete(deviceId);
  }
}

function scheduleInactive(deviceId) {
  clearTimer(deviceId);
  const timeoutMs = getTimeoutMs();
  const handle = setTimeout(() => {
    try {
      const io = getIO();
      io.emit('deviceInactive', { deviceId, at: new Date().toISOString() });
    } catch {}
    timers.delete(deviceId);
  }, timeoutMs);
  timers.set(deviceId, handle);
}

// Call this whenever we receive a heartbeat or location to mark device as active and reset its inactivity timer
function bumpActivity(deviceId) {
  scheduleInactive(deviceId);
}

module.exports = { bumpActivity };
