import CrowdGround, {
  GROUND_WIDTH,
  GROUND_HEIGHT,
  GROUND_BACK_Y,
  GROUND_BACK_INSET,
} from '@/components/panel/crowd-ground';
import Sky, { SKY_BODY_SIZE } from '@/components/panel/sky';

// 하늘 반원의 반지름. 양 끝이 땅 면 뒤쪽 모서리(x = 28, 272)에 닿는 크기 = (300 - 28 × 2) / 2 = 122
const ARC_RADIUS = GROUND_WIDTH / 2 - GROUND_BACK_INSET;
// 땅 그림 위에 더하는 하늘 높이
// 반원 꼭대기는 땅 그림 기준 GROUND_BACK_Y - ARC_RADIUS = 76 - 122 = -46이라 그림 위로 46만큼 나간다.
// 거기에 꼭대기의 해·달 반쪽(SKY_BODY_SIZE / 2)과 여백 2를 더해 잘리지 않게 한다
const SKY_HEIGHT = ARC_RADIUS - GROUND_BACK_Y + SKY_BODY_SIZE / 2 + 2;

interface CrowdPreviewProps {
  count: number | null; // null = 아무것도 안 가리킴 → 한 사람이 안내 말풍선
  seed: number; // 가리킬 때마다 바뀌는 값. 사람이 나오는 자리를 섞는다
}

// 목록의 장소를 가리키면 그곳의 붐빔을 미리 보여 주는 장면: 위는 하늘, 아래는 땅과 사람들
// 하늘과 땅이 같은 좌표계를 쓰도록 <svg> 하나에 둘 다 <g>로 넣는다
export default function CrowdPreview({ count, seed }: CrowdPreviewProps) {
  const height = SKY_HEIGHT + GROUND_HEIGHT;

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${GROUND_WIDTH} ${height}`}
      className="w-full overflow-visible"
    >
      {/* 하늘을 먼저 그려서, 지평선에 걸친 해·달의 아래쪽은 땅과 사람이 덮는다 */}
      <Sky
        width={GROUND_WIDTH}
        center={{ x: GROUND_WIDTH / 2, y: SKY_HEIGHT + GROUND_BACK_Y }}
        radius={ARC_RADIUS}
      />
      {/* 땅 그림은 자기 좌표(0부터)로 그려져 있어서 하늘 높이만큼 아래로 내린다 */}
      <g transform={`translate(0 ${SKY_HEIGHT})`}>
        <CrowdGround count={count} seed={seed} />
      </g>
    </svg>
  );
}
