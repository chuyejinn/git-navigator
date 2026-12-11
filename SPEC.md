# SPEC: Git 네비게이터 (v0.3)

PRD.md를 어떻게 만들지 정한 설계도.

## 1. 스택
| 부분 | 선택 | 이유 |
|---|---|---|
| 화면 | React + Vite + TypeScript | 빠르게 만들고, 상태(진행률) 관리가 쉬움 |
| 스타일 | 순수 CSS (모바일 우선) | 배울 것이 적음 |
| AI 서버 | Vercel 서버리스 함수 `api/ask.ts` | API 키를 숨김, 서버 관리 불필요 |
| AI 모델 | OpenAI API (`openai` 패키지), 모델은 환경변수 `OPENAI_MODEL` (기본값 `gpt-5.4-mini`) | 사용자 키 보유, 강의 [LLM] 01과 같은 방식, 작은 모델이라 빠르고 쌈 |
| DB | Supabase (Postgres) | AI 질문 기록, 사용량 제한. 서버 함수에서만 접근 |
| 배포 | Vercel (화면 + 함수 한 번에) | 무료, git push만 하면 배포 |
| 테스트 | Vitest (로직), Playwright (화면 1~2개) | |

## 2. 폴더 구조
```
git-navigator/
  CLAUDE.md
  PRD.md / SPEC.md
  api/ask.ts              # AI 질문 서버 함수
  supabase/schema.sql     # 테이블 만드는 SQL
  src/
    data/scenarios.json   # 상황과 단계 (내용은 여기만 고치면 됨)
    data/glossary.json    # 용어 사전 (레벨: 필수/실무/나중에)
    data/compare.json     # 헷갈리는 쌍 비교 카드 + 퀴즈
    types.ts
    App.tsx               # 화면 전환
    pages/Home.tsx        # 학습 순서 메뉴
    pages/BigPicture.tsx  # 4개 장소 지도
    pages/Compare.tsx     # 비교 카드 + OX 퀴즈
    pages/Scenarios.tsx   # 상황 카드 목록
    pages/Guide.tsx       # 단계별 안내
    pages/Glossary.tsx
    components/StepCard.tsx, CopyButton.tsx, AskAI.tsx, Warning.tsx
    lib/progress.ts       # 진행률 저장 (localStorage)
  tests/
```

## 3. 데이터 모양
```ts
type Scenario = {
  id: string;            // "first-push"
  title: string;         // "내 코드를 GitHub에 처음 올리고 싶어"
  emoji: string;
  steps: Step[];
};
type Step = {
  title: string;         // "Git 시작하기"
  command?: string;      // "git init"
  explain: string;       // 10살도 이해할 설명
  expect?: string;       // 성공하면 보이는 화면
  danger?: boolean;      // true면 경고 표시
  errors?: { message: string; fix: string }[];
  place?: 'work' | 'stage' | 'local' | 'remote'; // 지도에서 코드 위치 강조
};
type CompareCard = {
  id: string;            // "commit-vs-push"
  left: string; right: string;
  rows: { label: string; left: string; right: string }[];
  summary: string;       // 한 줄 정리
  quiz: { q: string; answer: boolean; why: string };
};
```

## 4. 상황 목록 (첫 버전 7개)
1. 처음 Git 설정하기 (이름, 이메일)
2. 내 코드를 GitHub에 처음 올리기
3. 고친 코드 다시 올리기 (add, commit, push)
4. GitHub에 있는 코드 내 컴퓨터로 받기 (clone, pull)
5. 새 갈래(브랜치) 만들어서 작업하기
6. 방금 한 커밋 되돌리기 (위험 표시)
7. 충돌(conflict) 났을 때
8. 🏢 실무 체험: 하루 흐름 (GitHub Flow 10단계, CONTENT.md 5번)

## 5. AI 질문 (`POST /api/ask`)
- 요청: `{ question, scenarioId?, stepIndex? }`
- 서버가 하는 일:
  1. 질문 길이 제한 (1,000자)
  2. 지금 단계 정보를 scenarios.json에서 찾아 함께 넣기
  3. 시스템 프롬프트: "Git 초보 도우미. 10살도 이해할 쉬운 말. 개념은 항상 조별과제 보고서 비유로 설명 (CONTENT.md 1-1 대응표를 프롬프트에 포함). 명령어는 코드 블록. 위험한 명령어는 ⚠️ 경고. Git과 상관없는 질문은 정중히 거절."
  4. 모델 호출, 답 반환
- 응답: `{ answer }` 또는 `{ error }`
- 키는 환경변수 `OPENAI_API_KEY`에만 둔다 (코드, 깃에 절대 안 넣음)
- 비용 보호: IP당 하루 30회. Supabase `ask_logs`에서 오늘 같은 `ip_hash` 개수를 세서 판단
- 답한 뒤 질문과 답을 `ask_logs`에 저장 (실패해도 답은 보여 줌)

## 5-1. Supabase
```sql
create table ask_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  ip_hash text not null,          -- IP 원본 대신 해시 (개인정보 보호)
  scenario_id text,
  step_index int,
  question text not null,
  answer text
);
create index on ask_logs (ip_hash, created_at);
alter table ask_logs enable row level security;  -- 브라우저에서 직접 접근 차단
```
- 환경변수: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (서버 함수에서만 사용)
- 많이 막히는 단계 보기: Supabase 대시보드에서 `scenario_id, step_index`별 개수 조회

## 6. 화면 흐름
Home(검색창 + 상황 버튼 + 터미널 미리보기, `src/data/home.json`) → 큰 그림 / 헷갈리는 쌍 / 상황 카드 → Guide(단계 1/N, 복사, "했어요", 이전, 에러 펼치기, AI에게 묻기) → 완료 화면
상단 메뉴: 홈 / 용어 사전

## 7. 완료 기준 (월요일)
- [ ] 큰 그림 지도, 비교 카드 8개, 퀴즈 동작
- [ ] 8개 상황(실무 체험 포함) 모두 끝까지 진행 가능
- [ ] 복사 버튼, 진행률 저장 동작
- [ ] AI 질문이 지금 단계 맥락으로 답함
- [ ] 휴대폰 화면에서 깨지지 않음
- [ ] AI 질문이 ask_logs에 저장되고, 31번째 질문은 막힘
- [ ] Vercel 주소로 접속 가능
- [ ] 친구 1명 이상 테스트
