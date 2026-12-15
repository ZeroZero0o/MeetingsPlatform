process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.MONGO_TEST_URI = process.env.MONGO_TEST_URI || 'mongodb://localhost:27017/meetings_test';

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { createApp } = require('../src/app');
const { User, Meeting } = require('../models');

const app = createApp().app;

const VALID_MEETING = {
  title: 'Планёрка',
  start: '2026-10-17T08:00:00.000Z',
  end: '2026-10-17T09:00:00.000Z',
};

let token;
let userToken;
let userId;

function postMeeting(body, auth = token) {
  return request(app)
    .post('/meetings')
    .set('Authorization', `Bearer ${auth}`)
    .send(body);
}

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_TEST_URI);

  const adminHash = await bcrypt.hash('Admin123!', 10);
  const userHash = await bcrypt.hash('User12345', 10);

  await User.findOneAndUpdate(
    { email: 'admin@meetings.local' },
    { $setOnInsert: { email: 'admin@meetings.local', name: 'Администратор', passwordHash: adminHash, role: 'admin' } },
    { upsert: true },
  );
  await User.findOneAndUpdate(
    { email: 'user@meetings.local' },
    { $setOnInsert: { email: 'user@meetings.local', name: 'Иванов Иван', passwordHash: userHash, role: 'user' } },
    { upsert: true },
  );

  const admin = await request(app)
    .post('/auth/login')
    .send({ email: 'admin@meetings.local', password: 'Admin123!' });
  token = admin.body.token;

  const user = await request(app)
    .post('/auth/login')
    .send({ email: 'user@meetings.local', password: 'User12345' });
  userToken = user.body.token;
  userId = user.body.user.id;
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Meeting.deleteMany({});
});

describe('Создание встречи (POST /meetings)', () => {
  test('создание с минимальными полями', async () => {
    const res = await postMeeting(VALID_MEETING);
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Планёрка');
    expect(res.body.status).toBe('confirmed');
    expect(res.body.color).toBe('blueberry');
    expect(res.body.organizer.id).toBeTruthy();
    expect(res.body.attendees).toEqual([]);
  });

  test('создание со всеми полями и участниками', async () => {
    const res = await postMeeting({
      ...VALID_MEETING,
      description: 'Обсуждение плана',
      location: 'Конференц-зал А',
      color: 'sage',
      allDay: false,
      attendees: [userId],
    });
    expect(res.status).toBe(201);
    expect(res.body.location).toBe('Конференц-зал А');
    expect(res.body.color).toBe('sage');
    expect(res.body.attendees).toHaveLength(1);
    expect(res.body.attendees[0].id).toBe(userId);
    expect(res.body.attendees[0].status).toBe('pending');
  });

  test('без start и end -> 400', async () => {
    const { start, end, ...rest } = VALID_MEETING;
    const res = await postMeeting(rest);
    expect(res.status).toBe(400);
  });

  test('end раньше start -> 400', async () => {
    const res = await postMeeting({
      ...VALID_MEETING,
      end: '2026-10-17T07:00:00.000Z',
    });
    expect(res.status).toBe(400);
  });

  test('некорректный статус -> 400', async () => {
    const res = await postMeeting({ ...VALID_MEETING, status: 'wrong' });
    expect(res.status).toBe(400);
  });

  test('без токена -> 401', async () => {
    const res = await request(app).post('/meetings').send(VALID_MEETING);
    expect(res.status).toBe(401);
  });
});

describe('Проверка пересечений (конфликты)', () => {
  test('пересечение у организатора -> 409', async () => {
    await postMeeting(VALID_MEETING);
    const res = await postMeeting({
      ...VALID_MEETING,
      start: '2026-10-17T08:30:00.000Z',
      end: '2026-10-17T09:30:00.000Z',
    });
    expect(res.status).toBe(409);
  });

  test('пересечение у приглашённого участника -> 409', async () => {
    await postMeeting({ ...VALID_MEETING, attendees: [userId] });
    const res = await postMeeting({
      title: 'Другая встреча',
      start: '2026-10-17T08:30:00.000Z',
      end: '2026-10-17T09:30:00.000Z',
      attendees: [userId],
    });
    expect(res.status).toBe(409);
  });

  test('непересекающиеся встречи -> 201', async () => {
    await postMeeting(VALID_MEETING);
    const res = await postMeeting({
      ...VALID_MEETING,
      start: '2026-10-17T09:00:00.000Z',
      end: '2026-10-17T10:00:00.000Z',
    });
    expect(res.status).toBe(201);
  });

  test('событие на весь день не блокирует пересечение -> 201', async () => {
    await postMeeting(VALID_MEETING);
    const res = await postMeeting({
      ...VALID_MEETING,
      start: '2026-10-17T00:00:00.000Z',
      end: '2026-10-17T23:59:00.000Z',
      allDay: true,
    });
    expect(res.status).toBe(201);
  });
});

describe('Календарная выборка (GET /meetings)', () => {
  test('возвращает только встречи в диапазоне', async () => {
    await postMeeting(VALID_MEETING);
    await postMeeting({
      ...VALID_MEETING,
      title: 'В другой день',
      start: '2026-10-20T08:00:00.000Z',
      end: '2026-10-20T09:00:00.000Z',
    });

    const res = await request(app).get(
      '/meetings?start=2026-10-17T00:00:00.000Z&end=2026-10-18T00:00:00.000Z',
    );
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('Планёрка');
  });

  test('start без end -> 400', async () => {
    const res = await request(app).get('/meetings?start=2026-10-17T00:00:00.000Z');
    expect(res.status).toBe(400);
  });

  test('поиск по названию', async () => {
    await postMeeting(VALID_MEETING);
    const res = await request(app).get('/meetings?search=план');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });
});

describe('Изменение и удаление встречи', () => {
  async function createMeeting() {
    const res = await postMeeting(VALID_MEETING);
    return res.body.id;
  }

  test('PATCH: частичное обновление названия', async () => {
    const id = await createMeeting();
    const res = await request(app)
      .patch(`/meetings/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Обновлено' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Обновлено');
    expect(res.body.start).toBe(VALID_MEETING.start);
  });

  test('PUT: полное обновление', async () => {
    const id = await createMeeting();
    const res = await request(app)
      .put(`/meetings/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Заменено',
        start: '2026-10-18T08:00:00.000Z',
        end: '2026-10-18T09:00:00.000Z',
      });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Заменено');
  });

  test('PATCH с пересечением -> 409', async () => {
    const id = await createMeeting();
    await postMeeting({
      ...VALID_MEETING,
      title: 'Конфликтная',
      start: '2026-10-17T09:00:00.000Z',
      end: '2026-10-17T10:00:00.000Z',
    });
    const res = await request(app)
      .patch(`/meetings/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ start: '2026-10-17T09:30:00.000Z', end: '2026-10-17T10:30:00.000Z' });
    expect(res.status).toBe(409);
  });

  test('изменение чужим пользователем -> 403', async () => {
    const id = await createMeeting();
    const res = await request(app)
      .patch(`/meetings/${id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Взлом' });
    expect(res.status).toBe(403);
  });

  test('DELETE: удаление организатором', async () => {
    const id = await createMeeting();
    const res = await request(app)
      .delete(`/meetings/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const after = await request(app).get(`/meetings/${id}`);
    expect(after.status).toBe(404);
  });

  test('DELETE: чужим пользователем -> 403', async () => {
    const id = await createMeeting();
    const res = await request(app)
      .delete(`/meetings/${id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });
});

describe('Ответ на приглашение (POST /meetings/:id/respond)', () => {
  async function createInvitedMeeting() {
    const res = await postMeeting({ ...VALID_MEETING, attendees: [userId] });
    return res.body.id;
  }

  test('участник принимает приглашение', async () => {
    const id = await createInvitedMeeting();
    const res = await request(app)
      .post(`/meetings/${id}/respond`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'accepted' });
    expect(res.status).toBe(200);
    const attendee = res.body.attendees.find((a) => a.id === userId);
    expect(attendee.status).toBe('accepted');
  });

  test('не участник -> 403', async () => {
    const res = await postMeeting(VALID_MEETING);
    const id = res.body.id;
    const respond = await request(app)
      .post(`/meetings/${id}/respond`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'accepted' });
    expect(respond.status).toBe(403);
  });

  test('некорректный статус -> 400', async () => {
    const id = await createInvitedMeeting();
    const res = await request(app)
      .post(`/meetings/${id}/respond`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'maybe' });
    expect(res.status).toBe(400);
  });
});

describe('Регистрация и профиль', () => {
  test('регистрация требует имя', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'noname@meetings.local', password: 'User12345' });
    expect(res.status).toBe(400);
  });

  test('регистрация возвращает токен и имя', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'new.user@meetings.local', name: 'Новый Пользователь', password: 'User12345' });
    expect(res.status).toBe(201);
    expect(res.body.user.name).toBe('Новый Пользователь');
    expect(res.body.token).toBeTruthy();
  });
});

describe('Список пользователей (GET /users)', () => {
  test('возвращает пользователей без пароля', async () => {
    const res = await request(app)
      .get('/users')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
    expect(res.body[0].passwordHash).toBeUndefined();
    expect(res.body[0].name).toBeTruthy();
  });
});
