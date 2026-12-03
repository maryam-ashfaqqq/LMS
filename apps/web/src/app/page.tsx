import { Suspense } from 'react';
import { SplashScreen } from '@/components/SplashScreen';
import { SiteEntry } from '@/views/SiteEntry';

export default function Page() {
  return (
    <Suspense fallback={<SplashScreen />}>
      <SiteEntry />
    </Suspense>
  );
}
