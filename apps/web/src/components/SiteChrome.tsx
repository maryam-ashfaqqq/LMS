'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Github, Linkedin, Menu, Twitter, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { dashboardPath } from '@/lib/api';
import { useSettings } from '@/lib/settings';
import { ThemeToggle } from '@/lib/theme';
import { BrandMark, BrandText } from './BrandMark';
import { buttonClass } from './ui';

const links = [
  { href: '/courses', label: 'Courses' },
  { href: '/instructors', label: 'Instructors' },
  { href: '/certificates', label: 'Certificates' },
];

export function ApiBanner() {
  const { status } = useSettings();
  if (status !== 'offline') return null;
  return (
    <div className="bg-black px-4 py-2 text-center text-sm text-cream dark:bg-black dark:text-white">
      LearnHub cannot reach the API. Start the backend, then refresh this page.
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { user, ready } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-nav/95 text-ink backdrop-blur dark:border-white/10 dark:bg-[#121212] dark:text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <BrandMark />
        <nav className="hidden items-center gap-6 text-sm text-ink-soft md:flex dark:text-gray-300">
          {links.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={
                  active
                    ? 'font-medium text-ink underline decoration-plum decoration-2 underline-offset-8 dark:text-white'
                    : 'hover:text-plum dark:hover:text-plum'
                }
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle className="shrink-0" />
          <div className="hidden items-center gap-2 md:flex">
            {ready && user ? (
              <Link href={dashboardPath(user.role)} className={buttonClass('primary', 'sm')}>
                Dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className={buttonClass('primary', 'sm')}>
                  Login
                </Link>
                <Link href="/register" className={buttonClass('plum', 'sm')}>
                  Create Account
                </Link>
              </>
            )}
          </div>
          <button type="button" className="text-ink md:hidden dark:text-white" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((value) => !value)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open ? (
        <div className="border-t border-line px-5 py-4 md:hidden dark:border-white/10 dark:bg-[#121212]">
          <div className="flex flex-col gap-3 text-sm text-ink dark:text-white">
            {links.map((link) => {
              const active = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={active ? 'font-medium text-ink underline decoration-plum decoration-2 underline-offset-4 dark:text-white' : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
            {ready && user ? (
              <Link href={dashboardPath(user.role)} onClick={() => setOpen(false)}>
                Dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className={buttonClass('primary', 'sm')}>
                  Login
                </Link>
                <Link href="/register" onClick={() => setOpen(false)} className={buttonClass('plum', 'sm')}>
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}

function FooterHeading({ children }: { children: string }) {
  return (
    <p className="font-medium text-ink dark:text-white">
      {children}
      <span className="mt-2 block h-0.5 w-8 rounded-full bg-plum" />
    </p>
  );
}

export function SiteFooter() {
  const { settings } = useSettings();
  return (
    <footer className="mt-auto border-t border-line bg-cream text-ink dark:border-white/10 dark:bg-[#0F0F1A] dark:text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <BrandText />
          <p className="mt-3 text-sm leading-6 text-muted dark:text-gray-300">{settings.tagline}</p>
          <div className="mt-4 flex items-center gap-3">
            <a href="https://twitter.com" target="_blank" rel="noreferrer" aria-label="Twitter" className="text-plum transition hover:text-plum-deep">
              <Twitter className="h-5 w-5" />
            </a>
            <a href="https://github.com" target="_blank" rel="noreferrer" aria-label="GitHub" className="text-plum transition hover:text-plum-deep">
              <Github className="h-5 w-5" />
            </a>
            <a href="https://linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="text-plum transition hover:text-plum-deep">
              <Linkedin className="h-5 w-5" />
            </a>
          </div>
        </div>
        <div className="text-sm">
          <FooterHeading>Catalog</FooterHeading>
          <div className="mt-3 flex flex-col gap-2 text-muted dark:text-gray-300">
            <Link href="/courses" className="hover:text-plum">Browse courses</Link>
            <Link href="/instructors" className="hover:text-plum">Meet instructors</Link>
            <Link href="/certificates" className="hover:text-plum">Verify a certificate</Link>
          </div>
        </div>
        <div className="text-sm">
          <FooterHeading>Account</FooterHeading>
          <div className="mt-3 flex flex-col gap-2 text-muted dark:text-gray-300">
            <Link href="/login" className="hover:text-plum">Login</Link>
            <Link href="/register" className="hover:text-plum">Create a student account</Link>
            <Link href="/register?role=instructor" className="hover:text-plum">Teach on LearnHub</Link>
          </div>
        </div>
        <div className="text-sm">
          <FooterHeading>Support</FooterHeading>
          {settings.support_email ? (
            <a className="mt-3 block text-muted hover:text-plum dark:text-gray-300" href={`mailto:${settings.support_email}`}>
              {settings.support_email}
            </a>
          ) : (
            <p className="mt-3 text-muted dark:text-gray-300">Support email is not set yet.</p>
          )}
        </div>
      </div>
    </footer>
  );
}

export function SiteFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-cream dark:bg-[#0F0F1A]">
      <ApiBanner />
      <SiteHeader />
      <main id="content" className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
