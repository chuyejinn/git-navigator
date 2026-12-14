import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler, { safeBack } from '../api/auth';
import { cookieOf, makeSession, readSession } from '../api/_session';
import { loginFailed, loginUrl } from '../src/lib/auth';

function call(query: Record<string, string>, opts: { method?: string; cookie?: string; f?: typeof fetch } = {}) {
  const res: any = { code: 0, body: null, headers: {} as Record<string, unknown> };
  res.status = (c: number) => ((res.code = c), res);
  res.json = (b: unknown) => ((res.body = b), res);
  res.end = () => res;
  res.setHeader = (k: string, v: unknown) => ((res.headers[k.toLowerCase()] = v), res);
  const req: any = {
    method: opts.method ?? 'GET',
    query,
    headers: { host: 'site.test', 'x-forwarded-proto': 'https', ...(opts.cookie ? { cookie: opts.cookie } : {}) },
  };
  return handler(req, res, opts.f).then(() => res);
}
const cookies = (res: any) => ([] as string[]).concat(res.headers['set-cookie'] ?? []);

describe('세션 쿠키', () => {
  it('서명이 맞으면 읽고, 고치거나 기한이 지나면 버림', () => {
    const t = makeSession({ id: 1, login: 'a' }, 's', 0);
    expect(readSession(t, 's', 1)).toEqual({ id: 1, login: 'a' });
    expect(readSession(t, 'x', 1)).toBeNull();
    expect(readSession(t.replace(/^./, 'A'), 's', 1)).toBeNull();
    expect(readSession(t, 's', 31 * 86_400_000)).toBeNull();
    expect(readSession(undefined, 's')).toBeNull();
  });
  it('쿠키 머리말에서 이름으로 찾기', () => {
    expect(cookieOf('a=1; gn_session=xy%20z', 'gn_session')).toBe('xy z');
    expect(cookieOf(undefined, 'a')).toBeUndefined();
  });
  it('돌아갈 화면은 해시 주소만', () => {
    expect(safeBack('#/guide/first-push')).toBe('#/guide/first-push');
    expect(safeBack('https://evil.com')).toBe('#/');
    expect(safeBack('#/a?x=<b>')).toBe('#/');
    expect(loginUrl('#/guide/x')).toBe('/api/auth?step=login&back=%23%2Fguide%2Fx');
    expect(loginFailed('?login=fail')).toBe(true);
  });
});

describe('/api/auth', () => {
  beforeEach(() => {
    process.env.GITHUB_CLIENT_ID = 'cid';
    process.env.GITHUB_CLIENT_SECRET = 'csecret';
    process.env.SESSION_SECRET = 'ssecret';
    delete process.env.SITE_URL;
  });

  it('키가 없으면 로그인은 꺼지고 me는 enabled:false', async () => {
    delete process.env.GITHUB_CLIENT_SECRET;
    expect((await call({ step: 'me' })).body).toMatchObject({ enabled: false, login: null });
    expect((await call({ step: 'login' })).headers.location).toBe('/#/');
  });

  it('login은 GitHub로 보내고 state 쿠키를 남김 (저장소 권한 없음)', async () => {
    const res = await call({ step: 'login', back: '#/guide/first-push' });
    expect(res.code).toBe(302);
    const url = new URL(res.headers.location);
    expect(url.origin + url.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(url.searchParams.get('redirect_uri')).toBe('https://site.test/api/auth');
    expect(url.searchParams.get('scope')).toBeNull();
    const c = cookies(res)[0];
    expect(c).toContain('HttpOnly');
    expect(c).toContain('Secure');
    expect(decodeURIComponent(c)).toContain(`${url.searchParams.get('state')} #/guide/first-push`);
  });

  it('state가 다르면 로그인 실패로 돌려보냄', async () => {
    const f = vi.fn();
    const res = await call({ code: 'c', state: 'b' }, { cookie: 'gn_state=a%20%23%2F', f: f as unknown as typeof fetch });
    expect(res.headers.location).toBe('/?login=fail&why=state_mismatch#/');
    expect(f).not.toHaveBeenCalled();
  });

  it('GitHub가 토큰을 안 주면 그 이유를 주소에 남김 (비밀 값 없이)', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ error: 'incorrect_client_credentials' })));
    const res = await call({ code: 'c', state: 's1' }, { cookie: 'gn_state=s1%20%23%2F', f: f as unknown as typeof fetch });
    expect(res.headers.location).toBe('/?login=fail&why=incorrect_client_credentials#/');
    expect(res.headers.location).not.toContain('csecret');
  });

  it('GitHub가 돌려보내면 아이디를 확인하고 세션 쿠키를 만듦 (토큰은 쿠키에 없음)', async () => {
    const f = vi.fn(async (url: string) =>
      url.includes('access_token')
        ? new Response(JSON.stringify({ access_token: 'gho_secrettoken' }))
        : new Response(JSON.stringify({ id: 42, login: 'yejin' })),
    );
    const res = await call({ code: 'c', state: 's1' }, { cookie: 'gn_state=s1%20%23%2Fguide%2Fx', f: f as unknown as typeof fetch });
    expect(res.headers.location).toBe('/#/guide/x');
    const session = cookies(res).find((c) => c.startsWith('gn_session='))!;
    expect(session).toContain('HttpOnly');
    expect(session).not.toContain('gho_');
    const value = decodeURIComponent(session.split(';')[0].slice('gn_session='.length));
    expect(readSession(value, 'ssecret')).toEqual({ id: 42, login: 'yejin' });

    const meRes = await call({ step: 'me' }, { cookie: `gn_session=${encodeURIComponent(value)}` });
    expect(meRes.body).toMatchObject({ enabled: true, login: 'yejin', limit: 30, loginLimit: 60 });
  });

  it('logout은 POST로 쿠키를 지움', async () => {
    expect((await call({ step: 'logout' })).code).toBe(405);
    const res = await call({ step: 'logout' }, { method: 'POST' });
    expect(cookies(res)[0]).toContain('Max-Age=0');
  });
});
