import { io } from 'socket.io-client';

let socket = null;

export function getSocket() {
  if (socket) return socket;

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const baseUrl = apiUrl.replace(/\/api\/?$/, '');

  socket = io(baseUrl, {
    transports: ['websocket', 'polling'],
    autoConnect: true,
  });

  return socket;
}
