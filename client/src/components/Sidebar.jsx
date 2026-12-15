import { monthGridDays, addMonths, isSameDay, isSameMonth, isToday, startOfDay } from '../utils/date.js';
import { formatDate } from '../utils/format.js';
import { EVENT_COLORS } from '../data/colors.js';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export default function Sidebar({ currentDate, meetings, onNavigate }) {
  const gridDays = monthGridDays(currentDate);
  const monthLabel = currentDate.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });

  const upcoming = meetings
    .filter((m) => new Date(m.start) >= startOfDay(new Date()) && m.status !== 'cancelled')
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .slice(0, 8);

  return (
    <aside className="sidebar">
      <div className="mini-calendar">
        <div className="mini-calendar-head">
          <button type="button" onClick={() => onNavigate(addMonths(currentDate, -1))}>‹</button>
          <span>{monthLabel}</span>
          <button type="button" onClick={() => onNavigate(addMonths(currentDate, 1))}>›</button>
        </div>
        <div className="mini-weekdays">
          {WEEKDAYS.map((d) => <span key={d}>{d[0]}</span>)}
        </div>
        <div className="mini-grid">
          {gridDays.map((day) => {
            const inMonth = isSameMonth(day, currentDate);
            const selected = isSameDay(day, currentDate);
            return (
              <button
                key={day.toISOString()}
                type="button"
                className={`mini-day${inMonth ? '' : ' mini-day-outside'}${isToday(day) ? ' mini-day-today' : ''}${selected ? ' mini-day-selected' : ''}`}
                onClick={() => onNavigate(day)}
              >
                {day.getDate()}
              </button>
            );
          })}
        </div>
      </div>

      <div className="upcoming">
        <h3>Ближайшие встречи</h3>
        {upcoming.length === 0 ? (
          <p className="upcoming-empty">Нет предстоящих встреч</p>
        ) : (
          <ul>
            {upcoming.map((m) => (
              <li key={m.id} className="upcoming-item" onClick={() => onNavigate(new Date(m.start))}>
                <span
                  className="upcoming-dot"
                  style={{ background: EVENT_COLORS[m.color] || EVENT_COLORS.blueberry }}
                />
                <div className="upcoming-info">
                  <span className="upcoming-title">{m.title}</span>
                  <span className="upcoming-time">{formatDate(m.start)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
