import { useEffect, useState } from 'react';

const UPDATE_INTERVAL_MS = 60 * 1000; // 1분. 낮(약 10시간) 동안 해가 반원의 약 0.2%씩 움직이는 정도

// 지금 시각. 1분마다 새로 읽어서 다시 그리게 한다
// 주의: 첫 값을 렌더링 중에 읽어서, 이 훅을 쓰는 컴포넌트가 서버에서도 그려지면
// 서버 시각과 브라우저 시각이 달라 hydration 경고가 난다.
// 지금은 장소 데이터를 브라우저에서만 받아서(usePlaces) 하늘 그림이 서버에서 그려지지 않는다.
// 나중에 서버에서 그리게 되면 Next 문서의 io()(node_modules/next/dist/docs/.../io.md)를 참고
export default function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), UPDATE_INTERVAL_MS);
    return () => clearInterval(timer); // 화면에서 사라지면 타이머도 멈춘다
  }, []);

  return now;
}
