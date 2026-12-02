require('dotenv').config();

const http = require('http');
const express = require('express');
const meetingsRouter = require('./routes/meetings');
const agendasRouter = require('./routes/agendas');
const protocolsRouter = require('./routes/protocols');
const authRouter = require('./routes/auth');
const profileRouter = require('./routes/profile');
const cors = require('./middleware/cors');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { mongoose } = require('../models');
const { initSocket } = require('./socket');

const app = express();
const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/meetings';

// HTTP-сервер для Express + Socket.IO (WebSocket).
const server = http.createServer(app);
const io = initSocket(server);
app.set('io', io);

app.use(cors);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({
    name: 'Система управления собраниями и встречами',
    resources: {
      meetings: '/meetings',
      agendas: '/agendas',
      protocols: '/protocols',
      register: 'POST /auth/register',
      login: 'POST /auth/login',
      profile: 'GET /profile',
    },
  });
});

app.use('/auth', authRouter);
app.use('/profile', profileRouter);
app.use('/meetings', meetingsRouter);
app.use('/agendas', agendasRouter);
app.use('/protocols', protocolsRouter);

app.use(notFound);
app.use(errorHandler);

if (!process.env.JWT_SECRET) {
  console.error('Не задан JWT_SECRET в файле .env');
  process.exit(1);
}

mongoose.connect(mongoUri)
  .then(() => {
    server.listen(port, () => {
      console.log(`Server running on http://localhost:${port}`);
      console.log('MongoDB connected');
    });
  })
  .catch((error) => {
    console.error('Не удалось подключиться к MongoDB:', error.message);
    process.exit(1);
  });
