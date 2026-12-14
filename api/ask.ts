// POST /api/ask — AI 질문 및 사용량 제한
import type { VercelRequest, VercelResponse } from '@vercel/node';
import OpenAI from 'openai';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { SYSTEM_PROMPT, buildContext, validate } from '../src/lib/prompt.js';
import { buildReferences } from '../src/lib/retrieve.js';
import { limits, whoAsks } from './_session.js';

// Supabase 연결
function db(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { persistSession: false },
  });
}

// 사용자 식별 정보 해시 처리
const hashOf = (v: string) =>
  createHash('sha256')
    .update((process.env.IP_SALT ?? 'git-navigator') + v)
    .digest('hex')
    .slice(0, 32);

function ipHash(req: VercelRequest): string {
  const fwd = req.headers['x-forwarded-for'];

  const ip =
    (Array.isArray(fwd) ? fwd[0] : fwd)
      ?.split(',')[0]
      .trim() ||
    req.socket?.remoteAddress ||
    'unknown';

  return hashOf(ip);
}

// 전체 서비스 사용량 제한
const GLOBAL_DAILY_LIMIT = Number(
  process.env.GLOBAL_DAILY_LIMIT ?? 100
);

const GLOBAL_MONTHLY_LIMIT = Number(
  process.env.GLOBAL_MONTHLY_LIMIT ?? 1000
);

const MAX_OUTPUT_TOKENS = 800;

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
  f: typeof fetch = fetch
) {
  // 요청 방식 검증
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'POST만 돼요.',
    });
  }

  // 사용자 입력 검증
  const input = validate(req.body ?? {});

  if (!input.ok) {
    return res.status(400).json({
      error: input.error,
    });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({
      error: 'AI 서비스를 현재 사용할 수 없어요.',
    });
  }

  // Supabase 장애 시 API 호출 차단
  const supabase = db();

  if (!supabase) {
    console.error('Supabase configuration missing');

    return res.status(503).json({
      error: '사용량을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.',
    });
  }

  // 사용량 제한 설정값 검증
  const L = limits();

  const limitValues = [
    L.daily,
    L.login,
    L.ip,
    GLOBAL_DAILY_LIMIT,
    GLOBAL_MONTHLY_LIMIT,
  ];

  if (
    limitValues.some(
      (value) =>
        !Number.isSafeInteger(value) ||
        value <= 0 ||
        value > 2147483647
    )
  ) {
    console.error('Invalid usage limit configuration');

    return res.status(503).json({
      error: '서비스 설정을 확인하고 있어요.',
    });
  }

  const hash = ipHash(req);

  const device = input.deviceId
    ? hashOf('device:' + input.deviceId)
    : null;

  // GitHub 로그인 사용자 확인
  let account: string | null = null;

  try {
    const user = await whoAsks(req, f);

    account = user
      ? hashOf('user:' + user.id)
      : null;
  } catch {
    console.error('User authentication check failed');

    return res.status(503).json({
      error: '사용자 정보를 확인할 수 없어요.',
    });
  }

  // 질문 횟수 검증 및 예약
  let reservationId: number;

  try {
    const { data, error } = await supabase.rpc(
      'reserve_ask',
      {
        p_ip_hash: hash,
        p_device_hash: device,
        p_user_hash: account,
        p_scenario_id: input.scenarioId ?? null,
        p_step_index: input.stepIndex ?? null,
        p_question: input.question,
        p_daily_limit: L.daily,
        p_login_limit: L.login,
        p_ip_limit: L.ip,
        p_global_daily_limit: GLOBAL_DAILY_LIMIT,
        p_global_monthly_limit: GLOBAL_MONTHLY_LIMIT,
      }
    );

    // DB 오류 발생 시 OpenAI 호출 금지
    if (error || !data) {
      console.error('Usage reservation failed');

      return res.status(503).json({
        error: '질문 사용량을 확인할 수 없어요.',
      });
    }

    // 질문 횟수 초과
    if (data.allowed === false) {
      const messages: Record<string, string> = {
        global_daily_limit:
          '오늘 전체 AI 질문 사용량이 모두 소진됐어요. 내일 다시 이용해 주세요.',

        global_monthly_limit:
          '이번 달 AI 질문 사용량이 모두 소진됐어요.',

        login_limit:
          `오늘 질문 ${L.login}번을 다 썼어요. 내일 다시 물어봐 주세요!`,

        device_limit:
          `오늘 질문 ${L.daily}번을 다 썼어요. GitHub로 로그인하면 더 이용할 수 있어요.`,

        daily_limit:
          `오늘 질문 ${L.daily}번을 다 썼어요. 내일 다시 물어봐 주세요!`,

        ip_limit:
          '같은 인터넷에서 오늘 질문이 너무 많았어요.',
      };

      return res.status(429).json({
        error:
          messages[data.reason] ??
          '질문 사용량을 초과했어요.',
      });
    }

    // 예약 성공 여부 검증
    if (
      data.allowed !== true ||
      !Number.isSafeInteger(data.id) ||
      data.id <= 0
    ) {
      return res.status(503).json({
        error: '질문을 안전하게 처리할 수 없어요.',
      });
    }

    reservationId = data.id;
  } catch {
    console.error('Usage reservation error');

    return res.status(503).json({
      error: '사용량 확인 중 오류가 발생했어요.',
    });
  }

  // 사용량 예약 성공 후에만 OpenAI 호출
  let answer: string;

  try {
    const refs = buildReferences(
      input.question,
      input.scenarioId,
      input.stepIndex
    );

    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      maxRetries: 0,
      timeout: 20000,
    });

    const r = await openai.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-5.4-mini',

      instructions: SYSTEM_PROMPT,

      input:
        `[지금 보고 있는 화면]\n` +
        `${buildContext(input.scenarioId, input.stepIndex)}\n\n` +
        (refs
          ? `[참고 자료: 질문과 비슷한 사이트 안내]\n${refs}\n\n`
          : '') +
        (input.repo
          ? `[내 GitHub 저장소 상황]\n${input.repo}\n\n`
          : '') +
        `[질문]\n${input.question}`,

      max_output_tokens: MAX_OUTPUT_TOKENS,
    });

    answer =
      r.output_text?.trim() ||
      '답을 만들지 못했어요. 다시 물어봐 주세요.';
  } catch {
    console.error('OpenAI request failed');

    // 실패한 요청도 사용량에 포함
    try {
      const { error } = await supabase
        .from('ask_logs')
        .update({ status: 'failed' })
        .eq('id', reservationId);

      if (error) {
        console.error('Failed to update request status');
      }
    } catch {
      console.error('Failed to update request status');
    }

    return res.status(502).json({
      error: 'AI가 지금 답하기 어려워요. 잠시 후 다시 시도해 주세요.',
    });
  }

  // 기존 예약 기록에 답변 업데이트
  try {
    const { error } = await supabase
      .from('ask_logs')
      .update({
        answer,
        status: 'completed',
      })
      .eq('id', reservationId);

    if (error) {
      console.error('Failed to save AI answer');
    }
  } catch {
    console.error('Failed to save AI answer');
  }

  return res.status(200).json({ answer });
}