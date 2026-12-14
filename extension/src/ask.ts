// 확장에서 배포된 사이트의 /api/ask 부르기 (키는 서버에만, SPEC 5-3)
import { T } from './texts';

export type AskBody = { question: string; scenarioId?: string; stepIndex?: number; repo?: string; deviceId?: string };

// https 주소만 (내 컴퓨터에서 개발할 때는 http://localhost 허용)
export function askUrl(siteUrl: string): string | undefined {
  try {
    const u = new URL(siteUrl.trim());
    const local = u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
    if (u.protocol !== 'https:' && !local) return undefined;
    return new URL('/api/ask', u.origin).toString();
  } catch {
    return undefined;
  }
}

export async function askSite(siteUrl: string, body: AskBody, f: typeof fetch = fetch): Promise<string> {
  const url = askUrl(siteUrl);
  if (!url) throw new Error(T.ui.askNoSite);
  const r = await f(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await r.json().catch(() => ({}))) as { answer?: string; error?: string };
  if (!r.ok || !data.answer) throw new Error(data.error || T.msg.askFail);
  return data.answer;
}
