# Git 네비게이터

[![CI](https://github.com/chuyejinn/git-navigator/actions/workflows/ci.yml/badge.svg)](https://github.com/chuyejinn/git-navigator/actions/workflows/ci.yml)

**Git을 처음 쓰는 사람을 위한 길찾기 서비스.** 하고 싶은 일을 고르면 따라 칠 명령어를 한 단계씩 쉬운 말로 안내하고, 막히면 AI 선배에게 물어볼 수 있어요.

- 웹사이트: **https://git-navigator-hazel.vercel.app**
- VS Code 확장: 내 폴더의 Git 상태를 읽고 지금 할 일을 추천 ([마켓플레이스](https://marketplace.visualstudio.com/items?itemName=chuyejinn.git-navigator-kr), [extension/](extension/README.md))

![홈 화면](docs/images/web-home.png)

## 왜 만들었나

수업에서 Git을 배워도 막상 과제를 올리려 하면 **"지금 뭘 쳐야 하지?"**에서 멈춰요. 검색하면 답이 길고 내 상황과 달라서, 잘못 치면 코드가 날아갈까 봐 무서워요. 그래서 **상황에서 출발하는 안내**를 만들었어요.

| 문제 | 해결 |
|---|---|
| 명령어가 많고 이름이 어려움 | "하고 싶은 일" 8가지로 고르면 명령어가 순서대로 나옴 |
| 검색 결과가 내 상황과 다름 | VS Code 확장이 **내 폴더 상태를 읽고** 맞는 상황을 추천 |
| 잘못 칠까 봐 무서움 | 기록을 지우는 명령어는 빨간 경고 + 한 번 더 확인. 확장은 Enter를 대신 치지 않음 |
| 비슷한 용어(commit/push 등)가 헷갈림 | 비교 카드 8쌍 + OX 퀴즈, 모든 개념을 "조별과제 보고서" 비유 하나로 설명 |
| 에러가 나면 막힘 | 단계마다 자주 나는 에러, 그래도 막히면 지금 단계를 알고 있는 AI에게 질문 |

## 화면

| 단계별 안내 | 용어 비교 + 퀴즈 |
|---|---|
| ![단계 안내](docs/images/web-guide.png) | ![용어 비교](docs/images/web-compare.png) |

| AI 질문 | 휴대폰 |
|---|---|
| ![AI 질문](docs/images/web-ask.jpg) | <img src="docs/images/web-mobile.png" width="260" alt="휴대폰 화면"> |

### VS Code 확장

| 상태 보고 추천 | 따라 하기 |
|---|---|
| <img src="docs/images/extension-recommend.png" width="320" alt="추천"> | <img src="docs/images/extension-demo.gif" width="320" alt="확장 데모"> |

## 구조

```mermaid
flowchart LR
  subgraph 사용자
    W["웹사이트<br/>React SPA"]
    X["VS Code 확장<br/>Webview 패널"]
  end
  D[("src/data/*.json<br/>상황·단계·용어")]
  G["VS Code 내장 Git API"]
  A["/api/ask<br/>Vercel 함수"]
  O["OpenAI"]
  S[("Supabase<br/>질문 기록·하루 제한")]

  D --> W
  D --> X
  G -->|"브랜치, 고친 파일, ahead·behind"| X
  W -->|"질문 + 지금 단계"| A
  X -->|"질문 + 지금 단계 + 폴더 상태 요약"| A
  A -->|"비슷한 안내 찾기 (RAG)"| D
  A --> O
  A --> S
```

- **내용은 한 곳에만**: 상황·단계·용어는 `src/data/*.json`. 웹사이트와 확장이 같은 파일을 읽어서, 문구 하나 고치면 둘 다 바뀌어요.
- **키는 서버에만**: OpenAI·Supabase 키는 Vercel 환경변수에만 있고, 브라우저와 확장은 항상 `/api/ask`를 거쳐요.
- **AI 비용 방어**: OpenAI를 부르기 **전에** Supabase 함수 `reserve_ask`가 한도를 세고 자리를 잡아요. 운영값은 비로그인 하루 3번, 로그인 10번, 같은 와이파이 30번, 서비스 전체 하루 100번·한 달 1000번. DB나 키 확인이 안 되면 질문을 막아요(fail closed). 기록은 해시만 저장 (`api/ask.ts`, `supabase/schema.sql`, [DECISION.md](DECISION.md) D-1~D-3).
- **확장 보안**: GitHub 토큰은 공식 서버에만 보내고, 터미널에는 안내 명령어와 똑같은 것만 넣어요. Git 상태 요약은 켰을 때만 보내요(기본 꺼짐) ([DECISION.md](DECISION.md) D-4~D-6).
- **간단한 RAG**: 질문과 비슷한 사이트 안내를 단어 겹침(TF-IDF 비슷한 점수)으로 3개 찾아 근거로 붙여서, AI가 사이트 내용과 다른 말을 지어내지 않게 해요 (`src/lib/retrieve.ts`).
- **추천 규칙**: 충돌 → 저장소 없음 → 원격 없음 → 받을 커밋 → 고친 파일·안 올린 커밋 → main에서 깨끗함 순서로 판단하는 순수 함수 (`extension/src/recommend.ts`, 테스트 포함).

## 기술 선택

| 부분 | 선택 | 이유 |
|---|---|---|
| 화면 | React 19 + Vite + TypeScript | 진행률 같은 상태 관리가 쉽고 빌드가 빠름. 라우터 없이 해시 라우팅으로 단순하게 |
| 서버 | Vercel 서버리스 함수 | API 키를 숨길 작은 서버 하나만 필요. 화면과 함께 배포 |
| AI | OpenAI (`gpt-5.4-mini`, 환경변수로 변경) | 빠르고 저렴, 짧고 쉬운 답에 충분 |
| DB | Supabase (PostgreSQL 함수 + RLS) | 질문 기록과 사용량 예약. 잠금으로 동시 요청도 한 줄로 세움. 원래 값 대신 해시만 저장. 없으면 AI 질문은 막고 나머지 기능은 동작 |
| 확장 | VS Code Webview + 내장 Git API | git을 직접 실행하지 않고 VS Code가 이미 아는 상태만 읽음 |
| 로그인 | GitHub OAuth(웹, 서버 함수 + 서명 쿠키) / VS Code 기본 GitHub 로그인(확장), 선택 | 비밀번호를 받지 않고, 토큰은 본인 확인 뒤 바로 버림. 공용 와이파이에서도 계정별로 질문 수를 셈 |
| 테스트 | Vitest + GitHub Actions | PR마다 웹·확장 테스트와 빌드를 자동 실행 |

## 직접 써 보며 고친 것

확장을 연습 폴더에서 처음부터 끝까지 따라 해 보며 찾은 문제를 바로 고쳤어요.

- 성공해도 아무것도 안 나오는 명령어(`git branch -M`, `git remote add` 등)에 "조용하면 성공" 안내가 없어서 헷갈림 → 5곳 추가
- 예시 커밋 번호(`a1b2c3d`)를 그대로 쳐서 에러 → `커밋번호` 자리로 바꾸고 찾는 법 안내
- `--amend`를 push 뒤에 실행해 내 것과 GitHub 것이 달라진 상태 → 확장이 "서로 달라요"를 따로 알려 주도록 추가
- vim 편집 화면에서 나오는 법을 몰라 멈춤 → `~` 표시로 알아보는 법과 `:wq` 안내

## AI와 협업한 방식

이 프로젝트는 **Claude(AI)와 페어 프로그래밍**으로 만들었어요. 커밋의 `Co-Authored-By: Claude`가 그 기록이에요. 역할은 이렇게 나눴어요.

| 내가 한 일 | AI가 한 일 |
|---|---|
| 문제 정의, PRD·SPEC 작성, 기능 우선순위 결정 | PRD·SPEC에 맞춘 코드 작성과 테스트 |
| 선택지 중 결정 (예: 브라우저 확장 대신 VS Code 확장, 로그인 대신 기기 번호 먼저) | 선택지와 장단점 정리, 추천 |
| 연습 폴더에서 처음부터 끝까지 직접 써 보며 문제 찾기 | 찾은 문제의 원인 분석과 수정 |
| Vercel·Supabase 계정, 비밀 키 관리 | 키를 코드에 넣지 않는 구조 설계 |

AI가 짠 코드도 테스트와 CI를 통과해야 합쳤고, 화면은 직접 확인했어요. 예를 들어 "공용 와이파이에서 여러 명이 하루 제한을 나눠 쓴다"는 문제는 제가 질문하다가 발견했고, 기기 번호 방식으로 고쳤어요.

## 실행

```bash
npm install
cp .env.example .env   # .env에 키 직접 입력 (커밋 금지)
npm run dev            # http://localhost:5173
                       # AI 질문은 OPENAI_API_KEY + SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY가 모두 있어야 동작
npm test               # 웹 + 확장 로직 테스트
npm run build
```

VS Code 확장:
```bash
cd extension
npm install
npm test
npm run build
npm run package        # git-navigator-kr-x.y.z.vsix 생성 → VS Code에서 "VSIX에서 설치"
```

확장을 고치면서 바로 써 보려면 루트 폴더를 VS Code로 열고 **F5** (`.vscode/launch.json`의 "Run Git Navigator Extension"). 새 창(Extension Development Host)에서 연습용 Git 폴더를 열어 확인해요.

환경변수 (`.env.example` 참고, 값은 Vercel/`.env`에만):

| 변수 | 필수 | 뜻 |
|---|---|---|
| `OPENAI_API_KEY` | AI 질문에 필수 | OpenAI 키 |
| `OPENAI_MODEL` | 선택 | 기본 `gpt-5.4-mini` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | AI 질문에 필수 | 기록·사용량 예약 (서버에서만) |
| `DAILY_LIMIT`, `LOGIN_DAILY_LIMIT`, `IP_DAILY_LIMIT` | 선택 | 하루 한도 (기본 30 / 60 / 300, 운영 3 / 10 / 30) |
| `GLOBAL_DAILY_LIMIT`, `GLOBAL_MONTHLY_LIMIT` | 선택 | 서비스 전체 한도 (기본 100 / 1000) |
| `IP_SALT` | 선택 | IP·기기 해시용 소금값. 운영에서는 바꾸기 권장 |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET` | 선택 | 웹 GitHub 로그인 (셋 다 있어야 켜짐) |

## 배포

1. **Supabase (AI 질문에 필수)**: SQL Editor에 `supabase/schema.sql` 전체 실행 (표 + `reserve_ask` 함수 + 권한)
2. **Vercel**: Add New Project → 이 저장소 Import → Environment Variables에 위 표의 필수 값과 한도 값 → Deploy. 이후 main에 push하면 자동 배포
3. **GitHub 로그인 (선택)**: GitHub → Settings → Developer settings → OAuth Apps → New. Homepage는 사이트 주소, Authorization callback URL은 `사이트주소/api/auth` → Vercel에 `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET`(긴 무작위 글자) 추가 (선택: `LOGIN_DAILY_LIMIT`)

> 비밀 키는 채팅, 코드, 커밋에 절대 넣지 마세요. Vercel 설정 화면에만 넣어요.

## 지금 상태와 알려진 한계 (2026-12-14)

| 항목 | 상태 |
|---|---|
| 웹사이트 | 배포됨 |
| 마켓플레이스 | 1.0.0 배포됨 |
| v0.9 보안·비용 방어 코드 | 웹 배포됨(실제 AI 질문 확인). 확장 1.0.1 `.vsix` 준비, 마켓 업로드 전 |
| Supabase `reserve_ask` 함수, 권한 | 적용됨 (SQL 실행 결과 확인) |
| 테스트 | 루트 111개(확장 포함), 확장 단독 28개 통과 |
| 동시 요청 실측, 전체 하루·한 달 한도 실제 검증 | 아직 |
| 위험 확인 창, 신뢰하지 않는 작업 공간 차단 실제 확인 | 아직 |
| Windows PowerShell 5.1에서 `&&` 명령어 | 에러 확인, 단계 나누기 수정 전 |
| 개인정보 안내 문구 | 추가 필요 |
| 의존성 | 루트 실행용 High 2개(`@fastify/busboy`, `undici` 경로) 검토 중, 확장 실행용 0개 |

- 질문 **횟수** 한도는 **금액** 한도가 아니에요. 실제 비용은 질문·답 길이와 모델 가격에 따라 달라요.
- AI 질문에 저장되는 것: 질문, 답, 지금 단계, 해시로 바꾼 IP·기기·GitHub 번호. GitHub 토큰, 아이디는 저장하지 않아요.

## 문서

- [PRD.md](PRD.md): 왜, 무엇을 만드는지
- [SPEC.md](SPEC.md): 어떻게 만드는지
- [DECISION.md](DECISION.md): 보안·비용 관련 결정과 검증 기록
- [CONTENT.md](CONTENT.md): 개념, 비교, 실무 흐름 콘텐츠
