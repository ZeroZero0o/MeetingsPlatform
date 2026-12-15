// Утилиты работы с датами без внешних библиотек.
// Неделя начинается с понедельника (русская конвенция).

export function startOfDay(date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function addDays(date, amount) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

export function addMonths(date, amount) {
  const result = new Date(date);
  result.setMonth(result.getMonth() + amount);
  return result;
}

export function startOfWeek(date) {
  const result = startOfDay(date);
  const day = result.getDay(); // 0 = воскресенье
  const diff = day === 0 ? -6 : 1 - day;
  result.setDate(result.getDate() + diff);
  return result;
}

export function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function daysInMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

export function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isSameMonth(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function isToday(date) {
  return isSameDay(date, new Date());
}

// Дни сетки месяца (включая соседние месяцы) — всегда целые недели.
export function monthGridDays(anchor) {
  const first = startOfWeek(startOfMonth(anchor));
  const days = [];
  for (let i = 0; i < 42; i += 1) {
    days.push(addDays(first, i));
  }
  return days;
}

export function weekDays(anchor) {
  const first = startOfWeek(anchor);
  const days = [];
  for (let i = 0; i < 7; i += 1) {
    days.push(addDays(first, i));
  }
  return days;
}

export function toISODate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toISOTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDateAndTime(dateStr, timeStr) {
  // dateStr вида YYYY-MM-DD, timeStr вида HH:mm — трактуются как локальное время.
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}
