'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  CreditCard,
  FolderTree,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { dashboardPath } from '@/lib/api';
import { fullName } from '@/lib/format';
import { ThemeToggle } from '@/lib/theme';
import { ApiBanner } from './SiteChrome';
import { LoadingBlock, buttonClass } from './ui';

type Item = { href: string; label: string; icon: LucideIcon; exact?: boolean };

const studentNav: Item[] = [
  { href: '/dashboard/student', label: 'My learning', icon: BookOpen, exact: true },
  { href: '/dashboard/student/certificates', label: 'Certificates', icon: Award },
  { href: '/dashboard/student/orders', label: 'Orders', icon: Receipt },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

const instructorNav: Item[] = [
  { href: '/dashboard/instructor', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/instructor/courses', label: 'Courses', icon: BookOpen },
  { href: '/dashboard/instructor/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

const adminNav: Item[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/courses', label: 'Courses', icon: BookOpen },
  { href: '/admin/categories', label: 'Categories', icon: FolderTree },
  { href: '/admin/enrollments', label: 'Enrollments', icon: GraduationCap },
  { href: '/admin/payments', label: 'Orders', icon: CreditCard },
  { href: '/dashboard/instructor', label: 'Teaching studio', icon: BookOpen },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

function allowed(pathname: string, role: string) {
  if (pathname.startsWith('/dashboard/settings')) return true;
  if (pathname === '/admin' || pathname.startsWith('/admin/') || pathname.startsWith('/dashboard/admin')) {
    return role === 'admin';
  }
  if (pathname.startsWith('/dashboard/instructor')) return role === 'instructor' || role === 'admin';
  if (pathname.startsWith('/dashboard/student')) return true;
  return true;
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const { user, ready, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!allowed(pathname, user.role)) {
      const isAdminArea = pathname === '/admin' || pathname.startsWith('/admin/') || pathname.startsWith('/dashboard/admin');
      router.replace(isAdminArea ? '/' : dashboardPath(user.role));
    }
  }, [ready, user, pathname, router]);

  if (!ready || !user) {
    return (
      <div className="mx-auto max-w-6xl px-5">
        <LoadingBlock label="Checking your session" />
      </div>
    );
  }

  if (!allowed(pathname, user.role)) {
    return (
      <div className="mx-auto max-w-6xl px-5">
        <LoadingBlock label="Redirecting" />
      </div>
    );
  }

  const items = user.role === 'admin' ? adminNav : user.role === 'instructor' ? instructorNav : studentNav;

  const nav = (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link href="/" className="font-display text-2xl tracking-tight">
            <span className="text-ink dark:text-white">Learn</span>
            <span className="text-plum">Hub</span>
          </Link>
          <p className="mt-1 text-xs uppercase tracking-[0.16em] text-muted dark:text-gray-300">{user.role}</p>
        </div>
        <ThemeToggle className="hidden lg:inline-flex" />
      </div>
      <nav className="mt-8 flex flex-1 flex-col gap-1">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors duration-300 ${active ? 'bg-button text-white' : 'text-ink-soft hover:bg-button-hover hover:text-white'}`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-plum group-hover:text-white'}`} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-line pt-4 dark:border-white/10">
        <p className="text-sm text-ink dark:text-white">{fullName(user)}</p>
        <p className="truncate text-xs text-muted dark:text-gray-300">{user.email}</p>
        <button type="button" onClick={() => void logout()} className={`${buttonClass('primary', 'sm')} mt-3`}>
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream dark:bg-[#0F0F1A] lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-line bg-nav px-4 py-6 dark:border-white/10 dark:bg-[#121212] lg:block">{nav}</aside>
      <div>
        <ApiBanner />
        <div className="flex items-center justify-between border-b border-line bg-nav px-4 py-3 text-ink dark:border-white/10 dark:bg-[#121212] dark:text-white lg:hidden">
          <button type="button" className="text-ink dark:text-white" aria-label="Open navigation" onClick={() => setOpen(true)}>
            <Menu />
          </button>
          <span className="font-display text-xl tracking-tight">
            <span className="text-ink dark:text-white">Learn</span>
            <span className="text-plum">Hub</span>
          </span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href={dashboardPath(user.role)} className="text-sm text-ink dark:text-white">Home</Link>
          </div>
        </div>
        {open ? (
          <div className="fixed inset-0 z-50 bg-ink/40 lg:hidden" onClick={() => setOpen(false)}>
            <div className="h-full w-[min(20rem,86vw)] border-r border-line bg-nav p-4 dark:border-white/10 dark:bg-[#121212]" onClick={(event) => event.stopPropagation()}>
              <button type="button" className="mb-4 text-ink dark:text-white" aria-label="Close navigation" onClick={() => setOpen(false)}>
                <X />
              </button>
              {nav}
            </div>
          </div>
        ) : null}
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</div>
      </div>
    </div>
  );
}
