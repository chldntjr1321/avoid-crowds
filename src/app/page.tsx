import SeoulMap from '@/components/map/seoul-map';
import FloatingPanel from '@/components/panel/floating-panel';
import MobilePanel from '@/components/mobile/mobile-panel';
import { Suspense } from 'react';

export default function Home() {
  return (
    <main className="relative h-dvh bg-background">
      <Suspense fallback={null}>
        <SeoulMap />
        <FloatingPanel />
        <MobilePanel />
      </Suspense>
    </main>
  );
}
