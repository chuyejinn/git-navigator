import home from '../data/home.json' with { type: 'json' };

export type HomeLine = { cmd: string; note: string };
export type HomeGoal = {
  id: string;
  label: string;
  keywords: string[];
  scenarioId: string;
  stepIndex?: number;
  title: string;
  why: string;
  analogy: string;
  lines: HomeLine[];
};

export const goals = home as HomeGoal[];

// 검색어에 가장 많이, 가장 길게 맞는 키워드를 가진 상황을 고른다
export function findGoal(query: string): HomeGoal | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  let best: HomeGoal | undefined;
  let bestScore = 0;
  for (const g of goals) {
    let score = 0;
    for (const k of g.keywords) if (q.includes(k.toLowerCase())) score += k.length;
    if (g.label.toLowerCase().includes(q)) score += q.length;
    if (score > bestScore) {
      best = g;
      bestScore = score;
    }
  }
  return best;
}
