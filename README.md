# Seoul FactGuard WebUI (서울 팩트가드)

Visit Seoul · KASI 공휴일 · ODsay 경로 MCP 도구 연동을 기반으로 서울 여행 일정과 장소 운영 정보를 결정론적으로 검증하는 모바일·PC 반응형 웹 애플리케이션입니다.

## Tech Stack
- **Framework**: Next.js 16.5.x (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4, `Noto Sans KR`, Lucide React Icons

## Responsive Architecture
- **Mobile (`< 768px`)**: 상단 브랜드/동기화 헤더 + 단일 컬럼 풀스크린 + 하단 3탭 내비게이션 (`홈`, `장소 질의`, `일정 검증`)
- **PC (`>= 768px` / `lg: 1024px+`)**: 좌측 고정 사이드바 (`w-64`, 내비게이션 + MCP 실시간 연동 상태 패널) + 우측 2단 대시보드/Split View

## API Routes
- `POST /api/verify/place`: 단일·복수 장소 운영시간/휴무일/브레이크타임 결정론적 검증 (`status: 'OPEN' | 'CAUTION' | 'CLOSED'`, `reason`, `alternatives[]`)
- `POST /api/verify/itinerary`: JSON 또는 `multipart/form-data`(PDF/TXT/이미지 일정표 첨부) 코스 전체 검증 및 충돌 해결 대안(`추천 1 · 동선 최적화`, `추천 2 · 유사 고궁 대체`) 생성
- `GET /api/mcp/status`: MCP 도구(Visit Seoul, KASI 공휴일, ODsay 경로) 동기화 상태 조회

## Development
```bash
npm install
npm run dev
npm run typecheck
npm run build
```

`.env.example`을 참고하여 외부 MCP 서버 엔드포인트(`MCP_SERVER_URL`, `MCP_VISIT_SEOUL_URL`, `MCP_KASI_HOLIDAY_URL`, `MCP_ODSAY_ROUTE_URL`)를 연결할 수 있습니다. 미설정 시 내장된 결정론적 서울 공공데이터 팩트 엔진으로 동작합니다.
