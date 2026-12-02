const mongoose = require('mongoose');

// Сообщение чата встречи. История хранится в MongoDB, чтобы после
// переподключения пользователь видел предыдущие сообщения.
const messageSchema = new mongoose.Schema(
  {
    meetingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meeting',
      required: true,
      index: true,
    },
    user: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Message', messageSchema);
