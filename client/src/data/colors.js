// Палитра цветов событий — аналог цветов Google Calendar.
export const EVENT_COLORS = {
  tomato: '#d50000',
  flamingo: '#e67c73',
  tangerine: '#f4511e',
  banana: '#f6bf26',
  sage: '#33b679',
  basil: '#0b8043',
  peacock: '#039be5',
  blueberry: '#3f51b5',
  lavender: '#7986cb',
  grape: '#8e24aa',
  graphite: '#616161',
};

export const COLOR_KEYS = Object.keys(EVENT_COLORS);

export const COLOR_LABELS = {
  tomato: 'Томатный',
  flamingo: 'Фламинго',
  tangerine: 'Мандариновый',
  banana: 'Банановый',
  sage: 'Шалфей',
  basil: 'Базилик',
  peacock: 'Павлин',
  blueberry: 'Черника',
  lavender: 'Лаванда',
  grape: 'Виноград',
  graphite: 'Графит',
};

export const ATTENDEE_STATUS_LABELS = {
  pending: 'Ожидает ответа',
  accepted: 'Принял',
  tentative: 'Под вопросом',
  declined: 'Отклонил',
};

// Определяет контрастный цвет текста (белый или тёмный) по HEX-фону.
export function textColorFor(hex) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#1f2937' : '#ffffff';
}
