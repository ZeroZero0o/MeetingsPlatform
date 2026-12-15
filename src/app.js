const http = require('http');
const express = require('express');
const cors = require('./middleware/cors');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { mongoose } = require('../models');
const { initSocket } = require('./socket');
const authRouter = require('./routes/auth');
const profileRouter = require('./routes/profile');
const usersRouter = require('./routes/users');
const meetingsRouter = require('./routes/meetings');

// Создаёт Express-приложение и HTTP-сервер с Socket.IO.
// Вынесено отдельно, чтобы тесты могли использовать app без запуска сервера.
function createApp() {
  const app = express();
  const server = http.createServer(app);
  const io = initSocket(server);
  app.set('io', io);

  app.use(cors);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.get('/', (req, res) => {
    res.json({
      name: 'Календарь встреч',
      resources: {
        register: 'POST /auth/register',
        login: 'POST /auth/login',
        profile: 'GET|PATCH /profile',
        users: 'GET /users',
        meetings: 'GET|POST /meetings',
        meeting: 'GET|PUT|PATCH|DELETE /meetings/:id',
        respond: 'POST /meetings/:id/respond',
      },
    });
  });

  // Healthcheck: используется в docker-compose для проверки готовности API.
  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    });
  });

  app.use('/auth', authRouter);
  app.use('/profile', profileRouter);
  app.use('/users', usersRouter);
  app.use('/meetings', meetingsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return { app, server, io };
}

module.exports = { createApp };
