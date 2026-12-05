'use client';

import useMapQuery from '@/hooks/use-map-query';
import { cn } from '@/lib/utils';
import { LEGEND_ITEMS } from '@/components/map/map-legend';

// 모바일 왼쪽 위 한 줄 범례 (웹 범례와 같은 목록)
// 장소 상세(?place=)에서는 패널이 커져서 위 지도 띠가 좁아, 범례가 패널 머리 줄(←, 장소 이름)에 겹칠 수 있다
// → 그때는 invisible: 자리는 그대로 두고 안 보이게만 한다 (스크린리더에서도 빠진다)
// 주소(useSearchParams)를 읽으니 클라이언트 컴포넌트이고, 부모(MobileHeader)에서 Suspense로 감싼다
export default function MobileLegend() {
  const { place } = useMapQuery();

  return (
    <ul
      aria-label="혼잡도 색 범례"
      className={cn(
        'flex items-center gap-2 text-[11px] text-text-secondary',
        place && 'invisible',
      )}
    >
      {LEGEND_ITEMS.map((item) => (
        <li key={item.label} className="flex items-center gap-1">
          <span
            aria-hidden
            className={`size-2.5 rounded-sm border border-map-line ${item.colorClass}`}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
