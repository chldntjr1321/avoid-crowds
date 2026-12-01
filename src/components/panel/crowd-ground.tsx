import type { Place } from '@/lib/place';

const MAX_PEOPLE = 60;

// 그 장소의 사람 수 = 인구에 비례하되 로그 눈금 (인구가 10배 늘 때마다 같은 수만큼 늘어남)
// - 지금 서울에서 인구가 가장 적은 곳 = 1명, 가장 많은 곳 = MAX_PEOPLE명
// - 그냥 비례하면 1등(약 9만 명) 대비 수백~수천 명인 곳이 대부분 1~2명으로 뭉친다
// - 혼잡도 단계는 보지 않는다. 사람은 많아도 넓어서 "여유"인 곳은 바글바글하게 보이는 게 맞다
export function getCrowdCount(place: Place, places: Place[]): number {
  const populations = places
    .map((p) => p.population.max)
    .filter((population) => population > 0); // log(0)은 계산할 수 없어서 뺀다
  const minLog = Math.log10(Math.min(...populations));
  const maxLog = Math.log10(Math.max(...populations));
  if (place.population.max <= 0 || maxLog === minLog) {
    return 1;
  }
  const ratio = (Math.log10(place.population.max) - minLog) / (maxLog - minLog);

  return 1 + Math.round(ratio * (MAX_PEOPLE - 1));
}

// 땅 그림 크기 (viewBox 단위 = 패널 안 px과 거의 같음). CrowdPreview가 그림판 크기를 정할 때도 쓴다
export const GROUND_WIDTH = 300;
export const GROUND_HEIGHT = 114;
const GROUND_Y = 106; // 땅 앞쪽 끝 선
const GROUND_SIDE_HEIGHT = GROUND_HEIGHT - GROUND_Y; // 땅 옆면(앞쪽 끝 선 아래 색칠한 띠)의 두께 = 8
// 발 위치를 앞뒤로 넓게 나눠 위아래로도 사람이 선다.
// 대신 그 범위만큼 땅 면(아래 사다리꼴)을 깔아서, 뒤쪽 사람도 땅을 밟고 있게 보이게 한다
const BACK_Y = 80; // 가장 뒤 사람의 발 위치
const FRONT_Y = 105; // 가장 앞 사람의 발 위치
// 땅 면의 뒤쪽 끝. CrowdPreview가 하늘 반원의 양 끝(지평선)을 여기에 맞춘다
export const GROUND_BACK_Y = BACK_Y - 4;
// 땅 면 뒤쪽 끝이 그림 양옆에서 들어온 거리 (뒤쪽 끝은 x = 28 ~ 272). 하늘 반원의 양 끝도 여기
export const GROUND_BACK_INSET = 28;

// 사람이 설 자리 MAX_PEOPLE곳을 미리 정해 둔다 (자리는 고정, 어느 자리에 사람이 나올지는 매번 섞음)
// x(가로)와 depth(0 = 가장 뒤, 1 = 가장 앞)를 서로 다른 비율로 0~1 사이에 고르게 흩뿌린다.
// id 0은 둘 다 0.5라서 가운데에 서고, 아무것도 안 가리켰을 때 혼자 서서 말하는 사람이 된다
const SPEAKER_ID = 0;
const SPOTS = Array.from({ length: MAX_PEOPLE }, (_, i) => {
  const x = (0.5 + i * 0.7548776662) % 1;
  const depth = (0.5 + i * 0.5698402911) % 1;
  return {
    id: i,
    x: 16 + x * (GROUND_WIDTH - 32),
    y: BACK_Y + depth * (FRONT_Y - BACK_Y),
    scale: 0.8 + depth * 0.4, // 뒤는 작게 (키 약 19~29)
    // 뒤쪽 절반은 옅은 색. 투명도로 옅게 하면 겹친 곳이 비쳐 보여서 색을 따로 쓴다
    colorClass: depth < 0.5 ? 'fill-text-faint' : 'fill-text-subtle',
  };
}).sort((a, b) => a.y - b.y); // 뒤 사람부터 그려야 앞 사람이 위를 덮는다

// 0 이상 1 미만의 "무작위처럼 보이는" 값. 같은 (id, seed)면 늘 같은 값이 나온다
// (sin 값을 크게 키운 뒤 소수 부분만 쓰면 id가 1만 달라도 결과가 크게 달라진다)
function pseudoRandom(id: number, seed: number): number {
  const value = Math.sin(id * 12.9898 + seed * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

// 자리마다 "몇 번째로 나타날지" (ranks[id] = 0이면 맨 처음)
// seed가 바뀌면 순서가 새로 섞인다
function getRanks(seed: number): number[] {
  const ids = SPOTS.map((spot) => spot.id);
  ids.sort((a, b) => pseudoRandom(a, seed) - pseudoRandom(b, seed));
  const ranks: number[] = [];
  ids.forEach((id, rank) => {
    ranks[id] = rank;
  });
  return ranks;
}

interface CrowdGroundProps {
  count: number | null; // null = 아무것도 안 가리킴 → 한 사람이 안내 말풍선
  seed: number; // 가리킬 때마다 바뀌는 값. 사람이 나오는 자리를 섞는다
}

// 땅, 사람들, 말풍선. 자기 <svg>는 없고 CrowdPreview의 <svg> 안에 <g>로 들어간다
// (좌표는 땅 그림 기준 0 ~ GROUND_WIDTH, 0 ~ GROUND_HEIGHT)
export default function CrowdGround({ count, seed }: CrowdGroundProps) {
  const isIdle = count === null;
  const ranks = getRanks(seed);
  const speaker = SPOTS.find((spot) => spot.id === SPEAKER_ID);

  return (
    <g>
      <defs>
        {/* 사람 한 명 (발끝이 0, 키 약 24). 아래 <use>로 여러 번 찍는다 */}
        <symbol id="crowd-person" overflow="visible">
          <circle cx={0} cy={-21} r={3.2} />
          <rect x={-3.6} y={-17} width={7.2} height={9.5} rx={3} />
          <rect x={-5.6} y={-16} width={2} height={8} rx={1} />
          <rect x={3.6} y={-16} width={2} height={8} rx={1} />
          <rect x={-3.2} y={-9} width={2.8} height={9} rx={1.4} />
          <rect x={0.4} y={-9} width={2.8} height={9} rx={1.4} />
        </symbol>
      </defs>

      {/* 땅 면: 뒤가 좁은 사다리꼴이라 멀리 있는 바닥처럼 보인다 */}
      <polygon
        points={`${GROUND_BACK_INSET},${GROUND_BACK_Y} ${GROUND_WIDTH - GROUND_BACK_INSET},${GROUND_BACK_Y} ${GROUND_WIDTH - 8},${GROUND_Y} 8,${GROUND_Y}`}
        className="fill-muted"
      />

      {/* 땅 옆면: 윗면보다 한 단계 진한 색 띠라서 땅에 두께가 있어 보인다 (지도 벽면과 같은 색) */}
      <rect
        x={8}
        y={GROUND_Y}
        width={GROUND_WIDTH - 16}
        height={GROUND_SIDE_HEIGHT}
        className="fill-map-wall"
      />

      {/* 땅 앞쪽 끝 선 (윗면과 옆면의 경계) */}
      <line
        x1={8}
        y1={GROUND_Y}
        x2={GROUND_WIDTH - 8}
        y2={GROUND_Y}
        strokeLinecap="round"
        className="stroke-map-line"
      />

      {/* 사람들 */}
      <g>
        {SPOTS.map((spot) => {
          // 기본 상태는 가운데 한 사람만, 가리킨 상태는 섞인 순서로 앞에서 count명
          const rank = ranks[spot.id];
          const isVisible = isIdle ? spot.id === SPEAKER_ID : rank < count;
          return (
            <g
              key={spot.id}
              transform={`translate(${spot.x} ${spot.y}) scale(${spot.scale})`}
              className={spot.colorClass}
            >
              {/* 나타날 때는 섞인 순서대로 조금씩 늦게(여기저기서 톡톡), 사라질 때는 한꺼번에 */}
              <use
                href="#crowd-person"
                style={{
                  transitionDelay: isVisible ? `${rank * 12}ms` : '0ms',
                }}
                className={`transition-[opacity,translate] duration-300 ease-out motion-reduce:transition-none ${
                  isVisible ? 'opacity-100' : 'translate-y-1.5 opacity-0'
                }`}
              />
            </g>
          );
        })}
      </g>

      {/* 아무것도 안 가리켰을 때: 가운데 사람 위 말풍선 */}
      {speaker && (
        <g
          className={`transition-opacity duration-200 motion-reduce:transition-none ${
            isIdle ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <rect
            x={speaker.x - 78}
            y={speaker.y - 56}
            width={156}
            height={22}
            rx={11}
            className="fill-surface-white stroke-border"
          />
          {/* 말풍선 꼬리 */}
          <path
            d={`M${speaker.x - 4} ${speaker.y - 34} L${speaker.x} ${speaker.y - 29.5} L${speaker.x + 4} ${speaker.y - 34}`}
            className="fill-surface-white stroke-border"
          />
          <text
            x={speaker.x}
            y={speaker.y - 45}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={11}
            className="fill-text-secondary"
          >
            목록에 마우스를 올려 보세요
          </text>
        </g>
      )}
    </g>
  );
}
