// 웹사이트 GitHub 로그인 (SPEC 5-4). 주소 하나로 네 가지 일을 해요.
//   GET  /api/auth?step=login   → GitHub 로그인 화면으로 보내기
//   GET  /api/auth?code=...     → GitHub가 돌려보낸 곳. 아이디를 확인하고 쿠키를 만들기
//   GET  /api/auth?step=me      → 지금 로그인한 아이디와 하루 질문 수
//   POST /api/auth?step=logout  → 쿠키 지우기
// 비밀 값(GITHUB_CLIENT_SECRET, SESSION_SECRET)은 환경변수에만. 없으면 로그인만 꺼지고 나머지는 그대로 동작.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomBytes } from 'node:crypto';
import {
  SESSION_COOKIE,
  SESSION_DAYS,
  STATE_COOKIE,
  cookie,
  cookieOf,
  githubUser,
  limits,
  makeSession,
  readSession,
} from './_session.js';

const enabled = () => !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && process.env.SESSION_SECRET);

// 로그인 뒤 돌아갈 화면 (#/guide/first-push 같은 해시 주소만)
export const safeBack = (b: unknown) => (typeof b === 'string' && /^#\/[\w\-/]{0,100}$/.test(b) ? b : '#/');

function origin(req: VercelRequest): string {
  if (process.env.SITE_URL) return new URL(process.env.SITE_URL).origin;
  const proto = String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0].trim();
  return `${proto === 'https' ? 'https' : 'http'}://${req.headers['x-forwarded-host'] ?? req.headers.host}`;
}

function go(res: VercelResponse, to: string, cookies: string[] = []) {
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  res.setHeader('Location', to);
  res.setHeader('Cache-Control', 'no-store');
  res.status(302).end();
}

export default async function handler(req: VercelRequest, res: VercelResponse, f: typeof fetch = fetch) {
  const q = req.query ?? {};
  const step = typeof q.step === 'string' ? q.step : undefined;
  const site = origin(req);
  const secure = site.startsWith('https://');

  if (step === 'me') {
    const user = readSession(cookieOf(req.headers.cookie, SESSION_COOKIE), process.env.SESSION_SECRET);
    const l = limits();
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ enabled: enabled(), login: user?.login ?? null, limit: l.daily, loginLimit: l.login });
  }

  if (step === 'logout') {
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST만 돼요.' });
    res.setHeader('Set-Cookie', cookie(SESSION_COOKIE, '', 0, secure));
    return res.status(200).json({ ok: true });
  }

  if (!enabled()) return go(res, '/#/');

  if (step === 'login') {
    const state = randomBytes(16).toString('hex');
    const back = safeBack(q.back);
    const url = new URL('https://github.com/login/oauth/authorize');
    url.searchParams.set('client_id', process.env.GITHUB_CLIENT_ID!);
    url.searchParams.set('redirect_uri', `${site}/api/auth`);
    url.searchParams.set('state', state);
    // scope를 비워 두면 공개 프로필(번호, 아이디)만 볼 수 있어요. 저장소 권한은 받지 않아요.
    return go(res, url.toString(), [cookie(STATE_COOKIE, `${state} ${back}`, 600, secure)]);
  }

  // GitHub가 돌려보낸 곳
  const [want, backRaw] = (cookieOf(req.headers.cookie, STATE_COOKIE) ?? '').split(' ');
  const back = safeBack(backRaw);
  const clear = cookie(STATE_COOKIE, '', 0, secure);
  // why: 어디서 실패했는지 짧은 이름만 (비밀 값 없음). 로그와 주소창에서 원인을 찾을 수 있게
  const fail = (why: string) => {
    console.error('github login fail', why);
    return go(res, `/?login=fail&why=${encodeURIComponent(why.replace(/[^\w]/g, '').slice(0, 40))}${back}`, [clear]);
  };
  if (typeof q.error === 'string') return fail(q.error); // 사용자가 GitHub에서 취소 등
  if (typeof q.code !== 'string' || typeof q.state !== 'string') return fail('no_code');
  if (!want || q.state !== want) return fail('state_mismatch');

  let token: string | undefined;
  let why = 'token_exchange';
  try {
    const r = await f('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code: q.code,
        redirect_uri: `${site}/api/auth`,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    const data = (await r.json()) as { access_token?: string; error?: string };
    token = data.access_token;
    if (!token) why = data.error || `token_http_${r.status}`;
  } catch (e) {
    why = (e as Error).name === 'TimeoutError' ? 'token_timeout' : 'token_network';
  }
  if (!token) return fail(why);
  const user = await githubUser(token, f); // 토큰은 여기서만 쓰고 버려요
  if (!user) return fail('user_lookup');

  const session = makeSession(user, process.env.SESSION_SECRET!);
  return go(res, `/${back}`, [clear, cookie(SESSION_COOKIE, session, SESSION_DAYS * 86_400, secure)]);
}
