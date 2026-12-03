'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { SiteFrame } from '@/components/SiteChrome';
import { SplashScreen } from '@/components/SplashScreen';
import { ErrorNote, Field, buttonClass, fieldClass } from '@/components/ui';
import { ApiError, applyFieldErrors, errorMessage, safeNext } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useSettings } from '@/lib/settings';
import { ThemeToggle } from '@/lib/theme';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email.').max(255),
  password: z.string().min(1, 'Enter your password.'),
});

const registerSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name.').max(100),
  lastName: z.string().trim().min(1, 'Enter a last name.').max(100),
  email: z.string().trim().email('Enter a valid email.').max(255),
  password: z.string().min(8, 'Use at least 8 characters.').regex(/[A-Za-z]/, 'Include a letter.').regex(/[0-9]/, 'Include a number.'),
  role: z.enum(['student', 'instructor', 'admin']),
});

type LoginInput = z.infer<typeof loginSchema>;
type RegisterInput = z.infer<typeof registerSchema>;

const highlights = [
  'Courses by expert instructors',
  'Track your progress, lesson by lesson',
  'Certificates after completion',
  'Learn at your own pace',
];

export function LoginForm({ showSplash = true }: { showSplash?: boolean }) {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const resetOk = params.get('reset') === '1';
  const { login } = useAuth();
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
  const [splash, setSplash] = useState<'in' | 'out' | 'done'>(showSplash ? 'in' : 'done');

  useEffect(() => {
    if (!showSplash) return undefined;
    const leaveTimer = window.setTimeout(() => setSplash('out'), 2500);
    const doneTimer = window.setTimeout(() => setSplash('done'), 3200);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, [showSplash]);

  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : '/register';

  return (
    <div className="relative min-h-screen bg-white dark:bg-[#0F0F1A] lg:grid lg:grid-cols-2">
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <section className="flex flex-col justify-between bg-[#6E224F] px-6 py-8 text-white sm:px-10 lg:min-h-screen lg:px-14 lg:py-12">
        <div>
          <p className="font-display text-3xl font-bold tracking-tight sm:text-4xl">LearnHub.</p>
          <p className="mt-3 text-[11px] font-semibold tracking-[0.22em] text-white/80 sm:text-xs">LEARN • GROW • SUCCEED</p>
        </div>
        <div className="my-8 lg:my-0">
          <h1 className="max-w-md font-display text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">Learn anything, anywhere.</h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/85 sm:text-base">
            Courses, instructors, and your learning progress - all in one place. Built like your personal classroom, saved to your account.
          </p>
          <ul className="mt-6 space-y-2.5 text-sm text-white/95 sm:text-base">
            {highlights.map((item) => (
              <li key={item} className="flex gap-3">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-white/70 sm:text-xs">LMS • ONLINE LEARNING • YOUR ACCOUNT</p>
      </section>

      <section className="flex items-center bg-white px-6 py-10 dark:bg-[#0F0F1A] sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <p className="text-xs font-semibold tracking-[0.22em] text-[#6E224F]">WELCOME</p>
          <h2 className="mt-3 font-display text-4xl font-bold text-ink dark:text-white sm:text-5xl">Open your learning</h2>
          <p className="mt-3 text-sm leading-6 text-muted dark:text-gray-300">Sign in with your email. Each account is private to you.</p>
          {resetOk ? (
            <p className="mt-4 rounded-xl bg-plum-mist px-4 py-3 text-sm text-plum">
              Password changed successfully, please login.
            </p>
          ) : null}
          <form
            className="mt-8 space-y-4"
            onSubmit={form.handleSubmit(async (values) => {
              try {
                await login(values.email, values.password, next);
              } catch (reason) {
                applyFieldErrors(reason, (name, fieldError) => form.setError(name as keyof LoginInput, fieldError));
                if (!(reason instanceof ApiError && reason.fields)) form.setError('root', { message: errorMessage(reason) });
              }
            })}
          >
            {form.formState.errors.root ? <ErrorNote message={form.formState.errors.root.message || 'Sign-in failed.'} /> : null}
            <Field label="Email" error={form.formState.errors.email?.message}>
              <input className={fieldClass} type="email" autoComplete="email" {...form.register('email')} />
            </Field>
            <input type="text" name="username" autoComplete="username" style={{ display: 'none' }} />
            <Field label="Password" error={form.formState.errors.password?.message}>
              <input className={fieldClass} type="password" autoComplete="current-password" {...form.register('password')} />
            </Field>
            <button className={`${buttonClass('primary', 'lg')} w-full bg-[#6E224F]`} type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
          <p className="mt-5 text-sm">
            <Link className="font-medium text-[#6E224F] underline underline-offset-2" href={registerHref}>
              Create an account
            </Link>
          </p>
          <p className="mt-2 text-sm">
            <Link className="font-medium text-[#6E224F] underline underline-offset-2" href="/forgot-password">
              Forgot Password?
            </Link>
          </p>
        </div>
      </section>
      {splash !== 'done' ? <SplashScreen leaving={splash === 'out'} /> : null}
    </div>
  );
}

export function RegisterForm() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const roleParam = params.get('role');
  const requested = roleParam === 'instructor' || roleParam === 'admin' ? roleParam : 'student';
  const { settings } = useSettings();
  const { register } = useAuth();
  const instructorsOpen = settings.allow_instructor_registration !== 'false';
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: '', lastName: '', email: '', password: '', role: requested },
  });

  return (
    <SiteFrame>
      <div className="mx-auto max-w-md px-5 py-16">
        <h1 className="font-display text-5xl text-ink">Create an account</h1>
        <p className="mt-3 text-sm text-muted">Choose Student, Instructor, or Admin. Students enroll immediately; instructors build courses; admins manage the platform.</p>
        <form
          className="mt-8 space-y-4"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              await register(values, next);
            } catch (reason) {
              applyFieldErrors(reason, (name, fieldError) => form.setError(name as keyof RegisterInput, fieldError));
              if (!(reason instanceof ApiError && reason.fields)) form.setError('root', { message: errorMessage(reason) });
            }
          })}
        >
          {form.formState.errors.root ? <ErrorNote message={form.formState.errors.root.message || 'Registration failed.'} /> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" error={form.formState.errors.firstName?.message}>
              <input className={fieldClass} autoComplete="given-name" {...form.register('firstName')} />
            </Field>
            <Field label="Last name" error={form.formState.errors.lastName?.message}>
              <input className={fieldClass} autoComplete="family-name" {...form.register('lastName')} />
            </Field>
          </div>
          <Field label="Email" error={form.formState.errors.email?.message}>
            <input className={fieldClass} type="email" autoComplete="email" {...form.register('email')} />
          </Field>
          <input type="text" name="username" autoComplete="username" style={{ display: 'none' }} />
          <Field label="Password" error={form.formState.errors.password?.message} hint="At least 8 characters, with a letter and a number.">
            <input className={fieldClass} type="password" autoComplete="new-password" {...form.register('password')} />
          </Field>
          <Field label="Account type" error={form.formState.errors.role?.message}>
            <select className={fieldClass} {...form.register('role')}>
              <option value="student">Student</option>
              {instructorsOpen ? <option value="instructor">Instructor</option> : null}
              <option value="admin">Admin</option>
            </select>
          </Field>
          {!instructorsOpen ? <p className="text-xs text-muted">Instructor registration is closed in platform settings.</p> : null}
          <button className={`${buttonClass('primary', 'lg')} w-full`} type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>
        <p className="mt-4 text-sm text-muted">
          Already registered? <Link className="font-medium text-plum underline underline-offset-2" href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}>Login</Link>
        </p>
      </div>
    </SiteFrame>
  );
}
