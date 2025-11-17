import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

function resolveSocketBaseUrl() {
  const envUrl = process.env.REACT_APP_API_URL;
  if (envUrl) {
    try {
      const u = new URL(envUrl);
      // strip path like /api/v1
      return `${u.protocol}//${u.host}`;
    } catch {
      // fallback to provided string
      return envUrl;
    }
  }
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:5050`;
  }
  return 'http://localhost:5050';
}

export const initSocket = (token: string): Socket => {
  if (!socket) {
    socket = io(resolveSocketBaseUrl(), {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });
  }
  return socket;
};

export const getSocket = (): Socket | null => {
  return socket;
};

export const disconnectSocket = (): void => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
