'use client';

import usePlaces from '@/hooks/use-places';
import ErrorState from '@/components/panel/error-state';
import useMapQuery from '@/hooks/use-map-query';
import PlaceList from '@/components/panel/place-list';
import PlaceRanking from '@/components/panel/place-ranking';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import PlaceDetail from '@/components/panel/place-detail';
import { getMapHref } from '@/lib/map-query';
import { Activity } from 'react';

export default function FloatingPanel() {
  const { data, errorUpdateCount, isFetching, refetch } = usePlaces();
  const { gu, place } = useMapQuery();
  const selectedPlace = data?.find((d) => d.code === place);
  let content: React.ReactNode;

  if (!data) {
    content =
      errorUpdateCount > 0 ? (
        <ErrorState onRetry={() => refetch()} isRetrying={isFetching} />
      ) : (
        <p className="text-[13px] text-text-secondary" role="status">
          불러오는 중
        </p>
      );
  } else {
    const selectedGuPlaces = gu ? data.filter((d) => d.guName === gu) : [];
    // 세 칸의 자리를 고정해 둔다. 장소를 골라도 목록 칸이 같은 자리에 남아야
    // React가 PlaceList를 같은 컴포넌트로 보고 정렬 상태를 지킨다
    content = (
      <>
        {/* 장소 상세를 보는 동안 목록은 없애지 않고 숨긴다(정렬 상태 유지) */}
        {gu && (
          <Activity mode={place ? 'hidden' : 'visible'}>
            <PlaceList places={selectedGuPlaces} />
          </Activity>
        )}
        {/* getValidMapQuery를 통과한 place는 서울대공원 말고는 항상 gu가 있음 */}
        {place &&
          (selectedPlace ? (
            <PlaceDetail place={selectedPlace} />
          ) : (
            <p className="text-[13px] text-text-secondary" role="alert">
              정보를 불러오지 못했어요
            </p>
          ))}
        {!gu && !place && <PlaceRanking places={data} />}
      </>
    );
  }

  const backHref = place
    ? getMapHref({ gu, place: null })
    : getMapHref({ gu: null, place: null });
  const backLabel = gu && place ? `${gu} 장소 목록` : '서울 전체';
  const isSeoulView = !gu && !place;
  // 자치구 화면에서만 자치구 이름을 제목으로 (장소 화면은 장소 상세가 제목을 가짐)
  const panelTitle = place ? null : gu;

  return (
    // aria-label: 모바일 패널(MobilePanel)과 같은 이름. 둘 중 화면에 보이는 하나만 스크린리더에 들린다
    <aside
      aria-label="혼잡도 정보"
      className="absolute top-5 right-5 bottom-5 hidden w-85 flex-col gap-4 overflow-auto rounded-lg border border-border-soft bg-card p-5 shadow-panel lg:flex"
    >
      {/* 뒤로 가기 버튼 */}
      {(gu || place) && (
        <Button
          variant="outline"
          className="self-start rounded-sm border-input bg-surface-white px-2.5 py-1.5 text-[13px]"
          asChild
        >
          <Link href={backHref}>
            <ArrowLeft />
            <span>{backLabel}</span>
          </Link>
        </Button>
      )}
      {/* 서울 전체 화면 */}
      {isSeoulView && (
        // mb-8: 패널의 기본 간격(gap-4, 16px)에 32px을 더해 아래 TOP 3 목록과 48px 띄움
        <div className="mb-8 flex flex-col gap-1">
          <h1 className="text-3xl font-extrabold">내향인 지도</h1>
          <p className="text-base text-muted-foreground">
            집이 최고지만, 나가야 한다면
          </p>
        </div>
      )}
      {panelTitle && <h2 className="text-xl font-extrabold">{panelTitle}</h2>}
      <div className="flex flex-1">{content}</div>
    </aside>
  );
}
