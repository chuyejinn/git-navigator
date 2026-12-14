# Git 네비게이터

**Git을 처음 쓰는 사람을 위한 길찾기.** 지금 열린 폴더의 Git 상태를 읽어서 "다음에 뭘 해야 하는지" 추천하고, 따라 칠 명령어를 쉬운 말로 한 단계씩 알려 줘요.

> A beginner-friendly Git guide (Korean). It reads your folder's Git state, recommends what to do next, and walks you through each command step by step.

![추천 화면과 단계 안내](https://raw.githubusercontent.com/chuyejinn/git-navigator/main/docs/images/extension-demo.gif)

## 이런 분께 좋아요
- `git push` 했더니 rejected가 떠서 뭘 해야 할지 모를 때
- 명령어는 외웠는데 "지금 내 상황"에 뭘 쳐야 할지 헷갈릴 때
- 조별과제에서 브랜치, PR, 충돌이 처음일 때

## 할 수 있는 것
| 기능 | 설명 |
|---|---|
| 지금 상태 한 줄 | 브랜치, 고친 파일 수, 올릴 커밋, 받을 커밋, 충돌 |
| 할 일 추천 | 충돌 → 저장소 없음 → GitHub 연결 없음 → 받을 커밋 → 고친 파일 순서로 판단해서 맞는 상황을 맨 위에 |
| 단계 안내 | 명령어, 10살도 이해할 설명, 성공하면 보이는 화면, 자주 나는 에러 |
| 터미널에 넣기 | 안내에 나온 명령어만 터미널에 넣어요. **Enter는 직접** 눌러야 실행돼요. 기록을 지우는 명령어는 한 번 더 물어봐요. 신뢰하지 않는 폴더에서는 넣지 않아요 |
| GitHub 로그인 (선택) | VS Code 기본 로그인 창을 써요. 명령어의 `{아이디}` 자리를 채우고, AI 질문을 계정별로 세서 더 많이 물어볼 수 있어요 |
| AI 선배에게 묻기 | 막힌 단계를 함께 보내서 쉬운 말로 답을 받아요. 폴더 상태 요약(브랜치, 파일 수 등, 파일 내용 없음)은 **직접 켰을 때만** 보내요. 하루 질문 수 제한이 있어요 |

![상황 추천](https://raw.githubusercontent.com/chuyejinn/git-navigator/main/docs/images/extension-recommend.png)
![단계 안내](https://raw.githubusercontent.com/chuyejinn/git-navigator/main/docs/images/extension-step.png)

## 시작하기
1. 설치 후 왼쪽 막대의 **Git 네비게이터** 아이콘을 눌러요.
2. 프로젝트 폴더를 열면 지금 상태와 추천 상황이 보여요.
3. 상황을 누르고 단계를 따라가요. 명령어는 **터미널에 넣기** → 터미널에서 Enter.

## 안전하게 만들었어요
- 비밀번호나 토큰을 입력받지 않아요. 로그인은 VS Code 기본 창만 써요.
- 명령어를 대신 실행하지 않아요. 항상 내가 Enter를 눌러요.
- AI에 보내는 건 질문과 지금 단계예요. 폴더 상태 요약은 설정 `gitNavigator.sendRepoState`를 켰을 때만 보내요 (기본 꺼짐).
- 로그인 정보는 공식 서버에만 보내요. 다른 주소로 바꾸거나 넘기면 보내지 않아요.
- 서버에는 질문과 답, 그리고 원래 값을 알 수 없게 바꾼(해시) 기기·IP·계정 번호가 하루 횟수를 세려고 저장돼요.
- 로그인했을 때 서버는 GitHub에 "누구세요?"만 확인하고 토큰을 저장하지 않아요.

## 설정
| 설정 | 기본값 | 설명 |
|---|---|---|
| `gitNavigator.siteUrl` | `https://git-navigator-hazel.vercel.app` | AI 질문을 보낼 서버. 공식 서버와 내 컴퓨터(localhost) 개발 주소만 돼요 |
| `gitNavigator.sendRepoState` | `false` | AI 질문에 폴더 상태 요약 함께 보내기 |

## 더 보기
- 웹사이트: https://git-navigator-hazel.vercel.app (같은 안내를 브라우저에서)
- 소스 코드, 문제 신고: https://github.com/chuyejinn/git-navigator
