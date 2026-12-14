// 이 브라우저의 무작위 기기 번호 (하루 질문 수를 사람마다 따로 세는 데만 써요, SPEC 5-1)
const DEVICE_KEY = 'git-navigator:device';

export function deviceId(store: Pick<Storage, 'getItem' | 'setItem'> = localStorage): string | undefined {
  try {
    let id = store.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      store.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return undefined; // 저장소를 못 쓰면 IP 기준으로 세요
  }
}

export async function ask(question: string, scenarioId?: string, stepIndex?: number, repo?: string): Promise<string> {
  const r = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, scenarioId, stepIndex, repo, deviceId: deviceId() }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'AI에게 물어보지 못했어요. 잠시 후 다시 시도해 주세요.');
  return data.answer as string;
}
