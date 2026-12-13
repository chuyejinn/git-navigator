// AI 질문용 검색 (간단한 RAG): 질문과 비슷한 사이트 안내를 찾아 근거로 붙여요.
// 외부 서비스 없이 사이트 데이터(상황, 에러, 용어 비교, 용어)만 씀. 서버 함수와 테스트에서 함께 사용.
import scenarios from '../data/scenarios.json' with { type: 'json' };
import glossary from '../data/glossary.json' with { type: 'json' };
import compare from '../data/compare.json' with { type: 'json' };
import guides from '../data/guides.json' with { type: 'json' };
import type { CompareCard, Guides, Scenario, Term } from '../types';

export type Doc = { id: string; title: string; text: string };

export const TOP_K = 3;
const MIN_SCORE = 5; // 이보다 덜 맞으면 근거로 안 씀
const MAX_TEXT = 400; // 자료 하나당 글자 수 (비용 보호)

// 사이트 데이터를 작은 자료 조각으로 나누기
export function buildDocs(): Doc[] {
  const docs: Doc[] = [];
  for (const sc of scenarios as Scenario[]) {
    sc.steps.forEach((st, i) => {
      const errors = (st.errors ?? []).map((e) => `에러 "${e.message}": ${e.fix}`).join('\n');
      docs.push({
        id: `${sc.id}#${i}`,
        title: `길찾기 "${sc.title}" ${i + 1}/${sc.steps.length}단계: ${st.title}`,
        text: [st.command ? `명령어: ${st.command}` : '', st.explain, st.analogy ? `비유: ${st.analogy}` : '', errors]
          .filter(Boolean)
          .join('\n'),
      });
    });
  }
  for (const e of (guides as Guides).errors) {
    docs.push({ id: `error:${e.error}`, title: `자주 보는 에러 "${e.error}"`, text: `뜻: ${e.meaning}\n해결: ${e.fix}` });
  }
  for (const c of compare as CompareCard[]) {
    docs.push({
      id: `compare:${c.id}`,
      title: `용어 비교 "${c.left} vs ${c.right}"`,
      text: [...c.rows.map((r) => `${r.label} ${c.left}: ${r.left} / ${c.right}: ${r.right}`), c.summary].join('\n'),
    });
  }
  for (const t of glossary as Term[]) {
    docs.push({ id: `term:${t.en}`, title: `용어 "${t.term} (${t.en})"`, text: `${t.explain}\n비유: ${t.analogy}` });
  }
  return docs;
}

// 말끝이나 흔한 말은 비교에서 빼요
const STOP = new Set(
  '해요 어요 아요 세요 돼요 나요 까요 했어 했더 더니 이랑 랑커 뭐예 예요 어떻 떻게 게해 싶어 고싶 는데 했는 이거 거왜 안돼 어때 하는 하나 해야 부터 는법 오늘 git'.split(' '),
);

// 영어/숫자는 단어로, 한글은 두 글자씩 잘라서 비교 (조사가 붙어도 맞도록)
export function tokens(text: string): Set<string> {
  const out = new Set<string>();
  const s = text.toLowerCase();
  for (const w of s.match(/[a-z0-9][a-z0-9_-]+/g) ?? []) out.add(w);
  for (const run of s.match(/[가-힣]+/g) ?? []) {
    for (let i = 0; i < run.length - 1; i++) out.add(run.slice(i, i + 2));
  }
  for (const t of STOP) out.delete(t);
  return out;
}

// 용어 사전으로 한글과 영어를 서로 이어 줘요 (커밋 <-> commit)
const SYNONYMS: [string, string][] = (glossary as Term[]).map((t) => [t.term.toLowerCase(), t.en.toLowerCase()]);
SYNONYMS.push(['충돌', 'conflict'], ['되돌리', 'revert'], ['합치', 'merge'], ['받기', 'pull']);
function expand(question: string): Set<string> {
  const q = question.toLowerCase();
  const extra = SYNONYMS.filter(([ko, en]) => q.includes(ko) || q.includes(en)).map(([ko, en]) => `${ko} ${en}`);
  return tokens(extra.join(' '));
}

const DOCS = buildDocs();
const DOC_TOKENS = DOCS.map((d) => tokens(`${d.title}\n${d.text}`));
const TITLE_TOKENS = DOCS.map((d) => tokens(d.title));
const DF = new Map<string, number>();
for (const set of DOC_TOKENS) for (const t of set) DF.set(t, (DF.get(t) ?? 0) + 1);

// 드문 낱말이 맞을수록 점수가 커요 (idf)
function idf(t: string): number {
  return Math.log(1 + DOCS.length / (DF.get(t) ?? DOCS.length));
}

export function retrieve(question: string, opts: { exclude?: string; k?: number } = {}): (Doc & { score: number })[] {
  const q = tokens(question);
  if (q.size === 0) return [];
  // 질문에 직접 쓴 말은 1, 용어 사전으로 이어 준 말은 0.5
  const weights = new Map<string, number>([...q].map((t) => [t, 1]));
  for (const t of expand(question)) if (!weights.has(t)) weights.set(t, 0.5);
  return DOCS.map((d, i) => {
    let score = 0;
    // 제목에 맞으면 두 배
    for (const [t, w] of weights) if (DOC_TOKENS[i].has(t)) score += w * idf(t) * (TITLE_TOKENS[i].has(t) ? 2 : 1);
    return { ...d, score };
  })
    .filter((d) => d.id !== opts.exclude && d.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.k ?? TOP_K);
}

// 프롬프트에 붙일 글. 찾은 게 없으면 빈 글자
export function buildReferences(question: string, scenarioId?: string, stepIndex?: number): string {
  const exclude = scenarioId !== undefined && stepIndex !== undefined ? `${scenarioId}#${stepIndex}` : undefined;
  const found = retrieve(question, { exclude });
  return found.map((d, i) => `${i + 1}) ${d.title}\n${d.text.slice(0, MAX_TEXT)}`).join('\n\n');
}
