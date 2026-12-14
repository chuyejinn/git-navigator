# Git 네비게이터

Git을 처음 쓰는 사람을 위한 길찾기 웹사이트. 하고 싶은 일을 고르면 명령어를 한 단계씩 안내하고, 막히면 AI에게 물어볼 수 있어요.

- [PRD.md](PRD.md): 왜, 무엇을 만드는지
- [SPEC.md](SPEC.md): 어떻게 만드는지
- [CONTENT.md](CONTENT.md): 개념, 비교, 실무 흐름 콘텐츠
- [extension/](extension/README.md): VS Code 확장 (내 폴더 Git 상태를 보고 안내)

## 로컬에서 실행
```bash
npm install
cp .env.example .env   # 그다음 .env 파일에 OPENAI_API_KEY 직접 입력
npm run dev            # AI 질문까지 동작
npm test
```

## 배포 (Vercel + Supabase)
1. **Supabase**: supabase.com에서 새 프로젝트 → SQL Editor에 `supabase/schema.sql` 붙여넣고 Run
   → Project Settings > API에서 `Project URL`, `service_role` 키 확인
2. **Vercel**: vercel.com → Add New Project → 이 GitHub 저장소 Import
3. Environment Variables에 넣기 (`.env.example` 참고)
   - `OPENAI_API_KEY`, `OPENAI_MODEL`(선택, 기본 gpt-5.4-mini)
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DAILY_LIMIT`(선택, 기본 30)
4. Deploy. 이후 main에 push하면 자동 배포

> 비밀 키는 채팅, 코드, 커밋에 절대 넣지 마세요. Vercel 설정 화면에만 넣어요.
