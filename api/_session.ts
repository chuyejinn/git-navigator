// 로그인한 사람 확인 (SPEC 5-4). 이름이 _로 시작해서 Vercel 주소가 생기지 않아요.
// - 웹: 우리 서버가 서명한 쿠키(gn_session)에 GitHub 번호와 아이디만 담아요. GitHub 토큰은 담지 않아요.
// - 확장: VS Code가 준 GitHub 토큰으로 GitHub에 "누구세요?"만 묻고 버려요 (저장·기록 안 함).
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { VercelRequest } from '@vercel/node';

export type User = { id: number; login: string };

export const SESSION_COOKIE = 'gn_session';
export const STATE_COOKIE = 'gn_state';
export const SESSION_DAYS = 30;

const sign = (data: string, secret: string) => createHmac('sha256', secret).update(data).digest('base64url');

export function makeSession(u: User, secret: string, now = Date.now()): string {
  const data = Buffer.from(JSON.stringify({ id: u.id, login: u.login, exp: now + SESSION_DAYS * 86_400_000 })).toString('base64url');
  return `${data}.${sign(data, secret)}`;
}

export function readSession(token: string | undefined, secret: string | undefined, now = Date.now()): User | null {
  if (!token || !secret) return null;
  const [data, mac] = token.split('.');
  if (!data || !mac) return null;
  const want = Buffer.from(sign(data, secret));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null; // 누가 고친 쿠키
  try {
    const p = JSON.parse(Buffer.from(data, 'base64url').toString());
    if (typeof p.id !== 'number' || typeof p.login !== 'string' || typeof p.exp !== 'number' || p.exp < now) return null;
    return { id: p.id, login: p.login };
  } catch {
    return null;
  }
}

export function cookieOf(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

export function cookie(name: string, value: string, maxAge: number, secure: boolean): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

// GitHub에 토큰 주인을 물어보기. 틀린 토큰이면 null
export async function githubUser(token: string, f: typeof fetch = fetch): Promise<User | null> {
  try {
    const r = await f('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'git-navigator' },
      signal: AbortSignal.timeout(5_000),
    });
    if (!r.ok) return null;
    const u = (await r.json()) as { id?: unknown; login?: unknown };
    return typeof u.id === 'number' && typeof u.login === 'string' ? { id: u.id, login: u.login } : null;
  } catch {
    return null;
  }
}

// 질문한 사람이 로그인했는지: 확장은 Authorization 머리말, 웹은 쿠키
export async function whoAsks(req: Pick<VercelRequest, 'headers'>, f: typeof fetch = fetch): Promise<User | null> {
  const auth = req.headers.authorization;
  const bearer = typeof auth === 'string' ? /^Bearer ([\w.-]{20,255})$/.exec(auth)?.[1] : undefined;
  if (bearer) return githubUser(bearer, f);
  return readSession(cookieOf(req.headers.cookie, SESSION_COOKIE), process.env.SESSION_SECRET);
}

// 하루 질문 수 (로그인 안 함: 기기당, 로그인: 계정당)
export const limits = () => ({
  daily: Number(process.env.DAILY_LIMIT ?? 30),
  login: Number(process.env.LOGIN_DAILY_LIMIT ?? 60),
  ip: Number(process.env.IP_DAILY_LIMIT ?? 300),
});
