// 웹사이트 GitHub 로그인 상태 (서버 /api/auth, SPEC 5-4). 로그인은 선택이라 실패해도 다른 기능은 그대로.
export type Me = { enabled: boolean; login: string | null; limit: number; loginLimit: number };

let cached: Promise<Me | null> | undefined;

export function me(f: typeof fetch = fetch): Promise<Me | null> {
  cached ??= f('/api/auth?step=me', { credentials: 'same-origin' })
    .then((r) => (r.ok ? (r.json() as Promise<Me>) : null))
    .catch(() => null);
  return cached;
}

// 로그인 뒤 지금 보던 화면으로 돌아오기
export const loginUrl = (hash: string) => `/api/auth?step=login&back=${encodeURIComponent(hash || '#/')}`;

export async function logout(f: typeof fetch = fetch) {
  await f('/api/auth?step=logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
  cached = undefined;
}

// GitHub가 로그인을 거절하거나 실패해서 돌아왔는지 (?login=fail)
export const loginFailed = (search: string) => new URLSearchParams(search).get('login') === 'fail';
