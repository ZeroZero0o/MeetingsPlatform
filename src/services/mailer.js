// Сервис отправки email-уведомлений.
// При заданном RESEND_API_KEY письма отправляются через Resend (REST API),
// иначе — логируются в консоль (демо-режим без внешних ключей).

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

async function sendViaResend({ to, subject, text, from }) {
  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend вернул ${response.status}: ${body}`);
  }
}

async function sendMail({ to, subject, text }) {
  if (process.env.RESEND_API_KEY) {
    const from = process.env.MAIL_FROM || 'Календарь встреч <onboarding@resend.dev>';
    await sendViaResend({ to, subject, text, from });
    console.log(`[EMAIL] Отправлено письмо на ${to}: «${subject}»`);
    return;
  }

  console.log(`[EMAIL] (демо-режим) Кому: ${to}`);
  console.log(`[EMAIL] (демо-режим) Тема: ${subject}`);
  console.log(`[EMAIL] (демо-режим) Текст:\n${text}\n---`);
}

module.exports = { sendMail };
