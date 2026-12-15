const express = require('express');
const { User } = require('../../models');
const { authenticate } = require('../middleware/auth');
const { createError, assertObject, requireText, asyncHandler } = require('../utils/errors');

const router = express.Router();

function formatUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    throw createError(401, 'Пользователь не найден');
  }
  res.json(formatUser(user));
}));

// Обновление собственного профиля (имя).
router.patch('/', authenticate, asyncHandler(async (req, res) => {
  assertObject(req.body);
  if (req.body.name === undefined) {
    throw createError(400, 'Нет полей для обновления');
  }
  const name = requireText(req.body.name, 'name', { max: 100 });

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { name },
    { new: true, runValidators: true },
  );
  if (!user) {
    throw createError(401, 'Пользователь не найден');
  }
  res.json(formatUser(user));
}));

module.exports = router;
