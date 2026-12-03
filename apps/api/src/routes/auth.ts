import { Router } from 'express';
import { randomInt, randomUUID } from 'crypto';
import type { RowDataPacket } from 'mysql2';
import { exec, query } from '../db/pool';
import { hashPassword, verifyPassword } from '../lib/password';
import { signToken } from '../lib/tokens';
import { HttpError } from '../lib/httpError';
import { MAIL_NOT_CONFIGURED_MESSAGE, RESET_CODE_SECONDS, mailConfigured, sendPasswordResetCode } from '../lib/mail';
import { asBool, emptyToNull, iso } from '../lib/values';
import type { Role } from '../lib/roles';
import { asyncHandler, validateBody } from '../middleware/validate';
import { currentUser, requireAuth } from '../middleware/auth';
import {
  forgotPasswordSchema,
  loginSchema,
  passwordChangeSchema,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
  verifyResetCodeSchema,
} from '../schemas';

type UserRow = RowDataPacket & {
  id: string;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  role: Role;
  avatar_url: string | null;
  headline: string | null;
  bio: string | null;
  is_active: number;
  last_login_at: unknown;
  created_at: unknown;
};

function mapUser(row: UserRow) {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role,
    avatarUrl: row.avatar_url,
    headline: row.headline,
    bio: row.bio,
    isActive: asBool(row.is_active),
    lastLoginAt: iso(row.last_login_at),
    createdAt: iso(row.created_at),
  };
}

async function loadUser(id: string) {
  const rows = await query<UserRow>('SELECT * FROM users WHERE id = :id LIMIT 1', { id });
  return rows[0] ?? null;
}

export const authRouter = Router();

authRouter.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      role: 'student' | 'instructor' | 'admin';
    };
    const email = body.email.toLowerCase();
    if (body.role === 'instructor') {
      const settings = await query<RowDataPacket & { setting_value: string }>(
        `SELECT setting_value FROM platform_settings WHERE setting_key = 'allow_instructor_registration' LIMIT 1`,
      );
      if (settings[0]?.setting_value === 'false') {
        throw new HttpError(403, 'Instructor registration is closed.', 'REGISTRATION_CLOSED');
      }
    }
    const existing = await query<RowDataPacket>('SELECT id FROM users WHERE email = :email LIMIT 1', { email });
    if (existing.length > 0) {
      throw new HttpError(400, 'An account with that email already exists.', 'EMAIL_TAKEN', {
        email: ['An account with that email already exists.'],
      });
    }
    const id = randomUUID();
    try {
      await exec(
        `INSERT INTO users (id, email, password_hash, first_name, last_name, role)
         VALUES (:id, :email, :passwordHash, :firstName, :lastName, :role)`,
        {
          id,
          email,
          passwordHash: await hashPassword(body.password),
          firstName: body.firstName,
          lastName: body.lastName,
          role: body.role,
        },
      );
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'ER_DUP_ENTRY') {
        throw new HttpError(400, 'An account with that email already exists.', 'EMAIL_TAKEN', {
          email: ['An account with that email already exists.'],
        });
      }
      throw error;
    }
    const user = await loadUser(id);
    if (!user) throw new HttpError(500, 'The account could not be loaded.', 'INTERNAL');
    res.status(201).json({ token: signToken(user), user: mapUser(user) });
  }),
);

authRouter.post(
  '/forgot-password',
  validateBody(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const email = (req.body as { email: string }).email.toLowerCase();
    if (!mailConfigured()) {
      await sendPasswordResetCode(email, '000000');
      return res.status(200).json({
        success: false,
        message: MAIL_NOT_CONFIGURED_MESSAGE,
        error: { message: MAIL_NOT_CONFIGURED_MESSAGE, code: 'EMAIL_NOT_CONFIGURED' },
      });
    }
    const rows = await query<UserRow>('SELECT * FROM users WHERE email = :email LIMIT 1', { email });
    const user = rows[0];
    if (!user || !user.is_active) {
      throw new HttpError(400, 'No account was found for that email.', 'EMAIL_NOT_FOUND', {
        email: ['No account was found for that email.'],
      });
    }
    await exec(
      `DELETE FROM password_reset_codes
       WHERE email = :email
         AND (expires_at <= UTC_TIMESTAMP() OR created_at <= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${RESET_CODE_SECONDS} SECOND))`,
      { email },
    );
    const pending = await query<RowDataPacket & { seconds_left: number }>(
      `SELECT TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), expires_at) AS seconds_left
       FROM password_reset_codes
       WHERE email = :email AND expires_at > UTC_TIMESTAMP()
       ORDER BY created_at DESC LIMIT 1`,
      { email },
    );
    const secondsLeft = Number(pending[0]?.seconds_left ?? 0);
    if (secondsLeft > 0) {
      throw new HttpError(
        429,
        `Please wait ${secondsLeft} seconds before requesting a new code.`,
        'CODE_STILL_VALID',
      );
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    let sent: Awaited<ReturnType<typeof sendPasswordResetCode>>;
    try {
      sent = await sendPasswordResetCode(email, code);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error('[LearnHub] Password reset email crashed before a response was sent.');
      console.error(`[LearnHub] ${detail}`);
      return res.status(200).json({
        success: false,
        message: MAIL_NOT_CONFIGURED_MESSAGE,
        error: { message: MAIL_NOT_CONFIGURED_MESSAGE, code: 'EMAIL_NOT_CONFIGURED' },
      });
    }
    if (!sent.ok) {
      return res.status(200).json({
        success: false,
        message: sent.message,
        error: {
          message: sent.message,
          code: sent.code === 'NOT_CONFIGURED' ? 'EMAIL_NOT_CONFIGURED' : 'EMAIL_FAILED',
        },
      });
    }

    await exec('DELETE FROM password_reset_codes WHERE email = :email', { email });
    await exec(
      `INSERT INTO password_reset_codes (id, user_id, email, code, expires_at)
       VALUES (:id, :userId, :email, :code, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${RESET_CODE_SECONDS} SECOND))`,
      { id: randomUUID(), userId: user.id, email, code },
    );
    res.json({ message: 'Code sent to your email', expiresInSeconds: RESET_CODE_SECONDS });
  }),
);

authRouter.post(
  '/verify-reset-code',
  validateBody(verifyResetCodeSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as { email: string; code: string };
    const email = body.email.toLowerCase();
    const rows = await query<RowDataPacket & { id: string; code: string; expired: number }>(
      `SELECT id, code, (expires_at <= UTC_TIMESTAMP() OR created_at <= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${RESET_CODE_SECONDS} SECOND)) AS expired FROM password_reset_codes
       WHERE email = :email
       ORDER BY created_at DESC LIMIT 1`,
      { email },
    );
    const row = rows[0];
    if (!row || row.code !== body.code) {
      throw new HttpError(400, 'Invalid code', 'INVALID_CODE', {
        code: ['Invalid code'],
      });
    }
    if (Number(row.expired) === 1) {
      await exec('DELETE FROM password_reset_codes WHERE id = :id', { id: row.id });
      throw new HttpError(400, 'Code expired, please request new code', 'CODE_EXPIRED', {
        code: ['Code expired, please request new code'],
      });
    }
    res.json({ ok: true, message: 'Code verified.' });
  }),
);

authRouter.post(
  '/reset-password',
  validateBody(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as { email: string; code: string; password: string };
    const email = body.email.toLowerCase();
    const rows = await query<RowDataPacket & { id: string; user_id: string; code: string; expired: number }>(
      `SELECT id, user_id, code, (expires_at <= UTC_TIMESTAMP() OR created_at <= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${RESET_CODE_SECONDS} SECOND)) AS expired FROM password_reset_codes
       WHERE email = :email
       ORDER BY created_at DESC LIMIT 1`,
      { email },
    );
    const row = rows[0];
    if (!row || row.code !== body.code) {
      throw new HttpError(400, 'Invalid code', 'INVALID_CODE', {
        code: ['Invalid code'],
      });
    }
    if (Number(row.expired) === 1) {
      await exec('DELETE FROM password_reset_codes WHERE email = :email', { email });
      throw new HttpError(400, 'Code expired, please request new code', 'CODE_EXPIRED', {
        code: ['Code expired, please request new code'],
      });
    }
    await exec('UPDATE users SET password_hash = :passwordHash WHERE id = :id', {
      id: row.user_id,
      passwordHash: await hashPassword(body.password),
    });
    await exec('DELETE FROM password_reset_codes WHERE email = :email', { email });
    res.json({ message: 'Password changed successfully, please login' });
  }),
);

authRouter.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as { email: string; password: string };
    const rows = await query<UserRow>('SELECT * FROM users WHERE email = :email LIMIT 1', {
      email: body.email.toLowerCase(),
    });
    const user = rows[0];
    if (!user || !(await verifyPassword(body.password, user.password_hash))) {
      throw new HttpError(401, 'The email or password is incorrect.', 'INVALID_CREDENTIALS');
    }
    if (!user.is_active) {
      throw new HttpError(403, 'This account has been deactivated.', 'ACCOUNT_INACTIVE');
    }
    await exec('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = :id', { id: user.id });
    const fresh = await loadUser(user.id);
    res.json({ token: signToken(user), user: mapUser(fresh ?? user) });
  }),
);

authRouter.post('/logout', (_req, res) => {
  res.status(204).send();
});

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await loadUser(currentUser(req).id);
    if (!user || !user.is_active) throw new HttpError(401, 'This account is not active.', 'UNAUTHENTICATED');
    res.json({ user: mapUser(user) });
  }),
);

authRouter.patch(
  '/me',
  requireAuth,
  validateBody(profileSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      firstName: string;
      lastName: string;
      headline: string;
      bio: string;
      avatarUrl?: string | null;
    };
    const userId = currentUser(req).id;
    await exec(
      `UPDATE users
       SET first_name = :firstName, last_name = :lastName, headline = :headline, bio = :bio, avatar_url = :avatarUrl
       WHERE id = :id`,
      {
        id: userId,
        firstName: body.firstName,
        lastName: body.lastName,
        headline: emptyToNull(body.headline),
        bio: emptyToNull(body.bio),
        avatarUrl: body.avatarUrl === undefined ? (await loadUser(userId))?.avatar_url ?? null : emptyToNull(body.avatarUrl),
      },
    );
    const user = await loadUser(userId);
    if (!user) throw new HttpError(404, 'Account not found.', 'NOT_FOUND');
    res.json({ user: mapUser(user) });
  }),
);

authRouter.patch(
  '/password',
  requireAuth,
  validateBody(passwordChangeSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as { currentPassword: string; newPassword: string };
    const user = await loadUser(currentUser(req).id);
    if (!user) throw new HttpError(401, 'Sign in to continue.', 'UNAUTHENTICATED');
    if (!(await verifyPassword(body.currentPassword, user.password_hash))) {
      throw new HttpError(400, 'The current password is incorrect.', 'INVALID_PASSWORD', {
        currentPassword: ['The current password is incorrect.'],
      });
    }
    await exec('UPDATE users SET password_hash = :passwordHash WHERE id = :id', {
      id: user.id,
      passwordHash: await hashPassword(body.newPassword),
    });
    res.json({ ok: true });
  }),
);
