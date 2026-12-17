const nodemailer = require('nodemailer');

/**
 * Sends an email via SMTP if configured, otherwise logs cleanly to console (dev fallback).
 */
async function sendMail({ to, subject, text, html }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    console.log(`[Mailer DEV] To: ${to} | Subject: ${subject}\n${text}`);
    return { delivered: false, mode: 'console' };
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to,
    subject,
    text,
    html,
  });

  return { delivered: true, mode: 'smtp' };
}

module.exports = { sendMail };
