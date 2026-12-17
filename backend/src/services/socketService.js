const { Server } = require('socket.io');

let io = null;

/**
 * Initializes Socket.IO on the HTTP server when running live.
 * Remains uninitialized during Jest tests so no open handles are created.
 */
function initSocket(httpServer, allowedOrigins = []) {
  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length > 0 ? allowedOrigins : true,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.on('join-household', (householdId) => {
      if (householdId) {
        socket.join(`household:${householdId}`);
      }
    });

    socket.on('leave-household', (householdId) => {
      if (householdId) {
        socket.leave(`household:${householdId}`);
      }
    });
  });

  return io;
}

/**
 * Broadcasts a real-time update to all connected clients in a household room.
 */
function emitHouseholdUpdate(householdId, event, payload = {}) {
  if (!io || !householdId) return;
  io.to(`household:${String(householdId)}`).emit(event, {
    householdId: String(householdId),
    ...payload,
  });
}

module.exports = {
  initSocket,
  emitHouseholdUpdate,
};
