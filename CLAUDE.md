# Git 네비게이터

Git 초보자가 상황을 고르면 명령어를 단계별로 안내하고, 막히면 AI에게 묻는 웹사이트.
자세한 내용: PRD.md (왜·무엇), SPEC.md (어떻게).

## 명령어
- 개발: `npm run dev` (`.env`에 키가 있으면 AI 질문 `/api/ask`도 동작)
- 테스트: `npm test`
- 빌드: `npm run build`

## 규칙
- 안내 문구는 10살도 이해할 쉬운 말. 비유는 조별과제 보고서 하나만 (CONTENT.md 1-1 대응표).
- 상황과 단계 내용은 `src/data/scenarios.json`에만. 컴포넌트에 문구를 직접 쓰지 않기.
- 되돌리기, 강제 push 등 기록을 지우는 명령어는 반드시 `danger: true`.
- 비밀 키(`OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)는 환경변수에만. 코드, 커밋, 로그에 절대 넣지 않기.
- 브라우저에서 OpenAI, Supabase를 직접 부르지 않기. 항상 `/api/ask`를 거치기.
- 기능 하나 끝나면 테스트 돌리고 SPEC.md 완료 기준 체크.
- PRD/SPEC에 없는 기능은 추가하지 말고 먼저 물어보기.
