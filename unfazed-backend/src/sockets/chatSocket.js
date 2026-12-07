const jwt = require('jsonwebtoken');
const Message = require('../models/Message');

/**
 * Registers Socket.io real-time chat handlers (messages, typing indicators, read receipts).
 */
function registerChatSocket(io) {
  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace('Bearer ', '');

      if (!token) {
        return next(new Error('Socket authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        id: String(decoded.id),
        role: decoded.role,
        therapist_id: decoded.therapist_id ? String(decoded.therapist_id) : String(decoded.id),
      };
      return next();
    } catch (err) {
      return next(new Error('Invalid socket token'));
    }
  });

  io.on('connection', (socket) => {
    const getRoomId = (therapistId, clientId) => `chat:${therapistId}:${clientId}`;

    socket.on('join_room', ({ therapistId, clientId }) => {
      const resolvedTherapistId =
        socket.user.role === 'therapist' ? socket.user.id : therapistId || socket.user.therapist_id;
      const resolvedClientId =
        socket.user.role === 'client' ? socket.user.id : clientId;

      if (!resolvedTherapistId || !resolvedClientId) return;

      const roomId = getRoomId(resolvedTherapistId, resolvedClientId);
      socket.join(roomId);
      socket.emit('room_joined', { roomId });
    });

    socket.on('send_message', async ({ therapistId, clientId, content }) => {
      try {
        if (!content || !String(content).trim()) return;

        const resolvedTherapistId =
          socket.user.role === 'therapist'
            ? socket.user.id
            : therapistId || socket.user.therapist_id;
        const resolvedClientId =
          socket.user.role === 'client' ? socket.user.id : clientId;

        if (!resolvedTherapistId || !resolvedClientId) return;

        const message = await Message.create({
          therapist_id: resolvedTherapistId,
          client_id: resolvedClientId,
          sender_role: socket.user.role,
          sender_id: socket.user.id,
          content: String(content).trim(),
        });

        const roomId = getRoomId(resolvedTherapistId, resolvedClientId);
        io.to(roomId).emit('receive_message', message);
      } catch (err) {
        socket.emit('chat_error', { message: 'Failed to send message' });
      }
    });

    socket.on('typing', ({ therapistId, clientId, isTyping }) => {
      const resolvedTherapistId =
        socket.user.role === 'therapist' ? socket.user.id : therapistId || socket.user.therapist_id;
      const resolvedClientId =
        socket.user.role === 'client' ? socket.user.id : clientId;

      if (!resolvedTherapistId || !resolvedClientId) return;
      const roomId = getRoomId(resolvedTherapistId, resolvedClientId);
      socket.to(roomId).emit('user_typing', {
        role: socket.user.role,
        isTyping: Boolean(isTyping),
      });
    });

    socket.on('mark_read', async ({ therapistId, clientId }) => {
      try {
        const resolvedTherapistId =
          socket.user.role === 'therapist'
            ? socket.user.id
            : therapistId || socket.user.therapist_id;
        const resolvedClientId =
          socket.user.role === 'client' ? socket.user.id : clientId;

        if (!resolvedTherapistId || !resolvedClientId) return;

        const oppositeRole = socket.user.role === 'therapist' ? 'client' : 'therapist';
        const now = new Date();

        await Message.updateMany(
          {
            therapist_id: resolvedTherapistId,
            client_id: resolvedClientId,
            sender_role: oppositeRole,
            read_at: null,
          },
          { $set: { read_at: now } }
        );

        const roomId = getRoomId(resolvedTherapistId, resolvedClientId);
        io.to(roomId).emit('messages_read', {
          readBy: socket.user.role,
          readAt: now.toISOString(),
        });
      } catch (err) {
        // Non-blocking read receipt
      }
    });
  });
}

module.exports = registerChatSocket;
