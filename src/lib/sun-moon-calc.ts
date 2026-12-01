import { getTimes, getMoonIllumination } from 'suncalc';

// 서울시청 좌표. 해 뜨고 지는 시각은 서울 안에서는 1분 안쪽으로만 달라서 한 점이면 충분하다
const SEOUL_LAT = 37.5665;
const SEOUL_LNG = 126.978;
// 한국 시간(UTC+9)을 분으로. getTimes에 넘기면 "한국 날짜의 0시~24시" 기준으로 계산한다
// (안 넘기면 하루를 해가 가장 낮은 시각, 서울은 약 00:20부터 센다)
const KST_OFFSET_MINUTES = 9 * 60;
const DAY_MS = 24 * 60 * 60 * 1000;

// - body: 지금 그릴 것 (낮 = 해, 밤 = 달)
// - progress: 낮(일출~일몰)이나 밤(일몰~다음 일출)이 얼마나 지났는지. 0 = 막 시작, 1 = 끝
// - fraction: 달 표면 중 밝게 보이는 부분의 비율. 0 = 안 보임(삭), 0.5 = 반달, 1 = 보름
// - waxing: 달이 차오르는 중인지. true면 오른쪽이 밝고, false(보름 이후 기우는 중)면 왼쪽이 밝다
export type SkyState =
  | { body: 'sun'; progress: number }
  | { body: 'moon'; progress: number; fraction: number; waxing: boolean };

// 그 날짜(한국 날짜 기준)의 일출·일몰 시각
function getSunTimes(date: Date) {
  const times = getTimes(date, SEOUL_LAT, SEOUL_LNG, 0, KST_OFFSET_MINUTES);
  return { sunrise: times.sunrise, sunset: times.sunset };
}

// 범위 안에서 지금이 얼마나 지났는지 0~1로 (0 = 시작, 1 = 끝)
function getProgress(now: Date, start: Date, end: Date): number {
  return (now.getTime() - start.getTime()) / (end.getTime() - start.getTime());
}

// 지금 하늘에 해와 달 중 무엇을 그릴지, 반원의 어디쯤인지
// - 일출 ~ 일몰: 해. 일몰 ~ 다음 일출: 달 (둘은 동시에 그리지 않는다)
// - 달은 실제 위치가 아니라 밤이 얼마나 지났는지를 나타낸다. 모양(밝은 비율)만 실제 값
// - 일출·일몰이 없는 날(극지방)은 서울에선 없지만 타입상 null이라 그때는 null을 돌려준다
export function getSkyState(now: Date): SkyState | null {
  const today = getSunTimes(now);
  if (!today.sunrise || !today.sunset) {
    return null;
  }

  if (now >= today.sunrise && now < today.sunset) {
    return {
      body: 'sun',
      progress: getProgress(now, today.sunrise, today.sunset),
    };
  }

  // 밤은 날짜를 넘어가서 두 경우로 나뉜다
  // - 자정 ~ 오늘 일출: 어제 일몰부터 오늘 일출까지의 밤
  // - 오늘 일몰 ~ 자정: 오늘 일몰부터 내일 일출까지의 밤
  const isBeforeSunrise = now < today.sunrise;
  const nightStart = isBeforeSunrise
    ? getSunTimes(new Date(now.getTime() - DAY_MS)).sunset
    : today.sunset;
  const nightEnd = isBeforeSunrise
    ? today.sunrise
    : getSunTimes(new Date(now.getTime() + DAY_MS)).sunrise;
  if (!nightStart || !nightEnd) {
    return null;
  }

  const moon = getMoonIllumination(now);
  return {
    body: 'moon',
    progress: getProgress(now, nightStart, nightEnd),
    fraction: moon.fraction,
    waxing: moon.waxing,
  };
}

// 달의 밝은 부분 모양 (달 중심이 (0, 0), 반지름 radius인 path)
// 밝은 부분은 두 선으로 둘러싸인다
// 1. 바깥 테두리: 달 동그라미의 밝은 쪽 반원 (위 꼭짓점 → 아래 꼭짓점)
// 2. 명암 경계선: 위아래 길이는 지름 그대로, 가로 반지름만 radius × |1 - 2 × fraction|인 반쪽 타원
//    (아래 꼭짓점 → 위 꼭짓점). fraction 0.5면 가로 반지름 0 = 직선이라 정확히 반달
//    - fraction < 0.5: 경계선이 밝은 쪽으로 볼록 → 밝은 부분이 반달보다 얇은 초승달
//    - fraction > 0.5: 경계선이 어두운 쪽으로 볼록 → 밝은 부분이 반달보다 큰 볼록한 달
// SVG 호 명령 "A rx ry 0 0 sweep x y"의 sweep: 1 = 화면에서 시계 방향, 0 = 반시계 방향
// 위 → 오른쪽 → 아래는 시계 방향, 아래 → 오른쪽 → 위는 반시계 방향이다
export function getMoonBrightPath(
  fraction: number,
  waxing: boolean,
  radius: number,
): string {
  const outerSweep = waxing ? 1 : 0; // 차오름 = 오른쪽 반원, 기욺 = 왼쪽 반원
  const isCrescent = fraction < 0.5;
  // 초승달은 경계선이 바깥 테두리와 같은 쪽으로 볼록해서 도는 방향이 반대가 된다
  const edgeSweep = isCrescent ? 1 - outerSweep : outerSweep;
  const edgeRadiusX = radius * Math.abs(1 - 2 * fraction);

  return [
    `M 0 ${-radius}`,
    `A ${radius} ${radius} 0 0 ${outerSweep} 0 ${radius}`,
    `A ${edgeRadiusX} ${radius} 0 0 ${edgeSweep} 0 ${-radius}`,
    'Z',
  ].join(' ');
}

// 진행률(0~1)을 반원 위의 좌표로. 0 = 왼쪽 끝(동쪽), 0.5 = 꼭대기, 1 = 오른쪽 끝(서쪽)
// 각도는 왼쪽 끝이 180°(π), 꼭대기가 90°, 오른쪽 끝이 0°.
// SVG는 y가 아래로 커져서, 위로 올라가려면 sin 값을 빼야 한다
export function getArcPoint(
  progress: number,
  center: { x: number; y: number },
  radius: number,
): { x: number; y: number } {
  const angle = Math.PI * (1 - progress);
  return {
    x: center.x + radius * Math.cos(angle),
    y: center.y - radius * Math.sin(angle),
  };
}
