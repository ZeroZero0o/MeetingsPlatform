import { useEffect, useRef, useState } from 'react';
import { getSocket } from '../socket.js';
import { formatTime } from '../utils/format.js';

// Компонент чата встречи в реальном времени (WebSocket / Socket.IO).
// Демонстрирует комнаты, сохранение истории в MongoDB, уведомления
// о подключении/отключении и индикатор набора текста.
export default function MeetingChat({ meetingId, currentUser }) {
  const bodyRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [typingUsers, setTypingUsers] = useState([]);
  const [presence, setPresence] = useState([]);

  useEffect(() => {
    const socket = getSocket();
    setConnected(socket.connected);

    function onConnect() {
      setConnected(true);
      socket.emit('chat:join', { meetingId });
    }
    function onDisconnect() {
      setConnected(false);
    }
    function onHistory(history) {
      setMessages(history);
    }
    function onMessage(message) {
      setMessages((prev) => [...prev, message]);
    }
    function onTyping({ user }) {
      if (user === currentUser.name) return;
      setTypingUsers((prev) => (prev.includes(user) ? prev : [...prev, user]));
      setTimeout(() => {
        setTypingUsers((prev) => prev.filter((u) => u !== user));
      }, 1500);
    }
    function onPresence(item) {
      setPresence((prev) => [{ id: Date.now(), ...item }, ...prev].slice(0, 10));
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('chat:history', onHistory);
    socket.on('chat:message', onMessage);
    socket.on('user:typing', onTyping);
    socket.on('chat:presence', onPresence);

    if (socket.connected) {
      socket.emit('chat:join', { meetingId });
    }

    return () => {
      socket.emit('chat:leave');
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('chat:history', onHistory);
      socket.off('chat:message', onMessage);
      socket.off('user:typing', onTyping);
      socket.off('chat:presence', onPresence);
    };
  }, [meetingId, currentUser.name]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages]);

  function handleSend(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    getSocket().emit('chat:message', { meetingId, text: trimmed });
    setText('');
  }

  function handleTyping() {
    getSocket().emit('typing', { meetingId });
  }

  return (
    <div className="chat">
      <div className="chat-status-line">
        <span className={`chat-dot ${connected ? 'chat-dot-on' : 'chat-dot-off'}`} />
        {connected ? 'Подключено' : 'Отключено'}
      </div>

      <div className="chat-body" ref={bodyRef}>
        {messages.length === 0 ? (
          <p className="chat-hint">Сообщений пока нет. Напишите первым!</p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`chat-message${m.user === currentUser.id ? ' chat-message-own' : ''}`}
            >
              <div className="chat-message-meta">
                <span className="chat-message-user">{m.name}</span>
                <span className="chat-message-time">{formatTime(m.createdAt)}</span>
              </div>
              <span className="chat-message-text">{m.text}</span>
            </div>
          ))
        )}
        {typingUsers.length > 0 && (
          <div className="chat-typing">{typingUsers.join(', ')} печатает…</div>
        )}
      </div>

      {presence.length > 0 && (
        <div className="chat-presence">
          {presence.map((p) => (
            <span key={p.id} className="chat-presence-note">
              {p.type === 'joined' ? `${p.user} вошёл в чат` : `${p.user} покинул чат`}
            </span>
          ))}
        </div>
      )}

      <form className="chat-form" onSubmit={handleSend}>
        <input
          type="text"
          value={text}
          placeholder="Введите сообщение…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleTyping}
        />
        <button type="submit" disabled={!text.trim()}>Отправить</button>
      </form>
    </div>
  );
}
