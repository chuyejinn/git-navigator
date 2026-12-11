// GitHub 연동 (선택, SPEC 5-2): 로그인 없이 공개 API만 사용
export type Vars = Record<string, string>;

export const DEFAULTS: Vars = { 아이디: '내아이디', 저장소: '저장소이름', 이름: '내이름', 이메일: 'me@example.com' };
const RE = /\{(아이디|저장소|이름|이메일)\}/g;
export const SLOT = /(\{(?:아이디|저장소|이름|이메일)\})/; // split용 (자리 글자를 결과에 남김)

// 글 속 {아이디} 같은 자리를 입력값(없으면 예시 글자)으로 채움
export const fill = (text: string, vars: Vars) => text.replace(RE, (_, k: string) => vars[k]?.trim() || DEFAULTS[k]);

export const keysIn = (texts: (string | undefined)[]) =>
  Object.keys(DEFAULTS).filter((k) => texts.some((t) => t?.includes(`{${k}}`)));

// API 주소에 넣기 전에 확인 (GitHub 규칙: 아이디 39자, 영문·숫자·하이픈)
export const validUser = (u: string) => /^[A-Za-z\d](?:[A-Za-z\d-]{0,38})$/.test(u);
export const validRepo = (r: string) => /^[\w.-]{1,100}$/.test(r) && r !== '.' && r !== '..';

const API = 'https://api.github.com';
type Fetch = typeof fetch;
const limited = (r: Response) => r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0');

export async function listRepos(user: string, f: Fetch = fetch): Promise<string[] | 'no-user' | 'limit' | 'error'> {
  if (!validUser(user)) return 'no-user';
  try {
    const r = await f(`${API}/users/${user}/repos?sort=pushed&per_page=100`);
    if (r.status === 404) return 'no-user';
    if (limited(r)) return 'limit';
    if (!r.ok) return 'error';
    return ((await r.json()) as { name: string }[]).map((x) => x.name);
  } catch {
    return 'error';
  }
}

export type Check =
  | { status: 'ok'; branch: string; message: string; date: string }
  | { status: 'bad-input' | 'no-repo' | 'empty' | 'no-branch' | 'limit' | 'error'; branch?: string };

// 저장소/브랜치에 마지막으로 올라간 커밋을 가져옴. branch가 비면 기본 브랜치.
export async function checkPush(user: string, repo: string, branch: string, f: Fetch = fetch): Promise<Check> {
  if (!validUser(user) || !validRepo(repo)) return { status: 'bad-input' };
  try {
    const r = await f(`${API}/repos/${user}/${repo}`);
    if (r.status === 404) return { status: 'no-repo' };
    if (limited(r)) return { status: 'limit' };
    if (!r.ok) return { status: 'error' };
    const b = branch || ((await r.json()) as { default_branch: string }).default_branch;
    const c = await f(`${API}/repos/${user}/${repo}/commits?sha=${encodeURIComponent(b)}&per_page=1`);
    if (c.status === 409) return { status: 'empty', branch: b };
    if (c.status === 404 || c.status === 422) return { status: 'no-branch', branch: b };
    if (limited(c)) return { status: 'limit' };
    if (!c.ok) return { status: 'error' };
    const [last] = (await c.json()) as { commit: { message: string; author: { date: string } } }[];
    if (!last) return { status: 'empty', branch: b };
    return { status: 'ok', branch: b, message: last.commit.message.split('\n')[0], date: last.commit.author.date };
  } catch {
    return { status: 'error' };
  }
}

export type PrCheck =
  | { status: 'open' | 'merged' | 'closed'; title: string; url: string }
  | { status: 'none' | 'bad-input' | 'no-repo' | 'limit' | 'error' };

// 이 브랜치로 만든 PR의 상태 (가장 최근 것 하나)
export async function checkPr(user: string, repo: string, branch: string, f: Fetch = fetch): Promise<PrCheck> {
  if (!validUser(user) || !validRepo(repo)) return { status: 'bad-input' };
  try {
    const r = await f(`${API}/repos/${user}/${repo}/pulls?state=all&head=${encodeURIComponent(`${user}:${branch}`)}&per_page=1`);
    if (r.status === 404) return { status: 'no-repo' };
    if (limited(r)) return { status: 'limit' };
    if (!r.ok) return { status: 'error' };
    const [pr] = (await r.json()) as { title: string; html_url: string; state: string; merged_at: string | null }[];
    if (!pr) return { status: 'none' };
    return { status: pr.merged_at ? 'merged' : pr.state === 'open' ? 'open' : 'closed', title: pr.title, url: pr.html_url };
  } catch {
    return { status: 'error' };
  }
}

export const MAX_REPO_CONTEXT = 1500;

// AI 질문에 함께 보낼 내 저장소 상황 요약. 못 가져오면 null (질문은 그대로 감)
export async function repoSummary(user: string, repo: string, f: Fetch = fetch): Promise<string | null> {
  if (!validUser(user) || !validRepo(repo)) return null;
  try {
    const get = async (path: string) => {
      const r = await f(`${API}/repos/${user}/${repo}${path}`);
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    };
    const info = (await get('')) as { default_branch: string };
    const [branches, commits, pulls] = (await Promise.all([
      get('/branches?per_page=20'),
      get('/commits?per_page=3'),
      get('/pulls?state=open&per_page=5'),
    ])) as [{ name: string }[], { sha: string; commit: { message: string } }[], { number: number; title: string; head: { ref: string } }[]];
    return [
      `저장소: ${user}/${repo} (기본 브랜치 ${info.default_branch})`,
      `GitHub에 있는 브랜치: ${branches.map((b) => b.name).join(', ') || '없음'}`,
      `최근 커밋: ${commits.map((c) => `${c.sha.slice(0, 7)} ${c.commit.message.split('\n')[0]}`).join(' / ') || '없음'}`,
      `열린 PR: ${pulls.map((p) => `#${p.number} ${p.title} (${p.head.ref})`).join(' / ') || '없음'}`,
    ]
      .join('\n')
      .slice(0, MAX_REPO_CONTEXT);
  } catch {
    return null;
  }
}
