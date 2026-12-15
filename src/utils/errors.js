function createError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Валидация идентификатора MongoDB (ObjectId, 24 hex-символа).
function readId(raw) {
  if (typeof raw !== 'string' || !OBJECT_ID_RE.test(raw)) {
    throw createError(400, 'Некорректный идентификатор');
  }
  return raw;
}

function assertObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError(400, 'Тело запроса должно быть JSON-объектом');
  }
}

// Обязательная непустая строка. options.max — максимальная длина.
function requireText(value, field, options = {}) {
  if (typeof value !== 'string' || !value.trim()) {
    throw createError(400, `Поле ${field} обязательно и должно быть непустой строкой`);
  }
  const text = value.trim();
  if (options.max !== undefined && text.length > options.max) {
    throw createError(400, `Поле ${field} должно содержать не более ${options.max} символов`);
  }
  return text;
}

// Необязательная строка (пустое значение → ''). options.max — максимальная длина.
function optionalText(value, field, options = {}) {
  if (value === undefined || value === null || value === '') {
    return '';
  }
  if (typeof value !== 'string') {
    throw createError(400, `Поле ${field} должно быть строкой`);
  }
  const text = value.trim();
  if (options.max !== undefined && text.length > options.max) {
    throw createError(400, `Поле ${field} должно содержать не более ${options.max} символов`);
  }
  return text;
}

// Массив строк. options.max — макс. число элементов, options.itemMax — макс. длина элемента.
function stringList(value, field, options = {}) {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw createError(400, `Поле ${field} должно быть массивом строк`);
  }
  if (options.max !== undefined && value.length > options.max) {
    throw createError(400, `Поле ${field} должно содержать не более ${options.max} элементов`);
  }
  return value.map((item, index) => {
    if (typeof item !== 'string' || !item.trim()) {
      throw createError(400, `Элемент ${field}[${index}] должен быть непустой строкой`);
    }
    const text = item.trim();
    if (options.itemMax !== undefined && text.length > options.itemMax) {
      throw createError(400, `Элемент ${field}[${index}] должен содержать не более ${options.itemMax} символов`);
    }
    return text;
  });
}

// Массив идентификаторов MongoDB (ObjectId). options.max — макс. число элементов.
// Убирает дубликаты, сохраняя порядок первого вхождения.
function idList(value, field, options = {}) {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw createError(400, `Поле ${field} должно быть массивом идентификаторов`);
  }
  if (options.max !== undefined && value.length > options.max) {
    throw createError(400, `Поле ${field} должно содержать не более ${options.max} элементов`);
  }
  const seen = new Set();
  const result = [];
  for (let index = 0; index < value.length; index += 1) {
    const item = value[index];
    if (typeof item !== 'string' || !OBJECT_ID_RE.test(item)) {
      throw createError(400, `Элемент ${field}[${index}] должен быть корректным идентификатором`);
    }
    if (!seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

// Необязательный логический флаг (по умолчанию false).
function optionalBoolean(value, field) {
  if (value === undefined || value === null) {
    return false;
  }
  if (typeof value !== 'boolean') {
    throw createError(400, `Поле ${field} должно быть логическим значением true/false`);
  }
  return value;
}

// Обязательный корректный email (приводится к нижнему регистру).
function requireEmail(value, field) {
  const email = requireText(value, field, { max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(email)) {
    throw createError(400, `Поле ${field} должно быть корректным адресом электронной почты`);
  }
  return email;
}

// Пароль: минимум и максимум символов.
function requirePassword(value, field, options = {}) {
  const min = options.min !== undefined ? options.min : 6;
  const max = options.max !== undefined ? options.max : 128;
  if (typeof value !== 'string' || value.length < min) {
    throw createError(400, `Пароль должен содержать не менее ${min} символов`);
  }
  if (value.length > max) {
    throw createError(400, `Пароль должен содержать не более ${max} символов`);
  }
  return value;
}

// Обязательная дата (ISO). Возвращает ISO-строку.
function requireDate(value, field) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw createError(400, `Поле ${field} должно быть корректной датой в формате ISO`);
  }
  return new Date(value).toISOString();
}

// Необязательная дата (пустое значение → '').
function optionalDate(value, field) {
  if (value === undefined || value === null || value === '') {
    return '';
  }
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw createError(400, `Поле ${field} должно быть корректной датой`);
  }
  return new Date(value).toISOString();
}

// Положительное целое число (или null). options.max — верхняя граница.
function optionalPositiveInt(value, field, options = {}) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw createError(400, `Поле ${field} должно быть положительным целым числом`);
  }
  if (options.max !== undefined && number > options.max) {
    throw createError(400, `Поле ${field} должно быть не более ${options.max}`);
  }
  return number;
}

// Проверка значения по списку допустимых значений.
function readEnum(value, field, allowed) {
  if (!allowed.includes(value)) {
    throw createError(400, `Поле ${field} должно быть одним из: ${allowed.join(', ')}`);
  }
  return value;
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = {
  createError,
  readId,
  assertObject,
  requireText,
  optionalText,
  stringList,
  idList,
  optionalBoolean,
  requireEmail,
  requirePassword,
  requireDate,
  optionalDate,
  optionalPositiveInt,
  readEnum,
  asyncHandler,
};
