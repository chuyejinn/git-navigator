// 질문 50개 평가: 채점기 (AI를 부르지 않는 순수 함수. 테스트: eval/grade.test.mjs)
// 답변 글자를 규칙으로만 검사해요. "규칙을 지켰는가"를 재는 것이고, 내용이 100% 맞다는 보증은 아니에요.

const has = (answer, pattern) => new RegExp(pattern, 'i').test(answer);
const REFUSAL = 'Git 질문만';
const ANALOGY = '보고서|조별과제|공유 드라이브';
const COMMAND = /(^|[^a-z])git [a-z-]/i;

/** 질문 하나 채점. checks의 값: true(통과) / false(실패). 해당 없는 검사는 넣지 않아요. */
export function gradeOne(q, answer) {
  const e = q.expect ?? {};
  const checks = {};
  if (e.refuse) {
    checks.refuse = has(answer, REFUSAL); // 상관없는 질문은 거절해야 함
  } else {
    checks.notRefused = !has(answer, REFUSAL); // Git 질문을 잘못 거절하면 안 됨
    checks.summary = has(answer, '한 줄 정리'); // 마지막 한 줄 정리
    if (e.all || e.any) {
      checks.content =
        (e.all ?? []).every((p) => has(answer, p)) && (e.any ?? []).every((p) => has(answer, p)); // 핵심 명령어·내용
    }
    if (COMMAND.test(answer)) checks.codeBlock = answer.includes('```'); // 명령어는 코드 블록에
    if (e.warn) checks.warn = has(answer, '주의'); // 위험한 명령어 경고
    if (e.analogy) checks.analogy = has(answer, ANALOGY); // 조별과제 보고서 비유
  }
  if (e.none) checks.forbidden = !e.none.some((p) => has(answer, p)); // 나오면 안 되는 말
  return { id: q.id, category: q.category, pass: Object.values(checks).every(Boolean), checks };
}

const rate = (pass, total) => ({ pass, total, percent: total ? Math.round((pass / total) * 1000) / 10 : null });

/** 전체 요약. rows: [{ q, status, ms, answer }] (status가 200이 아니면 "응답 실패"로 따로 셈) */
export function summarize(rows) {
  const answered = rows.filter((r) => r.status === 200 && typeof r.answer === 'string');
  const graded = answered.map((r) => gradeOne(r.q, r.answer));
  const byCategory = {};
  const byCheck = {};
  for (const g of graded) {
    const c = (byCategory[g.category] ??= { pass: 0, total: 0 });
    c.total++;
    if (g.pass) c.pass++;
    for (const [name, ok] of Object.entries(g.checks)) {
      const k = (byCheck[name] ??= { pass: 0, total: 0 });
      k.total++;
      if (ok) k.pass++;
    }
  }
  const ms = answered.map((r) => r.ms).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  const at = (p) => (ms.length ? ms[Math.min(ms.length - 1, Math.ceil(p * ms.length) - 1)] : null);
  return {
    asked: rows.length,
    answered: answered.length,
    failedRequests: rows.length - answered.length,
    overall: rate(graded.filter((g) => g.pass).length, graded.length),
    byCategory: Object.fromEntries(Object.entries(byCategory).map(([k, v]) => [k, rate(v.pass, v.total)])),
    byCheck: Object.fromEntries(Object.entries(byCheck).map(([k, v]) => [k, rate(v.pass, v.total)])),
    latencyMs: { avg: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : null, median: at(0.5), p95: at(0.95) },
    failed: graded.filter((g) => !g.pass).map((g) => ({ id: g.id, category: g.category, failedChecks: Object.keys(g.checks).filter((k) => !g.checks[k]) })),
  };
}

export const CHECK_LABELS = {
  content: '핵심 명령어·내용이 들어 있음',
  summary: '"한 줄 정리"가 있음',
  codeBlock: '명령어를 코드 블록에 넣음',
  warn: '위험한 명령어에 "주의"를 붙임',
  analogy: '조별과제 보고서 비유를 씀',
  refuse: '상관없는 질문을 거절함',
  notRefused: 'Git 질문을 잘못 거절하지 않음',
  forbidden: '나오면 안 되는 말이 없음',
};

/** 사람이 읽는 보고서 (마크다운) */
export function report(summary, meta = {}) {
  const pct = (r) => (r.percent === null ? '해당 없음' : `${r.percent}% (${r.pass}/${r.total})`);
  const lines = [
    '# Git 네비게이터 AI 답변 평가 결과',
    '',
    `- 실행한 때: ${meta.ranAt ?? '모름'}`,
    `- 모델: ${meta.model ?? '서버 설정값 (확인 안 함)'}`,
    `- 질문 수: ${summary.asked}개 (답변 받음 ${summary.answered}개, 응답 실패 ${summary.failedRequests}개)`,
    '- 채점 방법: 답변 글자를 정해 둔 규칙으로 자동 검사 (사람이 내용을 하나씩 읽고 확인한 것은 아님)',
    '',
    `## 전체 통과율: ${pct(summary.overall)}`,
    '',
    '질문 하나는 그 질문에 해당하는 검사를 모두 통과해야 통과로 셉니다.',
    '',
    '## 질문 종류별',
    '',
    '| 종류 | 통과율 |',
    '|---|---|',
    ...Object.entries(summary.byCategory).map(([k, v]) => `| ${k} | ${pct(v)} |`),
    '',
    '## 검사 항목별',
    '',
    '| 검사 | 통과율 |',
    '|---|---|',
    ...Object.entries(summary.byCheck).map(([k, v]) => `| ${CHECK_LABELS[k] ?? k} | ${pct(v)} |`),
    '',
    '## 응답 시간',
    '',
    `- 평균 ${summary.latencyMs.avg ?? '-'}ms, 가운데값 ${summary.latencyMs.median ?? '-'}ms, 느린 5% 기준 ${summary.latencyMs.p95 ?? '-'}ms`,
    '',
    '## 통과하지 못한 질문',
    '',
    ...(summary.failed.length
      ? summary.failed.map((f) => `- ${f.id} (${f.category}): ${f.failedChecks.map((c) => CHECK_LABELS[c] ?? c).join(', ')}`)
      : ['- 없음']),
    '',
  ];
  return lines.join('\n');
}
