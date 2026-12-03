import type { Place } from '@/lib/place';
import { Badge } from '@/components/ui/badge';
import { getBadgeVariant, formatPopulation } from '@/lib/congestion';
import ForecastCard from '@/components/panel/forecast-card';
import { ImageIcon } from 'lucide-react';

interface PlaceDetailProps {
  place: Place;
  // 시각·장소 이름·배지 줄을 그릴지. 모바일은 패널 머리 줄에 이름을 올려서 false
  showHeading?: boolean;
}

export default function PlaceDetail({
  place,
  showHeading = true,
}: PlaceDetailProps) {
  return (
    <div className="flex flex-col gap-4">
      {showHeading && (
        <div className="flex flex-col gap-1">
          <time
            className="text-xs text-muted-foreground tabular-nums"
            dateTime={place.measuredAt}
          >{`${place.measuredAt} 기준`}</time>
          <div className="flex flex-row items-center gap-2">
            <h2 className="text-xl font-extrabold">{place.name}</h2>
            <Badge
              variant={getBadgeVariant(place.level)}
              className="text-[13px]"
            >
              {place.level}
            </Badge>
          </div>
        </div>
      )}
      {/* 장소 사진 자리 (16:9). 어떤 장소인지 먼저 보이게 이름 바로 아래(웹·모바일 같음)
          사진을 준비하면 next/image로 바꾼다. 지금은 정보가 없는 상자라 스크린리더에는 숨긴다 */}
      <div
        aria-hidden
        className="flex aspect-video flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-dashed bg-muted text-[13px] text-text-subtle"
      >
        <ImageIcon className="size-5" />
        장소 사진
      </div>
      <dl className="flex flex-col gap-1.5 text-[13px]">
        <div className="flex items-center gap-3.5">
          <dt className="text-muted-foreground">현재 인구</dt>
          <dd className="text-base font-bold">
            {formatPopulation(place.population)}
          </dd>
        </div>
      </dl>
      <div className="flex flex-col gap-1 rounded-sm border border-border-soft bg-card px-3 py-2.5 text-[13px] text-text-body">
        <span className="text-[11px] text-text-faint">서울시 안내 문구</span>
        <p>{place.message}</p>
      </div>
      <ForecastCard place={place} />
    </div>
  );
}
