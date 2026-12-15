const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../../models');
const {
  createError,
  assertObject,
  requireText,
  requireEmail,
  requirePassword,
  asyncHandler,
} = require('../utils/errors');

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

function readCredentials(body) {
  assertObject(body);

  const email = requireEmail(body.email, 'email');
  const password = requirePassword(body.password, 'password', { min: 6, max: 128 });

  return { email, password };
}

function readName(body) {
  return requireText(body.name, 'name', { max: 100 });
}

function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '12h' },
  );
}

router.post('/register', asyncHandler(async (req, res) => {
  const { email, password } = readCredentials(req.body);
  const name = readName(req.body);
  const existing = await User.findOne({ email });
  if (existing) {
    throw createError(409, 'Пользователь с таким email уже существует');
  }

  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role: 'user',
  });

  res.status(201).json({
    token: signToken(user),
    user: formatUser(user),
  });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = readCredentials(req.body);
  const user = await User.findOne({ email });
  const matches = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !matches) {
    throw createError(401, 'Неверный email или пароль');
  }

  res.json({
    token: signToken(user),
    user: formatUser(user),
  });
}));

module.exports = router;
