import { getMapHref } from '@/lib/map-query';
import type { Place } from '@/lib/place';
import { getBadgeVariant, formatPopulation } from '@/lib/congestion';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import type { CSSProperties } from 'react';

interface PlaceListProps {
  places: Place[];
}

export default function PlaceList({ places }: PlaceListProps) {
  return (
    <ol className="min-w-0 flex-1 self-start border-b border-border-soft">
      {places.map((p) => {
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
              className="group flex items-center gap-2.5 bg-(--bar)/40 px-2 py-3 transition-colors hover:bg-(--bar)/60 focus-visible:bg-(--bar)/60"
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
  );
}
