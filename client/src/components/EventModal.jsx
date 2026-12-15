import { useEffect, useMemo, useState } from 'react';
import { fetchUsers, getErrorMessage } from '../api.js';
import { toISODate, toISOTime, fromDateAndTime } from '../utils/date.js';
import { COLOR_KEYS, COLOR_LABELS, EVENT_COLORS, ATTENDEE_STATUS_LABELS } from '../data/colors.js';
import { generateVideoLink } from '../utils/video.js';

function nextHour() {
  const date = new Date();
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  return date;
}

function initialValues(mode, initial, defaultDate) {
  if (mode === 'edit' && initial) {
    return {
      title: initial.title,
      allDay: initial.allDay,
      date: toISODate(new Date(initial.start)),
      startTime: toISOTime(new Date(initial.start)),
      endTime: toISOTime(new Date(initial.end)),
      location: initial.location || '',
      video: Boolean(initial.videoLink),
      videoLink: initial.videoLink || '',
      description: initial.description || '',
      color: initial.color || 'blueberry',
      attendees: (initial.attendees || []).map((a) => a.id),
    };
  }
  const start = defaultDate || nextHour();
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    title: '',
    allDay: false,
    date: toISODate(start),
    startTime: toISOTime(start),
    endTime: toISOTime(end),
    location: '',
    video: false,
    videoLink: '',
    description: '',
    color: 'blueberry',
    attendees: [],
  };
}

export default function EventModal({ mode, initial, defaultDate, currentUser, onSubmit, onClose }) {
  const [values, setValues] = useState(() => initialValues(mode, initial, defaultDate));
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const isEdit = mode === 'edit';

  useEffect(() => {
    fetchUsers('')
      .then((data) => setUsers(data.filter((u) => u.id !== currentUser.id)))
      .catch(() => {});
  }, [currentUser.id]);

  const statusMap = useMemo(() => {
    if (!initial) return {};
    const map = {};
    for (const attendee of initial.attendees || []) {
      map[attendee.id] = attendee.status;
    }
    return map;
  }, [initial]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }, [users, search]);

  function setField(name, value) {
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  function toggleAttendee(id) {
    setValues((prev) => {
      const has = prev.attendees.includes(id);
      return {
        ...prev,
        attendees: has ? prev.attendees.filter((x) => x !== id) : [...prev.attendees, id],
      };
    });
  }

  function toggleVideo(checked) {
    setValues((prev) => ({
      ...prev,
      video: checked,
      videoLink: checked ? prev.videoLink || generateVideoLink() : '',
    }));
  }

  function buildPayload() {
    const start = values.allDay
      ? fromDateAndTime(values.date, '00:00')
      : fromDateAndTime(values.date, values.startTime);
    const end = values.allDay
      ? fromDateAndTime(values.date, '23:59')
      : fromDateAndTime(values.date, values.endTime);

    return {
      title: values.title.trim(),
      allDay: values.allDay,
      start: start.toISOString(),
      end: end.toISOString(),
      location: values.location.trim(),
      videoLink: values.video ? values.videoLink : '',
      description: values.description.trim(),
      color: values.color,
      attendees: values.attendees,
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const start = values.allDay
      ? fromDateAndTime(values.date, '00:00')
      : fromDateAndTime(values.date, values.startTime);
    const end = values.allDay
      ? fromDateAndTime(values.date, '23:59')
      : fromDateAndTime(values.date, values.endTime);

    if (end <= start) {
      setError('Время окончания должно быть позже времени начала');
      return;
    }

    setSaving(true);
    try {
      await onSubmit(buildPayload());
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <h2>{isEdit ? 'Редактировать встречу' : 'Новая встреча'}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть">×</button>
        </header>

        <form className="event-form" onSubmit={handleSubmit}>
          <label className="field">
            Название *
            <input
              type="text"
              value={values.title}
              onChange={(e) => setField('title', e.target.value)}
              required
              autoFocus
            />
          </label>

          <label className="field-check">
            <input
              type="checkbox"
              checked={values.allDay}
              onChange={(e) => setField('allDay', e.target.checked)}
            />
            На весь день
          </label>

          <label className="field">
            Дата *
            <input
              type="date"
              value={values.date}
              onChange={(e) => setField('date', e.target.value)}
              required
            />
          </label>

          {!values.allDay && (
            <div className="field-row">
              <label className="field">
                Время начала
                <input
                  type="time"
                  value={values.startTime}
                  onChange={(e) => setField('startTime', e.target.value)}
                />
              </label>
              <label className="field">
                Время окончания
                <input
                  type="time"
                  value={values.endTime}
                  onChange={(e) => setField('endTime', e.target.value)}
                />
              </label>
            </div>
          )}

          <label className="field">
            Место
            <input
              type="text"
              value={values.location}
              onChange={(e) => setField('location', e.target.value)}
            />
          </label>

          <label className="field-check">
            <input
              type="checkbox"
              checked={values.video}
              onChange={(e) => toggleVideo(e.target.checked)}
            />
            Видеовстреча (Jitsi)
          </label>

          {values.video && (
            <div className="field">
              <span className="field-label">Ссылка на видеовстречу</span>
              <div className="video-link-row">
                <input type="text" value={values.videoLink} readOnly />
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => setField('videoLink', generateVideoLink())}
                >
                  Новая ссылка
                </button>
              </div>
            </div>
          )}

          <label className="field">
            Описание
            <textarea
              rows={2}
              value={values.description}
              onChange={(e) => setField('description', e.target.value)}
            />
          </label>

          <div className="field">
            <span className="field-label">Цвет</span>
            <div className="color-picker">
              {COLOR_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`color-swatch${values.color === key ? ' selected' : ''}`}
                  style={{ background: EVENT_COLORS[key] }}
                  title={COLOR_LABELS[key]}
                  onClick={() => setField('color', key)}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Участники</span>
            <input
              type="search"
              className="attendee-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск пользователя…"
            />
            <div className="attendee-list">
              {filteredUsers.length === 0 && (
                <p className="attendee-empty">Пользователи не найдены</p>
              )}
              {filteredUsers.map((u) => {
                const selected = values.attendees.includes(u.id);
                const status = statusMap[u.id];
                return (
                  <label key={u.id} className="attendee-option">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleAttendee(u.id)}
                    />
                    <span className="attendee-info">
                      <span className="attendee-name">{u.name}</span>
                      <span className="attendee-email">{u.email}</span>
                    </span>
                    {status && (
                      <span className="attendee-status">{ATTENDEE_STATUS_LABELS[status]}</span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          {error && <p className="form-error">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="button-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="button-primary" disabled={saving}>
              {saving ? 'Сохранение…' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
