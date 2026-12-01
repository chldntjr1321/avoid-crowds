import { useId } from 'react';
import { Sun } from 'lucide-react';
import useNow from '@/hooks/use-now';
import {
  getSkyState,
  getArcPoint,
  getMoonBrightPath,
} from '@/lib/sun-moon-calc';

// 해·달이 차지하는 한 변. CrowdPreview가 반원 꼭대기의 해·달이 잘리지 않게 하늘 높이를 잡을 때도 쓴다
export const SKY_BODY_SIZE = 28;
const SUN_SIZE = SKY_BODY_SIZE; // 해 아이콘 한 변 (lucide 아이콘은 24 격자라 이 크기로 늘려 그린다)
const MOON_RADIUS = SKY_BODY_SIZE / 2 - 3; // 해 아이콘의 햇살 끝보다 조금 안쪽 = 11
// 반원 선을 해·달 둘레에서 지울 때 모양 바깥으로 더 지우는 여백
const LINE_MASK_MARGIN = 3;

const SKY_CORNER_RADIUS = 8; // 하늘 사각형 위쪽 모서리 둥글기 (아래쪽은 투명해져서 안 보임)

interface SkyProps {
  width: number; // 하늘 사각형 폭 = 그림 전체 폭
  center: { x: number; y: number }; // 반원의 중심 = 지평선 가운데
  radius: number;
}

// 하늘(배경 + 반원 경로 선)과 그 위의 해 또는 달
// 자기 <svg>는 없고 CrowdPreview의 <svg> 안에 <g>로 들어간다
export default function Sky({ width, center, radius }: SkyProps) {
  const now = useNow();
  // 그라데이션·마스크 id. 이 컴포넌트가 화면에 둘 이상 있어도 id가 겹치지 않게 React가 만들어 준다
  // (훅이라 아래 return null보다 먼저 불러야 한다)
  const gradientId = useId();
  const lineMaskId = useId();
  const sky = getSkyState(now);
  if (!sky) {
    return null;
  }

  const isDay = sky.body === 'sun';
  const point = getArcPoint(sky.progress, center, radius);
  // stop-color는 Tailwind 클래스가 없어서 CSS 변수를 직접 쓴다
  const skyColor = isDay ? 'var(--sky-day)' : 'var(--sky-night)';

  const moonPath =
    sky.body === 'moon'
      ? getMoonBrightPath(sky.fraction, sky.waxing, MOON_RADIUS)
      : '';
  // 경로 선: 왼쪽 끝 → 꼭대기 → 오른쪽 끝을 끊김 없이 한 번에 (시계 방향이라 sweep = 1)
  // 해·달 자리는 아래 마스크가 지운다
  const linePath = `M ${center.x - radius} ${center.y} A ${radius} ${radius} 0 0 1 ${center.x + radius} ${center.y}`;

  return (
    <g>
      {/* 배경: 그림 맨 위부터 지평선까지 사각형. 위쪽 절반은 하늘색 그대로,
          그 아래는 점점 투명해져서 지평선(땅)에 닿기 전에 사라진다 */}
      <defs>
        <linearGradient id={gradientId} x1={0} y1={0} x2={0} y2={1}>
          <stop offset={0} style={{ stopColor: skyColor, stopOpacity: 1 }} />
          <stop offset={0.5} style={{ stopColor: skyColor, stopOpacity: 1 }} />
          <stop offset={1} style={{ stopColor: skyColor, stopOpacity: 0 }} />
        </linearGradient>
        {/* 마스크: 흰색 = 보임, 검정 = 안 보임. 기본은 다 보이고 해·달 모양(+여백)만 검정으로 */}
        <mask id={lineMaskId}>
          <rect x={0} y={0} width={width} height={center.y + 2} fill="white" />
          {sky.body === 'sun' ? (
            // 해 아이콘은 가운데가 비어 있어서, 선이 비쳐 보이지 않게 아이콘 크기의 동그라미를 지운다
            <circle cx={point.x} cy={point.y} r={SUN_SIZE / 2} fill="black" />
          ) : (
            // 달은 밝은 부분 모양 그대로 + 둘레 여백(선 두께의 절반이 바깥으로 나간다)
            <path
              transform={`translate(${point.x} ${point.y})`}
              d={moonPath}
              fill="black"
              stroke="black"
              strokeWidth={LINE_MASK_MARGIN * 2}
              strokeLinejoin="round"
            />
          )}
        </mask>
      </defs>
      <rect
        x={0}
        y={0}
        width={width}
        height={center.y}
        rx={SKY_CORNER_RADIUS}
        fill={`url(#${gradientId})`}
      />
      <path
        d={linePath}
        fill="none"
        mask={`url(#${lineMaskId})`}
        className="stroke-sky-line"
      />

      {sky.body === 'sun' ? (
        // lucide 아이콘도 <svg>라서 x, y, width, height로 그림판 안 위치와 크기를 정한다
        <Sun
          x={point.x - SUN_SIZE / 2}
          y={point.y - SUN_SIZE / 2}
          width={SUN_SIZE}
          height={SUN_SIZE}
          className="text-sky-sun"
        />
      ) : (
        // 달은 밝은 부분만 그린다 (실제 밤하늘에서도 어두운 부분은 거의 안 보인다)
        <path
          transform={`translate(${point.x} ${point.y})`}
          d={moonPath}
          className="fill-sky-moon-bright"
        />
      )}
    </g>
  );
}
