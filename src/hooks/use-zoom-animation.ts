import districts from '@/data/generated/districts.json';
import { useLayoutEffect, useRef, useState } from 'react';
import { select } from 'd3-selection';
import {
  zoom,
  zoomIdentity,
  type D3ZoomEvent,
  type ZoomTransform,
} from 'd3-zoom';

type ViewBox = { x: number; y: number; width: number; height: number };
type Point = { x: number; y: number };
type BoxSize = { width: number; height: number; isMobile: boolean };
// 손가락으로 옮긴 시점. 어느 자치구·상자 크기에서 옮긴 것인지 같이 적어 둔다
type Gesture = { gu: string | null; box: BoxSize; viewBox: ViewBox };

const SEOUL_VIEW_BOX: ViewBox = { x: 0, y: 0, width: 1000, height: 1000 };

// 화면의 크기가 모바일인지 아닌지를 판별하기 위한 미디어 쿼리 값.
// Tailwind의 lg(--breakpoint-lg: 64rem)와 같은 단위로 써야 브라우저 글자 크기를 바꿔도 CSS와 어긋나지 않는다
const DESKTOP_QUERY = '(min-width: 64rem)';

// 모바일에서 보이는 처음 화면: 중구 기준 1.5배
const MOBILE_INITIAL_GU = '중구';
const MOBILE_INITIAL_ZOOM = 1.5;
// 모바일 패널(MobilePanel)의 반 높이 h-[45%]와 같은 값. 지도는 패널 위 55%에 맞춘다
const MOBILE_PANEL_RATIO = 0.45;
// 손가락으로 바꿀 수 있는 배율 범위: 1배(서울 전체) ~ 8배
// 자치구를 누르면 최대 4.8배쯤(중랑구, 세로로 긴 폰)까지 확대되므로 그보다 넉넉하게 잡는다
// (범위 밖 배율에서 손을 대면 d3가 범위 안으로 당겨서 지도가 튄다)
const MOBILE_SCALE_EXTENT: [number, number] = [1, 8];

function getGuBbox(gu: string) {
  return districts.find((district) => district.name === gu)?.bbox;
}

function getCenter(viewBox: ViewBox): Point {
  return {
    x: viewBox.x + viewBox.width / 2,
    y: viewBox.y + viewBox.height / 2,
  };
}

// 25개 자치구 가운데 점을 모두 감싸는 네모 [[왼쪽, 위], [오른쪽, 아래]]
// 끝 값은 강서구(왼쪽)·강동구(오른쪽)·도봉구(위)·금천구(아래)의 가운데
const GU_CENTER_BOUNDS = districts.reduce(
  ([[left, top], [right, bottom]], { bbox }) => {
    const x = (bbox[0][0] + bbox[1][0]) / 2;
    const y = (bbox[0][1] + bbox[1][1]) / 2;
    return [
      [Math.min(left, x), Math.min(top, y)],
      [Math.max(right, x), Math.max(bottom, y)],
    ];
  },
  [
    [Infinity, Infinity],
    [-Infinity, -Infinity],
  ],
);

// 처음 화면 자치구(MOBILE_INITIAL_GU) bbox의 가운데. 데이터에 없으면 서울 가운데
const initialBbox = getGuBbox(MOBILE_INITIAL_GU);
const MOBILE_INITIAL_CENTER: Point = initialBbox
  ? {
      x: (initialBbox[0][0] + initialBbox[1][0]) / 2,
      y: (initialBbox[0][1] + initialBbox[1][1]) / 2,
    }
  : getCenter(SEOUL_VIEW_BOX);

// 자치구 네모(bbox)에 여백을 더한 범위. 자치구가 없거나 못 찾으면 null
function getPaddedGuBox(gu: string | null): ViewBox | null {
  if (!gu) {
    return null;
  }
  const bbox = getGuBbox(gu);
  if (!bbox) {
    return null;
  }
  const [[left, top], [right, bottom]] = bbox;
  const width = right - left;
  const height = bottom - top;
  const pad = Math.max(width, height) * 0.3; // 자치구 및 장소 선택 시 여백 크기

  return {
    x: left - pad,
    y: top - pad,
    width: width + pad * 2,
    height: height + pad * 2,
  };
}

// 웹: 자치구 범위(없으면 서울 전체)를 상자에 통째로 넣는다
function getFitViewBox(gu: string | null): ViewBox {
  return getPaddedGuBox(gu) ?? SEOUL_VIEW_BOX;
}

// 보여 주고 싶은 범위(viewBox)를 그릴 수 있는 영역(박스)에 잘림 없이 넣으려면 몇 배로 그려야 하는지를 리턴
function getScale(viewBox: ViewBox, boxWidth: number, boxHeight: number) {
  const scale = Math.min(boxWidth / viewBox.width, boxHeight / viewBox.height);

  return scale;
}

// 모바일: center가 패널 위 공간의 가운데에, zoom배로 보이는 viewBox
// - zoom: 1배(서울 전체가 상자에 딱 들어가는 크기)의 몇 배로 볼지
// - viewBox를 상자와 같은 비율로 만들어서 상자를 꽉 채운다 (빈 띠 없이)
// - 보통은 viewBox 가운데가 상자 가운데에 오지만, 아래 45%를 패널이 가리므로
//   center를 상자 위에서 27.5%(= 55% ÷ 2) 지점에 오게 viewBox를 내려 잡는다
function getMobileViewBox(center: Point, zoom: number, box: BoxSize): ViewBox {
  // 지도 1칸을 화면에서 몇 px로 그릴지
  // 예) 폭 375px 폰: 서울 전체가 딱 들어가는 크기 0.375px × zoom 1.5 = 0.5625px
  const pxPerUnit = getScale(SEOUL_VIEW_BOX, box.width, box.height) * zoom;
  const width = box.width / pxPerUnit;
  const height = box.height / pxPerUnit;
  const focusY = (box.height * (1 - MOBILE_PANEL_RATIO)) / 2; // px

  return {
    x: center.x - width / 2,
    y: center.y - focusY / pxPerUnit,
    width,
    height,
  };
}

function getViewBox(gu: string | null, box: BoxSize | null): ViewBox {
  if (!box?.isMobile) {
    return getFitViewBox(gu);
  }
  const guBox = getPaddedGuBox(gu);
  if (!guBox) {
    return getMobileViewBox(MOBILE_INITIAL_CENTER, MOBILE_INITIAL_ZOOM, box);
  }
  // 모바일 자치구: 자치구 범위가 패널 위 공간(가로 전체 × 세로 55%)에 통째로 들어가는 배율
  const visibleHeight = box.height * (1 - MOBILE_PANEL_RATIO);
  const zoom =
    getScale(guBox, box.width, visibleHeight) /
    getScale(SEOUL_VIEW_BOX, box.width, box.height);
  return getMobileViewBox(getCenter(guBox), zoom, box);
}

// d3-zoom 위치(k, x, y) → viewBox
// d3의 뜻: 지도의 점 u가 화면에서 u × (1배일 때 1칸의 px) × k + (x, y) px 위치에 보인다
function transformToViewBox(t: ZoomTransform, box: BoxSize): ViewBox {
  const pxPerUnit = getScale(SEOUL_VIEW_BOX, box.width, box.height) * t.k;

  return {
    x: -t.x / pxPerUnit,
    y: -t.y / pxPerUnit,
    width: box.width / pxPerUnit,
    height: box.height / pxPerUnit,
  };
}

// viewBox → d3-zoom 위치 (위 식을 거꾸로). 모바일 viewBox는 상자와 비율이 같아서 폭만 보면 된다
function viewBoxToTransform(viewBox: ViewBox, box: BoxSize) {
  const pxPerUnit = box.width / viewBox.width;
  const k = pxPerUnit / getScale(SEOUL_VIEW_BOX, box.width, box.height);

  return zoomIdentity
    .translate(-viewBox.x * pxPerUnit, -viewBox.y * pxPerUnit)
    .scale(k);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

// d3가 손가락으로 계산한 위치를 고쳐 주는 함수 (d3-zoom의 constrain)
// 패널 위 공간의 가운데 지점이 자치구 가운데 네모(GU_CENTER_BOUNDS) 밖으로 나가면, 네모 끝까지만 가도록 되돌린다
// 처음 화면(중구)·자치구 시점은 가운데가 자치구 가운데라 항상 네모 안 → 손을 대는 순간 튀지 않는다
function constrainToGuCenters(t: ZoomTransform, box: BoxSize): ZoomTransform {
  const viewBox = transformToViewBox(t, box);
  const pxPerUnit = box.width / viewBox.width;
  const focusY = (box.height * (1 - MOBILE_PANEL_RATIO)) / 2; // px (getMobileViewBox와 같은 지점)
  const center = {
    x: viewBox.x + viewBox.width / 2,
    y: viewBox.y + focusY / pxPerUnit,
  };
  const [[left, top], [right, bottom]] = GU_CENTER_BOUNDS;
  const dx = clamp(center.x, left, right) - center.x;
  const dy = clamp(center.y, top, bottom) - center.y;
  if (dx === 0 && dy === 0) {
    return t;
  }
  return viewBoxToTransform(
    { ...viewBox, x: viewBox.x + dx, y: viewBox.y + dy },
    box,
  );
}

// 새 viewBox(to)가 적용된 svg를 이전 viewBox(from)처럼 보이게 되돌리는 값
function getFlipTransform(
  from: ViewBox,
  to: ViewBox,
  boxWidth: number,
  boxHeight: number,
) {
  const s0 = getScale(from, boxWidth, boxHeight);
  const s1 = getScale(to, boxWidth, boxHeight);
  const c0 = getCenter(from);
  const c1 = getCenter(to);

  const k = s0 / s1;
  const dx = s0 * (c1.x - c0.x);
  const dy = s0 * (c1.y - c0.y);

  return { k, dx, dy };
}

export default function useZoomAnimation(gu: string | null) {
  // 서버와 첫 렌더에서는 크기를 모르니 null → 웹 방식(서울 전체, ?gu=가 있으면 그 자치구)으로 계산한다
  // (모바일이면 화면에 보이기 전에 아래 크기 재기가 바로 바꾼다)
  const [boxSize, setBoxSize] = useState<BoxSize | null>(null);
  const [gesture, setGesture] = useState<Gesture | null>(null);
  // 손으로 옮긴 시점은 같은 자치구·같은 상자 크기일 때만 쓴다
  // (자치구를 누르거나 폰을 돌리면 버리고, 주소로 정한 시점으로 돌아간다)
  const viewBox =
    gesture && gesture.gu === gu && gesture.box === boxSize
      ? gesture.viewBox
      : getViewBox(gu, boxSize);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const prevViewBoxRef = useRef(viewBox); // 바뀌기 전 viewBox
  const prevGuRef = useRef(gu); // 바뀌기 전 gu (크기만 바뀐 건지 구분)

  // 상자 크기 재기: 화면에 그리기 전에 한 번, 그 뒤 크기가 바뀔 때마다(폰 회전, 창 크기 조절)
  // useLayoutEffect 안에서 setBoxSize를 부르면 React가 화면에 보여 주기 전에 다시 그린다
  // → 모바일에서 웹 방식(서울 전체)이 한 프레임도 보이지 않고 처음부터 중구 1.5배로 보인다
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const measure = () => {
      // 폭이나 높이가 0이면(아직 배치 전, 숨겨진 상태) 0으로 나누게 되니 건너뛴다
      if (!container.clientWidth || !container.clientHeight) {
        return;
      }
      const next = {
        width: container.clientWidth,
        height: container.clientHeight,
        isMobile: !window.matchMedia(DESKTOP_QUERY).matches,
      };
      // 값이 같으면 이전 객체를 그대로 둔다
      // 새 객체로 바꾸면 크기가 그대로여도 손으로 옮긴 시점(gesture.box !== boxSize)이 버려진다
      setBoxSize((prev) =>
        prev &&
        prev.width === next.width &&
        prev.height === next.height &&
        prev.isMobile === next.isMobile
          ? prev
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  // 화면에 그리기 전에 실행 → 확대된 화면이 한 프레임도 보이지 않음
  useLayoutEffect(() => {
    const container = containerRef.current;
    const svg = svgRef.current;
    if (!container || !svg) {
      return;
    }

    const from = prevViewBoxRef.current;
    const to = getViewBox(gu, boxSize);

    // 크기만 바뀐 경우(처음 잰 순간, 폰 회전)는 움직이지 않고 바로 바꾼다
    // 움직이던 중이었다면 transition을 끈 채 transform을 지워 그 자리에서 멈추고,
    // 다음 프레임에 transition을 되살린다 (켠 채로 지우면 옛 출발점에서 다시 미끄러진다)
    if (prevGuRef.current === gu) {
      svg.style.transition = 'none';
      svg.style.transform = '';
      const frameId = requestAnimationFrame(() => {
        svg.style.transition = '';
      });
      return () => cancelAnimationFrame(frameId);
    }
    prevGuRef.current = gu;

    // Invert: 새 viewBox가 이미 적용된 svg를 이전 화면처럼 보이게 되돌림
    const { k, dx, dy } = getFlipTransform(
      from,
      to,
      container.clientWidth,
      container.clientHeight,
    );
    svg.style.transition = 'none';
    svg.style.transform = `translate(${dx}px, ${dy}px) scale(${k})`;

    // Play: 출발점이 한 번 그려진 다음 프레임에 transform을 풀어 transition으로 움직이기
    let secondFrameId = 0;
    const firstFrameId = requestAnimationFrame(() => {
      secondFrameId = requestAnimationFrame(() => {
        svg.style.transition = ''; // inline 값을 지워 className의 transition을 다시 살림
        svg.style.transform = ''; // 출발점을 지움 → 0.5초 동안 원래 크기로 돌아옴
      });
    });

    // 움직이기 전에 gu가 또 바뀌면 남은 예약을 취소
    return () => {
      cancelAnimationFrame(firstFrameId);
      cancelAnimationFrame(secondFrameId);
    };
  }, [gu, boxSize]);

  // 그릴 때마다 지금 viewBox를 적어 둔다 (위 애니메이션의 출발점)
  // 손으로 옮긴 뒤 자치구를 누르면, 옮긴 자리에서부터 확대가 시작된다
  useLayoutEffect(() => {
    prevViewBoxRef.current = viewBox;
  });

  // 모바일: 손가락 끌기·핀치를 d3-zoom으로 받아 viewBox를 옮긴다
  // 자치구나 상자 크기가 바뀔 때마다 다시 연결하면서, d3가 기억하는 위치를 새 시점으로 맞춘다
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || !boxSize?.isMobile) {
      return;
    }

    const zoomBehavior = zoom<HTMLDivElement, unknown>()
      .scaleExtent(MOBILE_SCALE_EXTENT)
      .constrain((t) => constrainToGuCenters(t, boxSize))
      .on('zoom', (event: D3ZoomEvent<HTMLDivElement, unknown>) => {
        // sourceEvent가 없으면 손가락이 아니라 아래 코드가 위치를 알려 준 것 → 무시
        if (!event.sourceEvent) {
          return;
        }
        setGesture({
          gu,
          box: boxSize,
          viewBox: transformToViewBox(event.transform, boxSize),
        });
      });

    const selection = select(container);
    // 연결: 휠·마우스·터치 리스너와 __zoom(k, x, y)이 상자에 붙는다. 더블탭 확대는 뗀다
    selection.call(zoomBehavior).on('dblclick.zoom', null);
    // d3가 기억하는 위치를 지금 시점(중구 1.5배, 또는 누른 자치구)으로 덮어쓴다
    selection.call(
      zoomBehavior.transform,
      viewBoxToTransform(getViewBox(gu, boxSize), boxSize),
    );

    // 다시 연결하기 전·웹으로 바뀔 때 d3 리스너를 모두 뗀다
    return () => {
      selection.on('.zoom', null);
    };
  }, [gu, boxSize]);

  return { viewBox, containerRef, svgRef };
}
