const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { Message, User } = require('../../models');

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

function roomName(meetingId) {
  return `meeting:${meetingId}`;
}

function formatMessage(message) {
  return {
    id: message._id.toString(),
    meetingId: message.meetingId.toString(),
    user: message.user ? message.user.toString() : null,
    name: message.name,
    text: message.text,
    createdAt: message.createdAt,
  };
}

// Проверяет JWT-токен и возвращает объект пользователя {id, name, email}.
async function resolveUser(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id).select('name email');
    return user ? { id: user._id.toString(), name: user.name, email: user.email } : null;
  } catch {
    return null;
  }
}

// Инициализирует Socket.IO поверх HTTP-сервера Express.
// Отвечает за реалтайм-чат встреч (комнаты, история в MongoDB, typing)
// и за присутствие (подключение/отключение пользователей).
function initSocket(server) {
  const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  // Аутентификация сокета по JWT из handshake.auth.
  io.use(async (socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    socket.data.user = await resolveUser(token);
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;

    socket.emit('presence', { online: io.engine.clientsCount });
    socket.broadcast.emit('presence', { online: io.engine.clientsCount });

    // Вход в комнату встречи + загрузка истории сообщений.
    socket.on('chat:join', async (payload) => {
      const meetingId = payload && payload.meetingId;
      if (typeof meetingId !== 'string' || !OBJECT_ID_RE.test(meetingId)) {
        socket.emit('chat:error', { message: 'Некорректный идентификатор встречи' });
        return;
      }

      if (socket.data.meetingId) {
        socket.leave(roomName(socket.data.meetingId));
      }

      socket.join(roomName(meetingId));
      socket.data.meetingId = meetingId;

      const name = user ? user.name : 'Гость';
      socket.to(roomName(meetingId)).emit('chat:presence', {
        type: 'joined',
        user: name,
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

      socket.to(roomName(meetingId)).emit('chat:presence', {
        type: 'left',
        user: user ? user.name : 'Гость',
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

      const trimmedText = text.trim();
      if (trimmedText.length > 2000) {
        socket.emit('chat:error', { message: 'Сообщение не должно превышать 2000 символов' });
        return;
      }

      const name = user ? user.name : 'Гость';
      const message = await Message.create({
        meetingId,
        user: user ? user.id : null,
        name,
        text: trimmedText,
      });

      io.to(roomName(meetingId)).emit('chat:message', formatMessage(message));
    });

    // Уведомление о наборе текста (typing).
    socket.on('typing', (payload) => {
      const meetingId = payload && payload.meetingId;
      if (typeof meetingId !== 'string' || !OBJECT_ID_RE.test(meetingId)) return;

      socket.to(roomName(meetingId)).emit('user:typing', {
        user: user ? user.name : 'Гость',
        meetingId,
      });
    });

    socket.on('disconnect', () => {
      if (socket.data.meetingId) {
        socket.to(roomName(socket.data.meetingId)).emit('chat:presence', {
          type: 'left',
          user: user ? user.name : 'Гость',
          meetingId: socket.data.meetingId,
        });
      }
      socket.broadcast.emit('presence', { online: io.engine.clientsCount });
    });
  });

  return io;
}

module.exports = { initSocket };
