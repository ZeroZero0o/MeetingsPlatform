require('dotenv').config();

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { User, Meeting } = require('./models');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/meetings';

// Возвращает дату со смещением в днях и заданным временем (локальное время).
function at(dayOffset, hour, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date;
}

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log('MongoDB подключена для заполнения демо-данными');

  // --- Пользователи ---
  const users = [
    { email: 'admin@meetings.local', name: 'Администратор', password: 'Admin123!', role: 'admin' },
    { email: 'user@meetings.local', name: 'Иванов Иван', password: 'User12345', role: 'user' },
    { email: 'petrova@meetings.local', name: 'Петрова Мария', password: 'User12345', role: 'user' },
    { email: 'smirnov@meetings.local', name: 'Смирнов Алексей', password: 'User12345', role: 'user' },
    { email: 'sidorova@meetings.local', name: 'Сидорова Анна', password: 'User12345', role: 'user' },
  ];

  const ids = {};
  for (const item of users) {
    const hash = await bcrypt.hash(item.password, 10);
    const doc = await User.findOneAndUpdate(
      { email: item.email },
      { $set: { name: item.name, role: item.role }, $setOnInsert: { email: item.email, passwordHash: hash } },
      { upsert: true, new: true },
    );
    ids[item.email] = doc._id;
  }

  // --- Встречи (относительно текущей даты) ---
  const meetings = [
    {
      title: 'Планёрка команды',
      description: 'Еженедельная синхронизация команды разработки.',
      location: 'Конференц-зал А',
      start: at(0, 10, 0),
      end: at(0, 11, 0),
      color: 'blueberry',
      organizer: ids['admin@meetings.local'],
      attendees: [
        { user: ids['user@meetings.local'], status: 'accepted' },
        { user: ids['petrova@meetings.local'], status: 'accepted' },
        { user: ids['smirnov@meetings.local'], status: 'pending' },
      ],
    },
    {
      title: 'Встреча с заказчиком',
      description: 'Обсуждение требований и демо прототипа.',
      location: 'Онлайн',
      videoLink: 'https://meet.jit.si/meetings-demo-zakazchik',
      start: at(1, 12, 0),
      end: at(1, 13, 0),
      color: 'peacock',
      organizer: ids['petrova@meetings.local'],
      attendees: [
        { user: ids['admin@meetings.local'], status: 'accepted' },
        { user: ids['smirnov@meetings.local'], status: 'tentative' },
      ],
    },
    {
      title: 'Код-ревью',
      location: 'Аудитория 314',
      start: at(2, 15, 0),
      end: at(2, 16, 30),
      color: 'sage',
      organizer: ids['user@meetings.local'],
      attendees: [{ user: ids['petrova@meetings.local'], status: 'pending' }],
    },
    {
      title: 'Релизный день',
      description: 'Деплой новой версии сервиса.',
      start: at(3, 0, 0),
      end: at(3, 23, 59),
      allDay: true,
      color: 'tomato',
      organizer: ids['admin@meetings.local'],
      attendees: [],
    },
    {
      title: 'Ретроспектива спринта',
      location: 'Конференц-зал Б',
      start: at(-2, 11, 0),
      end: at(-2, 12, 0),
      color: 'banana',
      organizer: ids['smirnov@meetings.local'],
      attendees: [
        { user: ids['user@meetings.local'], status: 'declined' },
        { user: ids['sidorova@meetings.local'], status: 'accepted' },
      ],
    },
    {
      title: 'Отменённая встреча',
      location: 'Кабинет 12',
      start: at(4, 9, 0),
      end: at(4, 10, 0),
      color: 'graphite',
      status: 'cancelled',
      organizer: ids['admin@meetings.local'],
      attendees: [],
    },
  ];

  for (const item of meetings) {
    const { attendees, ...rest } = item;
    // Фильтр по уникальной паре (название + организатор) делает заполнение
    // идемпотентным: повторный запуск обновляет демо-события, а не дублирует их.
    await Meeting.findOneAndUpdate(
      { title: item.title, organizer: item.organizer },
      { $set: { ...rest, attendees: attendees || [] } },
      { upsert: true, new: true },
    );
  }

  await mongoose.disconnect();
  console.log('Демо-данные записаны в MongoDB');
}

seed().catch((error) => {
  console.error('Ошибка заполнения MongoDB:', error.message);
  process.exit(1);
});
