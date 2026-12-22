// 질문 50개 평가: 실행기
// 내 컴퓨터에서 켠 개발 서버(npm run dev)의 /api/ask 로 질문을 하나씩 보내고, 답을 저장한 뒤 채점해요.
// 서비스와 똑같은 길(/api/ask)을 지나므로 사용량 한도에도 그대로 세어져요. 키는 이 파일이 읽지 않아요.
//
//   npm run eval                 질문 50개 전부
//   npm run eval -- --limit 3    앞의 3개만 (연습용)
//   npm run eval -- --only q01,q35
//   npm run eval -- --grade eval/results/파일.json   저장된 답을 다시 채점만 (AI 안 부름)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { report, summarize } from './grade.mjs';

const here = (p) => new URL(p, import.meta.url);
const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const save = (rows, meta) => {
  const summary = summarize(rows);
  mkdirSync(here('./results/'), { recursive: true });
  const base = `./results/${meta.ranAt.replace(/[:.]/g, '-')}`;
  writeFileSync(here(`${base}.json`), JSON.stringify({ meta, summary, rows }, null, 2) + '\n');
  writeFileSync(here(`${base}.md`), report(summary, meta));
  console.log('\n' + report(summary, meta));
  console.log(`저장: eval/results/${base.split('/').pop()}.json, .md`);
};

const regrade = arg('--grade');
if (regrade) {
  const old = JSON.parse(readFileSync(regrade, 'utf8'));
  const byId = Object.fromEntries(JSON.parse(readFileSync(here('./questions.json'), 'utf8')).map((q) => [q.id, q]));
  save(old.rows.map((r) => ({ ...r, q: byId[r.q.id] ?? r.q })), { ...old.meta, regradedFrom: regrade, ranAt: old.meta.ranAt + '-regraded' });
  process.exit(0);
}

const base = (process.env.EVAL_URL ?? 'http://localhost:5173').replace(/\/$/, '');
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
  console.error('평가는 내 컴퓨터의 개발 서버에만 보낼 수 있어요. (실제 서비스에 질문을 몰아 보내지 않기 위해서예요)');
  process.exit(1);
}
const delay = Number(process.env.EVAL_DELAY_MS ?? 1500);

let questions = JSON.parse(readFileSync(here('./questions.json'), 'utf8'));
const only = arg('--only')?.split(',');
if (only) questions = questions.filter((q) => only.includes(q.id));
const limit = Number(arg('--limit'));
if (limit > 0) questions = questions.slice(0, limit);

const deviceId = 'eval-' + randomUUID(); // 한 번 실행 = 기기 하나. 한도를 피하려고 바꾸지 않아요.
const meta = { ranAt: new Date().toISOString(), url: base, model: process.env.OPENAI_MODEL, questionCount: questions.length };
const rows = [];
console.log(`질문 ${questions.length}개를 ${base}/api/ask 로 보내요. (질문 사이 ${delay}ms 쉼)`);

for (const q of questions) {
  const started = Date.now();
  let status = 0;
  let answer;
  let error;
  try {
    const res = await fetch(`${base}/api/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: q.question, deviceId }),
      signal: AbortSignal.timeout(60_000),
    });
    status = res.status;
    const data = await res.json().catch(() => ({}));
    answer = typeof data.answer === 'string' ? data.answer : undefined;
    error = typeof data.error === 'string' ? data.error : undefined;
  } catch (e) {
    error = e instanceof Error ? e.name : 'unknown';
  }
  rows.push({ q, status, ms: Date.now() - started, answer, error });
  console.log(`${q.id} ${status === 200 ? '답변 받음' : `실패(${status || '연결 안 됨'}) ${error ?? ''}`}`);
  // 한도 초과나 서버 설정 문제면 남은 질문도 똑같이 실패하므로 여기서 멈춰요.
  if (status === 429 || status === 503 || status === 0) {
    console.error(
      status === 429
        ? '\n질문 한도에 걸렸어요. 개발 서버를 DAILY_LIMIT=60 으로 다시 켜 주세요. (eval/README.md 참고)'
        : '\n개발 서버가 꺼져 있거나 키 설정(.env)이 없어요. (eval/README.md 참고)',
    );
    break;
  }
  await new Promise((r) => setTimeout(r, delay));
}
save(rows, meta);
