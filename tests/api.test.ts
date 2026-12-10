import { beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.fn();
vi.mock('openai', () => ({ default: class { responses = { create }; } }));

const { default: handler } = await import('../api/ask');

function call(body: unknown, method = 'POST') {
  const res: any = { code: 0, body: null };
  res.status = (c: number) => ((res.code = c), res);
  res.json = (b: unknown) => ((res.body = b), res);
  const req: any = { method, body, headers: { 'x-forwarded-for': '1.2.3.4' }, socket: {} };
  return handler(req, res).then(() => res);
}

describe('/api/ask', () => {
  beforeEach(() => {
    create.mockReset();
    process.env.OPENAI_API_KEY = 'test';
    delete process.env.SUPABASE_URL;
  });
  it('POST만 받음', async () => expect((await call({}, 'GET')).code).toBe(405));
  it('빈 질문은 400', async () => expect((await call({ question: '' })).code).toBe(400));
  it('키가 없으면 500', async () => {
    delete process.env.OPENAI_API_KEY;
    expect((await call({ question: 'hi' })).code).toBe(500);
  });
  it('단계 문맥과 함께 AI를 부르고 답을 돌려줌', async () => {
    create.mockResolvedValue({ output_text: '답이에요' });
    const res = await call({ question: '왜 안 돼요?', scenarioId: 'save-again', stepIndex: 4 });
    expect(res.code).toBe(200);
    expect(res.body).toEqual({ answer: '답이에요' });
    const arg = create.mock.calls[0][0];
    expect(arg.input).toContain('git push');
    expect(arg.instructions).toContain('조별과제');
  });
  it('AI 에러면 502', async () => {
    create.mockRejectedValue(new Error('boom'));
    expect((await call({ question: 'hi' })).code).toBe(502);
  });
});
