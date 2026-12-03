import nodemailer from 'nodemailer';
import { config } from '../config';

export const RESET_CODE_SECONDS = 30;

export type MailFailureCode = 'NOT_CONFIGURED' | 'SEND_FAILED';

export type MailSendResult =
  | { ok: true }
  | { ok: false; code: MailFailureCode; message: string };

function smtpPassword(value: string) {
  return value.replace(/\s+/g, '');
}

export const MAIL_NOT_CONFIGURED_MESSAGE =
  'Email service not configured, please add EMAIL_USER and EMAIL_PASS in .env';

export function mailConfigStatus() {
  const missing: string[] = [];
  if (!config.smtp.user) missing.push('EMAIL_USER');
  if (!config.smtp.pass.trim()) missing.push('EMAIL_PASS');
  return {
    missing,
    host: config.smtp.host || 'smtp.gmail.com',
    port: config.smtp.port || 587,
    secure: config.smtp.secure,
    user: config.smtp.user,
  };
}

export function mailConfigured() {
  return mailConfigStatus().missing.length === 0;
}

function logMissingMailConfig(missing: string[]) {
  console.error('EMAIL_USER or EMAIL_PASS is missing in .env');
  console.error(`[LearnHub] Missing: ${missing.join(', ')}`);
  console.error('[LearnHub] File: apps/api/.env');
  console.error('[LearnHub] Gmail: SMTP_HOST=smtp.gmail.com  SMTP_PORT=587  SMTP_SECURE=false');
  console.error('[LearnHub] EMAIL_PASS must be a 16-character Gmail App Password, not the normal Gmail password.');
}

export function logMailStatus() {
  const status = mailConfigStatus();
  if (status.missing.length) {
    logMissingMailConfig(status.missing);
    return;
  }
  console.log(`[LearnHub] Email ready: ${status.user} via ${status.host}:${status.port} (secure ${status.secure})`);
}

export async function sendPasswordResetCode(to: string, code: string): Promise<MailSendResult> {
  const status = mailConfigStatus();
  if (status.missing.length) {
    logMissingMailConfig(status.missing);
    return { ok: false, code: 'NOT_CONFIGURED', message: MAIL_NOT_CONFIGURED_MESSAGE };
  }

  const text = [
    `Your LearnHub password reset code is ${code}.`,
    '',
    `This code will expire in ${RESET_CODE_SECONDS} seconds.`,
    '',
    'If you did not request this, ignore this email.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html>
  <body style="margin:0;background:#FFF8F0;padding:32px 16px;font-family:Georgia,serif;color:#111111;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #E8DDD0;border-radius:16px;padding:32px;">
      <p style="margin:0;font-family:Arial,sans-serif;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#6E224F;">LearnHub</p>
      <h1 style="margin:16px 0 8px;font-size:28px;font-weight:normal;">Your password reset code</h1>
      <p style="margin:24px 0;font-family:Arial,sans-serif;font-size:40px;font-weight:700;letter-spacing:8px;color:#6E224F;">${code}</p>
      <p style="margin:0 0 12px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;">This code will expire in ${RESET_CODE_SECONDS} seconds.</p>
      <p style="margin:0;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#555555;">If you did not request this, ignore this email.</p>
    </div>
  </body>
</html>`;

  try {
    const transporter = nodemailer.createTransport({
      host: status.host,
      port: status.port,
      secure: status.secure,
      auth: {
        user: status.user,
        pass: smtpPassword(config.smtp.pass),
      },
    });

    await transporter.sendMail({
      from: `LearnHub <${status.user}>`,
      to,
      subject: 'LearnHub - Your Password Reset Code',
      text,
      html,
    });
    console.log(`[LearnHub] Password reset code sent to ${to}`);
    return { ok: true };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error('[LearnHub] Failed to send password reset email.');
    console.error(`[LearnHub] SMTP ${status.host}:${status.port} as ${status.user} (secure ${status.secure})`);
    console.error(`[LearnHub] ${detail}`);
    if (/invalid login|bad credentials|535|534|username and password not accepted|auth/i.test(detail)) {
      console.error('[LearnHub] Gmail rejected the login. EMAIL_PASS / SMTP_PASS must be a 16-character App Password from https://myaccount.google.com/apppasswords');
      return {
        ok: false,
        code: 'SEND_FAILED',
        message: 'Gmail rejected the login. Check that EMAIL_PASS is a Gmail App Password.',
      };
    }
    return {
      ok: false,
      code: 'SEND_FAILED',
      message: 'Could not send the reset code. Check the email settings and try again.',
    };
  }
}
