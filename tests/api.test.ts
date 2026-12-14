import {
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

// OpenAI 및 Supabase 모의 객체
const { create, rpc, update, eq } = vi.hoisted(() => ({
  create: vi.fn(),
  rpc: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
}));

// 실제 OpenAI API 호출 방지
vi.mock('openai', () => ({
  default: class {
    responses = { create };
  },
}));

// 실제 Supabase 연결 방지
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc,
    from: () => ({
      update,
    }),
  }),
}));

const { default: handler } = await import('../api/ask');
const { makeSession } = await import('../api/_session');

// 가상의 API 요청 생성
function call(
  body: unknown,
  method = 'POST',
  headers: Record<string, string> = {},
  f?: typeof fetch
) {
  const res: any = { code: 0, body: null };

  res.status = (c: number) => {
    res.code = c;
    return res;
  };

  res.json = (b: unknown) => {
    res.body = b;
    return res;
  };

  const req: any = {
    method,
    body,
    headers: {
      'x-forwarded-for': '1.2.3.4',
      ...headers,
    },
    socket: {},
  };

  return handler(req, res, f).then(() => res);
}

const id = '3f2b8c1e-1234-4abc-9def-0123456789ab';

// 사용량 초과 응답 생성
function deny(reason: string) {
  rpc.mockResolvedValue({
    data: {
      allowed: false,
      reason,
    },
    error: null,
  });
}

// 테스트 공통 환경 설정
beforeEach(() => {
  vi.resetAllMocks();

  vi.stubEnv('OPENAI_API_KEY', 'test');
  vi.stubEnv('SUPABASE_URL', 'https://x.supabase.co');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test');
  vi.stubEnv('SESSION_SECRET', 'secret-for-test');

  vi.stubEnv('DAILY_LIMIT', '3');
  vi.stubEnv('LOGIN_DAILY_LIMIT', '10');
  vi.stubEnv('IP_DAILY_LIMIT', '30');

  create.mockResolvedValue({
    output_text: '답이에요',
  });

  rpc.mockResolvedValue({
    data: {
      allowed: true,
      id: 1,
    },
    error: null,
  });

  update.mockReturnValue({ eq });

  eq.mockResolvedValue({
    error: null,
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// ========================================
// 기본 API 기능
// ========================================

describe('/api/ask 기본 기능', () => {
  it('POST 요청만 받음', async () => {
    expect((await call({}, 'GET')).code).toBe(405);
    expect(create).not.toHaveBeenCalled();
  });

  it('빈 질문은 400', async () => {
    expect(
      (await call({ question: '' })).code
    ).toBe(400);

    expect(create).not.toHaveBeenCalled();
  });

  it('OpenAI 키가 없으면 503', async () => {
    delete process.env.OPENAI_API_KEY;

    expect(
      (await call({ question: 'hi' })).code
    ).toBe(503);

    expect(create).not.toHaveBeenCalled();
  });

  it('단계 문맥과 함께 AI를 호출하고 답변을 반환함', async () => {
    const res = await call({
      question: '왜 안 돼요?',
      scenarioId: 'save-again',
      stepIndex: 4,
    });

    expect(res.code).toBe(200);
    expect(res.body).toEqual({
      answer: '답이에요',
    });

    const arg = create.mock.calls[0][0];

    expect(arg.input).toContain('git push');
    expect(arg.instructions).toContain('조별과제');
  });

  it('최대 출력 토큰은 800개', async () => {
    await call({ question: 'Git이 뭐예요?' });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        max_output_tokens: 800,
      })
    );
  });

  it('AI 호출 실패 시 502 및 failed 상태 저장', async () => {
    create.mockRejectedValue(new Error('boom'));

    const res = await call({ question: 'hi' });

    expect(res.code).toBe(502);

    expect(update).toHaveBeenCalledWith({
      status: 'failed',
    });

    expect(eq).toHaveBeenCalledWith('id', 1);
  });

  it('답변 성공 시 completed 상태 저장', async () => {
    await call({ question: 'hi' });

    expect(update).toHaveBeenCalledWith({
      answer: '답이에요',
      status: 'completed',
    });

    expect(eq).toHaveBeenCalledWith('id', 1);
  });
});

// ========================================
// Supabase 장애 및 비용 방어
// ========================================

describe('/api/ask 비용 방어', () => {
  it('Supabase URL이 없으면 API 호출 차단', async () => {
    delete process.env.SUPABASE_URL;

    const res = await call({ question: 'hi' });

    expect(res.code).toBe(503);
    expect(create).not.toHaveBeenCalled();
  });

  it('Supabase 키가 없으면 API 호출 차단', async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const res = await call({ question: 'hi' });

    expect(res.code).toBe(503);
    expect(create).not.toHaveBeenCalled();
  });

  it('DB 예약 함수 오류 시 API 호출 차단', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: 'DB error' },
    });

    const res = await call({ question: 'hi' });

    expect(res.code).toBe(503);
    expect(create).not.toHaveBeenCalled();
  });

  it('DB 연결 예외 발생 시 API 호출 차단', async () => {
    rpc.mockRejectedValue(new Error('connection error'));

    const res = await call({ question: 'hi' });

    expect(res.code).toBe(503);
    expect(create).not.toHaveBeenCalled();
  });

  it('잘못된 예약 응답이면 API 호출 차단', async () => {
    rpc.mockResolvedValue({
      data: {
        allowed: true,
        id: null,
      },
      error: null,
    });

    const res = await call({ question: 'hi' });

    expect(res.code).toBe(503);
    expect(create).not.toHaveBeenCalled();
  });

  it('DB 예약 성공 후에만 OpenAI 호출', async () => {
    const res = await call({ question: 'hi' });

    expect(res.code).toBe(200);

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);

    expect(
      rpc.mock.invocationCallOrder[0]
    ).toBeLessThan(
      create.mock.invocationCallOrder[0]
    );
  });

  it('전체 일일 제한 초과 시 429', async () => {
    deny('global_daily_limit');

    const res = await call({ question: 'hi' });

    expect(res.code).toBe(429);
    expect(create).not.toHaveBeenCalled();
  });

  it('전체 월간 제한 초과 시 429', async () => {
    deny('global_monthly_limit');

    const res = await call({ question: 'hi' });

    expect(res.code).toBe(429);
    expect(create).not.toHaveBeenCalled();
  });
});

// ========================================
// 사용자별 질문 제한
// ========================================

describe('/api/ask 사용자별 질문 제한', () => {
  it('비로그인 사용자 제한 초과 시 429', async () => {
    deny('device_limit');

    const res = await call({
      question: 'q',
      deviceId: id,
    });

    expect(res.code).toBe(429);
    expect(create).not.toHaveBeenCalled();
  });

  it('IP 제한 초과 시 429', async () => {
    deny('ip_limit');

    const res = await call({
      question: 'q',
      deviceId: id,
    });

    expect(res.code).toBe(429);
    expect(create).not.toHaveBeenCalled();
  });

  it('기기 번호가 없는 사용자도 제한 적용', async () => {
    deny('daily_limit');

    const res = await call({ question: 'q' });

    expect(res.code).toBe(429);
    expect(create).not.toHaveBeenCalled();
  });

  it('로그인 사용자 제한 초과 시 429', async () => {
    deny('login_limit');

    const cookie = `gn_session=${makeSession(
      { id: 42, login: 'yejin' },
      'secret-for-test'
    )}`;

    const res = await call(
      { question: 'q', deviceId: id },
      'POST',
      { cookie }
    );

    expect(res.code).toBe(429);
    expect(create).not.toHaveBeenCalled();
  });

  it('기기 번호는 해시 처리함', async () => {
    await call({
      question: 'q',
      deviceId: id,
    });

    const params = rpc.mock.calls[0][1];

    expect(params.p_device_hash).toMatch(
      /^[0-9a-f]{32}$/
    );

    expect(params.p_device_hash).not.toContain(id);
  });

  it('사용량 제한 설정을 DB 함수에 전달함', async () => {
    await call({
      question: 'q',
      deviceId: id,
    });

    expect(rpc).toHaveBeenCalledWith(
      'reserve_ask',
      expect.objectContaining({
        p_daily_limit: 3,
        p_login_limit: 10,
        p_ip_limit: 30,
        p_global_daily_limit: 100,
        p_global_monthly_limit: 1000,
      })
    );
  });
});

// ========================================
// GitHub 로그인 및 개인정보 보호
// ========================================

describe('/api/ask 인증 보안', () => {
  it('정상 쿠키는 로그인 사용자로 처리', async () => {
    const cookie = `gn_session=${makeSession(
      { id: 42, login: 'yejin' },
      'secret-for-test'
    )}`;

    const res = await call(
      { question: 'q', deviceId: id },
      'POST',
      { cookie }
    );

    expect(res.code).toBe(200);

    const params = rpc.mock.calls[0][1];

    expect(params.p_user_hash).toMatch(
      /^[0-9a-f]{32}$/
    );
  });

  it('위조된 쿠키는 로그인으로 인정하지 않음', async () => {
    const cookie = `gn_session=${makeSession(
      { id: 42, login: 'yejin' },
      'other-secret'
    )}`;

    await call(
      { question: 'q', deviceId: id },
      'POST',
      { cookie }
    );

    const params = rpc.mock.calls[0][1];

    expect(params.p_user_hash).toBeNull();
  });

  it('확장 프로그램 토큰은 GitHub에서 검증하고 저장하지 않음', async () => {
    const f = vi.fn(async () =>
      new Response(
        JSON.stringify({
          id: 7,
          login: 'yejin',
        }),
        { status: 200 }
      )
    );

    const res = await call(
      { question: 'q', deviceId: id },
      'POST',
      {
        authorization:
          'Bearer gho_1234567890abcdefghij',
      },
      f as unknown as typeof fetch
    );

    expect(res.code).toBe(200);

    expect(f).toHaveBeenCalledWith(
      'https://api.github.com/user',
      expect.anything()
    );

    const params = rpc.mock.calls[0][1];

    expect(params.p_user_hash).toMatch(
      /^[0-9a-f]{32}$/
    );

    expect(JSON.stringify(params)).not.toContain(
      'gho_'
    );
  });

  it('유효하지 않은 토큰은 비로그인으로 처리', async () => {
    const f = vi.fn(async () =>
      new Response('{}', { status: 401 })
    );

    deny('device_limit');

    const res = await call(
      { question: 'q', deviceId: id },
      'POST',
      {
        authorization:
          'Bearer gho_1234567890abcdefghij',
      },
      f as unknown as typeof fetch
    );

    expect(res.code).toBe(429);

    const params = rpc.mock.calls[0][1];

    expect(params.p_user_hash).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });
});