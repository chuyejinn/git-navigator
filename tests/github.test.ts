import { describe, expect, it } from 'vitest';
import { checkPr, checkPush, fill, keysIn, listRepos, repoSummary, validRepo, validUser } from '../src/lib/github';

// 주소별 응답을 정해 둔 가짜 fetch
const fake = (routes: Record<string, [number, unknown?, Record<string, string>?]>) =>
  (async (url: string) => {
    const path = url.replace('https://api.github.com', '');
    const [status, body, headers] = routes[path] ?? [404];
    return new Response(body === undefined ? null : JSON.stringify(body), { status, headers });
  }) as unknown as typeof fetch;

describe('명령어 빈칸 채우기', () => {
  it('입력값으로 채우고, 비어 있으면 예시 글자', () => {
    expect(fill('git clone https://github.com/{아이디}/{저장소}.git', { 아이디: ' yejin ' })).toBe(
      'git clone https://github.com/yejin/저장소이름.git',
    );
  });
  it('어떤 빈칸이 쓰였는지 찾음', () => {
    expect(keysIn(['cd {저장소}', undefined, 'user.name "{이름}"'])).toEqual(['저장소', '이름']);
  });
  it('API 주소에 들어갈 값 검사', () => {
    expect(validUser('yejin-403')).toBe(true);
    expect(validUser('../evil')).toBe(false);
    expect(validUser('-bad')).toBe(false);
    expect(validRepo('my.repo_1')).toBe(true);
    expect(validRepo('..')).toBe(false);
    expect(validRepo('a/b')).toBe(false);
  });
});

describe('GitHub에 올라갔는지 확인', () => {
  const repo: [number, unknown] = [200, { default_branch: 'main' }];
  const commit = [{ commit: { message: 'first commit\n\n본문', author: { date: '2026-12-11T00:00:00Z' } } }];

  it('기본 브랜치의 마지막 커밋 첫 줄을 알려 줌', async () => {
    const f = fake({ '/repos/u/r': repo, '/repos/u/r/commits?sha=main&per_page=1': [200, commit] });
    expect(await checkPush('u', 'r', '', f)).toMatchObject({ status: 'ok', branch: 'main', message: 'first commit' });
  });
  it('브랜치 이름은 주소에 안전하게 들어감', async () => {
    const f = fake({ '/repos/u/r': repo, '/repos/u/r/commits?sha=feature%2Flogin&per_page=1': [200, commit] });
    expect((await checkPush('u', 'r', 'feature/login', f)).status).toBe('ok');
  });
  it('저장소 없음, 빈 저장소, 브랜치 없음, 횟수 초과, 잘못된 입력', async () => {
    expect((await checkPush('u', 'r', '', fake({}))).status).toBe('no-repo');
    expect((await checkPush('u', 'r', '', fake({ '/repos/u/r': repo, '/repos/u/r/commits?sha=main&per_page=1': [409] }))).status).toBe('empty');
    expect((await checkPush('u', 'r', 'x', fake({ '/repos/u/r': repo }))).status).toBe('no-branch');
    expect((await checkPush('u', 'r', '', fake({ '/repos/u/r': [403, {}, { 'x-ratelimit-remaining': '0' }] }))).status).toBe('limit');
    expect((await checkPush('', 'r', '', fake({}))).status).toBe('bad-input');
  });
  it('네트워크가 끊겨도 에러로 알려 줌', async () => {
    const f = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect((await checkPush('u', 'r', '', f)).status).toBe('error');
  });
  it('저장소 목록', async () => {
    expect(await listRepos('u', fake({ '/users/u/repos?sort=pushed&per_page=100': [200, [{ name: 'a' }, { name: 'b' }]] }))).toEqual(['a', 'b']);
    expect(await listRepos('nope', fake({}))).toBe('no-user');
  });
});

describe('PR 상태와 AI용 저장소 요약', () => {
  const pulls = '/repos/u/r/pulls?state=all&head=u%3Afeature%2Fx&per_page=1';
  it('PR 열림, 머지, 없음', async () => {
    const pr = { title: 't', html_url: 'https://github.com/u/r/pull/1', state: 'closed', merged_at: '2026-12-11' };
    expect((await checkPr('u', 'r', 'feature/x', fake({ [pulls]: [200, [pr]] }))).status).toBe('merged');
    expect((await checkPr('u', 'r', 'feature/x', fake({ [pulls]: [200, [{ ...pr, state: 'open', merged_at: null }]] }))).status).toBe('open');
    expect((await checkPr('u', 'r', 'feature/x', fake({ [pulls]: [200, []] }))).status).toBe('none');
  });
  it('브랜치, 최근 커밋, 열린 PR을 한 덩어리 글로', async () => {
    const f = fake({
      '/repos/u/r': [200, { default_branch: 'main' }],
      '/repos/u/r/branches?per_page=20': [200, [{ name: 'main' }, { name: 'feature/x' }]],
      '/repos/u/r/commits?per_page=3': [200, [{ sha: 'abcdef1234', commit: { message: 'feat: 버튼\n본문' } }]],
      '/repos/u/r/pulls?state=open&per_page=5': [200, [{ number: 3, title: '버튼', head: { ref: 'feature/x' } }]],
    });
    const s = await repoSummary('u', 'r', f);
    expect(s).toContain('main, feature/x');
    expect(s).toContain('abcdef1 feat: 버튼');
    expect(s).toContain('#3 버튼 (feature/x)');
  });
  it('못 가져오면 null (질문은 그대로 보냄)', async () => {
    expect(await repoSummary('u', 'r', fake({}))).toBeNull();
    expect(await repoSummary('../x', 'r', fake({}))).toBeNull();
  });
});
