import { isSameDay, isToday } from '../utils/date.js';
import { formatTime } from '../utils/format.js';
import { EVENT_COLORS, textColorFor } from '../data/colors.js';

const HOUR_HEIGHT = 48;
const HOURS = 24;
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function minutesSinceMidnight(iso) {
  const date = new Date(iso);
  return date.getHours() * 60 + date.getMinutes();
}

function clusterEvents(events) {
  const sorted = [...events].sort((a, b) => new Date(a.start) - new Date(b.start));
  const clusters = [];
  let cluster = [];
  let clusterEnd = -Infinity;

  for (const event of sorted) {
    const start = new Date(event.start).getTime();
    const end = new Date(event.end).getTime();
    if (cluster.length > 0 && start >= clusterEnd) {
      clusters.push(cluster);
      cluster = [];
      clusterEnd = -Infinity;
    }
    cluster.push(event);
    clusterEnd = Math.max(clusterEnd, end);
  }
  if (cluster.length) clusters.push(cluster);
  return clusters;
}

// Раскладывает пересекающиеся события по колонкам.
function layoutEvents(events) {
  return clusterEvents(events).flatMap((group) => {
    const columns = [];
    const placed = group.map((event) => {
      const start = new Date(event.start).getTime();
      const end = new Date(event.end).getTime();
      let index = columns.findIndex((lastEnd) => lastEnd <= start);
      if (index === -1) {
        columns.push(end);
        index = columns.length - 1;
      } else {
        columns[index] = end;
      }
      return { event, col: index };
    });

    const totalCols = columns.length;
    return placed.map(({ event, col }) => {
      const startMin = minutesSinceMidnight(event.start);
      const endMin = minutesSinceMidnight(event.end);
      return {
        event,
        col,
        totalCols,
        top: (startMin / 60) * HOUR_HEIGHT,
        height: Math.max(20, ((endMin - startMin) / 60) * HOUR_HEIGHT),
      };
    });
  });
}

export default function TimeGridView({ days, meetings, onSlotClick, onOpenEvent }) {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="time-grid">
      <div className="tg-header" style={{ '--cols': days.length }}>
        <div className="tg-gutter" />
        {days.map((day) => {
          const today = isToday(day);
          const allDayEvents = meetings.filter(
            (m) => m.allDay && isSameDay(new Date(m.start), day),
          );
          return (
            <div key={day.toISOString()} className={`tg-day-head${today ? ' tg-day-head-today' : ''}`}>
              <span className="tg-day-name">{WEEKDAYS[(day.getDay() + 6) % 7]}</span>
              <span className="tg-day-number">{day.getDate()}</span>
              {allDayEvents.map((event) => {
                const color = EVENT_COLORS[event.color] || EVENT_COLORS.blueberry;
                return (
                  <button
                    key={event.id}
                    type="button"
                    className="tg-all-day"
                    style={{ background: color, color: textColorFor(color) }}
                    onClick={() => onOpenEvent(event)}
                  >
                    {event.title}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="tg-scroll">
        <div className="tg-body" style={{ height: HOURS * HOUR_HEIGHT, '--cols': days.length }}>
          <div className="tg-gutter">
            {Array.from({ length: HOURS }, (_, hour) => (
              <div key={hour} className="tg-hour-label">
                {hour === 0 ? '' : `${String(hour).padStart(2, '0')}:00`}
              </div>
            ))}
          </div>

          {days.map((day) => {
            const dayEvents = layoutEvents(
              meetings.filter(
                (m) => !m.allDay && isSameDay(new Date(m.start), day),
              ),
            );
            const today = isToday(day);

            return (
              <div key={day.toISOString()} className="tg-col">
                {Array.from({ length: HOURS }, (_, hour) => (
                  <div
                    key={hour}
                    className="tg-hour"
                    onClick={() => {
                      const start = new Date(day);
                      start.setHours(hour, 0, 0, 0);
                      onSlotClick(start);
                    }}
                  />
                ))}
                {today && (
                  <div className="tg-now" style={{ top: (nowMinutes / 60) * HOUR_HEIGHT }} />
                )}
                {dayEvents.map(({ event, col, totalCols, top, height }) => {
                  const color = EVENT_COLORS[event.color] || EVENT_COLORS.blueberry;
                  const width = 100 / totalCols;
                  return (
                    <div
                      key={event.id}
                      className={`tg-event${event.status === 'cancelled' ? ' tg-event-cancelled' : ''}`}
                      style={{
                        top,
                        height,
                        left: `calc(${col * width}% + 2px)`,
                        width: `calc(${width}% - 4px)`,
                        background: color,
                        color: textColorFor(color),
                      }}
                      onClick={() => onOpenEvent(event)}
                    >
                      <span className="tg-event-title">{event.title}</span>
                      <span className="tg-event-time">
                        {formatTime(event.start)}–{formatTime(event.end)}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
