const express = require('express');
const { User } = require('../../models');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
  };
}

// Список пользователей для выбора участников встречи.
router.get('/', authenticate, asyncHandler(async (req, res) => {
  const filter = {};

  if (req.query.search !== undefined) {
    const search = String(req.query.search).trim();
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: pattern }, { email: pattern }];
    }
  }

  const users = await User.find(filter).sort({ name: 1 }).limit(100);
  res.json(users.map(formatUser));
}));

module.exports = router;
