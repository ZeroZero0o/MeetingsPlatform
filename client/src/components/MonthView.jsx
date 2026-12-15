import { isSameDay, isSameMonth, isToday } from '../utils/date.js';
import { formatTime } from '../utils/format.js';
import { EVENT_COLORS, textColorFor } from '../data/colors.js';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function eventsForDay(meetings, day) {
  return meetings
    .filter((m) => isSameDay(new Date(m.start), day))
    .sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return new Date(a.start) - new Date(b.start);
    });
}

export default function MonthView({ days, currentDate, meetings, onSelectDay, onOpenEvent }) {
  const month = currentDate.getMonth();

  return (
    <div className="month-view">
      <div className="month-weekdays">
        {WEEKDAYS.map((name) => (
          <div key={name} className="month-weekday">{name}</div>
        ))}
      </div>
      <div className="month-grid">
        {days.map((day) => {
          const inMonth = isSameMonth(day, currentDate);
          const today = isToday(day);
          const dayEvents = eventsForDay(meetings, day);
          const overflow = Math.max(0, dayEvents.length - 3);

          return (
            <button
              key={day.toISOString()}
              type="button"
              className={`month-cell${inMonth ? '' : ' month-cell-outside'}${today ? ' month-cell-today' : ''}`}
              onClick={() => onSelectDay(day)}
            >
              <span className="month-day-number">{day.getDate()}</span>
              <div className="month-events">
                {dayEvents.slice(0, 3).map((event) => {
                  const color = EVENT_COLORS[event.color] || EVENT_COLORS.blueberry;
                  return (
                    <span
                      key={event.id}
                      className={`month-event${event.status === 'cancelled' ? ' month-event-cancelled' : ''}`}
                      style={{ background: color, color: textColorFor(color) }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEvent(event);
                      }}
                    >
                      {!event.allDay && <span className="month-event-time">{formatTime(event.start)}</span>}
                      <span className="month-event-title">{event.title}</span>
                    </span>
                  );
                })}
                {overflow > 0 && <span className="month-event-more">+{overflow} ещё</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
