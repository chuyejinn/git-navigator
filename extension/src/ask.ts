// 확장에서 배포된 사이트의 /api/ask 호출
import { T } from './texts';

// 신뢰할 수 있는 공식 서버 주소
const TRUSTED_ORIGIN = 'https://git-navigator-hazel.vercel.app';

export type AskBody = {
  question: string;
  scenarioId?: string;
  stepIndex?: number;
  repo?: string;
  deviceId?: string;
};

// HTTPS 주소 및 로컬 개발 환경 검증
export function askUrl(siteUrl: string): string | undefined {
  try {
    const u = new URL(siteUrl.trim());

    // URL에 사용자명 또는 비밀번호가 포함된 경우 차단
    if (u.username || u.password) {
      return undefined;
    }

    // 로컬 개발 환경 허용
    const local =
      u.protocol === 'http:' &&
      (
        u.hostname === 'localhost' ||
        u.hostname === '127.0.0.1'
      );

    // 공식 서버 또는 로컬 환경만 허용
    if (u.origin !== TRUSTED_ORIGIN && !local) {
      return undefined;
    }

    return new URL('/api/ask', u.origin).toString();

  } catch {
    return undefined;
  }
}

// AI 질문 요청
export async function askSite(
  siteUrl: string,
  body: AskBody,
  f: typeof fetch = fetch,
  token?: string
): Promise<string> {

  const url = askUrl(siteUrl);

  if (!url) {
    throw new Error(T.ui.askNoSite);
  }

  // 공식 서버 여부 확인
  const isTrusted = new URL(url).origin === TRUSTED_ORIGIN;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // GitHub 인증 토큰은 공식 서버에만 전송
  if (token && isTrusted) {
    headers.Authorization = `Bearer ${token}`;
  }

  const r = await f(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),

    // 다른 주소로 리다이렉트되는 요청 차단
    redirect: 'error',

    // 요청 시간 제한
    signal: AbortSignal.timeout(30_000),
  });

  const data = (await r.json().catch(() => ({}))) as {
    answer?: string;
    error?: string;
  };

  if (!r.ok || !data.answer) {
    throw new Error(data.error || T.msg.askFail);
  }

  return data.answer;
}