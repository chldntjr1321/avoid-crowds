'use client';

import useMapQuery from '@/hooks/use-map-query';
import usePlaces from '@/hooks/use-places';
import { cn } from '@/lib/utils';
import PanelHeader from '@/components/mobile/panel-header';
import ErrorState from '@/components/panel/error-state';
import PlaceDetail from '@/components/panel/place-detail';
import PagedPlaceList from '@/components/mobile/paged-place-list';

// 모바일(1024px 미만) 아래 패널. 웹은 FloatingPanel
// 높이는 주소로 정한다: 장소 상세(?place=)는 크게, 서울 전체·자치구는 반
// - 사용자가 바꾸는 높이 state가 없어서, ←·✕·폰 뒤로가기는 주소만 바꾸면 높이가 따라온다
// - %: absolute라서 가장 가까운 relative 조상(page.tsx의 main, h-dvh) 높이 기준
export default function MobilePanel() {
  const { data, errorUpdateCount, isFetching, refetch } = usePlaces();
  const { gu, place } = useMapQuery();
  let content: React.ReactNode = null;

  // 불러오는 중·실패 안내는 웹 FloatingPanel과 같은 글자 (꾸민 상태 화면은 따로)
  if (!data) {
    content =
      errorUpdateCount > 0 ? (
        <ErrorState onRetry={() => refetch()} isRetrying={isFetching} />
      ) : (
        <p className="text-[13px] text-text-secondary" role="status">
          불러오는 중
        </p>
      );
  } else if (place) {
    const selectedPlace = data.find((d) => d.code === place);
    content = selectedPlace ? (
      // 장소 이름·단계·시각은 패널 머리 줄(PanelHeader)에 있어서 여기선 뺀다
      <PlaceDetail place={selectedPlace} showHeading={false} />
    ) : (
      <p className="text-[13px] text-text-secondary" role="alert">
        정보를 불러오지 못했어요
      </p>
    );
  } else if (gu) {
    // key: 자치구가 바뀌면 목록을 새로 그려 정렬·쪽을 처음으로
    content = (
      <PagedPlaceList key={gu} places={data.filter((d) => d.guName === gu)} />
    );
  } else {
    // 서울 전체: 121곳 중 한산한(붐비는) TOP 3, 이름 옆에 자치구
    content = <PagedPlaceList key="seoul" places={data} limit={3} showGu />;
  }

  return (
    // aria-label: 스크린리더의 영역 목록에서 "혼잡도 정보, 보조 영역"처럼 무슨 영역인지 들리게
    // (id로 제목을 가리키는 aria-labelledby는 웹 패널과 id가 겹칠 수 있어서 쓰지 않음)
    <aside
      aria-label="혼잡도 정보"
      className={cn(
        'absolute inset-x-0 bottom-0 flex flex-col gap-3 rounded-t-lg border-t border-border-soft bg-card p-2 shadow-panel transition-[height] duration-300 ease-out motion-reduce:transition-none lg:hidden',
        place ? 'h-[90%]' : 'h-[45%]',
      )}
    >
      <PanelHeader />
      {/* 머리 줄은 고정, 이 칸만 스크롤 (flex-1: 남은 높이만큼, min-h-0: 내용이 길어도 그 높이를 넘지 않게) */}
      {content && (
        <div className="min-h-0 flex-1 overflow-auto px-2 pb-4">{content}</div>
      )}
    </aside>
  );
}
