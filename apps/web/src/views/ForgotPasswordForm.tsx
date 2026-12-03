'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { SiteFrame } from '@/components/SiteChrome';
import { ErrorNote, Field, buttonClass, fieldClass } from '@/components/ui';
import { ApiError, api, applyFieldErrors, errorMessage } from '@/lib/api';

const emailSchema = z.object({
  email: z.string().trim().email('Enter a valid email.').max(255),
});

const codeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
});

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .regex(/[A-Za-z]/, 'Include a letter.')
      .regex(/[0-9]/, 'Include a number.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.confirmPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['confirmPassword'], message: 'Passwords do not match.' });
    }
  });

type EmailInput = z.infer<typeof emailSchema>;
type CodeInput = z.infer<typeof codeSchema>;
type PasswordInput = z.infer<typeof passwordSchema>;

const CODE_SECONDS = 30;

function clock(seconds: number) {
  return `00:${String(Math.max(0, seconds)).padStart(2, '0')}`;
}

export function ForgotPasswordForm() {
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [resending, setResending] = useState(false);

  const secondsLeft = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
  const codeExpired = deadline !== null && secondsLeft === 0;

  useEffect(() => {
    if (!deadline) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [deadline]);

  function startCountdown(seconds = CODE_SECONDS) {
    const issuedAt = Date.now();
    setNow(issuedAt);
    setDeadline(issuedAt + seconds * 1000);
  }

  async function requestCode(targetEmail: string) {
    const result = await api<{ message: string; expiresInSeconds?: number }>('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: targetEmail },
    });
    setEmail(targetEmail.trim().toLowerCase());
    startCountdown(result.expiresInSeconds ?? CODE_SECONDS);
    setNotice(result.message || 'Code sent to your email');
    setStep('code');
  }

  const emailForm = useForm<EmailInput>({ resolver: zodResolver(emailSchema), defaultValues: { email: '' } });
  const codeForm = useForm<CodeInput>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } });
  const passwordForm = useForm<PasswordInput>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  return (
    <SiteFrame>
      <div className="mx-auto max-w-md px-5 py-16">
        <h1 className="font-display text-5xl text-ink">Forgot password</h1>
        <p className="mt-3 text-sm text-muted">
          {step === 'email' && 'Enter your account email and we will send a 6-digit code. The code expires in 30 seconds.'}
          {step === 'code' && `Enter the 6-digit code sent to ${email}.`}
          {step === 'password' && 'Choose a new password for your LearnHub account.'}
        </p>

        {notice ? <p className="mt-4 rounded-xl bg-plum-mist px-4 py-3 text-sm text-plum">{notice}</p> : null}

        {step === 'email' ? (
          <form
            className="mt-8 space-y-4"
            onSubmit={emailForm.handleSubmit(async (values) => {
              try {
                setNotice(null);
                await requestCode(values.email);
              } catch (reason) {
                applyFieldErrors(reason, (name, fieldError) => emailForm.setError(name as keyof EmailInput, fieldError));
                if (!(reason instanceof ApiError && reason.fields)) {
                  emailForm.setError('root', { message: errorMessage(reason) });
                }
              }
            })}
          >
            {emailForm.formState.errors.root ? <ErrorNote message={emailForm.formState.errors.root.message || 'Request failed.'} /> : null}
            <Field label="Email" error={emailForm.formState.errors.email?.message}>
              <input className={fieldClass} type="email" autoComplete="email" {...emailForm.register('email')} />
            </Field>
            <button className={`${buttonClass('plum', 'lg')} w-full`} type="submit" disabled={emailForm.formState.isSubmitting}>
              {emailForm.formState.isSubmitting ? 'Sending…' : 'Send Code'}
            </button>
          </form>
        ) : null}

        {step === 'code' ? (
          <form
            className="mt-8 space-y-4"
            onSubmit={codeForm.handleSubmit(async (values) => {
              try {
                setNotice(null);
                await api('/api/auth/verify-reset-code', {
                  method: 'POST',
                  body: { email, code: values.code },
                });
                setCode(values.code);
                setStep('password');
              } catch (reason) {
                applyFieldErrors(reason, (name, fieldError) => codeForm.setError(name as keyof CodeInput, fieldError));
                if (!(reason instanceof ApiError && reason.fields)) {
                  codeForm.setError('root', { message: errorMessage(reason) });
                }
              }
            })}
          >
            {codeForm.formState.errors.root ? <ErrorNote message={codeForm.formState.errors.root.message || 'Verification failed.'} /> : null}
            <p className={`text-sm font-medium ${codeExpired ? 'text-red-700' : 'text-plum'}`} role="status">
              {codeExpired ? 'Code expired' : `Code expires in ${clock(secondsLeft)}`}
            </p>
            <Field label="6-digit code" error={codeForm.formState.errors.code?.message}>
              <input className={fieldClass} inputMode="numeric" autoComplete="one-time-code" maxLength={6} {...codeForm.register('code')} />
            </Field>
            <button className={`${buttonClass('primary', 'lg')} w-full`} type="submit" disabled={codeForm.formState.isSubmitting || codeExpired}>
              {codeForm.formState.isSubmitting ? 'Checking…' : 'Verify code'}
            </button>
            <button
              type="button"
              className={`${buttonClass('secondary', 'sm')} w-full`}
              disabled={secondsLeft > 0 || resending}
              onClick={() => {
                setResending(true);
                setNotice(null);
                void requestCode(email)
                  .catch((reason) => {
                    codeForm.setError('root', { message: errorMessage(reason) });
                  })
                  .finally(() => setResending(false));
              }}
            >
              {resending ? 'Sending…' : secondsLeft > 0 ? `Resend Code (${secondsLeft})` : 'Resend Code'}
            </button>
            <button
              type="button"
              className={`${buttonClass('ghost', 'sm')} w-full`}
              onClick={() => {
                setStep('email');
                setNotice(null);
                setDeadline(null);
              }}
            >
              Use a different email
            </button>
          </form>
        ) : null}

        {step === 'password' ? (
          <form
            className="mt-8 space-y-4"
            onSubmit={passwordForm.handleSubmit(async (values) => {
              try {
                await api('/api/auth/reset-password', {
                  method: 'POST',
                  body: {
                    email,
                    code,
                    password: values.password,
                    confirmPassword: values.confirmPassword,
                  },
                });
                router.push('/login?reset=1');
              } catch (reason) {
                applyFieldErrors(reason, (name, fieldError) => passwordForm.setError(name as keyof PasswordInput, fieldError));
                if (!(reason instanceof ApiError && reason.fields)) {
                  passwordForm.setError('root', { message: errorMessage(reason) });
                }
              }
            })}
          >
            {passwordForm.formState.errors.root ? (
              <ErrorNote message={passwordForm.formState.errors.root.message || 'Reset failed.'} />
            ) : null}
            {codeExpired ? <ErrorNote message="Code expired, please request new code" /> : null}
            <input type="text" name="username" autoComplete="username" style={{ display: 'none' }} />
            <Field label="New password" error={passwordForm.formState.errors.password?.message} hint="At least 8 characters, with a letter and a number.">
              <input className={fieldClass} type="password" autoComplete="new-password" {...passwordForm.register('password')} />
            </Field>
            <Field label="Confirm password" error={passwordForm.formState.errors.confirmPassword?.message}>
              <input className={fieldClass} type="password" autoComplete="new-password" {...passwordForm.register('confirmPassword')} />
            </Field>
            <button className={`${buttonClass('primary', 'lg')} w-full`} type="submit" disabled={passwordForm.formState.isSubmitting || codeExpired}>
              {passwordForm.formState.isSubmitting ? 'Saving…' : 'Set new password'}
            </button>
          </form>
        ) : null}

        <p className="mt-4 text-sm text-muted">
          Remembered it? <Link className="font-medium text-plum underline underline-offset-2" href="/login">Login</Link>
        </p>
      </div>
    </SiteFrame>
  );
}
