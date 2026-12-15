import { useState } from 'react';
import { formatTimeRange, formatDate } from '../utils/format.js';
import { EVENT_COLORS, textColorFor, ATTENDEE_STATUS_LABELS } from '../data/colors.js';
import MeetingChat from './MeetingChat.jsx';

const RESPOND_ACTIONS = [
  { status: 'accepted', label: 'Принять' },
  { status: 'tentative', label: 'Под вопросом' },
  { status: 'declined', label: 'Отклонить' },
];

export default function EventDetail({ meeting, currentUser, onClose, onEdit, onDelete, onRespond, onToggleCancel }) {
  const [busy, setBusy] = useState(false);

  const isOrganizer = meeting.organizer?.id === currentUser.id;
  const isAdmin = currentUser.role === 'admin';
  const canManage = isOrganizer || isAdmin;
  const myAttendee = (meeting.attendees || []).find((a) => a.id === currentUser.id);
  const color = EVENT_COLORS[meeting.color] || EVENT_COLORS.blueberry;
  const cancelled = meeting.status === 'cancelled';

  async function run(action) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-detail" onClick={(e) => e.stopPropagation()}>
        <div className="detail-color-bar" style={{ background: color }} />
        <header className="modal-header">
          <h2 className={cancelled ? 'detail-title-cancelled' : ''}>{meeting.title}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть">×</button>
        </header>

        {cancelled && <span className="detail-cancelled-badge">Встреча отменена</span>}

        <div className="detail-body">
          <p className="detail-time">
            {meeting.allDay
              ? 'Весь день'
              : formatTimeRange(meeting.start, meeting.end)}
          </p>

          {meeting.location && (
            <p className="detail-row"><span className="detail-label">Место</span>{meeting.location}</p>
          )}
          {meeting.videoLink && (
            <div className="detail-row">
              <span className="detail-label">Видеовстреча</span>
              <a
                className="detail-video-link"
                href={meeting.videoLink}
                target="_blank"
                rel="noreferrer"
              >
                Подключиться
              </a>
            </div>
          )}
          {meeting.description && (
            <p className="detail-row"><span className="detail-label">Описание</span>{meeting.description}</p>
          )}

          <p className="detail-row">
            <span className="detail-label">Организатор</span>
            {meeting.organizer?.name || meeting.organizer?.email || '—'}
          </p>

          {meeting.attendees?.length > 0 && (
            <div className="detail-attendees">
              <span className="detail-label">Участники</span>
              <ul>
                {meeting.attendees.map((attendee) => (
                  <li key={attendee.id}>
                    <span className="detail-attendee-name">
                      {attendee.name || attendee.email}
                      {attendee.id === currentUser.id && ' (вы)'}
                    </span>
                    <span className={`attendee-badge attendee-badge-${attendee.status}`}>
                      {ATTENDEE_STATUS_LABELS[attendee.status]}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="detail-created">Создано: {formatDate(meeting.createdAt)}</p>
        </div>

        {myAttendee && !cancelled && (
          <div className="detail-respond">
            <span className="detail-label">Ваш ответ:</span>
            <div className="respond-actions">
              {RESPOND_ACTIONS.map((action) => (
                <button
                  key={action.status}
                  type="button"
                  className={`respond-button${myAttendee.status === action.status ? ' active' : ''}`}
                  disabled={busy}
                  onClick={() => run(() => onRespond(action.status))}
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {canManage && (
          <div className="modal-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={busy}
              onClick={() => run(onToggleCancel)}
            >
              {cancelled ? 'Восстановить' : 'Отменить встречу'}
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={busy}
              onClick={onEdit}
            >
              Редактировать
            </button>
            <button
              type="button"
              className="button-danger"
              disabled={busy}
              onClick={() => run(onDelete)}
            >
              Удалить
            </button>
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="button-secondary" onClick={onClose}>
            Закрыть
          </button>
        </div>

        <div className="detail-chat">
          <h3 className="detail-chat-title">Чат встречи</h3>
          <MeetingChat meetingId={meeting.id} currentUser={currentUser} />
        </div>
      </div>
    </div>
  );
}
