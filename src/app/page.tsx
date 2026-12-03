import SeoulMap from '@/components/map/seoul-map';
import FloatingPanel from '@/components/panel/floating-panel';
import MobilePanel from '@/components/mobile/mobile-panel';
import MobileHeader from '@/components/mobile/mobile-header';
import { Suspense } from 'react';

export default function Home() {
  return (
    <main className="relative h-dvh bg-background">
      {/* 제목(h1)이 읽는 순서상 맨 앞에 오도록 지도보다 먼저 둔다 */}
      <MobileHeader />
      <Suspense fallback={null}>
        <SeoulMap />
        <FloatingPanel />
        <MobilePanel />
      </Suspense>
    </main>
  );
}
