import { describe as group, expect, it, vi } from 'vitest';
import { recommend } from '../src/recommend';
import { EMPTY, describe, parseGitHub, summarize, type GitState } from '../src/state';
import { askSite, askUrl } from '../src/ask';
import { filled, scenarios } from '../src/scenarios';

// 테스트용 Git 저장소 상태
const repo = (s: Partial<GitState>): GitState => ({
  ...EMPTY,
  folder: true,
  repo: true,
  branch: 'main',
  hasCommits: true,
  remoteUrl: 'https://github.com/me/hw.git',
  upstream: true,
  ...s,
});

const first = (s: GitState) => recommend(s)[0];

// 공식 AI 질문 서버
const SITE = 'https://git-navigator-hazel.vercel.app';

// ========================================
// 추천 규칙 (SPEC 5-3)
// ========================================

group('추천 규칙 (SPEC 5-3)', () => {
  it('폴더가 없으면 추천 없이 전체 목록', () => {
    const r = recommend(EMPTY);
    expect(r.every((p) => !p.reason)).toBe(true);
    expect(r).toHaveLength(8);
  });

  it('Git 저장소가 아니면 처음 올리기', () => {
    expect(first({ ...EMPTY, folder: true }).id).toBe('first-push');
  });

  it('원격이 없으면 처음 올리기', () => {
    expect(first(repo({ remoteUrl: undefined })).id).toBe('first-push');
  });

  it('충돌이 가장 먼저', () => {
    expect(
      first(repo({ conflicts: 2, changes: 3, behind: 1 })).id
    ).toBe('conflict');
  });

  it('받을 커밋이 있으면 받기', () => {
    expect(
      first(repo({ behind: 2, changes: 1 })).id
    ).toBe('get-code');
  });

  it('서로 달라졌으면 받기 + 따로 안내', () => {
    const p = first(repo({ ahead: 1, behind: 1 }));

    expect(p.id).toBe('get-code');
    expect(p.reason).toContain('서로 다른');

    expect(
      describe(repo({ ahead: 1, behind: 1 }))
    ).toContain('서로 달라요');
  });

  it('고친 파일이 있으면 다시 올리기', () => {
    expect(first(repo({ changes: 3 })).id).toBe('save-again');
  });

  it('안 올린 커밋이 있으면 다시 올리기', () => {
    expect(first(repo({ ahead: 1 })).id).toBe('save-again');
  });

  it('upstream 없이 커밋만 있으면 다시 올리기', () => {
    expect(first(repo({ upstream: false })).id).toBe('save-again');
  });

  it('main에서 깨끗하면 브랜치 만들기', () => {
    expect(first(repo({})).id).toBe('branch');
  });

  it('다른 브랜치에서 깨끗하면 실무 흐름', () => {
    expect(
      first(repo({ branch: 'feat/login' })).id
    ).toBe('team-flow');
  });

  it('모든 상황이 한 번씩, undo·setup은 맨 아래', () => {
    const ids = recommend(repo({ changes: 1 })).map((p) => p.id);

    expect(new Set(ids).size).toBe(8);
    expect(ids.slice(-2)).toEqual(['undo', 'setup']);
  });

  it('추천 id는 scenarios.json에 모두 있음', () => {
    const known = new Set(scenarios.map((s) => s.id));

    recommend(repo({})).forEach((p) =>
      expect(known.has(p.id)).toBe(true)
    );
  });
});

// ========================================
// Git 상태 읽기
// ========================================

group('상태 읽기', () => {
  it('GitHub 주소 해석', () => {
    expect(
      parseGitHub('https://github.com/me/hw.git')
    ).toEqual({
      owner: 'me',
      repo: 'hw',
    });

    expect(
      parseGitHub('git@github.com:me/my.repo.git')
    ).toEqual({
      owner: 'me',
      repo: 'my.repo',
    });

    expect(
      parseGitHub('https://github.com/me/hw')
    ).toEqual({
      owner: 'me',
      repo: 'hw',
    });

    expect(
      parseGitHub('https://gitlab.com/me/hw.git')
    ).toBeUndefined();

    expect(parseGitHub(undefined)).toBeUndefined();
  });

  it('상태 한 줄', () => {
    expect(
      describe(repo({ changes: 2, ahead: 1 }))
    ).toBe(
      '지금 브랜치: main · 고친 파일 2개 · 안 올린 커밋 1개'
    );

    expect(
      describe(repo({}))
    ).toContain('모두 올라가 있어요');
  });

  it('AI 요약에는 파일 이름 없이 숫자만', () => {
    const s = summarize(repo({ changes: 2 }));

    expect(s).toContain('고친 파일 수: 2');
    expect(s).toContain('github.com/me/hw');
  });
});

// ========================================
// 단계 채우기
// ========================================

group('단계 채우기', () => {
  it('{아이디}, {저장소} 자리를 채움', () => {
    const fp = filled({
      아이디: 'yejin',
      저장소: 'hw',
    }).find((s) => s.id === 'first-push')!;

    const text = JSON.stringify(fp);

    expect(text).toContain('github.com/yejin/hw');
    expect(text).not.toContain('{아이디}');
  });

  it('위험 표시는 그대로', () => {
    const before = scenarios.flatMap((s) =>
      s.steps.map((x) => !!x.danger)
    );

    const after = filled({}).flatMap((s) =>
      s.steps.map((x) => !!x.danger)
    );

    expect(after).toEqual(before);
  });
});

// ========================================
// AI 질문 및 인증 토큰 보안
// ========================================

group('AI 질문', () => {
  it('공식 서버와 localhost만 허용', () => {
    expect(askUrl(SITE)).toBe(`${SITE}/api/ask`);

    expect(
      askUrl('http://localhost:5173')
    ).toBe('http://localhost:5173/api/ask');

    expect(
      askUrl('http://127.0.0.1:5173')
    ).toBe('http://127.0.0.1:5173/api/ask');

    expect(
      askUrl('http://example.com')
    ).toBeUndefined();

    expect(
      askUrl('https://example.com')
    ).toBeUndefined();

    expect(
      askUrl('https://x.app')
    ).toBeUndefined();

    expect(askUrl('')).toBeUndefined();
    expect(askUrl('invalid')).toBeUndefined();
  });

  it('공식 서버를 사칭하는 주소 차단', () => {
    expect(
      askUrl(
        'https://git-navigator-hazel.vercel.app.example.com'
      )
    ).toBeUndefined();

    expect(
      askUrl(
        'https://git-navigator-hazel.vercel.app@example.com'
      )
    ).toBeUndefined();
  });

  it('URL에 인증 정보가 포함되면 차단', () => {
    expect(
      askUrl(
        'https://user:password@git-navigator-hazel.vercel.app'
      )
    ).toBeUndefined();
  });

  it('답을 돌려줌', async () => {
    const f = vi.fn(async () =>
      new Response(
        JSON.stringify({ answer: '좋아요' }),
        { status: 200 }
      )
    );

    await expect(
      askSite(
        SITE,
        { question: 'q' },
        f as unknown as typeof fetch
      )
    ).resolves.toBe('좋아요');

    expect(f).toHaveBeenCalledWith(
      `${SITE}/api/ask`,
      expect.objectContaining({
        method: 'POST',
        redirect: 'error',
      })
    );
  });

  it('공식 서버에만 GitHub 토큰을 전송함', async () => {
    const f = vi.fn(async () =>
      new Response(
        JSON.stringify({ answer: '네' }),
        { status: 200 }
      )
    );

    await askSite(
      SITE,
      { question: 'q' },
      f as unknown as typeof fetch,
      'test-token'
    );

    expect(f).toHaveBeenCalledWith(
      `${SITE}/api/ask`,
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-token',
        }),
        body: JSON.stringify({ question: 'q' }),
        redirect: 'error',
      })
    );
  });

  it('비로그인 요청에는 토큰을 포함하지 않음', async () => {
    const f = vi.fn(async () =>
      new Response(
        JSON.stringify({ answer: '좋아요' }),
        { status: 200 }
      )
    );

    await askSite(
      SITE,
      { question: 'q' },
      f as unknown as typeof fetch
    );

    expect(f).toHaveBeenCalledWith(
      `${SITE}/api/ask`,
      expect.objectContaining({
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question: 'q' }),
      })
    );
  });

  it('localhost에는 GitHub 토큰을 전송하지 않음', async () => {
    const f = vi.fn(async () =>
      new Response(
        JSON.stringify({ answer: '좋아요' }),
        { status: 200 }
      )
    );

    await askSite(
      'http://localhost:5173',
      { question: 'q' },
      f as unknown as typeof fetch,
      'test-token'
    );

    expect(f).toHaveBeenCalledWith(
      'http://localhost:5173/api/ask',
      expect.objectContaining({
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question: 'q' }),
      })
    );
  });

  it('신뢰하지 않는 서버에는 요청 자체를 보내지 않음', async () => {
    const f = vi.fn();

    await expect(
      askSite(
        'https://example.com',
        { question: 'q' },
        f as unknown as typeof fetch,
        'test-token'
      )
    ).rejects.toThrow();

    expect(f).not.toHaveBeenCalled();
  });

  it('서버 에러 문구를 보여 줌', async () => {
    const f = async () =>
      new Response(
        JSON.stringify({
          error: '오늘 질문 3번을 다 썼어요.',
        }),
        { status: 429 }
      );

    await expect(
      askSite(
        SITE,
        { question: 'q' },
        f as unknown as typeof fetch
      )
    ).rejects.toThrow('3번');
  });
});

// ========================================
// 화면 글자
// ========================================

group('화면 글자', () => {
  it(
    'Webview로 보내는 T.ui에는 함수가 없음 (JSON으로 넘어가지 않아서)',
    async () => {
      const { T } = await import('../src/texts');

      Object.entries(T.ui).forEach(([k, v]) =>
        expect(typeof v, k).toBe('string')
      );
    }
  );
});