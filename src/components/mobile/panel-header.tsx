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
// - 장소 상세: [← 자치구 이름] + [✕]. 장소 제목은 PlaceDetail 안의 것을 그대로 씀
export default function PanelHeader() {
  const { data } = usePlaces();
  const { gu, place } = useMapQuery();
  const homeHref = getMapHref({ gu: null, place: null });

  if (place) {
    // 서울대공원은 자치구 없이 장소만 있는 주소라 gu가 null일 수 있다
    const backText = gu ?? '서울 전체';
    const backLabel = gu ? `${gu} 장소 목록으로` : '서울 전체로';

    return (
      <div className="flex items-center justify-between">
        {/* "← 마포구": 어디로 돌아가는지 보이게. 글자는 아래 장소 이름(20px)보다 작게
            aria-label은 보이는 글자(마포구)를 포함해야 음성 명령으로도 누를 수 있다 */}
        <Button
          variant="ghost"
          className="h-11 gap-1 px-2 text-base font-semibold"
          asChild
        >
          <Link href={getMapHref({ gu, place: null })} aria-label={backLabel}>
            <ArrowLeft className="size-5" />
            {backText}
          </Link>
        </Button>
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
