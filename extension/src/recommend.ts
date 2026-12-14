// Git 상태 → 추천 상황 (SPEC 5-3 추천 규칙)
import type { GitState } from './state';
import { T } from './texts';

export type Pick = { id: string; reason?: string };

const ALL = ['setup', 'first-push', 'save-again', 'get-code', 'branch', 'undo', 'conflict', 'team-flow'];
const DEFAULT_BRANCHES = ['main', 'master'];

function top(s: GitState): Pick | undefined {
  if (!s.folder) return undefined;
  if (s.conflicts) return { id: 'conflict', reason: T.why.conflict(s.conflicts) };
  if (!s.repo) return { id: 'first-push', reason: T.why.noRepo };
  if (!s.remoteUrl) return { id: 'first-push', reason: T.why.noRemote };
  if (s.behind && s.ahead) return { id: 'get-code', reason: T.why.diverged };
  if (s.behind) return { id: 'get-code', reason: T.why.behind(s.behind) };
  if (s.changes) return { id: 'save-again', reason: T.why.changes(s.changes) };
  if (s.ahead || (s.hasCommits && !s.upstream)) return { id: 'save-again', reason: T.why.ahead };
  if (s.branch && DEFAULT_BRANCHES.includes(s.branch)) return { id: 'branch', reason: T.why.onMain };
  return { id: 'team-flow', reason: T.why.onBranch };
}

// 첫 번째가 추천. 나머지는 원래 순서, undo·setup은 맨 아래
export function recommend(s: GitState): Pick[] {
  const first = top(s);
  const rest = ALL.filter((id) => id !== first?.id && id !== 'undo' && id !== 'setup');
  return [...(first ? [first] : []), ...rest.map((id) => ({ id })), { id: 'undo' }, { id: 'setup' }].filter(
    (p, i, arr) => arr.findIndex((q) => q.id === p.id) === i,
  );
}
