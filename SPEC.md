# SPEC: Git 네비게이터 (v0.9)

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
- 요청: `{ question, scenarioId?, stepIndex?, repo? }`
- 서버가 하는 일:
  1. 질문 길이 제한 (1,000자)
  2. 지금 단계 정보를 scenarios.json에서 찾아 함께 넣기
  2-1. 간단한 RAG (FR-020): 질문과 비슷한 사이트 안내(상황 단계, 자주 보는 에러, 용어 비교, 용어)를 `src/lib/retrieve.ts`로 찾아 최대 3개를 `[참고 자료]`로 붙이기. 외부 서비스 없이 한글 두 글자 조각 + 영어 단어를 맞춰 점수(idf)를 매김. 지금 단계는 이미 들어가므로 빼고, 점수가 낮으면 붙이지 않음
  3. 시스템 프롬프트: "Git 초보 도우미. 10살도 이해할 쉬운 말. 개념은 항상 조별과제 보고서 비유로 설명 (CONTENT.md 1-1 대응표를 프롬프트에 포함). 명령어는 코드 블록. 위험한 명령어는 ⚠️ 경고. Git과 상관없는 질문은 정중히 거절."
  4. 사용량 예약(5-0) 뒤에만 모델 호출, 답 반환
- 응답: `{ answer }` 또는 `{ error }`
- 키는 환경변수 `OPENAI_API_KEY`에만 둔다 (코드, 깃에 절대 안 넣음)
- OpenAI 호출 설정: 모델 `OPENAI_MODEL`(기본 `gpt-5.4-mini`), `maxRetries: 0`(실패해도 다시 안 부름), `timeout: 20초`, `max_output_tokens: 800`

### 5-0. 사용량 제한과 비용 방어 (v0.9, FR-016·026·027)
- 한도 (환경변수, 괄호는 코드 기본값 / 운영값)
  | 변수 | 뜻 | 기본 / 운영 |
  |---|---|---|
  | `DAILY_LIMIT` | 로그인 안 한 기기 하루 | 30 / 3 |
  | `LOGIN_DAILY_LIMIT` | 로그인 계정 하루 | 60 / 10 |
  | `IP_DAILY_LIMIT` | 같은 IP 하루 (공용 와이파이 안전장치) | 300 / 30 |
  | `GLOBAL_DAILY_LIMIT` | 서비스 전체 하루 | 100 / 100 |
  | `GLOBAL_MONTHLY_LIMIT` | 서비스 전체 한 달 | 1000 / 1000 |
- 하루·한 달은 한국 시간(KST) 0시, 1일 기준.
- 횟수 한도는 **금액 한도가 아님**. 실제 비용은 토큰 수, 모델 가격에 따라 달라짐. 금액 한도는 OpenAI 쪽 예산 설정으로 따로 걸어야 함.
- 순서
  1. 요청 방식(POST)과 입력 검사 → 틀리면 400/405
  2. `OPENAI_API_KEY`, Supabase 설정이 없으면 **503, OpenAI 안 부름** (fail closed. v0.8까지는 Supabase 없이도 질문이 됐지만 이제 막힘)
  3. 한도 값이 양의 정수(2147483647 이하)가 아니면 503
  4. 요청자 확인: Bearer → 쿠키(5-4). 확인 과정에서 예외가 나면 503
  5. `supabase.rpc('reserve_ask', …)`로 **OpenAI 부르기 전에** 횟수를 세고 자리를 잡음. DB 오류, 빈 응답, 잘못된 예약 번호면 503
  6. 거절이면 429 + 이유별 문구 (`global_daily_limit`, `global_monthly_limit`, `login_limit`, `device_limit`, `daily_limit`, `ip_limit`)
  7. 허락이면 OpenAI 호출 → 성공: 예약 줄을 `status='completed'`, `answer` 저장 / 실패: `status='failed'`로 바꾸고 502. **실패한 질문도 횟수에 들어감** (일부러 실패시켜 한도를 피하지 못하게)
- 세는 대상: 로그인했으면 `user_hash`만, 안 했으면 `device_hash`(기기) + `ip_hash`(IP), 기기 번호가 없으면 `ip_hash`를 `DAILY_LIMIT`으로.
- 기기 번호: 웹은 localStorage `git-navigator:device`, 확장은 globalState에 `crypto.randomUUID()`를 한 번 만들어 `deviceId`로 보냄. 서버는 형식(영문·숫자·하이픈 8~64자)을 검사하고 해시만 저장.
- 로그에는 원인 이름만 남김 (`Supabase configuration missing`, `Usage reservation failed` 등). 키, 토큰, 질문 내용은 로그에 안 남김.
- 남은 검토: `IP_SALT` 기본값(`git-navigator`)을 운영에서 바꿀지, `x-forwarded-for` 첫 값을 믿어도 되는지.

## 5-1. Supabase
```sql
create table ask_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  ip_hash text not null,          -- IP 원본 대신 해시 (개인정보 보호)
  device_hash text,               -- 기기 번호도 해시만
  user_hash text,                 -- GitHub 로그인했으면 GitHub 번호 해시만 (아이디·토큰 저장 안 함)
  scenario_id text,
  step_index int,
  question text not null,
  answer text
);
create index on ask_logs (ip_hash, created_at);
create index on ask_logs (device_hash, created_at);
create index on ask_logs (user_hash, created_at);
grant usage on schema public to service_role;            -- 2026-05 이후 프로젝트는 직접 열어야 함
grant select, insert on public.ask_logs to service_role;
alter table ask_logs enable row level security;  -- 브라우저에서 직접 접근 차단

-- v0.9 추가 (전체 내용은 supabase/schema.sql)
alter table public.ask_logs add column if not exists status text not null default 'completed'; -- pending / completed / failed
create index if not exists ask_logs_created_at on public.ask_logs (created_at);
grant update on public.ask_logs to service_role;
-- reserve_ask(...): 잠금 → 한도 검사 → pending 줄 넣기 → {allowed, id} 또는 {allowed:false, reason}
revoke all on function public.reserve_ask(...) from public, anon, authenticated;
grant execute on function public.reserve_ask(...) to service_role;
```
- `reserve_ask`: PL/pgSQL, `security invoker`, `set search_path = ''`, 맨 앞에서 `pg_advisory_xact_lock(20261214)`로 동시에 들어온 요청을 한 줄로 세움. 전체 하루 → 전체 한 달 → 계정 또는 기기·IP 순서로 검사.
- 환경변수: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (서버 함수에서만 사용)
- 많이 막히는 단계 보기: Supabase 대시보드에서 `scenario_id, step_index`별 개수 조회
- 검증 기록 (DECISION.md D-1): 함수 생성·권한 성공, 같은 기기 4번 중 4번째 `device_limit` 거절 확인. **실제 동시 요청, 전체 하루·한 달 한도의 배포 환경 검증은 아직 안 함.**

## 5-2. GitHub 연동 (선택, FR-017)
- 로그인 없음. 사용자가 GitHub 아이디만 입력 → localStorage 진행률 데이터에 함께 저장. 지우기 버튼 제공.
- 브라우저에서 GitHub 공개 API를 직접 호출 (키가 없어서 숨길 것이 없음):
  - 아이디 확인: `GET https://api.github.com/users/{아이디}`
  - 저장소 목록: `GET /users/{아이디}/repos?sort=pushed`
  - 올라갔는지 확인: `GET /repos/{아이디}/{저장소}/branches/{브랜치}`
- 명령어 속 바꿔 넣을 자리는 scenarios.json에서 `{아이디}`, `{저장소}`, `{이름}`, `{이메일}`로 표시. 값이 없으면 예시 글자로 보여 주고, 화면에서는 노란 밑줄(채우면 초록)로 구분.
- push 단계는 `check: "브랜치"`(빈 글자면 기본 브랜치)를 두면 "GitHub에 올라갔는지 확인" 버튼이 생김.
- GitHub 웹 단계는 `pr: "브랜치"`를 두면 "내 PR 상태 보기" 버튼이 생김 (`/repos/{아이디}/{저장소}/pulls?head=아이디:브랜치`).
- 단계의 `verify: { command, see }`는 "제대로 됐는지 확인하려면" 상자로 보임.
- AI 질문 (FR-018): 아이디·저장소가 있으면 브라우저가 브랜치/최근 커밋/열린 PR 요약을 만들어 `/api/ask`에 `repo`(최대 1,500자)로 함께 보냄. 체크박스로 끌 수 있음. Supabase에는 저장하지 않음.
- 제한: 로그인 없는 GitHub API는 IP당 시간당 60회. 넘으면 "잠시 뒤 다시" 안내 (기능은 계속 동작).
- 비공개 저장소는 확인 불가 → "비공개면 GitHub 페이지에서 직접 확인" 안내.

## 5-3. VS Code 확장 (FR-021~023)
- 폴더: `extension/` (따로 package.json). esbuild로 `extension/dist/extension.js` 하나로 묶음. 상황·단계는 `src/data/scenarios.json`을 그대로 import (내용은 한 곳에만).
- Git 상태: VS Code 내장 Git 확장 API(`vscode.git`, `getAPI(1)`)로 읽기. 직접 git을 실행하지 않음.
  - 읽는 것: 저장소 있음, 브랜치, 커밋 있음, 원격(origin) 주소, 고친 파일 수, 올릴 커밋(ahead), 받을 커밋(behind), 충돌 파일 수
- 추천 규칙 (`extension/src/recommend.ts`, 순수 함수 + 테스트):
  1. 충돌 → `conflict` / 2. 저장소 없음 → `first-push` / 3. 원격 없음 → `first-push` / 4. 받을 커밋 → `get-code` (올릴 커밋도 함께 있으면 "서로 달라짐" 안내)  / 5. 고친 파일·올릴 커밋 → `save-again` / 6. 기본 브랜치에서 깨끗함 → `branch` / 그 외 → `team-flow`. `undo`, `setup`은 항상 목록 아래에.
- 화면: 왼쪽 활동 막대의 "Git 네비게이터" 패널(Webview). 위: 지금 상태 한 줄 + 추천 상황. 상황을 누르면 단계 1/N, 명령어, 설명, 예상 결과, 위험 경고, "터미널에 넣기", "했어요", "이전".
- 터미널에 넣기: `terminal.sendText(명령어, false)` (Enter 안 침). `danger` 단계는 모달로 한 번 더 확인.
  - 보안 검사 (v0.9, FR-028): Webview가 보낸 `scenarioId`, `stepIndex`, `command`를 확장이 지금 만든 안내 명령어와 **글자 하나까지 같은지** 비교해서 같을 때만 넣음. 빈 명령, 1000자 초과, 줄바꿈·탭·ESC 같은 제어문자(C0/C1)는 막음. 신뢰하지 않는 작업 공간(`workspace.isTrusted`가 false)에서는 넣지 않음.
  - 이 검사가 모든 셸 공격을 막는다는 뜻은 아님. 남은 검토: 아이디·저장소 이름으로 채운 값의 셸 특수문자, 복사(clipboard) 경로, 터미널에 이미 쳐 둔 글자.
  - Windows PowerShell 5.1은 `&&`를 몰라서 `git add . && git commit ...`이 에러남. 이어진 명령은 단계를 나누기로 함 (수정 전).
- Webview 보안 (v0.9): CSP nonce는 `crypto.randomBytes(32)`, 화면 글자 JSON 속 `<`는 `\u003c`로 바꿈. 바깥 링크는 `https://github.com`만, 주소 속 아이디/비밀번호가 있으면 안 엶.
- `{아이디}`, `{저장소}`는 로그인 아이디와 origin 주소(github.com/아이디/저장소)로 채움. origin이 없으면 `{저장소}`는 열린 폴더 이름. 없으면 예시 글자 (`src/lib/github.ts`의 `fill` 재사용).
- GitHub 로그인: `vscode.authentication.getSession('github', ['read:user'])`. 토큰은 저장하지 않음. 로그인한 상태로 AI에게 물을 때만 `Authorization: Bearer`로 `/api/ask`에 보내고, 서버는 `GET api.github.com/user`로 본인 확인만 하고 버림 (5-4). **토큰은 공식 주소 `https://git-navigator-hazel.vercel.app`(origin이 정확히 같을 때)에만 보냄** (v0.9).
- AI 질문: 설정 `gitNavigator.siteUrl`(기본값 https://git-navigator-hazel.vercel.app) + `/api/ask`. 확장(Node)에서 호출하므로 키는 서버에만.
  - 허용 주소 (v0.9): 공식 주소, 또는 개발용 `http://localhost`, `http://127.0.0.1`(토큰 안 보냄)만. 다른 https 주소, 주소 속 아이디/비밀번호, 공식 주소를 흉내 낸 주소는 막음. `fetch`는 `redirect: 'error'`(다른 곳으로 넘기면 실패), 30초 시간 제한.
  - 질문은 1~1000자. Git 상태 요약은 `gitNavigator.sendRepoState`가 켜져 있을 때만 `repo`로 보냄. **기본값 꺼짐(v0.9, 전에는 켜짐)**. 두 설정 모두 `scope: application`(작업 공간 설정 파일로 못 바꾸게).
  - 주의: 패널의 체크박스를 누르면 확장이 `sendRepoState` 설정을 바꿈. 이것이 동의 흐름으로 충분한지, 작업 공간 설정 제한이 실제로 되는지는 아직 확인 안 함.
- 화면 글자(버튼, 상태 문구)는 `extension/src/texts.ts`에만. 
- 배포: `npm run package`로 `.vsix` 만들기 → VS Code 마켓플레이스 관리 페이지(marketplace.visualstudio.com/manage)에 publisher `chuyejinn`, 이름 `git-navigator-kr`(마켓 확장 ID `chuyejinn.git-navigator-kr`, `git-navigator`는 이미 다른 사람이 써서)로 직접 업로드 (토큰 없이 웹 업로드). 마켓용 `extension/README.md`(이미지는 GitHub raw https 주소), `CHANGELOG.md`, `LICENSE`(MIT), 아이콘은 PNG 128px. 새 버전은 `version`을 올리고 같은 화면에서 Update.

## 5-4. GitHub 로그인 (선택, FR-022·FR-024)
- 목적: 공용 와이파이에서도 사람마다 하루 질문 수를 따로, 더 많이 세기. 로그인 안 해도 모든 기능 동작.
- 웹: GitHub OAuth App. 서버 함수 `api/auth.ts` 하나가 처리 (브라우저는 Supabase·GitHub 토큰을 만지지 않음)
  - `GET /api/auth?step=login&back=#/...` → 무작위 `state`를 HttpOnly 쿠키(`gn_state`, 10분)에 두고 GitHub 로그인 화면으로. scope는 비워서 공개 프로필만
  - `GET /api/auth?code&state` (callback) → state가 쿠키와 같은지 확인 → 서버에서 code를 토큰으로 바꿈 → `GET api.github.com/user`로 번호·아이디 확인 → 토큰은 버리고 `gn_session` 쿠키(HttpOnly, SameSite=Lax, https면 Secure, 30일)에 `{id, login, exp}` + HMAC 서명(`SESSION_SECRET`) → `back` 화면으로. 실패하면 `/?login=fail#/...`
  - `GET /api/auth?step=me` → `{ enabled, login, limit, loginLimit }`, `POST /api/auth?step=logout` → 쿠키 지우기
  - `back`은 `#/영문·숫자·-/`만 허용 (다른 사이트로 보내지 못하게)
- 웹 화면: 위쪽 막대 오른쪽에 "GitHub 로그인" 버튼(`src/components/LoginButton.tsx`). 로그인하면 내 GitHub 사진 + 아이디, 누르면 하루 질문 수와 로그아웃. AI 질문 칸에는 하루 몇 번까지인지만 글로 보여 줌
- 확장: VS Code 로그인 토큰을 `Authorization: Bearer`로 보냄 → 서버가 GitHub에 확인 (5-3)
- `/api/ask`는 Bearer → 쿠키 순으로 확인하고, 안 되면 로그인 안 한 것처럼 처리 (`api/_session.ts`)
- 환경변수: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET` (셋 다 있어야 로그인 켜짐), 선택 `LOGIN_DAILY_LIMIT`(60), `SITE_URL`(callback 주소 고정)
- GitHub OAuth App의 callback 주소: `https://사이트주소/api/auth` (미리보기 주소에서는 로그인 안 됨)

## 6. 화면 흐름
Home(인사 + 한 줄 비유 + 검색창 + 자주 막히는 곳 버튼 4개(`home.json`의 `chip`), 이어서 하기 카드(주의 상황은 맨 마지막에 추천), 나의 Git 지도, AI·확장 카드. 지도 계산은 `src/lib/journey.ts`, 상황 짧은 이름은 `scenarios.json`의 `short`) → 큰 그림 / 헷갈리는 쌍 / 상황 카드 → Guide(단계 1/N, 복사, "했어요", 이전, 에러 펼치기, AI에게 묻기) → 완료 화면
상단 메뉴: 홈 / 큰 그림 / 용어 비교 / 길찾기 / 실무 규칙 / 용어 / AI 질문, 오른쪽에 밝기 버튼과 GitHub 로그인

### 6-1. 밝은/어두운 화면 (FR-025)
- `<html data-theme="light|dark">`. 색은 `src/style.css`의 CSS 변수만 바꿈 (`:root[data-theme='dark']`).
- 고른 값은 localStorage `git-navigator:theme`. 없으면 컴퓨터 설정(`prefers-color-scheme`).
- 화면이 깜빡이지 않게 `index.html`의 짧은 스크립트가 그리기 전에 정함 (`src/lib/theme.ts`와 같은 규칙).
- 글자 대비는 WCAG AA(4.5:1) 이상, 밝은/어두운 둘 다 axe 검사 통과.

## 7. 완료 기준 (월요일)
- [ ] 큰 그림 지도, 비교 카드 8개, 퀴즈 동작
- [ ] 8개 상황(실무 체험 포함) 모두 끝까지 진행 가능
- [ ] 복사 버튼, 진행률 저장 동작
- [ ] AI 질문이 지금 단계 맥락으로 답함
- [ ] 휴대폰 화면에서 깨지지 않음
- [ ] AI 질문이 ask_logs에 저장되고, 하루 한도를 넘으면 막힘 (v0.9 운영값: 비로그인 4번째)
- [ ] Vercel 주소로 접속 가능
- [ ] GitHub 아이디 없이도, 넣고도 첫 push 안내가 끝까지 동작
- [ ] 친구 1명 이상 테스트

## 8. 완료 기준 (v0.5, VS Code 확장)
- [ ] `extension`에서 `npm test`, `npm run build` 통과
- [ ] `.vsix` 설치 후 패널이 뜨고, 폴더 상태에 맞는 상황이 맨 위에 추천됨
- [ ] 터미널에 넣기가 Enter 없이 들어가고, 위험 명령어는 확인을 받음
- [ ] 로그인 없이도, 로그인하고도 안내가 끝까지 동작
- [ ] `siteUrl`을 넣으면 AI 질문이 답함

## 9. 완료 기준 (v0.7, 리디자인)
- [x] 홈에서 이어서 하기 버튼이 진행 중인 단계로 바로 감
- [x] 나의 Git 지도에 완료/진행 중/주의 표시가 보임
- [x] 밝기 버튼으로 바꾸고 새로고침해도 유지, 처음엔 컴퓨터 설정을 따라감
- [x] 밝은/어두운 화면 모두 axe 접근성 검사(WCAG 2 AA) 위반 0
- [x] 휴대폰(390px) 화면에서 깨지지 않음
- [x] 버튼을 누르거나 검색하면 결과로 화면이 옮겨 가고 제목에 초점이 감
- [x] 홈의 "처음 올리기" 명령어만 따라 해도 push까지 됨 (cd, remote add 포함)
- [x] 실무 규칙의 커밋 메시지 종류(feat, fix 등)를 누르면 위 터미널 예시가 그 종류로 바뀜

## 10. 완료 기준 (v0.9, 보안·비용 방어)
- [x] 루트 `npm test` 111개 통과 (11개 파일, 확장 테스트 포함)
- [x] `extension`에서 `npm test`, `npm run build` 통과
- [x] DB·키·예약 오류면 503이고 OpenAI를 부르지 않음 (단위 테스트, mock)
- [x] `reserve_ask` 생성, service_role만 실행, 같은 기기 4번째 거절 (Supabase에서 직접 실행)
- [x] 토큰은 공식 주소에만, localhost는 토큰 없이, 사칭 주소 차단 (단위 테스트)
- [ ] 동시 요청 실측, 배포 환경에서 전체 하루·한 달 한도 확인
- [ ] 위험 확인 창, 신뢰하지 않는 작업 공간 차단을 실제 VS Code에서 확인
- [ ] PowerShell 5.1에서 `&&` 명령어를 단계로 나누기
- [ ] 개인정보 안내 문구 (FR-029)
- [x] 보안 경고 문구를 `extension/src/texts.ts`로 옮기기
- [x] `git-navigator-kr-1.0.1.vsix` 만들고 내용 확인 (11개 파일, 키 없음, 공식 주소·리다이렉트 차단·작업 공간 신뢰 검사 포함, 상태 보내기 기본 false)
- [x] 마켓플레이스에 1.0.1 업로드 (사용자 확인)
- [ ] 이 코드로 Vercel 재배포 (사용자 승인 후)
