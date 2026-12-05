import MobileLegend from '@/components/mobile/mobile-legend';
import { Suspense } from 'react';

// 모바일(1024px 미만) 왼쪽 위: 서비스 이름 + 한 줄 범례(웹 범례와 같은 목록)
// 웹은 이름이 패널 안, 범례가 지도 오른쪽 아래에 있어서 모바일에서만 보인다
// - z-10: DOM에서 지도보다 앞에 있어서, 그대로 두면 뒤에 오는 지도가 위에 그려진다
// - pointer-events-none: 누를 것이 없으니 이 자리를 눌러도 아래 지도가 눌리게
// - 제목은 서버에서 그리고, 주소를 읽는 범례만 Suspense 안에 둔다 (제목이 처음 HTML에 들어가게)
export default function MobileHeader() {
  return (
    <header className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col gap-1.5 lg:hidden">
      <h1 className="text-lg font-extrabold">내향인 지도</h1>
      <Suspense fallback={null}>
        <MobileLegend />
      </Suspense>
    </header>
  );
}
