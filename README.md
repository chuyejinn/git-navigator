# Git 네비게이터

[![CI](https://github.com/chuyejinn/git-navigator/actions/workflows/ci.yml/badge.svg)](https://github.com/chuyejinn/git-navigator/actions/workflows/ci.yml)

**Git을 처음 쓰는 사람을 위한 길찾기 서비스.** 하고 싶은 일을 고르면 따라 칠 명령어를 한 단계씩 쉬운 말로 안내하고, 막히면 AI 선배에게 물어볼 수 있어요.

- 웹사이트: **https://git-navigator-hazel.vercel.app**
- VS Code 확장: 내 폴더의 Git 상태를 읽고 지금 할 일을 추천 ([extension/](extension/README.md))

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
- **하루 질문 수 3단계**: 로그인하면 계정당 60번, 아니면 기기 번호당 30번 + 같은 와이파이 300번. 기록은 해시만 저장해요 (`api/ask.ts`, `api/_session.ts`).
- **간단한 RAG**: 질문과 비슷한 사이트 안내를 단어 겹침(TF-IDF 비슷한 점수)으로 3개 찾아 근거로 붙여서, AI가 사이트 내용과 다른 말을 지어내지 않게 해요 (`src/lib/retrieve.ts`).
- **추천 규칙**: 충돌 → 저장소 없음 → 원격 없음 → 받을 커밋 → 고친 파일·안 올린 커밋 → main에서 깨끗함 순서로 판단하는 순수 함수 (`extension/src/recommend.ts`, 테스트 포함).

## 기술 선택

| 부분 | 선택 | 이유 |
|---|---|---|
| 화면 | React 19 + Vite + TypeScript | 진행률 같은 상태 관리가 쉽고 빌드가 빠름. 라우터 없이 해시 라우팅으로 단순하게 |
| 서버 | Vercel 서버리스 함수 | API 키를 숨길 작은 서버 하나만 필요. 화면과 함께 배포 |
| AI | OpenAI (`gpt-5.4-mini`, 환경변수로 변경) | 빠르고 저렴, 짧고 쉬운 답에 충분 |
| DB | Supabase | 질문 기록과 하루 제한(기기당 30번, 공용 와이파이용 IP당 300번). 원래 값 대신 해시만 저장. 없으면 건너뛰고 질문은 동작 |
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
cp .env.example .env   # .env에 OPENAI_API_KEY 직접 입력 (커밋 금지)
npm run dev            # http://localhost:5173, AI 질문까지 동작
npm test               # 웹 + 확장 로직 테스트
npm run build
```

VS Code 확장:
```bash
cd extension
npm install
npm test
npm run package        # git-navigator-kr-x.y.z.vsix 생성 → VS Code에서 "VSIX에서 설치"
```

## 배포

1. **Vercel**: Add New Project → 이 저장소 Import → Environment Variables에 `OPENAI_API_KEY` (선택: `OPENAI_MODEL`) → Deploy. 이후 main에 push하면 자동 배포
2. **Supabase (선택)**: SQL Editor에 `supabase/schema.sql` 실행 → Vercel에 `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (선택: `DAILY_LIMIT`, `IP_DAILY_LIMIT`) 추가
3. **GitHub 로그인 (선택)**: GitHub → Settings → Developer settings → OAuth Apps → New. Homepage는 사이트 주소, Authorization callback URL은 `사이트주소/api/auth` → Vercel에 `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET`(긴 무작위 글자) 추가 (선택: `LOGIN_DAILY_LIMIT`)

> 비밀 키는 채팅, 코드, 커밋에 절대 넣지 마세요. Vercel 설정 화면에만 넣어요.

## 문서

- [PRD.md](PRD.md): 왜, 무엇을 만드는지
- [SPEC.md](SPEC.md): 어떻게 만드는지
- [CONTENT.md](CONTENT.md): 개념, 비교, 실무 흐름 콘텐츠
