# Git 네비게이터

Git 초보자가 상황을 고르면 명령어를 단계별로 안내하고, 막히면 AI에게 묻는 웹사이트.
자세한 내용: PRD.md (왜·무엇), SPEC.md (어떻게), DECISION.md (보안·비용 결정과 검증 기록).

## 명령어
- 개발: `npm run dev` (`.env`에 키가 있으면 AI 질문 `/api/ask`도 동작)
- 테스트: `npm test`
- 테스트 하나만: `npx vitest run tests/data.test.ts` (이름으로: `-t '상황 8개'`)
- 빌드: `npm run build` (`tsc` 타입 검사 포함, 별도 lint 없음)
- AI 답변 평가: `npm run eval` (질문 50개를 로컬 `/api/ask`로 보내고 자동 채점. 실제 사용량에 세어짐. `eval/README.md`)
- VS Code 확장: `cd extension && npm install && npm test && npm run package` (`.vsix` 생성)

## 구조
- Vite + React 19 SPA. 라우터 라이브러리 없이 `src/lib/route.ts`의 해시 라우팅(`#/guide/first-push`), 페이지 분기는 `src/App.tsx`.
- 화면 문구는 `src/data/*.json`(상황, 비교, 용어, 가이드, 홈) → `src/lib/data.ts`에서 `src/types.ts` 타입으로 읽음. `tests/data.test.ts`가 개수, id 중복, `danger` 표시를 검사하므로 데이터를 바꾸면 이 테스트도 확인.
- 진행률과 퀴즈 결과는 `src/lib/progress.ts`가 localStorage(`git-navigator:v1`)에 저장. 서버 계정 없음.
- AI 질문: 브라우저 `src/lib/ask.ts` → `POST /api/ask`(`api/ask.ts`, Vercel 함수) → OpenAI. 입력 검증과 시스템 프롬프트는 `src/lib/prompt.ts`에 있고 서버와 테스트가 함께 씀.
- Supabase(`supabase/schema.sql`)는 질문 기록과 사용량 예약용. `api/ask.ts`가 OpenAI를 부르기 **전에** RPC `reserve_ask`로 한도(`DAILY_LIMIT`, `LOGIN_DAILY_LIMIT`, `IP_DAILY_LIMIT`, `GLOBAL_DAILY_LIMIT`, `GLOBAL_MONTHLY_LIMIT`, 한국 시간 기준)를 세고 `pending` 줄을 넣은 뒤, 끝나면 `completed`/`failed`로 바꿈. 키·DB가 없거나 예약이 실패하면 503 (fail closed). 그래서 로컬에서 AI 질문을 쓰려면 `.env`에 Supabase 값도 필요.
- GitHub 로그인(선택, SPEC 5-4): 웹은 `api/auth.ts`(OAuth → 서명 쿠키 `gn_session`), 확장은 VS Code 토큰을 Bearer로. 확인은 `api/_session.ts`(`_`로 시작해서 Vercel 주소가 안 생김).
- 로컬 `npm run dev`에서는 `vite.config.ts`의 `localApi` 플러그인이 `api/ask.ts`를 직접 불러 `/api/ask`를 흉내냄. 새 환경변수를 추가하면 이 플러그인의 키 목록에도 넣기.
- `extension/`은 VS Code 확장(SPEC 5-3). F5(`.vscode/launch.json`)로 Extension Development Host 실행. 따로 package.json. 상황·단계는 `src/data/scenarios.json`, 자리 채우기는 `src/lib/github.ts`를 그대로 import. Git 상태는 VS Code 내장 Git API로만 읽고, 명령어는 터미널에 넣기만(Enter 안 침). 확장 화면 글자는 `extension/src/texts.ts`.
- `designs/`는 디자인 시안용 정적 HTML. 앱 빌드에 포함되지 않음.

## 규칙
- 안내 문구는 10살도 이해할 쉬운 말. 비유는 조별과제 보고서 하나만 (CONTENT.md 1-1 대응표).
- 상황과 단계 내용은 `src/data/scenarios.json`에만. 컴포넌트에 문구를 직접 쓰지 않기.
- 되돌리기, 강제 push 등 기록을 지우는 명령어는 반드시 `danger: true`.
- 비밀 키(`OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET`)는 환경변수에만. 코드, 커밋, 로그에 절대 넣지 않기.
- 브라우저에서 OpenAI, Supabase를 직접 부르지 않기. 항상 `/api/ask`를 거치기. (GitHub 공개 API는 키가 없어서 브라우저에서 직접 호출해도 됨, SPEC 5-2)
- GitHub 연동은 선택. 아이디가 없어도 모든 기능이 동작해야 하고, 비밀번호·토큰을 사용자에게 입력받지 않기. 로그인 토큰(OAuth, VS Code)은 서버가 본인 확인에만 쓰고 쿠키·DB·로그에 남기지 않기.
- 비용 방어는 fail closed 유지. 사용량을 확인할 수 없으면 OpenAI를 부르지 않기. 실패한 질문도 횟수에 넣기. `maxRetries: 0`, 출력 토큰 상한 유지. 횟수 한도를 금액 한도라고 쓰지 않기.
- `reserve_ask` 같은 DB 함수는 `security invoker`, `search_path = ''`, 실행 권한은 `service_role`에만. 새 표도 RLS 켜기.
- 확장의 GitHub 토큰은 공식 origin(`https://git-navigator-hazel.vercel.app`)에만 보내기. 허용 주소를 넓히지 않기. `redirect: 'error'` 유지.
- 확장이 터미널에 넣는 명령어는 지금 만든 안내 명령어와 정확히 같을 때만. 제어문자·1000자 초과 차단, 신뢰하지 않는 작업 공간 차단, Enter는 절대 대신 치지 않기.
- Git 상태 요약 전송(`sendRepoState`)은 기본 꺼짐 유지. 사용자에게 보내는 정보를 늘릴 때는 먼저 물어보기.
- 의존성은 `npm audit fix --force`, `--legacy-peer-deps` 금지. 필요한 패키지만 골라 올리고 테스트. lockfile 커밋.
- 기존 기능을 지우거나 바꾸지 않기. 보안 수정도 기존 테스트가 모두 통과해야 함.
- 기능 하나 끝나면 테스트 돌리고 SPEC.md 완료 기준 체크. 단위 테스트(mock) 통과와 실제 환경 확인을 구분해서 적고, 안 해 본 것을 "완료"라고 쓰지 않기.
- 배포(main 머지 → Vercel, 마켓플레이스 업로드), Supabase SQL 실행은 사용자 승인 뒤에만.
- PRD/SPEC에 없는 기능은 추가하지 말고 먼저 물어보기.
