'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Place } from '@/lib/place';
import {
  getBadgeVariant,
  sortByLeastCrowded,
  sortByMostCrowded,
} from '@/lib/congestion';
import { getMapHref, SEOUL_GRAND_PARK_CODE } from '@/lib/map-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type SortOrder = 'quiet' | 'crowded';

// 탭 버튼 두 개. 사람 적은 곳을 찾는 서비스라 모바일은 한산한 순이 먼저
// aria-label을 따로 주지 않는다: 보이는 글자가 곧 이름이어야 음성 조작("한산한 순 눌러")이 된다
const SORT_OPTIONS = [
  { value: 'quiet', label: '한산한 순' },
  { value: 'crowded', label: '붐비는 순' },
] as const;

const PAGE_SIZE = 4;

interface PagedPlaceListProps {
  places: Place[];
  // 보여 줄 최대 개수. 서울 전체 TOP 3는 3, 자치구는 전부(생략)
  limit?: number;
  // 장소 이름 옆에 자치구 이름을 붙일지 (서울 전체 화면)
  showGu?: boolean;
}

// 모바일 패널의 장소 목록: 탭 버튼 = 순서 바꾸기, 좌우로 밀기 = 다음 4곳
// - 밀기는 CSS scroll-snap(브라우저 가로 스크롤이 쪽 단위로 멈춤). 누르기로도 넘기게 ‹ › 버튼
// - 자치구가 바뀌면 부모가 key로 새로 그려서 정렬·쪽이 처음으로 돌아간다
export default function PagedPlaceList({
  places,
  limit,
  showGu = false,
}: PagedPlaceListProps) {
  const [sortOrder, setSortOrder] = useState<SortOrder>('quiet');
  const [page, setPage] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  const sortedPlaces = (
    sortOrder === 'quiet'
      ? sortByLeastCrowded(places)
      : sortByMostCrowded(places)
  ).slice(0, limit);
  // [1~4번째, 5~8번째, …]로 자르기
  const pages: Place[][] = [];
  for (let i = 0; i < sortedPlaces.length; i += PAGE_SIZE) {
    pages.push(sortedPlaces.slice(i, i + PAGE_SIZE));
  }

  // 가로 스크롤 위치 → 지금 몇 번째 쪽인지 (한 쪽 폭 = 스크롤 칸 폭)
  function handleScroll() {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    setPage(Math.round(scroller.scrollLeft / scroller.clientWidth));
  }

  function goToPage(target: number, smooth = true) {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    scroller.scrollTo({
      left: target * scroller.clientWidth,
      behavior: smooth && !reduceMotion ? 'smooth' : 'auto',
    });
    // 작은 폰에서는 패널 내용 칸이 넘쳐서, 아래 ‹ › 버튼을 누르려면 내용을 내려야 한다
    // 그 상태로 쪽만 바꾸면 새 쪽의 줄이 위로 가려져 빈 화면처럼 보이니 목록 맨 위로 올린다
    // - 내용 칸이 안 넘치면 이미 맨 위라 아무 일도 없다
    // - 즉시(기본값 auto): 가로 미끄러짐과 세로 smooth를 동시에 하면 브라우저가 한쪽을 멈출 수 있다
    sectionRef.current?.scrollIntoView({ block: 'start' });
  }

  function handleSort(order: SortOrder) {
    setSortOrder(order);
    // 순서를 바꾸면 1쪽부터 (스크롤 이벤트가 page도 0으로 맞춘다)
    goToPage(0, false);
  }

  return (
    <section
      ref={sectionRef}
      aria-label="장소 목록"
      className="flex flex-col gap-3"
    >
      {/* 세그먼트 컨트롤: 웹 PlaceList와 같은 모양
          회색 칸에 여백(p-1)을 두지 않고 버튼 자체를 44px(h-11)로: 회색 칸 전체가 눌리는 곳
          캡슐은 inset-y-1로 위아래 4px 안쪽에 그려서 보이는 모양은 그대로 */}
      <div
        role="group"
        aria-label="정렬"
        className="relative isolate grid grid-cols-2 rounded-full bg-muted"
      >
        <span
          aria-hidden
          className={cn(
            'absolute inset-y-1 left-1 -z-1 w-[calc(50%-4px)] rounded-full transition motion-reduce:transition-none',
            sortOrder === 'crowded'
              ? 'translate-x-full bg-congestion-busy/60'
              : 'bg-congestion-free/60',
          )}
        />
        {SORT_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={sortOrder === option.value}
            onClick={() => handleSort(option.value)}
            className="h-11 rounded-full text-sm text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:font-bold aria-pressed:text-foreground"
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* 쪽들을 가로로 늘어놓은 스크롤 칸. 스크롤바는 숨기고 쪽 단위로 멈춘다 */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory scrollbar-none overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden"
      >
        {pages.map((pagePlaces, pageIndex) => (
          <ol
            key={pageIndex}
            start={pageIndex * PAGE_SIZE + 1}
            className="w-full shrink-0 snap-start border-b border-border-soft"
          >
            {pagePlaces.map((p, index) => (
              <PlaceRow
                key={p.code}
                place={p}
                rank={pageIndex * PAGE_SIZE + index + 1}
                showGu={showGu}
              />
            ))}
          </ol>
        ))}
      </div>

      {pages.length > 1 && (
        <nav
          aria-label="목록 쪽 넘기기"
          className="flex items-center justify-center gap-2"
        >
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label="이전 4곳"
            disabled={page === 0}
            onClick={() => goToPage(page - 1)}
          >
            <ChevronLeft className="size-5" />
          </Button>
          {/* 쪽이 바뀌면 스크린리더가 알려 준다(aria-live). 눈에는 "1 / 4", 귀에는 "4쪽 중 1쪽"
              ("1 / 4"를 그대로 두면 "1 슬래시 4"처럼 읽힐 수 있음)
              aria-atomic: 바뀐 숫자 "2"만이 아니라 "4쪽 중 2쪽" 전체를 읽게
              relative: sr-only(absolute)의 기준을 이 span으로. 없으면 기준이 패널(aside)이 되어
              스크롤 칸에 잘리지 않고 페이지 밖으로 삐져나가 페이지 전체가 스크롤된다 */}
          <span
            aria-live="polite"
            aria-atomic
            className="relative min-w-12 text-center text-[13px] text-muted-foreground tabular-nums"
          >
            <span aria-hidden>
              {page + 1} / {pages.length}
            </span>
            <span className="sr-only">
              {pages.length}쪽 중 {page + 1}쪽
            </span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label="다음 4곳"
            disabled={page === pages.length - 1}
            onClick={() => goToPage(page + 1)}
          >
            <ChevronRight className="size-5" />
          </Button>
        </nav>
      )}
    </section>
  );
}

interface PlaceRowProps {
  place: Place;
  rank: number;
  showGu: boolean;
}

// 목록 한 줄: 순위 · 이름(· 자치구) · 배지. 단계는 배지로만 보여 주고 줄 배경은 칠하지 않는다
function PlaceRow({ place, rank, showGu }: PlaceRowProps) {
  // 서울대공원(과천시)은 자치구 없이 장소만 있는 주소
  const isGrandPark = place.code === SEOUL_GRAND_PARK_CODE;
  const placeHref = getMapHref({
    gu: isGrandPark ? null : place.guName,
    place: place.code,
  });
  return (
    <li className="border-t border-border-soft">
      {/* 포커스 테두리는 안쪽(ring-inset)에: 바깥에 그리면 스크롤 칸(overflow)이 잘라 낸다 */}
      <Link
        href={placeHref}
        className="flex min-h-11 items-center gap-2.5 px-2 transition-colors outline-none focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset active:bg-muted"
      >
        <span className="w-4 shrink-0 text-center text-[13px] font-medium text-muted-foreground tabular-nums">
          {rank}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
          {place.name}
          {showGu && (
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
              {place.guName}
            </span>
          )}
        </span>
        <Badge variant={getBadgeVariant(place.level)}>{place.level}</Badge>
      </Link>
    </li>
  );
}
