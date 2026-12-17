'use client';

import { useState } from 'react';
import type { Place } from '@/lib/place';
import TopPlaces from '@/components/panel/top-places';
import { getCrowdCount } from '@/components/panel/crowd-ground';
import CrowdPreview from '@/components/panel/crowd-preview';

interface PlaceRankingProps {
  places: Place[];
}

// 목록에서 가리킨 장소 + 그때 뽑은 값(seed). 땅 위 사람이 나오는 자리를 seed로 섞는다
// 둘을 묶어 두면 다른 곳을 가리켰다가 돌아와도 처음과 같은 그림이 나온다
interface PointedPlace {
  place: Place;
  seed: number;
}

// Math.random은 이벤트가 일어났을 때만 부른다 (렌더링 중에 부르면 그릴 때마다 값이 달라짐)
function toPointedPlace(place: Place | null): PointedPlace | null {
  return place ? { place, seed: Math.random() } : null;
}

// 서울 전체 화면의 패널 내용: 한산한·붐비는 TOP 3 + 땅 위 사람들 + 정렬 안내
export default function PlaceRanking({ places }: PlaceRankingProps) {
  // 마우스와 키보드를 따로 기억한다. 하나로 합치면 마우스를 치울 때 포커스한 장소까지 지워진다
  const [hovered, setHovered] = useState<PointedPlace | null>(null);
  const [focused, setFocused] = useState<PointedPlace | null>(null);
  // 마우스가 먼저, 없으면 포커스한 장소, 둘 다 없으면 null(안내 말풍선)
  const pointed = hovered ?? focused;
  const crowdCount = pointed ? getCrowdCount(pointed.place, places) : null;

  const handleHover = (place: Place | null) =>
    setHovered(toPointedPlace(place));
  const handleFocus = (place: Place | null) =>
    setFocused(toPointedPlace(place));

  return (
    // self-start 없이 패널 남은 높이를 채우고, 땅과 안내 문구는 mt-auto로 맨 아래에 붙인다
    <div className="flex min-w-0 flex-1 flex-col gap-10">
      <TopPlaces
        places={places}
        order="quiet"
        onHover={handleHover}
        onFocus={handleFocus}
      />
      <TopPlaces
        places={places}
        order="crowded"
        onHover={handleHover}
        onFocus={handleFocus}
      />
      <div className="mt-auto flex flex-col gap-3">
        <CrowdPreview count={crowdCount} seed={pointed?.seed ?? 0} />
        <p className="text-xs text-muted-foreground">
          * 혼잡도 단계로 먼저, 같은 단계면 인구로 정렬해요
        </p>
      </div>
    </div>
  );
}
