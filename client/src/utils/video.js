// Генерация ссылки на видеовстречу (Jitsi Meet — не требует API-ключа).
const JITSI_BASE = 'https://meet.jit.si';

export function generateVideoLink() {
  const token = Math.random().toString(36).slice(2, 10);
  return `${JITSI_BASE}/meeting-${token}`;
}
