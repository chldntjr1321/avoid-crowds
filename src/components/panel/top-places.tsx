import { getMapHref, SEOUL_GRAND_PARK_CODE } from '@/lib/map-query';
import type { Place } from '@/lib/place';
import {
  getBadgeVariant,
  formatPopulation,
  sortByMostCrowded,
  sortByLeastCrowded,
} from '@/lib/congestion';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

const TOP_COUNT = 3; // 두 목록 모두 보여 줄 장소 수
const TOP_LABEL = `TOP ${TOP_COUNT}`; // 제목 끝 "TOP 3"

// 붐비는 순 / 한산한 순에 따라 바뀌는 것만 모아 둔 설정
// - keyword: 제목에서 밑줄을 긋는 말 ("가장 {keyword} 곳 TOP 3")
// - keywordClass: 그 말의 밑줄. 글자색이 아니라 밑줄에만 색을 넣어 글자는 진하게 읽힌다
const ORDER_CONFIG = {
  crowded: {
    keyword: '붐비는',
    keywordClass:
      'underline decoration-congestion-busy-stroke decoration-2 underline-offset-4',
    sort: sortByMostCrowded,
  },
  quiet: {
    keyword: '한산한',
    keywordClass:
      'underline decoration-congestion-free-stroke decoration-2 underline-offset-4',
    sort: sortByLeastCrowded,
  },
};

interface TopPlacesProps {
  places: Place[];
  order: keyof typeof ORDER_CONFIG; // 'crowded' | 'quiet'
  onPoint: (place: Place | null) => void; // 줄을 가리키면 그 장소, 벗어나면 null
}

export default function TopPlaces({ places, order, onPoint }: TopPlacesProps) {
  const { keyword, keywordClass, sort } = ORDER_CONFIG[order];
  const titleId = `top-${order}-title`; // aria-labelledby용, 두 목록이 겹치지 않게
  const topPlaces = sort(places).slice(0, TOP_COUNT);
  // 장소마다 측정 시각이 조금씩 다를 수 있어서 가장 최근 시각을 쓴다
  // ('2026-11-22 14:05' 형식이라 문자열 비교가 시간 순서와 같다)
  const latestMeasuredAt = places.reduce(
    (latest, p) => (p.measuredAt > latest ? p.measuredAt : latest),
    '',
  );
  const latestTime = latestMeasuredAt.split(' ')[1]; // '14:05'

  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3">
      {/* 제목은 왼쪽 끝 굵게, "14:05 기준"은 오른쪽 끝 작은 회색 */}
      <h3
        id={titleId}
        className="flex items-baseline justify-between gap-2 text-[15px] font-bold"
      >
        {/* h3가 flex라서 제목 글자를 span 하나로 묶어야 한 덩어리로 왼쪽에 붙는다 */}
        <span>
          가장 <span className={keywordClass}>{keyword}</span> 곳 {TOP_LABEL}
        </span>
        <time
          dateTime={latestMeasuredAt}
          className="text-[13px] font-medium text-muted-foreground tabular-nums"
        >
          {`${latestTime} 기준`}
        </time>
      </h3>

      <ol className="border-b border-border-soft">
        {topPlaces.map((p, index) => {
          // 서울대공원(과천시)은 자치구 없이 장소만 있는 주소
          const isGrandPark = p.code === SEOUL_GRAND_PARK_CODE;
          const placeHref = getMapHref({
            gu: isGrandPark ? null : p.guName,
            place: p.code,
          });

          return (
            <li key={p.code} className="border-t border-border-soft">
              <Link
                href={placeHref}
                onMouseEnter={() => onPoint(p)}
                onMouseLeave={() => onPoint(null)}
                onFocus={() => onPoint(p)}
                onBlur={() => onPoint(null)}
                className="group flex min-h-14 items-center gap-2.5 px-2 py-2.5 transition-colors hover:bg-muted focus-visible:bg-muted"
              >
                <span className="w-4 shrink-0 text-center text-[13px] font-medium text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold">
                    {p.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {p.guName}
                  </span>
                </span>
                {/* 자치구 장소 목록과 같이 인구는 hover·포커스 때만 (스크린리더는 항상 읽음) */}
                <span className="sr-only shrink-0 text-xs text-muted-foreground tabular-nums group-hover:not-sr-only group-focus-visible:not-sr-only">
                  {formatPopulation(p.population)}
                </span>
                <Badge variant={getBadgeVariant(p.level)}>{p.level}</Badge>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
