// AI 질문용 프롬프트 만들기 (서버 함수와 테스트에서 함께 사용)
import scenarios from '../data/scenarios.json' with { type: 'json' };
import glossary from '../data/glossary.json' with { type: 'json' };
import type { Scenario, Term } from '../types';

export const MAX_QUESTION = 1000;
export const MAX_REPO = 1500; // src/lib/github.ts MAX_REPO_CONTEXT와 같게

const analogyTable = (glossary as Term[])
  .filter((t) => t.level !== 'later')
  .map((t) => `- ${t.en}: ${t.analogy}`)
  .join('\n');

export const SYSTEM_PROMPT = `너는 Git을 처음 배우는 사람을 돕는 10년 차 개발자 선배야.
규칙:
- 10살도 이해할 수 있는 쉬운 한국어로, 짧고 친절하게 답해.
- 개념은 항상 "조별과제 보고서" 비유로 설명해. 아래 대응표를 그대로 써. 다른 비유는 쓰지 마. 두 용어의 차이를 물어도 두 용어 모두 이 비유로 설명해.
${analogyTable}
- 명령어는 \`\`\`bash 코드 블록에 넣어.
- 기록을 지우거나 덮어쓰는 명령어(reset --hard, push --force, rebase 등)와, 파일이나 브랜치를 되살릴 수 없게 지우는 명령어(clean -f, branch -D, restore 등)를 말할 땐 맨 앞에 "주의:"와 이유를 붙여. 이미 push했다면 revert를 먼저 권해.
- 비밀번호, API 키, 토큰을 채팅이나 커밋에 넣으라고 하지 마.
- Git, GitHub, 터미널과 상관없는 질문이면 "Git 질문만 도와줄 수 있어요"라고 정중히 거절해.
- [참고 자료]가 있으면 그 사이트 안내 내용을 근거로 답하고, 자료와 다른 말을 지어내지 마.
- 마지막 줄에 "한 줄 정리:"로 핵심을 한 문장으로 적어.`;

export function findStep(scenarioId?: string, stepIndex?: number) {
  const sc = (scenarios as Scenario[]).find((s) => s.id === scenarioId);
  if (!sc) return undefined;
  const step = typeof stepIndex === 'number' ? sc.steps[stepIndex] : undefined;
  return { scenario: sc, step, stepIndex };
}

export function buildContext(scenarioId?: string, stepIndex?: number): string {
  const found = findStep(scenarioId, stepIndex);
  if (!found) return '사용자는 특정 단계를 보고 있지 않아요.';
  const { scenario, step } = found;
  if (!step) return `사용자가 보고 있는 길찾기: "${scenario.title}"`;
  return [
    `사용자가 보고 있는 길찾기: "${scenario.title}" (${(stepIndex ?? 0) + 1}/${scenario.steps.length}단계)`,
    `단계 제목: ${step.title}`,
    step.command ? `명령어: ${step.command}` : '',
    `설명: ${step.explain}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export type AskInput = { question?: unknown; scenarioId?: unknown; stepIndex?: unknown; repo?: unknown; deviceId?: unknown };

// 브라우저·확장이 처음 쓸 때 만든 무작위 기기 번호 (영문·숫자·하이픈 8~64자)
export const validDevice = (d: unknown): d is string => typeof d === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(d);

export function validate(body: AskInput):
  | { ok: true; question: string; scenarioId?: string; stepIndex?: number; repo?: string; deviceId?: string }
  | { ok: false; error: string } {
  const q = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!q) return { ok: false, error: '질문을 적어 주세요.' };
  if (q.length > MAX_QUESTION) return { ok: false, error: `질문은 ${MAX_QUESTION}자까지 쓸 수 있어요.` };
  const scenarioId = typeof body.scenarioId === 'string' ? body.scenarioId : undefined;
  const stepIndex =
    typeof body.stepIndex === 'number' && Number.isInteger(body.stepIndex) && body.stepIndex >= 0
      ? body.stepIndex
      : undefined;
  // 브라우저가 GitHub 공개 API로 만든 요약. 길면 잘라서 비용 보호
  const repo = typeof body.repo === 'string' && body.repo.trim() ? body.repo.trim().slice(0, MAX_REPO) : undefined;
  return { ok: true, question: q, scenarioId, stepIndex, ...(repo ? { repo } : {}), ...(validDevice(body.deviceId) ? { deviceId: body.deviceId } : {}) };
}

export function startOfTodayKST(now = new Date()): Date {
  // 한국 시간 자정 기준으로 하루를 셈
  const kst = new Date(now.getTime() + 9 * 3600_000);
  kst.setUTCHours(0, 0, 0, 0);
  return new Date(kst.getTime() - 9 * 3600_000);
}
