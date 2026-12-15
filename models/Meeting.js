const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

// Палитра цветов события — аналог цветов Google Calendar.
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

const ATTENDEE_STATUSES = ['pending', 'accepted', 'tentative', 'declined'];
const MEETING_STATUSES = ['confirmed', 'cancelled'];

// Участник встречи: приглашённый пользователь и статус его ответа.
const attendeeSchema = new mongoose.Schema(
  {
    user: {
      type: ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ATTENDEE_STATUSES,
      default: 'pending',
    },
  },
  { _id: false },
);

const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 150,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    location: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    // Ссылка на онлайн-встречу (например, Jitsi Meet).
    videoLink: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    // Начало и конец события. end строго больше start.
    start: {
      type: Date,
      required: true,
    },
    end: {
      type: Date,
      required: true,
    },
    allDay: {
      type: Boolean,
      default: false,
    },
    color: {
      type: String,
      enum: COLORS,
      default: 'blueberry',
    },
    organizer: {
      type: ObjectId,
      ref: 'User',
      required: true,
    },
    attendees: {
      type: [attendeeSchema],
      default: [],
    },
    status: {
      type: String,
      enum: MEETING_STATUSES,
      default: 'confirmed',
    },
  },
  { timestamps: true },
);

meetingSchema.index({ start: 1, end: 1 });
meetingSchema.index({ organizer: 1 });
meetingSchema.index({ 'attendees.user': 1 });

module.exports = mongoose.model('Meeting', meetingSchema);
