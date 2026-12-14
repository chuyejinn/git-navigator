# Git 네비게이터

Git 초보자가 상황을 고르면 명령어를 단계별로 안내하고, 막히면 AI에게 묻는 웹사이트.
자세한 내용: PRD.md (왜·무엇), SPEC.md (어떻게).

## 명령어
- 개발: `npm run dev` (`.env`에 키가 있으면 AI 질문 `/api/ask`도 동작)
- 테스트: `npm test`
- 테스트 하나만: `npx vitest run tests/data.test.ts` (이름으로: `-t '상황 8개'`)
- 빌드: `npm run build` (`tsc` 타입 검사 포함, 별도 lint 없음)
- VS Code 확장: `cd extension && npm install && npm test && npm run package` (`.vsix` 생성)

## 구조
- Vite + React 19 SPA. 라우터 라이브러리 없이 `src/lib/route.ts`의 해시 라우팅(`#/guide/first-push`), 페이지 분기는 `src/App.tsx`.
- 화면 문구는 `src/data/*.json`(상황, 비교, 용어, 가이드, 홈) → `src/lib/data.ts`에서 `src/types.ts` 타입으로 읽음. `tests/data.test.ts`가 개수, id 중복, `danger` 표시를 검사하므로 데이터를 바꾸면 이 테스트도 확인.
- 진행률과 퀴즈 결과는 `src/lib/progress.ts`가 localStorage(`git-navigator:v1`)에 저장. 서버 계정 없음.
- AI 질문: 브라우저 `src/lib/ask.ts` → `POST /api/ask`(`api/ask.ts`, Vercel 함수) → OpenAI. 입력 검증과 시스템 프롬프트는 `src/lib/prompt.ts`에 있고 서버와 테스트가 함께 씀.
- Supabase(`supabase/schema.sql`)는 질문 기록과 하루 제한용. 기기 번호 해시별 `DAILY_LIMIT` + IP 해시별 `IP_DAILY_LIMIT`, GitHub 로그인하면 계정 해시별 `LOGIN_DAILY_LIMIT`. 환경변수가 없으면 건너뛰고 질문은 그대로 동작.
- GitHub 로그인(선택, SPEC 5-4): 웹은 `api/auth.ts`(OAuth → 서명 쿠키 `gn_session`), 확장은 VS Code 토큰을 Bearer로. 확인은 `api/_session.ts`(`_`로 시작해서 Vercel 주소가 안 생김).
- 로컬 `npm run dev`에서는 `vite.config.ts`의 `localApi` 플러그인이 `api/ask.ts`를 직접 불러 `/api/ask`를 흉내냄. 새 환경변수를 추가하면 이 플러그인의 키 목록에도 넣기.
- `extension/`은 VS Code 확장(SPEC 5-3). 따로 package.json. 상황·단계는 `src/data/scenarios.json`, 자리 채우기는 `src/lib/github.ts`를 그대로 import. Git 상태는 VS Code 내장 Git API로만 읽고, 명령어는 터미널에 넣기만(Enter 안 침). 확장 화면 글자는 `extension/src/texts.ts`.
- `designs/`는 디자인 시안용 정적 HTML. 앱 빌드에 포함되지 않음.

## 규칙
- 안내 문구는 10살도 이해할 쉬운 말. 비유는 조별과제 보고서 하나만 (CONTENT.md 1-1 대응표).
- 상황과 단계 내용은 `src/data/scenarios.json`에만. 컴포넌트에 문구를 직접 쓰지 않기.
- 되돌리기, 강제 push 등 기록을 지우는 명령어는 반드시 `danger: true`.
- 비밀 키(`OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET`)는 환경변수에만. 코드, 커밋, 로그에 절대 넣지 않기.
- 브라우저에서 OpenAI, Supabase를 직접 부르지 않기. 항상 `/api/ask`를 거치기. (GitHub 공개 API는 키가 없어서 브라우저에서 직접 호출해도 됨, SPEC 5-2)
- GitHub 연동은 선택. 아이디가 없어도 모든 기능이 동작해야 하고, 비밀번호·토큰을 사용자에게 입력받지 않기. 로그인 토큰(OAuth, VS Code)은 서버가 본인 확인에만 쓰고 쿠키·DB·로그에 남기지 않기.
- 기능 하나 끝나면 테스트 돌리고 SPEC.md 완료 기준 체크.
- PRD/SPEC에 없는 기능은 추가하지 말고 먼저 물어보기.
