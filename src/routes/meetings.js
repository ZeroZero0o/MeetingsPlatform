const express = require('express');
const mongoose = require('mongoose');
const { Meeting } = require('../../models');
const { sendMail } = require('../services/mailer');
const {
  createError,
  readId,
  assertObject,
  requireText,
  optionalText,
  idList,
  optionalBoolean,
  readEnum,
  asyncHandler,
} = require('../utils/errors');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const COLORS = [
  'tomato',
  'flamingo',
  'tangerine',
  'banana',
  'sage',
  'basil',
  'peacock',
  'blueberry',
  'lavender',
  'grape',
  'graphite',
];

const MEETING_STATUSES = ['confirmed', 'cancelled'];
const ATTENDEE_STATUSES = ['pending', 'accepted', 'tentative', 'declined'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseDate(value, field) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw createError(400, `Поле ${field} должно быть корректной датой в формате ISO`);
  }
  return new Date(value);
}

function formatUserRef(ref) {
  if (!ref) return null;
  if (ref._id) {
    return {
      id: ref._id.toString(),
      name: ref.name,
      email: ref.email,
    };
  }
  return { id: ref.toString() };
}

function formatMeeting(meeting) {
  const attendees = (meeting.attendees || []).map((attendee) => ({
    ...formatUserRef(attendee.user),
    status: attendee.status,
  }));

  return {
    id: meeting._id.toString(),
    title: meeting.title,
    description: meeting.description,
    location: meeting.location,
    videoLink: meeting.videoLink || '',
    start: meeting.start,
    end: meeting.end,
    allDay: meeting.allDay,
    color: meeting.color,
    organizer: formatUserRef(meeting.organizer),
    attendees,
    status: meeting.status,
    createdAt: meeting.createdAt,
    updatedAt: meeting.updatedAt,
  };
}

function populateMeeting(query) {
  return query
    .populate('organizer', 'name email')
    .populate('attendees.user', 'name email');
}

function buildMeeting(body, { partial = false } = {}) {
  assertObject(body);

  const data = {};

  if (!partial || body.title !== undefined) {
    data.title = requireText(body.title, 'title', { max: 150 });
  }
  if (!partial || body.description !== undefined) {
    data.description = optionalText(body.description, 'description', { max: 2000 });
  }
  if (!partial || body.location !== undefined) {
    data.location = optionalText(body.location, 'location', { max: 200 });
  }
  if (!partial || body.videoLink !== undefined) {
    data.videoLink = optionalText(body.videoLink, 'videoLink', { max: 500 });
  }
  if (!partial || body.allDay !== undefined) {
    data.allDay = optionalBoolean(body.allDay, 'allDay');
  }
  if (!partial || body.color !== undefined) {
    data.color = body.color === undefined ? 'blueberry' : readEnum(body.color, 'color', COLORS);
  }
  if (!partial || body.status !== undefined) {
    data.status = body.status === undefined ? 'confirmed' : readEnum(body.status, 'status', MEETING_STATUSES);
  }

  const hasStart = body.start !== undefined;
  const hasEnd = body.end !== undefined;

  if (hasStart !== hasEnd) {
    throw createError(400, 'Поля start и end должны передаваться вместе');
  }
  if (hasStart) {
    data.start = parseDate(body.start, 'start');
    data.end = parseDate(body.end, 'end');
    if (data.end <= data.start) {
      throw createError(400, 'Поле end должно быть позже поля start');
    }
  } else if (!partial) {
    throw createError(400, 'Поля start и end обязательны');
  }

  if (!partial || body.attendees !== undefined) {
    data.attendeeIds = idList(body.attendees, 'attendees', { max: 100 });
  }

  return data;
}

// Строит массив участников, сохраняя статусы уже приглашённых пользователей.
function buildAttendees(attendeeIds, existing = []) {
  const statusByUser = new Map();
  for (const attendee of existing) {
    const id = attendee.user && attendee.user._id ? attendee.user._id.toString() : String(attendee.user);
    statusByUser.set(id, attendee.status);
  }
  return attendeeIds.map((id) => ({
    user: id,
    status: statusByUser.get(id) || 'pending',
  }));
}

function formatTimeRange(start, end) {
  const dateOpts = { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' };
  const timeOpts = { hour: '2-digit', minute: '2-digit' };
  const from = new Date(start).toLocaleString('ru-RU', dateOpts);
  const to = new Date(end).toLocaleString('ru-RU', timeOpts);
  return `${from}–${to}`;
}

// Проверка пересечений по времени для организатора и участников.
async function assertNoConflicts({ start, end, allDay, organizer, attendeeIds, excludeId }) {
  if (allDay) return;
  if (!start || !end) return;

  const userIds = [organizer, ...attendeeIds];
  if (userIds.length === 0) return;

  const filter = {
    status: 'confirmed',
    start: { $lt: end },
    end: { $gt: start },
    $or: [
      { organizer: { $in: userIds } },
      { 'attendees.user': { $in: userIds } },
    ],
  };
  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const conflicts = await Meeting.find(filter)
    .populate('organizer', 'name email')
    .select('title start end organizer');

  if (conflicts.length > 0) {
    const details = conflicts
      .map((m) => `«${m.title}» (${formatTimeRange(m.start, m.end)})`)
      .join('; ');
    throw createError(409, `Найдено пересечение по времени с: ${details}`);
  }
}

function attendeeUserIds(attendees) {
  return (attendees || []).map((a) => (a.user && a.user._id ? a.user._id.toString() : String(a.user)));
}

function ensureCanModify(req, meeting) {
  if (!meeting) {
    throw createError(404, 'Встреча не найдена');
  }
  const organizerId = meeting.organizer && meeting.organizer._id
    ? meeting.organizer._id.toString()
    : String(meeting.organizer);
  if (organizerId !== req.user.id && req.user.role !== 'admin') {
    throw createError(403, 'Только организатор или администратор может изменять встречу');
  }
}

const RESPONSE_LABELS = {
  accepted: 'принял(а)',
  tentative: 'отметил(а) как «под вопросом»',
  declined: 'отклонил(а)',
};

function formatMeetingDateTime(meeting) {
  const date = new Date(meeting.start);
  if (meeting.allDay) {
    return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Отправляет приглашения участникам. Никогда не бросает исключение наружу.
async function sendInvitationEmails(meeting) {
  try {
    const attendees = (meeting.attendees || []).filter((a) => a.user && a.user.email);
    if (attendees.length === 0) return;

    const organizerName = meeting.organizer && meeting.organizer.name ? meeting.organizer.name : 'Организатор';
    const time = formatMeetingDateTime(meeting);

    for (const attendee of attendees) {
      const lines = [
        `Здравствуйте, ${attendee.user.name}!`,
        '',
        `Вас пригласили на встречу «${meeting.title}».`,
        `Дата и время: ${time}`,
      ];
      if (meeting.location) lines.push(`Место: ${meeting.location}`);
      if (meeting.videoLink) lines.push(`Видеовстреча: ${meeting.videoLink}`);
      lines.push(`Организатор: ${organizerName}`, '', 'Ответьте на приглашение в приложении «Календарь встреч».');

      await sendMail({
        to: attendee.user.email,
        subject: `Приглашение: «${meeting.title}»`,
        text: lines.join('\n'),
      });
    }
  } catch (error) {
    console.error('Не удалось отправить приглашения:', error.message);
  }
}

// Уведомляет организатора об ответе участника.
async function sendResponseNotification(meeting, responderName, status) {
  try {
    if (!meeting.organizer || !meeting.organizer.email) return;
    const label = RESPONSE_LABELS[status] || status;
    await sendMail({
      to: meeting.organizer.email,
      subject: `Ответ на приглашение: «${meeting.title}»`,
      text: `${responderName} ${label} приглашение на встречу «${meeting.title}».`,
    });
  } catch (error) {
    console.error('Не удалось отправить уведомление:', error.message);
  }
}

router.get('/', asyncHandler(async (req, res) => {
  const filter = {};

  const hasStart = req.query.start !== undefined;
  const hasEnd = req.query.end !== undefined;
  if (hasStart !== hasEnd) {
    throw createError(400, 'Параметры start и end должны передаваться вместе');
  }
  if (hasStart) {
    const start = parseDate(String(req.query.start), 'start');
    const end = parseDate(String(req.query.end), 'end');
    if (end <= start) {
      throw createError(400, 'Параметр end должен быть позже параметра start');
    }
    filter.start = { $lt: end };
    filter.end = { $gt: start };
  }

  if (req.query.search !== undefined) {
    const search = String(req.query.search).trim();
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { title: pattern },
        { description: pattern },
        { location: pattern },
      ];
    }
  }

  const meetings = await populateMeeting(Meeting.find(filter)).sort({ start: 1 });
  res.json(meetings.map(formatMeeting));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = readId(req.params.id);
  const meeting = await populateMeeting(Meeting.findById(id));
  if (!meeting) {
    throw createError(404, 'Встреча не найдена');
  }
  res.json(formatMeeting(meeting));
}));

router.post('/', authenticate, asyncHandler(async (req, res) => {
  const data = buildMeeting(req.body);
  const attendeeIds = data.attendeeIds;
  delete data.attendeeIds;

  await assertNoConflicts({
    start: data.start,
    end: data.end,
    allDay: data.allDay,
    organizer: req.user.id,
    attendeeIds,
  });

  data.organizer = req.user.id;
  data.attendees = buildAttendees(attendeeIds);

  const meeting = await Meeting.create(data);
  const populated = await populateMeeting(Meeting.findById(meeting._id));
  const formatted = formatMeeting(populated);

  // Асинхронная рассылка приглашений участникам (не блокирует ответ).
  sendInvitationEmails(populated);

  const io = req.app.get('io');
  if (io) {
    io.emit('meeting:created', formatted);
  }

  res.status(201).json(formatted);
}));

router.put('/:id', authenticate, asyncHandler(async (req, res) => {
  const id = readId(req.params.id);
  const meeting = await Meeting.findById(id);
  ensureCanModify(req, meeting);

  const data = buildMeeting(req.body);
  const attendeeIds = data.attendeeIds;
  delete data.attendeeIds;

  await assertNoConflicts({
    start: data.start,
    end: data.end,
    allDay: data.allDay,
    organizer: meeting.organizer.toString(),
    attendeeIds,
    excludeId: id,
  });

  data.organizer = meeting.organizer;
  data.attendees = buildAttendees(attendeeIds);

  const updated = await populateMeeting(
    Meeting.findByIdAndUpdate(id, data, { new: true, runValidators: true }),
  );
  const formatted = formatMeeting(updated);

  const io = req.app.get('io');
  if (io) {
    io.emit('meeting:updated', formatted);
  }

  res.json(formatted);
}));

router.patch('/:id', authenticate, asyncHandler(async (req, res) => {
  const id = readId(req.params.id);
  const meeting = await Meeting.findById(id);
  ensureCanModify(req, meeting);

  const data = buildMeeting(req.body, { partial: true });
  const attendeeIds = data.attendeeIds;
  delete data.attendeeIds;

  const start = data.start !== undefined ? data.start : meeting.start;
  const end = data.end !== undefined ? data.end : meeting.end;
  const allDay = data.allDay !== undefined ? data.allDay : meeting.allDay;
  const conflictAttendeeIds = attendeeIds !== undefined
    ? attendeeIds
    : attendeeUserIds(meeting.attendees);

  await assertNoConflicts({
    start,
    end,
    allDay,
    organizer: meeting.organizer.toString(),
    attendeeIds: conflictAttendeeIds,
    excludeId: id,
  });

  if (attendeeIds !== undefined) {
    data.attendees = buildAttendees(attendeeIds, meeting.attendees);
  }

  const updated = await populateMeeting(
    Meeting.findByIdAndUpdate(id, data, { new: true, runValidators: true }),
  );
  const formatted = formatMeeting(updated);

  const io = req.app.get('io');
  if (io) {
    io.emit('meeting:updated', formatted);
  }

  res.json(formatted);
}));

router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  const id = readId(req.params.id);
  const meeting = await Meeting.findById(id);
  ensureCanModify(req, meeting);

  await Meeting.findByIdAndDelete(id);

  const io = req.app.get('io');
  if (io) {
    io.emit('meeting:deleted', { id });
  }

  res.json({ message: 'Встреча удалена', id });
}));

// Ответ на приглашение: accepted / tentative / declined.
router.post('/:id/respond', authenticate, asyncHandler(async (req, res) => {
  const id = readId(req.params.id);
  assertObject(req.body);
  const status = readEnum(req.body.status, 'status', ATTENDEE_STATUSES);

  const meeting = await Meeting.findById(id);
  if (!meeting) {
    throw createError(404, 'Встреча не найдена');
  }

  const attendee = (meeting.attendees || []).find((a) => {
    const uid = a.user && a.user._id ? a.user._id.toString() : String(a.user);
    return uid === req.user.id;
  });
  if (!attendee) {
    throw createError(403, 'Вы не являетесь участником этой встречи');
  }

  attendee.status = status;
  await meeting.save();

  const populated = await populateMeeting(Meeting.findById(id));
  const formatted = formatMeeting(populated);

  // Уведомляем организатора об ответе участника.
  const responder = (populated.attendees || []).find(
    (a) => a.user && a.user._id && a.user._id.toString() === req.user.id,
  );
  const responderName = responder && responder.user.name ? responder.user.name : 'Участник';
  sendResponseNotification(populated, responderName, status);

  const io = req.app.get('io');
  if (io) {
    io.emit('meeting:updated', formatted);
  }

  res.json(formatted);
}));

module.exports = router;
