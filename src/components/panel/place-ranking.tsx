'use client';

import { useState } from 'react';
import type { Place } from '@/lib/place';
import TopPlaces from '@/components/panel/top-places';
import { getCrowdCount } from '@/components/panel/crowd-ground';
import CrowdPreview from '@/components/panel/crowd-preview';

interface PlaceRankingProps {
  places: Place[];
}

// 서울 전체 화면의 패널 내용: 한산한·붐비는 TOP 3 + 땅 위 사람들 + 정렬 안내
export default function PlaceRanking({ places }: PlaceRankingProps) {
  // 목록에서 지금 마우스·키보드로 가리킨 장소 (땅 위 사람 수를 정함)
  const [pointedPlace, setPointedPlace] = useState<Place | null>(null);
  // 가리킬 때마다 새로 뽑는 값. 땅 위 사람이 나오는 자리를 매번 다르게 섞는다
  const [seed, setSeed] = useState(0);
  const crowdCount = pointedPlace ? getCrowdCount(pointedPlace, places) : null;

  function handlePoint(place: Place | null) {
    setPointedPlace(place);
    if (place) {
      // Math.random은 이벤트 핸들러 안에서만 부른다 (렌더링 중에 부르면 그릴 때마다 값이 달라짐)
      setSeed(Math.random());
    }
  }

  return (
    // self-start 없이 패널 남은 높이를 채우고, 땅과 안내 문구는 mt-auto로 맨 아래에 붙인다
    <div className="flex min-w-0 flex-1 flex-col gap-10">
      <TopPlaces places={places} order="quiet" onPoint={handlePoint} />
      <TopPlaces places={places} order="crowded" onPoint={handlePoint} />
      <div className="mt-auto flex flex-col gap-3">
        <CrowdPreview count={crowdCount} seed={seed} />
        <p className="text-xs text-muted-foreground">
          * 혼잡도 단계로 먼저, 같은 단계면 인구로 정렬해요
        </p>
      </div>
    </div>
  );
}
