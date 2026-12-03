'use client';

import { useEffect, useState } from 'react';
import { SplashScreen } from '@/components/SplashScreen';
import { useAuth } from '@/lib/auth';
import { LoginForm } from './AuthForms';
import { HomeView } from './HomeView';

export function SiteEntry() {
  const { user, ready } = useAuth();
  const [splash, setSplash] = useState<'in' | 'out' | 'done'>('in');

  useEffect(() => {
    const leaveTimer = window.setTimeout(() => setSplash('out'), 2500);
    const doneTimer = window.setTimeout(() => setSplash('done'), 3200);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (splash !== 'done' || !ready) {
    return <SplashScreen leaving={splash === 'out'} />;
  }
  if (user) return <HomeView />;
  return <LoginForm showSplash={false} />;
}
