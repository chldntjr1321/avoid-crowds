'use client';

import districts from '@/data/generated/districts.json';
import background from '@/data/generated/background.json';
import usePlaces from '@/hooks/use-places';
import { getGuLevels } from '@/lib/congestion';
import type { CongestLevel } from '@/lib/place';
import placeList from '@/data/generated/places.json';
import dongLines from '@/data/generated/dong-lines.json';
import dongLabels from '@/data/generated/dong-labels.json';
import { useRouter } from 'next/navigation';
import { getMapHref, SEOUL_GRAND_PARK_CODE } from '@/lib/map-query';
import { cn } from '@/lib/utils';
import useMapQuery from '@/hooks/use-map-query';
import useZoomAnimation from '@/hooks/use-zoom-animation';
import MapLegend from '@/components/map/map-legend';

const LEVEL_COLOR: Record<CongestLevel, string> = {
  여유: 'fill-congestion-free',
  보통: 'fill-congestion-normal',
  '약간 붐빔': 'fill-congestion-busyish',
  붐빔: 'fill-congestion-busy',
};
const LEVEL_HOVER_COLOR: Record<CongestLevel, string> = {
  여유: 'hover:fill-congestion-free-hover',
  보통: 'hover:fill-congestion-normal-hover',
  '약간 붐빔': 'hover:fill-congestion-busyish-hover',
  붐빔: 'hover:fill-congestion-busy-hover',
};
const seoulGrandPark = placeList.find(
  (place) => place.code === SEOUL_GRAND_PARK_CODE,
);

// 경기 선을 자른 네모 (빌드 스크립트의 OUTSIDE_BOX). 흐림 마스크도 이 네모에 맞춘다
const OUTSIDE_BOX = {
  x: background.outsideBox.left,
  y: background.outsideBox.top,
  width: background.outsideBox.right - background.outsideBox.left,
  height: background.outsideBox.bottom - background.outsideBox.top,
};

const AMOUNT_OF_GU = 25;
const SHUFFLE_STEP = 7;
const MAX_FILL_DELAY_MS = 400;

function getDelayTime(index: number) {
  const order = (index * SHUFFLE_STEP) % AMOUNT_OF_GU;
  return order * (MAX_FILL_DELAY_MS / (AMOUNT_OF_GU - 1));
}

function getFillColor(
  guLevels: Record<string, CongestLevel> | undefined,
  guName: string,
): string {
  const level = guLevels?.[guName];
  const fillColor = level
    ? LEVEL_COLOR[level]
    : guLevels
      ? 'fill-congestion-none'
      : 'fill-map-empty';
  return fillColor;
}

export default function SeoulMap() {
  const router = useRouter();
  const { data } = usePlaces();
  const { gu, place } = useMapQuery();

  const guLevels = data ? getGuLevels(data) : undefined;
  const selectedGu = districts.find((district) => district.name === gu);
  const selectedGuDongLines = dongLines.find((line) => line.guName === gu);
  const selectedGuDongLabels = dongLabels.find((label) => label.guName === gu);
  const selectedGuPlaces = placeList.filter((p) => p.guName === gu);
  const selectedPlace = selectedGuPlaces.find((p) => p.code === place);
  const { viewBox, containerRef, svgRef } = useZoomAnimation(gu);

  return (
    <div
      ref={containerRef}
      // touch-none: 모바일 지도 위에서는 브라우저 기본 확대·스크롤 대신 d3-zoom이 손가락을 받는다
      className="relative h-full touch-none overflow-hidden lg:w-[calc(100%-360px)] lg:touch-auto"
    >
      <svg
        ref={svgRef}
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        className="h-full w-full overflow-visible transition-transform duration-500 ease-out motion-reduce:transition-none"
      >
        {/* 선택한 자치구 모양대로 자르기 위한 틀 등록 */}
        <defs>
          <clipPath id="selected-gu-clip">
            {selectedGu && <path d={selectedGu.d} />}
          </clipPath>
          {/* 선택한 장소 모양대로 자르기 위한 틀 (장소 안쪽의 자치구 경계선만 남길 때 씀) */}
          <clipPath id="selected-place-clip">
            {selectedPlace && <path d={selectedPlace.d} />}
          </clipPath>
          {/* 경기 선을 서울에서 멀어질수록 흐리게 하는 마스크
              - 마스크는 흰색인 곳만 보이고 검은색인 곳은 가려진다 (화면에 칠하는 색이 아니라 가림 정도)
              - 네모(OUTSIDE_BOX)에 꽉 차는 타원 그라데이션: 가운데~60%는 흰색, 끝(100%)으로 갈수록 검은색
              - 서울 가장자리가 타원의 약 63% 지점이라 서울 바로 옆 선은 진하게, 잘린 끝은 완전히 사라진다 */}
          <radialGradient id="outside-fade-gradient">
            <stop offset={0.6} stopColor="white" />
            <stop offset={1} stopColor="black" />
          </radialGradient>
          <mask id="outside-fade" maskUnits="userSpaceOnUse" {...OUTSIDE_BOX}>
            <rect {...OUTSIDE_BOX} fill="url(#outside-fade-gradient)" />
          </mask>
        </defs>

        {/* 서울 밖 경기·인천 시·군·구 경계 (배경). 맨 먼저 그려서 서울 자치구가 위를 덮게 한다
            면은 칠하지 않고 선만 그린다 (안쪽은 페이지 바탕색이 그대로 보임) */}
        <path
          d={background.outside}
          fill="none"
          mask="url(#outside-fade)"
          className="pointer-events-none stroke-map-outside-line"
        />

        {/* 서울 전체 그리기 + 선택하지 않은 지역 처리 로직 */}
        {districts.map((district, index) => {
          const isSelected = gu === district.name;
          if (isSelected) {
            return null;
          }
          const isFaded = Boolean(gu && !isSelected);
          const href = isFaded
            ? getMapHref({ gu: null, place: null }) // 서울 전체로
            : getMapHref({ gu: district.name, place: null }); // 선택한 자치구로
          const fillColor = isFaded
            ? 'fill-map-outside'
            : getFillColor(guLevels, district.name);
          const isClickable = Boolean(guLevels?.[district.name] || isFaded);
          const delay = getDelayTime(index);

          return (
            <path
              key={district.name}
              d={district.d}
              onClick={isClickable ? () => router.push(href) : undefined}
              style={{ transitionDelay: `${gu ? 0 : delay}ms` }}
              className={cn(
                fillColor,
                isClickable && 'cursor-pointer',
                isFaded ? 'stroke-map-outside-line' : 'stroke-map-line',
                'transition-colors',
                'duration-600',
                'motion-reduce:transition-none',
              )}
            />
          );
        })}

        {/* 선택한 자치구 그리기 */}
        {selectedGu && (
          <path d={selectedGu.d} className={'fill-map-zoom-wall'} />
        )}

        {/* 선택한 자치구 안의 행정동 경계선 (빈 땅을 나눠 보여 주는 옅은 점선)
            장소보다 먼저 그려서 장소 영역 아래에 깔리게 한다 */}
        {selectedGuDongLines && (
          <path
            d={selectedGuDongLines.d}
            fill="none"
            strokeWidth={0.4}
            strokeDasharray="1.5 1"
            className="pointer-events-none stroke-map-line"
          />
        )}

        {/* 선택한 자치구 내의 장소 그리기 (자치구를 넘어가는 부분은 자름) */}
        <g clipPath="url(#selected-gu-clip)">
          {selectedGuPlaces.map((p) => {
            const targetPlace = data?.find((d) => d.code === p.code);
            const href = getMapHref({ gu, place: p.code });

            return (
              <path
                key={p.code}
                d={p.d}
                onClick={() => router.push(href)}
                className={cn(
                  targetPlace
                    ? LEVEL_COLOR[targetPlace.level]
                    : 'fill-congestion-none',
                  targetPlace && LEVEL_HOVER_COLOR[targetPlace.level],
                  'stroke-map-line',
                  'cursor-pointer',
                )}
              />
            );
          })}
        </g>
        {/* 장소에 덮여 얇아진 자치구 경계선을 맨 위에 다시 그리기 */}
        {selectedGu && (
          <path d={selectedGu.d} fill="none" className="stroke-map-line" />
        )}

        {/* 선택한 자치구 안의 행정동 이름 (장소에 덮이는 것·서로 겹치는 것은 빌드 때 이미 뺐다)
            글자 크기는 자치구마다 화면에서 비슷하게 보이도록 빌드 때 계산한 값을 쓴다 */}
        {selectedGuDongLabels && (
          <g
            aria-hidden
            fontSize={selectedGuDongLabels.fontSize}
            textAnchor="middle"
            dominantBaseline="central"
            strokeWidth={selectedGuDongLabels.fontSize * 0.2}
            paintOrder="stroke"
            className="pointer-events-none fill-text-faint stroke-surface-white/60"
          >
            {selectedGuDongLabels.labels.map((label) => (
              <text key={label.name} x={label.x} y={label.y}>
                {label.name}
              </text>
            ))}
          </g>
        )}

        {/* 선택한 장소 테두리 (옆 장소·경계선에 가리지 않게 맨 위에)
            보이는 모양은 "장소 ∩ 자치구"라서 테두리도 두 조각을 합쳐 그림 */}
        {selectedPlace && selectedGu && (
          <>
            {/* ① 장소 경계 중 자치구 안에 있는 부분 */}
            <g clipPath="url(#selected-gu-clip)">
              <path
                d={selectedPlace.d}
                className="stroke-selected"
                fill="none"
                strokeWidth={2}
              />
            </g>
            {/* ② 자치구 경계 중 장소 안에 있는 부분 (장소가 자치구 밖으로 나간 쪽) */}
            <g clipPath="url(#selected-place-clip)">
              <path
                d={selectedGu.d}
                className="stroke-selected"
                fill="none"
                strokeWidth={2}
              />
            </g>
          </>
        )}

        {/* 서울대공원 그리기 */}
        {seoulGrandPark && (
          <path
            d={seoulGrandPark.d}
            style={{ transitionDelay: `${gu ? 0 : MAX_FILL_DELAY_MS}ms` }}
            onClick={() =>
              router.push(
                getMapHref({ gu: null, place: SEOUL_GRAND_PARK_CODE }),
              )
            }
            className={cn(
              getFillColor(guLevels, seoulGrandPark.guName),
              'stroke-map-line',
              place === SEOUL_GRAND_PARK_CODE && 'stroke-selected',
              'transition-[fill]',
              'duration-600',
              'motion-reduce:transition-none',
              'cursor-pointer',
            )}
            strokeWidth={place === SEOUL_GRAND_PARK_CODE ? 2 : undefined}
          />
        )}

        {/* TODO: 한강 색을 토큰(map-river)으로 */}
        <path
          d={background.river}
          fill="none"
          className="stroke-blue-400"
          strokeWidth={6}
        />

        {/* 자치구 이름 (서울 전체 화면에서만). 한강보다 뒤에 써서 맨 위에 그린다
            - 흰 테두리(stroke)를 글자 뒤에 깔아(paintOrder) 경계선·한강 위에서도 읽히게 한다
            - 글자가 클릭을 가로채지 않게 pointer-events-none (아래 자치구가 눌림) */}
        {!gu && (
          <g
            aria-hidden
            fontSize={13}
            textAnchor="middle"
            dominantBaseline="central"
            strokeWidth={2.5}
            paintOrder="stroke"
            className="pointer-events-none fill-text-faint stroke-surface-white/60"
          >
            {districts.map((district) => (
              <text
                key={district.name}
                x={district.label[0]}
                y={district.label[1]}
              >
                {district.name}
              </text>
            ))}
          </g>
        )}
      </svg>
      <MapLegend />
    </div>
  );
}
