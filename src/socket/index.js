const { Server } = require('socket.io');
const { Message } = require('../../models');

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

function roomName(meetingId) {
  return `meeting:${meetingId}`;
}

function formatMessage(message) {
  return {
    id: message._id.toString(),
    meetingId: message.meetingId.toString(),
    user: message.user,
    text: message.text,
    createdAt: message.createdAt,
  };
}

// Инициализирует Socket.IO поверх HTTP-сервера Express.
function initSocket(server) {
  const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  io.on('connection', (socket) => {
    console.log('Пользователь подключился:', socket.id);

    // Уведомление всех о подключении.
    io.emit('presence', {
      type: 'connected',
      socketId: socket.id,
      online: io.engine.clientsCount,
    });

    // Вход в комнату встречи + загрузка истории сообщений.
    socket.on('chat:join', async (payload) => {
      const meetingId = payload && payload.meetingId;
      if (typeof meetingId !== 'string' || !OBJECT_ID_RE.test(meetingId)) {
        socket.emit('chat:error', { message: 'Некорректный идентификатор встречи' });
        return;
      }

      // Покидаем предыдущую комнату, если были в ней.
      if (socket.data.meetingId) {
        socket.leave(roomName(socket.data.meetingId));
      }

      socket.join(roomName(meetingId));
      socket.data.meetingId = meetingId;
      socket.data.user = (payload && payload.user) || 'Аноним';

      socket.to(roomName(meetingId)).emit('presence', {
        type: 'joined',
        user: socket.data.user,
        meetingId,
      });

      // История последних 100 сообщений из MongoDB.
      const messages = await Message.find({ meetingId })
        .sort({ createdAt: 1 })
        .limit(100);
      socket.emit('chat:history', messages.map(formatMessage));
    });

    // Выход из комнаты.
    socket.on('chat:leave', () => {
      const meetingId = socket.data.meetingId;
      if (!meetingId) return;

      socket.to(roomName(meetingId)).emit('presence', {
        type: 'left',
        user: socket.data.user || 'Аноним',
        meetingId,
      });
      socket.leave(roomName(meetingId));
      socket.data.meetingId = null;
    });

    // Отправка сообщения в комнату + сохранение в MongoDB.
    socket.on('chat:message', async (payload) => {
      const meetingId = payload && payload.meetingId;
      const text = payload && payload.text;
      if (typeof meetingId !== 'string' || !OBJECT_ID_RE.test(meetingId)) return;
      if (typeof text !== 'string' || !text.trim()) return;

      const user = String(payload.user || socket.data.user || 'Аноним').trim();
      const message = await Message.create({ meetingId, user, text: text.trim() });

      io.to(roomName(meetingId)).emit('chat:message', formatMessage(message));
    });

    // Уведомление о наборе текста (typing).
    socket.on('typing', (payload) => {
      const meetingId = payload && payload.meetingId;
      if (typeof meetingId !== 'string' || !OBJECT_ID_RE.test(meetingId)) return;

      socket.to(roomName(meetingId)).emit('user:typing', {
        user: socket.data.user || 'Аноним',
        meetingId,
      });
    });

    socket.on('disconnect', () => {
      console.log('Пользователь отключился:', socket.id);

      // Уведомление комнаты о выходе (если был в комнате).
      if (socket.data.meetingId) {
        socket.to(roomName(socket.data.meetingId)).emit('presence', {
          type: 'left',
          user: socket.data.user || 'Аноним',
          meetingId: socket.data.meetingId,
        });
      }

      // Глобальное уведомление об отключении.
      io.emit('presence', {
        type: 'disconnected',
        socketId: socket.id,
        online: io.engine.clientsCount,
      });
    });
  });

  return io;
}

module.exports = { initSocket };
