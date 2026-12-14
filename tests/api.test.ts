import { beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.fn();
vi.mock('openai', () => ({ default: class { responses = { create }; } }));

// Supabase 흉내: 칸 이름별로 오늘 질문 수를 정해 두고, 저장된 줄을 모음
const { counts, inserts } = vi.hoisted(() => ({ counts: {} as Record<string, number>, inserts: [] as any[] }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => ({
      select: () => {
        const q: any = { col: '', eq(c: string) { q.col = c; return q; }, gte: async () => ({ count: counts[q.col] ?? 0, error: null }) };
        return q;
      },
      insert: async (row: any) => (inserts.push(row), { error: null }),
    }),
  }),
}));

const { default: handler } = await import('../api/ask');
const { makeSession } = await import('../api/_session');

function call(body: unknown, method = 'POST', headers: Record<string, string> = {}, f?: typeof fetch) {
  const res: any = { code: 0, body: null };
  res.status = (c: number) => ((res.code = c), res);
  res.json = (b: unknown) => ((res.body = b), res);
  const req: any = { method, body, headers: { 'x-forwarded-for': '1.2.3.4', ...headers }, socket: {} };
  return handler(req, res, f).then(() => res);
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

// 하루 제한: Supabase를 흉내 내서 기기별·IP별로 세는지 확인
describe('/api/ask 하루 제한', () => {
  beforeEach(() => {
    create.mockReset();
    create.mockResolvedValue({ output_text: '답' });
    process.env.OPENAI_API_KEY = 'test';
    process.env.SUPABASE_URL = 'https://x.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test';
    for (const k of Object.keys(counts)) delete counts[k];
    inserts.length = 0;
  });
  const id = '3f2b8c1e-1234-4abc-9def-0123456789ab';

  it('기기 번호가 있으면 기기당 30번', async () => {
    counts.device_hash = 30;
    const res = await call({ question: 'q', deviceId: id });
    expect(res.code).toBe(429);
    expect(res.body.error).toContain('30번');
  });
  it('같은 와이파이(IP)에서 30번을 넘어도 내 기기가 처음이면 통과', async () => {
    counts.ip_hash = 120;
    counts.device_hash = 0;
    const res = await call({ question: 'q', deviceId: id });
    expect(res.code).toBe(200);
    expect(inserts[0].device_hash).toMatch(/^[0-9a-f]{32}$/);
    expect(inserts[0].device_hash).not.toContain(id); // 원래 번호는 저장하지 않음
  });
  it('IP 안전장치는 300번', async () => {
    counts.ip_hash = 300;
    const res = await call({ question: 'q', deviceId: id });
    expect(res.code).toBe(429);
    expect(res.body.error).toContain('와이파이');
  });
  it('기기 번호가 없으면 예전처럼 IP당 30번', async () => {
    counts.ip_hash = 30;
    expect((await call({ question: 'q' })).code).toBe(429);
  });

  it('웹에서 GitHub 로그인(쿠키)하면 계정당 60번, 와이파이 제한은 안 받음', async () => {
    process.env.SESSION_SECRET = 'secret-for-test';
    const cookie = `gn_session=${makeSession({ id: 42, login: 'yejin' }, 'secret-for-test')}`;
    counts.ip_hash = 999;
    counts.device_hash = 30;
    counts.user_hash = 59;
    const ok = await call({ question: 'q', deviceId: id }, 'POST', { cookie });
    expect(ok.code).toBe(200);
    expect(inserts[0].user_hash).toMatch(/^[0-9a-f]{32}$/);
    counts.user_hash = 60;
    const res = await call({ question: 'q', deviceId: id }, 'POST', { cookie });
    expect(res.code).toBe(429);
    expect(res.body.error).toContain('60번');
  });
  it('고친 쿠키는 로그인으로 치지 않음', async () => {
    process.env.SESSION_SECRET = 'secret-for-test';
    const cookie = `gn_session=${makeSession({ id: 42, login: 'yejin' }, 'other-secret')}`;
    counts.device_hash = 30;
    const res = await call({ question: 'q', deviceId: id }, 'POST', { cookie });
    expect(res.code).toBe(429);
    expect(res.body.error).toContain('로그인하면 하루 60번');
  });
  it('확장 로그인(토큰)은 GitHub에 확인하고, 토큰은 저장하지 않음', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ id: 7, login: 'yejin' }), { status: 200 }));
    counts.device_hash = 30;
    const res = await call({ question: 'q', deviceId: id }, 'POST', { authorization: 'Bearer gho_1234567890abcdefghij' }, f as unknown as typeof fetch);
    expect(res.code).toBe(200);
    expect(f).toHaveBeenCalledWith('https://api.github.com/user', expect.anything());
    expect(JSON.stringify(inserts[0])).not.toContain('gho_');
  });
  it('GitHub가 모르는 토큰이면 로그인 안 한 것처럼 기기로 셈', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 401 }));
    counts.device_hash = 30;
    const res = await call({ question: 'q', deviceId: id }, 'POST', { authorization: 'Bearer gho_1234567890abcdefghij' }, f as unknown as typeof fetch);
    expect(res.code).toBe(429);
  });
});
