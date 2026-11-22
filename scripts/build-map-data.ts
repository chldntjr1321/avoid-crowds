import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import mapshaper from 'mapshaper';
import { geoContains, geoMercator, geoPath } from 'd3-geo';
import type {
  ExtendedFeature,
  ExtendedFeatureCollection,
  ExtendedGeometryCollection,
  GeoGeometryObjects,
} from 'd3-geo';

interface DongFeature {
  type: 'Feature';
  properties: { sido: string; sggnm: string; adm_nm: string };
  geometry: unknown;
}

type GuFeature = ExtendedFeature<GeoGeometryObjects, { sggnm: string }>;
type PlaceFeature = ExtendedFeature<
  GeoGeometryObjects,
  { AREA_CD: string; CATEGORY: string; AREA_NM: string; sggnm: string }
>;

const SOUTH_OF_RIVER = [
  '강서구',
  '양천구',
  '구로구',
  '금천구',
  '영등포구',
  '동작구',
  '관악구',
  '서초구',
  '강남구',
  '송파구',
  '강동구',
];

const raw = readFileSync('data/raw/HangJeongDong_ver20261001.geojson', 'utf8');
const korea: { features: DongFeature[] } = JSON.parse(raw); // korea.features는 전국 동 3559개가 들어있는 배열

// 서울특별시 sido 코드가 11
const seoulDongs = korea.features.filter((f) => f.properties.sido === '11');
const seoulGeoJson = { type: 'FeatureCollection', features: seoulDongs };

// d3-geo는 시계 방향을 안쪽으로 봐서, 반시계(RFC 7946) 기본 출력 대신 gj2008로 내보낸다.
// output에 { 'gu.json': ... } 형태로 담김. 그래서 다음에 output['gu.json']으로 접근한 것.
const output = await mapshaper.applyCommands(
  '-i seoul.json -dissolve sggnm -o gu.json gj2008',
  { 'seoul.json': seoulGeoJson },
);
const guGeoJson: ExtendedFeatureCollection<GuFeature> = JSON.parse(
  output['gu.json'].toString(),
);

const guWithRiverSide = {
  type: 'FeatureCollection',
  features: guGeoJson.features.map((f) => ({
    ...f,
    properties: {
      ...f.properties,
      riverSide: SOUTH_OF_RIVER.includes(f.properties.sggnm)
        ? 'south'
        : 'north',
    },
  })),
};

// 강북, 강남 맞닿은 부분(선) 추출
const riverOutput = await mapshaper.applyCommands(
  '-i gu.json -dissolve riverSide -innerlines -o river.json',
  { 'gu.json': guWithRiverSide },
);
const river: ExtendedGeometryCollection = JSON.parse(
  riverOutput['river.json'].toString(),
);

const projection = geoMercator().fitSize([1000, 1000], guGeoJson);
const toPath = geoPath(projection);

// 자치구 이름을 놓을 위치: 도형 "안쪽"이 보장되는 점(-points inner).
// 무게중심은 오목한 모양(예: 도형이 ㄷ자)이면 도형 밖에 찍힐 수 있어 쓰지 않는다.
const labelOutput = await mapshaper.applyCommands(
  '-i gu.json -points inner -o points.json',
  { 'gu.json': guGeoJson },
);
const labelPoints: ExtendedFeatureCollection<
  ExtendedFeature<
    { type: 'Point'; coordinates: [number, number] },
    { sggnm: string }
  >
> = JSON.parse(labelOutput['points.json'].toString());

const districts = guGeoJson.features.map((f) => {
  const d = toPath(f);
  if (d === null) {
    throw new Error(`${f.properties.sggnm}의 svg path가 null입니다.`);
  }
  const labelPoint = labelPoints.features.find(
    (p) => p.properties.sggnm === f.properties.sggnm,
  );
  const projected = labelPoint && projection(labelPoint.geometry.coordinates);
  if (!projected) {
    throw new Error(`${f.properties.sggnm}의 이름 위치를 찾지 못했습니다.`);
  }
  return {
    name: f.properties.sggnm,
    d,
    bbox: toPath.bounds(f),
    // 소수 1자리면 충분 (지도 1단위 ≈ 37m)
    label: projected.map((n) => Math.round(n * 10) / 10),
  };
});
const riverPath = toPath(river);
if (riverPath === null) {
  throw new Error('한강 path가 null입니다.');
}

// 서울 밖 배경(경기·인천 시·군·구). 클릭하지 않는 배경이라 path 하나로 합친다
// - 시·군·구 코드(sgg)로 합친다. 이름(sggnm)은 경기·인천에 같은 이름이 있으면 하나로 합쳐질 수 있어서 코드를 쓴다
// - 단순화 20m: 가장자리 자치구를 확대하면 경기 쪽도 같이 확대돼서, 50m면 서울 경계 옆에 선이 한 줄 더 보였다
// - 서울 둘레 네모(지도 좌표 가로 -300~1300, 세로 -150~1150) 밖은 자른다.
//   화면에 보이는 서울 밖은 좌우 100~220단위 정도다
const OUTSIDE_BOX = { left: -300, top: -150, right: 1300, bottom: 1150 };
const outsideDongs = korea.features.filter(
  (f) => f.properties.sido === '41' || f.properties.sido === '28',
);
// 메르카토르는 지도 좌표의 네모가 경도·위도에서도 네모라서, 두 모서리만 되돌리면 된다
const outsideWestNorth = projection.invert?.([
  OUTSIDE_BOX.left,
  OUTSIDE_BOX.top,
]);
const outsideEastSouth = projection.invert?.([
  OUTSIDE_BOX.right,
  OUTSIDE_BOX.bottom,
]);
if (!outsideWestNorth || !outsideEastSouth) {
  throw new Error('서울 밖 배경을 자를 범위를 구하지 못했습니다.');
}
const [west, north] = outsideWestNorth;
const [east, south] = outsideEastSouth;
const outsideOutput = await mapshaper.applyCommands(
  `-i outside.json -dissolve sgg -simplify dp interval=20m keep-shapes -clip bbox=${west},${south},${east},${north} -o outside-gu.json gj2008`,
  { 'outside.json': { type: 'FeatureCollection', features: outsideDongs } },
);
const outsideGeoJson: ExtendedFeatureCollection<GuFeature> = JSON.parse(
  outsideOutput['outside-gu.json'].toString(),
);
const outsidePath = geoPath(projection).digits(1)(outsideGeoJson);
if (outsidePath === null) {
  throw new Error('서울 밖 배경 path가 null입니다.');
}

// 자치구 안의 행정동 경계선 (확대한 자치구의 빈 땅을 나눠 보여 주는 옅은 보조선)
// - 동을 합치지 않고 자치구별로 나누기만 한 뒤(-split), 묶음마다 동 "사이" 선만 뽑는다(-innerlines)
//   자치구 바깥 테두리는 이미 그리므로 빠지는 게 맞다
// - 단순화(-simplify dp interval=10m): 원래 선에서 10m 넘게 벗어나지 않는 점은 뺀다.
//   자치구를 확대하면 화면 1px이 약 9~20m(1440×900 기준)라 10m는 1px 안팎이라 보이지 않는다.
//   거리 기준이라 서울 전체를 넘겨도 자치구 하나씩 넘긴 것과 결과가 같다 (% 기준은 달라짐)
// - 좌표는 소수 1자리(1단위 ≈ 37m라 최대 약 3.7m 오차)로 줄인다 (gzip 약 16KB)
// output에 { '종로구.json': ..., '중구.json': ... }처럼 자치구 이름이 파일 이름으로 담긴다
const dongOutput = await mapshaper.applyCommands(
  '-i dongs.json -split sggnm -simplify dp interval=10m keep-shapes -innerlines target=* -o format=geojson gj2008',
  { 'dongs.json': seoulGeoJson },
);
const toDongPath = geoPath(projection).digits(1);
const dongLines = Object.entries(dongOutput).map(([fileName, content]) => {
  const guName = fileName.replace('.json', '');
  const lines: ExtendedGeometryCollection = JSON.parse(String(content));
  const d = toDongPath(lines);
  if (d === null) {
    throw new Error(`${guName}의 동 경계선 path가 null입니다.`);
  }
  return { guName, d };
});

// 장소 -> 구 배정용 후보: 서울 25개 구 + 과천시(서울대공원). 지도용 guGeoJson과 따로 둔다 (과천시의 sido 코드는 41)

const extendedDongs = korea.features.filter(
  (f) =>
    f.properties.sido === '11' ||
    (f.properties.sido === '41' && f.properties.sggnm === '과천시'),
);
const extendedGeoJson = {
  type: 'FeatureCollection',
  features: extendedDongs,
};

const extendedOutput = await mapshaper.applyCommands(
  '-i extended.json -dissolve sggnm -o extended-gu.json',
  { 'extended.json': extendedGeoJson },
);
const extendedGuGeoJson: ExtendedFeatureCollection<GuFeature> = JSON.parse(
  extendedOutput['extended-gu.json'].toString(),
);

// 장소 121곳을 읽고, 가장 많이 겹치는 구 이름(sggnm)을 붙인다
const placesOutput = await mapshaper.applyCommands(
  '-i data/raw/places-121-area/places-121-area.shp -join extended-gu.json largest-overlap -o places.json gj2008',
  { 'extended-gu.json': extendedGuGeoJson },
);
const placesGeoJson: ExtendedFeatureCollection<PlaceFeature> = JSON.parse(
  placesOutput['places.json'].toString(),
);

const places = placesGeoJson.features.map((f) => {
  const d = toPath(f);
  if (d === null) {
    throw new Error(`${f.properties.AREA_NM}의 svg path가 null입니다.`);
  }
  return {
    name: f.properties.AREA_NM,
    d,
    code: f.properties.AREA_CD,
    guName: f.properties.sggnm,
  };
});

// 확대한 자치구 안에 쓸 행정동 이름
// - 위치는 자치구 이름과 같은 방법(-points inner). 면적(m²)은 점으로 바뀌기 전에 labelArea로 남겨 둔다
// - 이름 위치가 장소 영역 안이면 뺀다 (장소 색 위에 다른 이름이 겹치면 헷갈림)
// - 넓은 행정동부터 놓고, 이미 놓은 이름과 글자 상자가 겹치면 뺀다
// - 글자 크기는 자치구마다 다르다. 확대 배율이 자치구마다 달라서(1.9~4.3배)
//   지도 단위로 하나로 정하면 화면에서 보이는 크기가 제각각이 되기 때문
const DONG_LABEL_PX = 11; // 1440×900 화면에서 보일 글자 크기
const DONG_LABEL_GAP_PX = 4; // 이름 사이 최소 여백
const REFERENCE_MAP_BOX = { width: 1080, height: 900 }; // 1440×900 화면에서 패널(360px)을 뺀 지도 상자

// use-zoom-animation.ts의 getViewBox·getScale과 같은 계산 (여백 30%). 그쪽을 바꾸면 여기도 맞춘다
function getZoomScale([[left, top], [right, bottom]]: [
  [number, number],
  [number, number],
]) {
  const width = right - left;
  const height = bottom - top;
  const pad = Math.max(width, height) * 0.3;
  return Math.min(
    REFERENCE_MAP_BOX.width / (width + pad * 2),
    REFERENCE_MAP_BOX.height / (height + pad * 2),
  );
}

const dongPointOutput = await mapshaper.applyCommands(
  '-i dongs.json -each "labelArea=this.area" -points inner -o dong-points.json',
  { 'dongs.json': seoulGeoJson },
);
const dongPoints: ExtendedFeatureCollection<
  ExtendedFeature<
    { type: 'Point'; coordinates: [number, number] },
    { sggnm: string; adm_nm: string; labelArea: number }
  >
> = JSON.parse(dongPointOutput['dong-points.json'].toString());

const dongLabels = districts.map((district) => {
  const scale = getZoomScale(district.bbox);
  const fontSize = DONG_LABEL_PX / scale; // 화면 11px이 되는 지도 단위 크기
  const gap = DONG_LABEL_GAP_PX / scale;
  const guPlaces = placesGeoJson.features.filter(
    (f) => f.properties.sggnm === district.name,
  );

  const candidates = dongPoints.features
    .filter((p) => p.properties.sggnm === district.name)
    .filter(
      (p) => !guPlaces.some((f) => geoContains(f, p.geometry.coordinates)),
    )
    .sort((a, b) => b.properties.labelArea - a.properties.labelArea);

  type Box = { left: number; right: number; top: number; bottom: number };
  const placedBoxes: Box[] = [];
  const labels: { name: string; x: number; y: number }[] = [];

  for (const p of candidates) {
    const xy = projection(p.geometry.coordinates);
    if (!xy) continue;
    const [x, y] = xy;
    // "서울특별시 종로구 사직동" → "사직동"
    const name = p.properties.adm_nm.split(' ').at(-1) ?? '';
    // 한글 한 글자 폭 ≈ 글자 크기로 어림잡는다 (숫자·가운뎃점은 실제로 더 좁음)
    const halfWidth = (name.length * fontSize + gap) / 2;
    const halfHeight = (fontSize + gap) / 2;
    const box = {
      left: x - halfWidth,
      right: x + halfWidth,
      top: y - halfHeight,
      bottom: y + halfHeight,
    };
    const overlaps = placedBoxes.some(
      (o) =>
        box.left < o.right &&
        o.left < box.right &&
        box.top < o.bottom &&
        o.top < box.bottom,
    );
    if (overlaps) continue;
    placedBoxes.push(box);
    labels.push({
      name,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    });
  }

  return {
    guName: district.name,
    fontSize: Math.round(fontSize * 100) / 100,
    labels,
  };
});

// 앱이 실제로 import해서 쓰는 결과물. 원본은 배포 서버에 없으니 이 파일을 커밋한다
mkdirSync('src/data/generated', { recursive: true });
writeFileSync('src/data/generated/districts.json', JSON.stringify(districts));
writeFileSync('src/data/generated/places.json', JSON.stringify(places));
writeFileSync('src/data/generated/dong-lines.json', JSON.stringify(dongLines));
writeFileSync(
  'src/data/generated/dong-labels.json',
  JSON.stringify(dongLabels),
);
writeFileSync(
  'src/data/generated/background.json',
  JSON.stringify({
    river: riverPath,
    outside: outsidePath,
    outsideBox: OUTSIDE_BOX, // 화면에서 경기 선을 흐리게 할 범위로도 쓴다
  }),
);

// 디버깅용
console.log(`서울 동: ${seoulDongs.length}`);
console.log(
  `서울 구: ${new Set(seoulDongs.map((f) => f.properties.sggnm)).size}`,
);

console.log('합친 구:', guGeoJson.features.length);
console.log('첫 번째 구:', guGeoJson.features[0].properties);

console.log('투영 배율:', projection.scale());
console.log(districts[0].name, districts[0].d.slice(0, 80));

console.log(districts[0].name, districts[0].bbox);

console.log(
  'districts.json 크기:',
  statSync('src/data/generated/districts.json').size,
  'bytes',
);

console.log(
  '한강 남쪽 지역 개수:',
  guWithRiverSide.features.filter((f) => f.properties.riverSide === 'south')
    .length,
);
console.log(river.type, river.geometries.length);
console.log('한강 path:', riverPath.slice(0, 80));

console.log('구 배정 후보:', extendedGuGeoJson.features.length);
console.log('장소 수:', places.length);
console.log(
  '첫 번째 장소:',
  places[0].name,
  places[0].guName,
  places[0].d.slice(0, 80),
);
console.log(
  'places.json 크기:',
  statSync('src/data/generated/places.json').size,
  'bytes',
);
console.log('동 경계선 자치구 수:', dongLines.length);
console.log(
  'dong-lines.json 크기:',
  statSync('src/data/generated/dong-lines.json').size,
  'bytes',
);
console.log(
  '행정동 이름 수:',
  dongLabels.reduce((sum, gu) => sum + gu.labels.length, 0),
);
console.log('서울 밖 시·군·구 수:', outsideGeoJson.features.length);
console.log(
  'background.json 크기:',
  statSync('src/data/generated/background.json').size,
  'bytes',
);
