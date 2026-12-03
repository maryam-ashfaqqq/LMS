'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LoadingBlock } from '@/components/ui';

export default function Page() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/admin/enrollments');
  }, [router]);
  return <LoadingBlock label="Opening admin" />;
}
