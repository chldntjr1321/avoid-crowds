import type { Metadata } from 'next';
import './globals.css';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import Providers from './providers';

export const metadata: Metadata = {
  title: '내향인 지도',
  description:
    '서울시 실시간 인구데이터로 지금 사람이 적은 자치구와 장소를 골라 보는 지도',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
