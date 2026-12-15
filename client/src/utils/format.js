export function formatDate(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export function formatTimeRange(startIso, endIso) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const sameDay = start.toDateString() === end.toDateString();

  const dateOpts = { day: '2-digit', month: '2-digit', year: 'numeric' };
  const timeOpts = { hour: '2-digit', minute: '2-digit' };

  const startDate = start.toLocaleDateString('ru-RU', dateOpts);
  const startTime = start.toLocaleTimeString('ru-RU', timeOpts);
  const endDate = end.toLocaleDateString('ru-RU', dateOpts);
  const endTime = end.toLocaleTimeString('ru-RU', timeOpts);

  if (sameDay) {
    return `${startDate} ${startTime}–${endTime}`;
  }
  return `${startDate} ${startTime} – ${endDate} ${endTime}`;
}

// Преобразует ISO-строку в локальное значение для input[type=datetime-local].
export function toDateTimeLocal(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
