const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

// Сообщение чата встречи. История хранится в MongoDB, чтобы после
// переподключения пользователь видел предыдущие сообщения.
const messageSchema = new mongoose.Schema(
  {
    meetingId: {
      type: ObjectId,
      ref: 'Meeting',
      required: true,
      index: true,
    },
    user: {
      type: ObjectId,
      ref: 'User',
      default: null,
    },
    // Снимок имени автора на момент отправки (не зависит от переименования).
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Message', messageSchema);
