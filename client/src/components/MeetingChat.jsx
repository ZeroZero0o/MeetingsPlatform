import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { fetchMeetings } from '../api.js';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Компонент чата встречи в реальном времени (WebSocket / Socket.IO).
// Демонстрирует комнаты, сохранение истории в MongoDB, уведомления
// о подключении/отключении и индикатор набора текста.
export default function MeetingChat({ user }) {
  const socketRef = useRef(null);
  const chatBodyRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [online, setOnline] = useState(0);
  const [meetings, setMeetings] = useState([]);
  const [meetingId, setMeetingId] = useState('');
  const [joined, setJoined] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [typingUsers, setTypingUsers] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Загрузка списка встреч для выбора комнаты.
  useEffect(() => {
    fetchMeetings()
      .then((data) => setMeetings(data))
      .catch(() => {});
  }, []);

  // Подключение к Socket.IO и подписка на события.
  useEffect(() => {
    const socket = io(SOCKET_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      addNotification('Соединение установлено', 'system');
    });

    socket.on('disconnect', () => {
      setConnected(false);
      setJoined(false);
      addNotification('Соединение разорвано', 'system');
    });

    socket.on('presence', (payload) => {
      if (payload.online !== undefined) {
        setOnline(payload.online);
      }
      if (payload.type === 'connected') {
        addNotification('Пользователь подключился', 'system');
      } else if (payload.type === 'disconnected') {
        addNotification('Пользователь отключился', 'system');
      } else if (payload.type === 'joined') {
        addNotification(`${payload.user} вошёл в чат`, 'system');
      } else if (payload.type === 'left') {
        addNotification(`${payload.user} покинул чат`, 'system');
      }
    });

    socket.on('chat:history', (history) => {
      setMessages(history);
    });

    socket.on('chat:message', (message) => {
      setMessages((prev) => [...prev, message]);
    });

    socket.on('user:typing', ({ user: typingUser }) => {
      setTypingUsers((prev) => (prev.includes(typingUser) ? prev : [...prev, typingUser]));
      setTimeout(() => {
        setTypingUsers((prev) => prev.filter((u) => u !== typingUser));
      }, 1500);
    });

    socket.on('chat:error', ({ message }) => {
      addNotification(message, 'error');
    });

    // Уведомления об изменениях встреч (создание/обновление/удаление).
    socket.on('meeting:created', (m) => addNotification(`Создана встреча: «${m.title}»`, 'event'));
    socket.on('meeting:updated', (m) => addNotification(`Обновлена встреча: «${m.title}»`, 'event'));
    socket.on('meeting:deleted', (payload) => addNotification('Удалена встреча', 'event'));

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Автопрокрутка чата вниз при новых сообщениях.
  useEffect(() => {
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
    }
  }, [messages]);

  function addNotification(text, type = 'system') {
    setNotifications((prev) => [{ id: Date.now(), text, type }, ...prev].slice(0, 20));
  }

  function joinRoom() {
    if (!meetingId) return;
    socketRef.current.emit('chat:join', { meetingId, user: user.email });
    setJoined(true);
    setMessages([]);
  }

  function leaveRoom() {
    socketRef.current.emit('chat:leave');
    setJoined(false);
    setMessages([]);
  }

  function handleSend(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !joined || !meetingId) return;

    socketRef.current.emit('chat:message', { meetingId, text: trimmed, user: user.email });
    setText('');
  }

  function handleTyping() {
    if (!joined || !meetingId) return;
    socketRef.current.emit('typing', { meetingId });
  }

  return (
    <section className="chat-panel">
      <header className="chat-header">
        <h2>Чат встречи (реальное время)</h2>
        <div className="chat-status">
          <span className={`chat-dot ${connected ? 'chat-dot-on' : 'chat-dot-off'}`} />
          {connected ? 'Подключено' : 'Отключено'}
          <span className="chat-online">Онлайн: {online}</span>
        </div>
      </header>

      <div className="chat-controls">
        <select value={meetingId} onChange={(e) => setMeetingId(e.target.value)} disabled={joined}>
          <option value="">Выберите встречу…</option>
          {meetings.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </select>
        {!joined ? (
          <button type="button" onClick={joinRoom} disabled={!meetingId}>
            Присоединиться
          </button>
        ) : (
          <button type="button" className="button-secondary" onClick={leaveRoom}>
            Покинуть чат
          </button>
        )}
      </div>

      <div className="chat-body" ref={chatBodyRef}>
        {!joined ? (
          <p className="chat-hint">Выберите встречу и присоединитесь к чату.</p>
        ) : messages.length === 0 ? (
          <p className="chat-hint">Сообщений пока нет. Напишите первым!</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`chat-message${m.user === user.email ? ' chat-message-own' : ''}`}>
              <span className="chat-message-user">{m.user}</span>
              <span className="chat-message-text">{m.text}</span>
            </div>
          ))
        )}
        {typingUsers.length > 0 && (
          <div className="chat-typing">
            {typingUsers.join(', ')} печатает…
          </div>
        )}
      </div>

      <form className="chat-form" onSubmit={handleSend}>
        <input
          type="text"
          value={text}
          placeholder={joined ? 'Введите сообщение…' : 'Присоединитесь к чату'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleTyping}
          disabled={!joined}
        />
        <button type="submit" disabled={!joined || !text.trim()}>
          Отправить
        </button>
      </form>

      <div className="chat-notifications">
        <h3>События</h3>
        <ul>
          {notifications.map((n) => (
            <li key={n.id} className={`chat-note chat-note-${n.type}`}>
              {n.text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
