'use client';

import useMapQuery from '@/hooks/use-map-query';
import { cn } from '@/lib/utils';
import PanelHeader from '@/components/mobile/panel-header';

// 모바일(1024px 미만) 아래 패널. 웹은 FloatingPanel
// 높이는 주소로 정한다: 장소 상세(?place=)는 크게, 서울 전체·자치구는 반
// - 사용자가 바꾸는 높이 state가 없어서, ←·✕·폰 뒤로가기는 주소만 바꾸면 높이가 따라온다
// - %: absolute라서 가장 가까운 relative 조상(page.tsx의 main, h-dvh) 높이 기준
export default function MobilePanel() {
  const { place } = useMapQuery();

  return (
    <aside
      className={cn(
        'absolute inset-x-0 bottom-0 flex flex-col gap-3 overflow-auto rounded-t-lg border-t border-border-soft bg-card p-2 shadow-panel transition-[height] duration-300 ease-out motion-reduce:transition-none lg:hidden',
        place ? 'h-[82%]' : 'h-[45%]',
      )}
    >
      <PanelHeader />
    </aside>
  );
}
