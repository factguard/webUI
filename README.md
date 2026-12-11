# Seoul FactGuard WebUI (서울 팩트가드)

> **Visit Seoul · KASI 공휴일 · ODsay 경로 MCP 도구 연동 기반 서울 여행 일정·장소 운영 정보 결정론적 검증 웹 애플리케이션**

![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-OpenNext-F38020?style=flat-square&logo=cloudflare)

---

## 목차

1. [프로젝트 소개](#1-프로젝트-소개)
2. [주요 기능](#2-주요-기능)
3. [시스템 아키텍처 및 검증 파이프라인](#3-시스템-아키텍처-및-검증-파이프라인)
4. [폴더 구조 및 각 폴더별 기능](#4-폴더-구조-및-각-폴더별-기능)
5. [반응형 레이아웃 설계](#5-반응형-레이아웃-설계)
6. [API 명세](#6-api-명세)
7. [환경 변수 설정](#7-환경-변수-설정)
8. [로컬 개발 시작하기](#8-로컬-개발-시작하기)
9. [Cloudflare Workers 배포 가이드](#9-cloudflare-workers-배포-가이드)

---

## 1. 프로젝트 소개

**서울 팩트가드(Seoul FactGuard)** 는 서울 여행을 계획할 때 자주 발생하는 **정기 휴무일 충돌, 법정 공휴일 변동, 식당 브레이크타임·라스트오더 누락, 무리한 동선 및 이동 시간**을 사전에 차단하기 위해 설계된 **결정론적 팩트 검증 WebUI**입니다.

### 핵심 설계 원칙
- **추측 배제 (No Hallucination)**: 공식 공공데이터(Visit Seoul, KASI 공휴일, ODsay 경로)로 확인되지 않거나 판독 불가능한 파일(스캔 이미지 PDF 등)에 대해서는 운영 여부나 일정을 임의로 생성하지 않고 명확한 상태(`CAUTION` / `422`)와 수동 입력 가이드를 제공합니다.
- **실시간 원격 MCP + 결정론적 폴백**: Streamable HTTP JSON-RPC 기반 원격 MCP 서버(`verify_itinerary`, `suggest_fix`, `is_open`)를 우선 호출하며, 원격 서버가 응답하지 않을 경우 내장된 서울 공공데이터 결정론적 검증 엔진(`seoul-facts.ts`)으로 자동 폴백해 중단 없는 검증을 보장합니다.
- **모바일·PC 반응형 UX**: 모바일에서는 3탭 하단 내비게이션과 전환형 뷰를, 데스크톱에서는 좌측 고정 사이드바와 2단 대시보드·Split View(타임라인 ↔ 대안 제안 동시 비교)를 제공합니다.

---

## 2. 주요 기능

| 영역 | 경로 | 핵심 기능 |
| :--- | :--- | :--- |
| **홈 대시보드** | `/` | 활성 여행 일정 요약(정상 운영·휴무 충돌·시간 주의 건수), 4개 경유지 타임라인 프리뷰, 저장된 일정 전환, 최근 장소 질의 내역, 빠른 실행 카드 |
| **장소·운영 실시간 질의** | `/query` | 자연어 기반 단일/복수 장소 비교 질의, 날짜·시각·야간개장·브레이크타임 자동 추출, 대체 운영지 제안, 일정표 파일 첨부 시 자동 일정 검증 모드(`/itinerary`) 분기 |
| **여행 일정 검증 & 대안 제안** | `/itinerary` | 경유지별 상태 배지(`OPEN` / `CAUTION` / `CLOSED`)와 ODsay 이동 시간 타임라인, MCP 충돌 해결 엔진의 복수 대안(`추천 1`, `추천 2`) 라디오 비교, 변경 Diff 미리보기, 원클릭 일정 반영 및 원본 복원 |
| **일정표 파일 업로드 & AI 파싱** | 모달 / 질의 바 | `.txt`, `.pdf`, `.md` 파일 드래그 앤 드롭(최대 5MB), `unpdf` 기반 텍스트 추출, LLM(Gemini/OpenAI) 또는 내장 다국어·Markdown 구조화 파서로 `stops[]` 추출 |

---

## 3. 시스템 아키텍처 및 검증 파이프라인

```mermaid
flowchart TD
    User["사용자 입력 (자연어 질의 / 텍스트 코스 / .txt·.pdf·.md 파일)"]
    Router["의도 분기 라우터\nsrc/lib/intent-router.ts"]

    User --> Router
    Router -- "단일·복수 장소 질의" --> PlaceAPI["POST /api/verify/place"]
    Router -- "다중 경유지 코스 / 파일 첨부" --> ItinAPI["POST /api/verify/itinerary"]

    subgraph Pipeline["문서 추출 & AI 구조화 파이프라인"]
        UploadVal["파일 형식·용량 검증\nsrc/lib/upload-validation.ts"]
        Extractor["텍스트 추출 (.txt/.md/unpdf)\nsrc/lib/parser/file-extractor.ts"]
        AIParser["AI 일정 구조화 파서\n(LLM 우선 -> 내장 구조화 파서)\nsrc/lib/parser/ai-itinerary-parser.ts"]
        UploadVal --> Extractor --> AIParser
    end

    ItinAPI --> UploadVal

    subgraph Verification["MCP 검증 및 폴백 계층 (src/lib/mcp/)"]
        Client["MCP 오케스트레이터\nclient.ts"]
        Remote["원격 Streamable HTTP MCP\nremote-mcp.ts\n(is_open / verify_itinerary / suggest_fix)"]
        Local["결정론적 로컬 폴백 엔진\nseoul-facts.ts\n(Visit Seoul / KASI / ODsay)"]
        Client --> Remote
        Remote -. "연결 불가/타임아웃 시 폴백" .-> Local
    end

    PlaceAPI --> Client
    AIParser --> Client

    Client --> UI["반응형 검증 결과 UI\n(PlaceVerificationCard / Timeline / ConflictResolutionPanel)"]
```

### 파일 업로드 및 검증 단계 요약
1. **클라이언트·서버 이중 검증**: `.txt`, `.pdf`, `.md` 확장자 및 최대 `5MB` 용량 제한을 `upload-validation.ts`에서 공통 적용합니다.
2. **텍스트 추출 및 안전 차단**: `.txt`/`.md`는 UTF-8로 읽고, `.pdf`는 `%PDF` 시그니처 확인 후 `unpdf`로 텍스트를 추출합니다. 텍스트가 비어 있거나 스캔 이미지 PDF인 경우 추측하지 않고 `422 UNREADABLE_PDF`와 텍스트 직접 입력 안내를 반환합니다.
3. **AI 일정 구조화 파싱**: `GEMINI_API_KEY` 또는 `OPENAI_API_KEY`가 설정된 경우 LLM JSON 추출을 우선 사용하며, 미설정 시 한국어/영문 12h·24h 시간표, Markdown 목록·표, `Activity:/Tip:/Note:` 하위 메모 병합을 지원하는 내장 결정론적 파서가 동작합니다.
4. **원격 MCP 검증 및 충돌 교정**: `verify_itinerary` 호출 후 충돌(`conflict` 또는 `fix_hint`)이 감지되면 `suggest_fix`를 연쇄 호출해 재검증을 통과한 대안 일정(`alternatives[]`)을 생성합니다.

---

## 4. 폴더 구조 및 각 폴더별 기능

```text
webUI/
├── src/
│   ├── app/                              # Next.js App Router 페이지, 레이아웃 및 API 라우트
│   │   ├── api/                          # 서버 측 REST API Route Handlers
│   │   │   ├── mcp/
│   │   │   │   └── status/route.ts       # GET /api/mcp/status (MCP 연동·동기화 상태 조회)
│   │   │   └── verify/
│   │   │       ├── itinerary/route.ts    # POST /api/verify/itinerary (일정 JSON/파일 업로드 검증)
│   │   │       └── place/route.ts        # POST /api/verify/place (장소 운영시간·휴무 검증)
│   │   ├── itinerary/
│   │   │   └── page.tsx                  # 여행 일정 타임라인 & MCP 충돌 해결 Split View 페이지
│   │   ├── query/
│   │   │   └── page.tsx                  # 장소·운영 실시간 대화형 질의 & 파일 첨부 페이지
│   │   ├── globals.css                   # Tailwind CSS v4 글로벌 스타일 및 폰트 토큰
│   │   ├── layout.tsx                    # 루트 HTML 레이아웃 (Noto Sans KR, Provider, AppShell)
│   │   └── page.tsx                      # 홈 대시보드 페이지
│   ├── components/                       # 도메인 및 레이아웃 재사용 UI 컴포넌트
│   │   ├── AppShell.tsx                  # PC 고정 사이드바 + MCP 상태 패널 / 모바일 상·하단 바
│   │   ├── ItineraryInputModal.tsx       # 새 일정 검증 모달 (날짜·텍스트·드래그앤드롭 업로드)
│   │   ├── PlaceVerificationCard.tsx     # 단일/비교 장소 검증 카드 (운영시간·휴무·대체지)
│   │   ├── SegmentedModeTabs.tsx         # '장소·운영 질의' ↔ '여행 일정 검증' 전환 탭
│   │   └── StatusBadge.tsx               # OPEN / CAUTION / CLOSED 상태 배지 컴포넌트
│   ├── context/                          # 클라이언트 전역 상태 관리
│   │   └── FactGuardContext.tsx          # 일정 목록, 활성 일정, 대안 적용/복원, 질의 기록, MCP 상태
│   └── lib/                              # 비즈니스 로직, 타입, 라우팅, 파싱, AI·MCP 통신 계층
│       ├── ai/                           # OpenAI(gpt-6-luna) 기반 질의응답·추천 엔진
│       │   └── openai-advisor.ts         # MCP 근거 기반 Q&A 생성 및 다중 대안 일정 초안 생성
│       ├── mcp/                          # 원격 MCP 프로토콜 클라이언트 및 로컬 팩트 엔진
│       │   ├── client.ts                 # 장소·일정 검증 오케스트레이션 및 대안 일정 생성
│       │   ├── remote-mcp.ts             # Streamable HTTP JSON-RPC/SSE MCP 클라이언트
│       │   └── seoul-facts.ts            # Visit Seoul·KASI 2026 공휴일·ODsay 로컬 결정론 엔진
│       ├── parser/                       # 문서 텍스트 추출 및 일정 구조화 파서
│       │   ├── ai-itinerary-parser.ts    # LLM(Gemini/OpenAI) 및 내장 한·영/Markdown 일정 파서
│       │   └── file-extractor.ts         # .txt/.md/.pdf(unpdf) 서버 검증 및 텍스트 추출기
│       ├── intent-router.ts              # 자연어/첨부파일 의도 분류 및 KST 날짜·시각 추출기
│       ├── kst-time.ts                   # 전 계층 공통 KST(UTC+9) 날짜·시각 포맷/계산 유틸
│       ├── language.ts                   # 숫자·시간·전화번호 제외 자동 언어 감지 유틸 (ko/en/ja/zh)
│       ├── types.ts                      # 전 계층 공유 TypeScript 도메인 인터페이스·에러 코드
│       └── upload-validation.ts          # 허용 확장자(.txt, .pdf, .md)·5MB 용량 공통 검증 유틸
├── .env.example                          # 환경 변수 템플릿 (MCP URL, 선택적 AI 파서 키)
├── next.config.ts                        # Next.js 설정 (strict mode, unoptimized images)
├── open-next.config.ts                   # OpenNext Cloudflare 어댑터 설정
├── wrangler.jsonc                        # Cloudflare Workers 배포 및 런타임 바인딩 설정
├── postcss.config.mjs                    # PostCSS / Tailwind CSS v4 플러그인 설정
├── tsconfig.json                         # TypeScript 컴파일러 설정 (`@/*` 경로 별칭 포함)
└── package.json                          # 의존성 및 개발·빌드·Cloudflare 배포 스크립트
```

### 폴더별 상세 역할

#### 1) `src/app/` — App Router 페이지 및 레이아웃
- **`layout.tsx`**: `Noto Sans KR` 웹폰트, 메타데이터/뷰포트 설정, 전역 상태(`FactGuardProvider`)와 반응형 프레임(`AppShell`)을 모든 페이지에 적용합니다.
- **`page.tsx` (`/`)**: 활성 여행 일정의 정상·휴무·주의 지표와 타임라인 요약, 저장된 일정 리스트, 최근 장소 질의 기록을 모바일 1단 / PC 12컬럼(7+5) 대시보드로 표시합니다.
- **`query/page.tsx` (`/query`)**: 대화형 장소·운영 질의 화면입니다. 빠른 예시 칩, 드래그 앤 드롭 일정표 첨부를 지원하며, 다중 장소 질의 시 2열 비교 카드를 렌더링하고 일정 코스나 파일이 입력되면 `/itinerary`로 자동 라우팅합니다.
- **`itinerary/page.tsx` (`/itinerary`)**: 일정 검증의 핵심 워크스페이스입니다. 좌측(타임라인 카드 + ODsay 이동 구간)과 우측(MCP 충돌 해결 대안 카드 + 변경 Diff + 반영/원본 복원 버튼)을 PC에서는 Split View(6+6)로, 모바일에서는 전환 뷰로 제공합니다.

#### 2) `src/app/api/` — Next.js Route Handlers (백엔드 API)
- **`api/mcp/status/route.ts`**: 원격 MCP 서버에 `initialize` 및 `tools/list` 프로브를 수행해 연결 모드(`live_mcp` vs `deterministic_local`), 지연 시간, 동기화 시각을 반환합니다.
- **`api/verify/place/route.ts`**: 자연어 질의와 기준 날짜·시각을 받아 단일/복수 장소의 운영 상태를 결정론적으로 검증합니다.
- **`api/verify/itinerary/route.ts`**: `application/json`과 `multipart/form-data`(파일 업로드)를 모두 처리하며, 파일 추출 → AI 파싱 → MCP 검증 → 대안 생성 파이프라인을 실행하고 에러 상황별 표준 HTTP 상태(`400`/`422`/`500`)를 응답합니다.

#### 3) `src/components/` — 재사용 UI 컴포넌트
- **`AppShell.tsx`**: PC(`>= 768px`) 고정 좌측 사이드바(`w-64`, 워크스페이스 메뉴 + MCP 실시간 연동 상태 패널 및 수동 새로고침)와 모바일(`< 768px`) 상단 브랜드 헤더·하단 고정 3탭 내비게이션을 제공합니다.
- **`ItineraryInputModal.tsx`**: 새 여행 일정을 검증하기 위한 모달 폼으로, 날짜 선택, 일정 이름, `.txt`/`.pdf`/`.md` 드래그 앤 드롭 업로드, 예시 코스 원클릭 채우기, 에러 시 수동 입력 포커스 전환을 지원합니다.
- **`PlaceVerificationCard.tsx`**: 장소별 검증 결과(상태 배지, 결정론적 사유, 운영 시간, 정기 휴무, 브레이크타임, 야간 운영, 주소, 정상 운영 대체지, 출처 태그)를 구조화된 카드로 표시합니다.
- **`SegmentedModeTabs.tsx`**: `장소·운영 질의`와 `여행 일정 검증` 간 빠른 모드 전환 탭입니다.
- **`StatusBadge.tsx`**: `OPEN`(초록), `CAUTION`(주황), `CLOSED`(빨강) 3단계 상태를 아이콘과 함께 일관되게 표현합니다.

#### 4) `src/context/` — 전역 상태 관리
- **`FactGuardContext.tsx`**: 초기 더미 데이터 없이 빈 상태로 시작하며, 사용자가 실제로 검증한 일정과 장소 질의 내역만 브라우저 `localStorage`에 자동 저장·복원합니다. 활성 일정 전환, 일정 삭제, 질의 기록 비우기, 대안 일정 반영 시 원본 스냅샷(`originalStopsSnapshot`) 보존 및 원본 되돌리기, KST 기준 MCP 상태 동기화를 담당합니다.

#### 5) `src/lib/` — 핵심 비즈니스 로직 및 도메인 모델
- **`kst-time.ts`**: Cloudflare Workers(UTC 런타임) 및 브라우저 타임존과 무관하게 항상 한국 표준시(`KST, UTC+9`) 기준으로 현재 날짜(`YYYY-MM-DD`), 요일·상대 날짜(`오늘`/`내일`/`모레`/요일), 동기화·질의 시각(`YYYY.MM.DD HH:mm KST`, `HH:mm KST`)을 계산합니다.
- **`language.ts`**: 시간(`09:30`, `2:00 PM`), 날짜, 전화번호, 숫자, URL을 제외한 순수 문자로 입력 언어를 자동 감지해 질의응답(`/query`)과 일정 검증(`/itinerary`) 결과 및 MCP(`lang: "ko" | "en"`)·OpenAI 응답 언어를 맞춥니다.
- **`types.ts`**: `VerificationStatus`, `PlaceVerificationResult`, `ItineraryPlan`, `ItineraryProposal`, `ItineraryErrorCode` 등 클라이언트·서버 전 계층에서 공유하는 타입 계약입니다.
- **`intent-router.ts`**: 입력 문구와 파일 첨부 여부를 분석해 `place_query`와 `itinerary_verify` 의도를 결정론적으로 분기하고, KST 기준 날짜(`2026-12-14`, `12월 14일`, `오늘`/`내일`/`월요일`, `크리스마스`)·시각(`14:40`, `오후 2시 40분`)·특수 질의(야간개장/브레이크타임)를 추출합니다.
- **`upload-validation.ts`**: 허용 확장자(`.txt`, `.pdf`, `.md`), MIME 타입, 최대 용량(`5MB`), 안내 문구 및 검증 함수를 클라이언트와 서버가 동일 규칙으로 공유하도록 캡슐화합니다.

#### 6) `src/lib/ai/` — OpenAI + MCP 어드바이저
- **`openai-advisor.ts`**: `OPENAI_API_KEY`와 `OPENAI_MODEL`(기본 `gpt-6-luna`)을 사용해 ① 자유 질의의 서울 장소 후보 추출, ② MCP 검증 결과만을 근거로 한 자연어 한국어 질의응답 생성, ③ 충돌이 발생한 일정에 대해 서로 다른 전략(동선 최적화·유사 테마 대체·여유 순서 재배치)의 다중 추천안 초안 생성을 수행합니다. 생성된 모든 추천안은 `client.ts`에서 MCP로 교차 검증됩니다.

#### 7) `src/lib/mcp/` — MCP 연동 및 결정론적 팩트 엔진
- **`remote-mcp.ts`**: Streamable HTTP 기반 JSON-RPC 2.0 / SSE 응답 파싱을 구현합니다. `initialize`, `tools/list`, `tools/call`(`is_open`, `verify_itinerary`, `suggest_fix`)을 호출하고 원격 응답을 WebUI 도메인 스키마로 매핑합니다.
- **`client.ts`**: 원격 MCP 호출과 로컬 폴백 엔진을 통합 오케스트레이션합니다. 원격 연결 실패 시 자동으로 로컬 결정론적 검증과 `추천 1 · 동선 최적화` / `추천 2 · 유사 고궁 대체` 대안 일정을 생성합니다.
- **`seoul-facts.ts`**: 서울 주요 고궁·박물관·식당·명소의 운영시간·정기휴무·브레이크타임·좌표 데이터, 2026년 KASI 법정 공휴일·대체공휴일 마스터 및 ODsay 기반 이동 시간 추정기를 제공합니다.

#### 8) `src/lib/parser/` — 파일 텍스트 추출 및 AI 일정 파서
- **`file-extractor.ts`**: 업로드된 `.txt`/`.md`의 UTF-8 정규화 및 `.pdf`의 `%PDF` 헤더 검증·`unpdf` 텍스트 추출을 수행하며, 유의미한 텍스트가 부족한 파일은 `UNREADABLE_PDF` / `NO_STOPS_EXTRACTED`로 안전 차단합니다.
- **`ai-itinerary-parser.ts`**: 외부 LLM(Gemini / OpenAI) JSON 모드 추출을 우선 시도하고, 키 미설정 또는 실패 시 내장 구조화 파서로 폴백합니다. 12h AM/PM·24h·한국어 시간 표기, Markdown 표·리스트 기호 제거, `Activity:`/`Tip:`/`메모:` 하위 줄의 직전 경유지 메모 병합을 처리합니다.

#### 9) 루트 설정 파일
- **`open-next.config.ts` & `wrangler.jsonc`**: Next.js 16 App Router 앱을 `@opennextjs/cloudflare`로 번들링해 Cloudflare Workers에 배포하기 위한 어댑터 및 런타임 설정입니다.
- **`.env.example`**: 원격 MCP 엔드포인트와 선택적 AI 파서 API 키 템플릿을 정의합니다.

---

## 5. 반응형 레이아웃 설계

| 브레이크포인트 | 내비게이션 구조 | 홈 대시보드 (`/`) | 일정 검증 (`/itinerary`) |
| :--- | :--- | :--- | :--- |
| **Mobile (`< 768px`)** | 상단 브랜드·동기화 헤더 + 하단 고정 3탭 바 (`홈`, `장소 질의`, `일정 검증`) | 빠른 실행 2열 카드 + 단일 컬럼 수직 스택 | 타임라인 뷰 ↔ 충돌 해결 대안 뷰 전환 |
| **Tablet (`768px ~ 1023px`)** | 좌측 고정 사이드바(`w-64`) + MCP 상태 패널 | 상단 대시보드 헤더 + 단일 컬럼 카드 스택 | 타임라인 뷰 ↔ 충돌 해결 대안 뷰 전환 |
| **Desktop (`>= 1024px`)** | 좌측 고정 사이드바(`w-64`) + MCP 상태 패널 | 12컬럼 2단 그리드 (활성 일정 7 + 저장 일정/질의 5) | 12컬럼 Split View (타임라인 6 + 대안 제안 6 동시 비교) |

---

## 6. API 명세

### `GET /api/mcp/status`
원격 MCP 서버 연결 상태와 Visit Seoul · KASI 공휴일 · ODsay 경로 도구의 동기화 상태를 조회합니다.

### `POST /api/verify/place`
단일 또는 복수 장소의 운영시간·정기휴무·브레이크타임·공휴일 운영 여부를 검증합니다.
- **Request (`application/json`)**:
  ```json
  {
    "query": "12월 14일 월요일 경복궁과 창덕궁 휴무일 비교해 줘",
    "targetDate": "2026-12-14",
    "targetTime": "10:00"
  }
  ```
- **Response**: `status` (`OPEN` | `CAUTION` | `CLOSED`), `reason`, `operatingHours`, `closedDays`, `breakTime`, `alternatives[]`, `mcpMeta`

### `POST /api/verify/itinerary`
JSON 일정 또는 업로드된 일정표 파일(`.txt`, `.pdf`, `.md`, 최대 5MB)을 파싱·검증하고 충돌 시 대안 일정을 반환합니다.
- **Request**:
  - `application/json`: `{ "title"?: string, "date"?: "YYYY-MM-DD", "rawText"?: string, "stops"?: ParsedStopInput[] }`
  - `multipart/form-data`: `file` (`.txt` / `.pdf` / `.md`), `date` (선택), `title` (선택), `rawText` (선택)
- **에러 응답 코드**:
  - `400 INVALID_FILE_TYPE` / `FILE_TOO_LARGE`: 미지원 확장자 또는 5MB 초과
  - `422 UNREADABLE_PDF`: 손상·암호화·스캔 이미지 PDF 등 텍스트 추출 불가
  - `422 NO_STOPS_EXTRACTED`: 텍스트에서 방문 시각·장소 경유지를 식별하지 못함
  - `500 INTERNAL_ERROR`: 내부 검증 오류

---

## 7. 환경 변수 설정

`.env.example`을 복사해 `.env.local`을 생성하고 필요한 값을 설정합니다.

| 변수명 | 필수 여부 | 기본값 / 예시 | 설명 |
| :--- | :---: | :--- | :--- |
| `MCP_SERVER_URL` | 선택 | `https://frame-ware-housing-terminals.trycloudflare.com/api/mcp` | 원격 Streamable HTTP MCP 서버 엔드포인트 (미연결 시 로컬 결정론 엔진 폴백) |
| `MCP_VISIT_SEOUL_URL` | 선택 | `MCP_SERVER_URL` 사용 | Visit Seoul `is_open` 전용 MCP 엔드포인트 오버라이드 |
| `MCP_KASI_HOLIDAY_URL` | 선택 | - | KASI 공휴일 MCP 엔드포인트 (확장용) |
| `MCP_ODSAY_ROUTE_URL` | 선택 | - | ODsay 경로 MCP 엔드포인트 (확장용) |
| `MCP_API_KEY` | 선택 | - | 원격 MCP 서버 Bearer 인증 토큰 |
| `GEMINI_API_KEY` | 선택 | - | 설정 시 Gemini API로 일정 JSON 구조화 파싱 우선 실행 |
| `GEMINI_PARSER_MODEL` | 선택 | `gemini-2.5-flash` | 일정 파싱에 사용할 Gemini 모델명 |
| `OPENAI_API_KEY` | 선택 | - | Gemini 미설정 시 OpenAI API로 일정 JSON 파싱 실행 |
| `OPENAI_PARSER_MODEL` | 선택 | `gpt-4o-mini` | 일정 파싱에 사용할 OpenAI 모델명 |

---

## 8. 로컬 개발 시작하기

### 사전 요구 사항
- **Node.js**: 로컬 Next.js 실행은 `v20+`, Cloudflare Workers(`wrangler`) 빌드·배포 시 **`v22.19.0` 이상** 권장
- **npm**: `v10+`

### 설치 및 실행
```bash
# 1. 의존성 설치
npm install

# 2. 환경 변수 파일 생성 (선택)
cp .env.example .env.local

# 3. 개발 서버 실행 (http://localhost:3001)
npm run dev

# 4. 타입 검사 및 프로덕션 빌드 검증
npm run typecheck
npm run build
npm run start
```

---

## 9. Cloudflare Workers 배포 가이드

이 프로젝트는 **`@opennextjs/cloudflare`** 어댑터와 **`wrangler.jsonc`** 를 통해 Next.js App Router(API Routes 포함)를 **Cloudflare Workers**에 배포하도록 구성되어 있습니다.

### CLI 배포 절차
```bash
# 1. Cloudflare 계정 로그인 (최초 1회)
npx wrangler login

# 2. OpenNext Cloudflare 번들 빌드 (.open-next/)
npm run cf:build

# 3. 로컬 Workers 런타임 미리보기 (선택)
npm run cf:preview

# 4. Cloudflare Workers 프로덕션 배포
npm run cf:deploy
```

### Cloudflare 환경 변수 / Secret 설정
공개 엔드포인트(`MCP_SERVER_URL`)는 `wrangler.jsonc`의 `vars`에 기본 설정되어 있으며, 민감한 API 키는 Wrangler Secret으로 등록합니다.

```bash
npx wrangler secret put MCP_API_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put OPENAI_API_KEY
```
