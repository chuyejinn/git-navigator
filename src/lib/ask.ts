export async function ask(question: string, scenarioId?: string, stepIndex?: number, repo?: string): Promise<string> {
  const r = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, scenarioId, stepIndex, repo }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'AI에게 물어보지 못했어요. 잠시 후 다시 시도해 주세요.');
  return data.answer as string;
}
