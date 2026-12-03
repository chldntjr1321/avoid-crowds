// 지도 색이 무슨 뜻인지 알려 주는 범례 (웹: 지도 영역 오른쪽 아래, 모바일: MobileHeader의 한 줄 범례)
// 색 클래스는 Tailwind가 빌드 때 찾을 수 있게 글자 그대로 적는다
export const LEGEND_ITEMS = [
  { label: '여유', colorClass: 'bg-congestion-free' },
  { label: '보통', colorClass: 'bg-congestion-normal' },
  { label: '약간 붐빔', colorClass: 'bg-congestion-busyish' },
  { label: '붐빔', colorClass: 'bg-congestion-busy' },
  { label: '데이터 없음', colorClass: 'bg-congestion-none' },
];

export default function MapLegend() {
  return (
    <ul
      aria-label="혼잡도 색 범례"
      className="absolute right-5 bottom-5 hidden flex-wrap items-center gap-3.5 rounded-md border border-border bg-card/80 px-3 py-2 text-xs lg:flex"
    >
      {LEGEND_ITEMS.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={`size-3.5 rounded-sm border border-map-line ${item.colorClass}`}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
