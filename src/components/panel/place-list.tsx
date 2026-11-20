import { getMapHref } from '@/lib/map-query';
import type { Place } from '@/lib/place';
import { getBadgeVariant, formatPopulation } from '@/lib/congestion';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

interface PlaceListProps {
  places: Place[];
}

export default function PlaceList({ places }: PlaceListProps) {
  return (
    <ol className="min-w-0 flex-1 self-start border-b border-border-soft">
      {places.map((p) => {
        const placeHref = getMapHref({ gu: p.guName, place: p.code });

        return (
          <li key={p.code} className="border-t border-border-soft">
            <Link
              href={placeHref}
              className="flex items-center gap-2.5 px-2 py-3 hover:bg-muted"
            >
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {p.name}
              </span>
              <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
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
