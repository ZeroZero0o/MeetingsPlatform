import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSocket } from '../socket.js';
import {
  fetchMeetings,
  createMeeting,
  patchMeeting,
  deleteMeeting,
  respondToMeeting,
  getErrorMessage,
} from '../api.js';
import {
  addDays,
  addMonths,
  startOfDay,
  weekDays,
  monthGridDays,
} from '../utils/date.js';
import CalendarToolbar from './CalendarToolbar.jsx';
import Sidebar from './Sidebar.jsx';
import MonthView from './MonthView.jsx';
import TimeGridView from './TimeGridView.jsx';
import EventModal from './EventModal.jsx';
import EventDetail from './EventDetail.jsx';

export default function Calendar({ user }) {
  const [view, setView] = useState('month');
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const hasData = useRef(false);

  const range = useMemo(() => {
    if (view === 'month') {
      const days = monthGridDays(currentDate);
      return { start: days[0], end: addDays(days[days.length - 1], 1) };
    }
    const days = view === 'week' ? weekDays(currentDate) : [startOfDay(currentDate)];
    return { start: startOfDay(days[0]), end: addDays(startOfDay(days[days.length - 1]), 1) };
  }, [view, currentDate]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    if (!hasData.current) setLoading(true);
    setError(null);

    fetchMeetings(
      { start: range.start.toISOString(), end: range.end.toISOString() },
      controller.signal,
    )
      .then((data) => {
        hasData.current = true;
        setMeetings(data);
      })
      .catch((err) => {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          setError(getErrorMessage(err));
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [range, reloadKey]);

  useEffect(() => {
    const socket = getSocket();
    socket.on('meeting:created', reload);
    socket.on('meeting:updated', reload);
    socket.on('meeting:deleted', reload);
    return () => {
      socket.off('meeting:created', reload);
      socket.off('meeting:updated', reload);
      socket.off('meeting:deleted', reload);
    };
  }, [reload]);

  function navigate(date) {
    setCurrentDate(date);
  }

  function goPrev() {
    setCurrentDate((d) =>
      view === 'month' ? addMonths(d, -1) : addDays(d, view === 'week' ? -7 : -1),
    );
  }

  function goNext() {
    setCurrentDate((d) =>
      view === 'month' ? addMonths(d, 1) : addDays(d, view === 'week' ? 7 : 1),
    );
  }

  function openCreate(date) {
    setModal({ type: 'create', date: date || new Date() });
  }

  function openEdit(meeting) {
    setModal({ type: 'edit', meeting });
  }

  function openDetail(meeting) {
    setModal({ type: 'detail', id: meeting.id });
  }

  function closeModal() {
    setModal(null);
  }

  async function handleSubmit(payload) {
    if (modal.type === 'create') {
      await createMeeting(payload);
    } else {
      await patchMeeting(modal.meeting.id, payload);
    }
    reload();
    setModal(null);
  }

  async function handleDelete(id) {
    await deleteMeeting(id);
    reload();
    setModal(null);
  }

  async function handleRespond(status) {
    await respondToMeeting(modal.id, status);
    reload();
  }

  async function handleToggleCancel() {
    const meeting = meetings.find((m) => m.id === modal.id);
    if (!meeting) return;
    await patchMeeting(meeting.id, {
      status: meeting.status === 'cancelled' ? 'confirmed' : 'cancelled',
    });
    reload();
  }

  const detailMeeting = modal?.type === 'detail'
    ? meetings.find((m) => m.id === modal.id)
    : null;

  return (
    <div className="calendar-layout">
      <Sidebar currentDate={currentDate} meetings={meetings} onNavigate={navigate} />
      <div className="calendar-main">
        <CalendarToolbar
          view={view}
          currentDate={currentDate}
          onPrev={goPrev}
          onNext={goNext}
          onToday={() => navigate(new Date())}
          onViewChange={setView}
          onCreate={() => openCreate(new Date())}
        />

        {error && (
          <div className="error-banner">
            <p>Не удалось загрузить встречи: {error}</p>
            <button type="button" onClick={reload}>Повторить</button>
          </div>
        )}

        {loading && !hasData.current ? (
          <div className="loading">Загрузка календаря…</div>
        ) : view === 'month' ? (
          <MonthView
            days={monthGridDays(currentDate)}
            currentDate={currentDate}
            meetings={meetings}
            onSelectDay={openCreate}
            onOpenEvent={openDetail}
          />
        ) : (
          <TimeGridView
            days={view === 'week' ? weekDays(currentDate) : [startOfDay(currentDate)]}
            meetings={meetings}
            onSlotClick={openCreate}
            onOpenEvent={openDetail}
          />
        )}
      </div>

      {(modal?.type === 'create' || modal?.type === 'edit') && (
        <EventModal
          mode={modal.type}
          initial={modal.type === 'edit' ? modal.meeting : null}
          defaultDate={modal.type === 'create' ? modal.date : null}
          currentUser={user}
          onSubmit={handleSubmit}
          onClose={closeModal}
        />
      )}

      {modal?.type === 'detail' && detailMeeting && (
        <EventDetail
          meeting={detailMeeting}
          currentUser={user}
          onClose={closeModal}
          onEdit={() => openEdit(detailMeeting)}
          onDelete={() => handleDelete(detailMeeting.id)}
          onRespond={handleRespond}
          onToggleCancel={handleToggleCancel}
        />
      )}
    </div>
  );
}
