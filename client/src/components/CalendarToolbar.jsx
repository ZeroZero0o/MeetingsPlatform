import { startOfWeek, addDays } from '../utils/date.js';

const VIEWS = [
  { value: 'month', label: 'Месяц' },
  { value: 'week', label: 'Неделя' },
  { value: 'day', label: 'День' },
];

function periodLabel(view, currentDate) {
  if (view === 'month') {
    return currentDate.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  }
  if (view === 'week') {
    const start = startOfWeek(currentDate);
    const end = addDays(start, 6);
    const startLabel = start.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    const endLabel = end.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    return `${startLabel} – ${endLabel}`;
  }
  return currentDate.toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function CalendarToolbar({
  view,
  currentDate,
  onPrev,
  onNext,
  onToday,
  onViewChange,
  onCreate,
}) {
  return (
    <div className="toolbar">
      <div className="toolbar-left">
        <button type="button" className="button-secondary" onClick={onToday}>
          Сегодня
        </button>
        <div className="nav-arrows">
          <button type="button" onClick={onPrev} aria-label="Назад">‹</button>
          <button type="button" onClick={onNext} aria-label="Вперёд">›</button>
        </div>
        <h2 className="toolbar-title">{periodLabel(view, currentDate)}</h2>
      </div>
      <div className="toolbar-right">
        <div className="view-switcher">
          {VIEWS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={view === item.value ? 'active' : ''}
              onClick={() => onViewChange(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="button-primary" onClick={onCreate}>
          Создать
        </button>
      </div>
    </div>
  );
}
