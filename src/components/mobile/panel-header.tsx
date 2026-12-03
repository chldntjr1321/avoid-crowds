'use client';

import usePlaces from '@/hooks/use-places';
import useMapQuery from '@/hooks/use-map-query';
import {
  getBadgeVariant,
  getGuLevels,
  getLatestMeasuredAt,
} from '@/lib/congestion';
import { getMapHref } from '@/lib/map-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowLeft, X } from 'lucide-react';
import Link from 'next/link';

// 모바일 패널 맨 위 줄. 화면마다 보여 주는 것이 다르다
// - 서울 전체: 제목 + 시각 (위 단계가 없고 이미 처음 화면이라 버튼 없음)
// - 자치구: 이름·단계·장소 수·시각 + [✕] (← 도 서울 전체로 가서 ✕와 같으므로 뺌)
// - 장소 상세: [←] 장소 이름·단계 / 자치구·시각 [✕] (도안 M-4)
//   PlaceDetail은 showHeading={false}로 제목 줄을 빼고 그린다
export default function PanelHeader() {
  const { data } = usePlaces();
  const { gu, place } = useMapQuery();
  const homeHref = getMapHref({ gu: null, place: null });

  if (place) {
    // 서울대공원은 자치구 없이 장소만 있는 주소라 gu가 null일 수 있다
    const backLabel = gu ? `${gu} 장소 목록으로` : '서울 전체로';
    // 데이터를 받기 전이거나 못 찾으면 undefined → 버튼만 그린다
    const selectedPlace = data?.find((d) => d.code === place);
    const measuredTime = selectedPlace?.measuredAt.split(' ')[1]; // '14:05'

    return (
      <div className="flex items-start gap-1">
        <IconLink href={getMapHref({ gu, place: null })} label={backLabel}>
          <ArrowLeft className="size-5" />
        </IconLink>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1.5">
          {selectedPlace && (
            <>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 className="text-xl font-extrabold break-keep">
                  {selectedPlace.name}
                </h2>
                <Badge variant={getBadgeVariant(selectedPlace.level)}>
                  {selectedPlace.level}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                {selectedPlace.guName} ·{' '}
                <time dateTime={selectedPlace.measuredAt}>
                  {`${measuredTime} 기준`}
                </time>
              </p>
            </>
          )}
        </div>
        <IconLink href={homeHref} label="처음 화면으로">
          <X className="size-5" />
        </IconLink>
      </div>
    );
  }

  const places = gu ? (data?.filter((d) => d.guName === gu) ?? []) : data;
  const latestMeasuredAt = places ? getLatestMeasuredAt(places) : '';
  const latestTime = latestMeasuredAt.split(' ')[1]; // '14:05', 데이터가 없으면 undefined
  const timeText = latestTime && (
    <time dateTime={latestMeasuredAt}>{`${latestTime} 기준`}</time>
  );

  if (gu) {
    const guLevel = data ? getGuLevels(data)[gu] : undefined;

    return (
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5 pt-2 pl-2">
          <div className="flex items-center gap-1.5">
            <h2 className="text-[17px] font-bold">{gu}</h2>
            {guLevel && (
              <Badge variant={getBadgeVariant(guLevel)}>{guLevel}</Badge>
            )}
          </div>
          {places && places.length > 0 && (
            <p className="text-xs text-muted-foreground tabular-nums">
              장소 {places.length}곳{timeText && <> · {timeText}</>}
            </p>
          )}
        </div>
        <IconLink href={homeHref} label="처음 화면으로">
          <X className="size-5" />
        </IconLink>
      </div>
    );
  }

  return (
    <div className="flex min-h-11 items-baseline justify-between gap-2 px-2 pt-2">
      <h2 className="text-[17px] font-bold">서울 전체</h2>
      {timeText && (
        <span className="text-[13px] font-medium text-muted-foreground tabular-nums">
          {timeText}
        </span>
      )}
    </div>
  );
}

interface IconLinkProps {
  href: string;
  label: string;
  children: React.ReactNode;
}

// 아이콘만 있는 이동 버튼. 누르는 영역 44×44px(size-11), 글자가 없으니 aria-label 필수
function IconLink({ href, label, children }: IconLinkProps) {
  return (
    <Button variant="ghost" size="icon" className="size-11" asChild>
      <Link href={href} aria-label={label}>
        {children}
      </Link>
    </Button>
  );
}
