'use client';

import { getMapHref } from '@/lib/map-query';
import type { Place } from '@/lib/place';
import {
  getBadgeVariant,
  formatPopulation,
  sortByMostCrowded,
  sortByLeastCrowded,
} from '@/lib/congestion';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { useState, type CSSProperties } from 'react';

type SortOrder = 'crowded' | 'quiet';

// 정렬 버튼 두 개
const SORT_OPTIONS = [
  { value: 'crowded', label: '북적', ariaLabel: '북적이는 곳부터 보기' },
  { value: 'quiet', label: '한적', ariaLabel: '한적한 곳부터 보기' },
] as const;

interface PlaceListProps {
  places: Place[];
}

export default function PlaceList({ places }: PlaceListProps) {
  const [sortOrder, setSortOrder] = useState<SortOrder>('crowded');
  const sortedPlaces =
    sortOrder === 'crowded'
      ? sortByMostCrowded(places)
      : sortByLeastCrowded(places);

  return (
    <section
      aria-labelledby="place-list-title"
      className="flex min-w-0 flex-1 flex-col gap-2 self-start"
    >
      <div className="flex items-center justify-between gap-2">
        <h3
          id="place-list-title"
          className="text-[13px] font-semibold text-text-secondary"
        >
          장소 목록
        </h3>
        {/* 세그먼트 컨트롤: 바깥 캡슐 안에 버튼 두 개, 눌린 쪽 뒤로 색 캡슐이 미끄러짐 */}
        <div
          role="group"
          aria-label="정렬"
          className="relative isolate grid grid-cols-2 rounded-full bg-muted p-0.5"
        >
          {/* 움직이는 안쪽 캡슐: 폭은 절반, 한적이면 자기 폭만큼 오른쪽으로 이동 */}
          <span
            aria-hidden
            className={`absolute inset-y-0.5 left-0.5 -z-1 w-[calc(50%-2px)] rounded-full transition motion-reduce:transition-none ${
              sortOrder === 'quiet'
                ? 'translate-x-full bg-congestion-free/60'
                : 'bg-congestion-busy/60'
            }`}
          />
          {SORT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={sortOrder === option.value}
              aria-label={option.ariaLabel}
              onClick={() => setSortOrder(option.value)}
              className="rounded-full px-3 py-1 text-xs text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:font-bold aria-pressed:text-foreground"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <ol className="border-b border-border-soft">
        {sortedPlaces.map((p) => {
          const placeHref = getMapHref({ gu: p.guName, place: p.code });
          // 줄 배경색은 CSS 변수 --bar로 넘긴다. style은 브라우저가 실행 중에 읽어서
          // 문자열을 조립해도 된다(className은 Tailwind가 빌드 때 읽어서 조립하면 안 됨).
          const rowStyle = {
            '--bar': `var(--congestion-${getBadgeVariant(p.level)})`,
          } as CSSProperties;

          return (
            <li key={p.code} className="border-t border-border-soft">
              {/* 줄 배경 = 혼잡도 단계 색을 옅게. 인구 수는 장소마다 면적이 달라 비교하지 않는다 */}
              <Link
                href={placeHref}
                className="group flex min-h-14 items-center gap-2.5 bg-(--bar)/40 px-2 py-2.5 transition-colors hover:bg-(--bar)/60 focus-visible:bg-(--bar)/60"
                style={rowStyle}
              >
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                  {p.name}
                </span>
                {/* 평소엔 화면에서 빼고(스크린리더는 읽음), hover·포커스 때만 자리를 차지 */}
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
