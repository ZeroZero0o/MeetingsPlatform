require('dotenv').config();

const { mongoose } = require('../models');
const { createApp } = require('./app');

const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/meetings';

if (!process.env.JWT_SECRET) {
  console.error('Не задан JWT_SECRET в файле .env');
  process.exit(1);
}

const { server } = createApp();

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
