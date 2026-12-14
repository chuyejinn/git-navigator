// POST /api/ask  — AI 질문 (OpenAI) + 기록/사용량 제한 (Supabase)
// 비밀 키는 환경변수에서만 읽어요. 브라우저에는 절대 보내지 않아요.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import OpenAI from 'openai';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { SYSTEM_PROMPT, buildContext, startOfTodayKST, validate } from '../src/lib/prompt.js';
import { buildReferences } from '../src/lib/retrieve.js';
import { limits, whoAsks } from './_session.js';

function db(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null; // Supabase 없이도 질문은 동작
  return createClient(url, key, { auth: { persistSession: false } });
}

const hashOf = (v: string) =>
  createHash('sha256').update((process.env.IP_SALT ?? 'git-navigator') + v).digest('hex').slice(0, 32);

function ipHash(req: VercelRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  return hashOf(ip);
}

// 오늘(한국 시간) column 값이 같은 질문 수. 못 읽으면 null
async function countToday(supabase: SupabaseClient, column: 'ip_hash' | 'device_hash' | 'user_hash', value: string) {
  const { count, error } = await supabase
    .from('ask_logs')
    .select('id', { count: 'exact', head: true })
    .eq(column, value)
    .gte('created_at', startOfTodayKST().toISOString());
  // 기록을 못 읽으면 질문은 막지 않고(서비스 유지) 로그에 남겨서 알아챌 수 있게 함
  if (error) console.error(`supabase count error (${column} 제한이 꺼진 상태)`, error.message);
  return error ? null : (count ?? 0);
}

export default async function handler(req: VercelRequest, res: VercelResponse, f: typeof fetch = fetch) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST만 돼요.' });

  const input = validate(req.body ?? {});
  if (!input.ok) return res.status(400).json({ error: input.error });

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({ error: '서버에 OpenAI 키가 설정되지 않았어요.' });
  }

  const supabase = db();
  const hash = ipHash(req);

  const device = input.deviceId ? hashOf('device:' + input.deviceId) : null;
  // GitHub 로그인(웹 쿠키 또는 확장의 VS Code 로그인)이면 계정별로 세요. 확인이 안 되면 로그인 안 한 것처럼
  const user = supabase ? await whoAsks(req, f) : null;
  const account = user ? hashOf('user:' + user.id) : null;

  // 하루 질문 수 제한 (SPEC 5)
  // 로그인: 계정당 LOGIN_DAILY_LIMIT (와이파이와 상관없음)
  // 로그인 안 함: 기기 번호가 있으면 기기당 DAILY_LIMIT + IP당 IP_DAILY_LIMIT, 없으면 IP당 DAILY_LIMIT
  if (supabase) {
    const L = limits();
    const tooMany = `오늘 질문 ${L.daily}번을 다 썼어요. GitHub로 로그인하면 하루 ${L.login}번까지 물어볼 수 있어요. 아니면 내일 다시 물어봐 주세요!`;
    if (account) {
      const mine = await countToday(supabase, 'user_hash', account);
      if (mine !== null && mine >= L.login) {
        return res.status(429).json({ error: `오늘 질문 ${L.login}번을 다 썼어요. 내일 다시 물어봐 주세요!` });
      }
    } else if (device) {
      const mine = await countToday(supabase, 'device_hash', device);
      if (mine !== null && mine >= L.daily) return res.status(429).json({ error: tooMany });
      const shared = await countToday(supabase, 'ip_hash', hash);
      if (shared !== null && shared >= L.ip) {
        return res.status(429).json({ error: '같은 인터넷(와이파이)에서 오늘 질문이 너무 많았어요. GitHub로 로그인하면 따로 셀 수 있어요.' });
      }
    } else {
      const shared = await countToday(supabase, 'ip_hash', hash);
      if (shared !== null && shared >= L.daily) return res.status(429).json({ error: tooMany });
    }
  }

  // 간단한 RAG: 질문과 비슷한 사이트 안내를 찾아 근거로 붙이기
  const refs = buildReferences(input.question, input.scenarioId, input.stepIndex);

  let answer: string;
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const r = await openai.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-5.4-mini',
      instructions: SYSTEM_PROMPT,
      input: `[지금 보고 있는 화면]\n${buildContext(input.scenarioId, input.stepIndex)}\n\n${refs ? `[참고 자료: 질문과 비슷한 사이트 안내]\n${refs}\n\n` : ''}${input.repo ? `[내 GitHub 저장소 상황]\n${input.repo}\n\n` : ''}[질문]\n${input.question}`,
      max_output_tokens: 1200,
    });
    answer = r.output_text?.trim() || '답을 만들지 못했어요. 다시 물어봐 주세요.';
  } catch (e) {
    console.error('openai error', (e as Error).message);
    return res.status(502).json({ error: 'AI가 지금 답하기 어려워요. 잠시 후 다시 시도해 주세요.' });
  }

  // 기록 저장 (실패해도 답은 보여 줌)
  if (supabase) {
    const { error } = await supabase.from('ask_logs').insert({
      ip_hash: hash,
      device_hash: device,
      user_hash: account,
      scenario_id: input.scenarioId ?? null,
      step_index: input.stepIndex ?? null,
      question: input.question,
      answer,
    });
    if (error) console.error('supabase insert error', error.message);
  }

  return res.status(200).json({ answer });
}
