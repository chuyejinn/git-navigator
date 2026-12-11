// 진행률과 퀴즈 결과를 브라우저(localStorage)에 저장
export type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

const KEY = 'git-navigator:v1';

export type Saved = {
  steps: Record<string, number>; // scenarioId -> 다음에 볼 단계 번호
  done: string[]; // 끝까지 마친 scenarioId
  quiz: Record<string, boolean>; // compareId -> 맞혔는지
  vars: Record<string, string>; // 명령어 빈칸 값 (GitHub 아이디, 저장소 등, 선택)
};

const empty = (): Saved => ({ steps: {}, done: [], quiz: {}, vars: {} });

export function load(store: Storage | undefined = globalThis.localStorage): Saved {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return empty();
    const v = JSON.parse(raw);
    return { ...empty(), ...v };
  } catch {
    return empty();
  }
}

export function save(s: Saved, store: Storage | undefined = globalThis.localStorage) {
  try {
    store?.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 저장 공간이 없어도 앱은 계속 동작 */
  }
}

export function setStep(s: Saved, id: string, step: number): Saved {
  return { ...s, steps: { ...s.steps, [id]: step } };
}

export function markDone(s: Saved, id: string): Saved {
  const steps = { ...s.steps };
  delete steps[id];
  return { ...s, steps, done: s.done.includes(id) ? s.done : [...s.done, id] };
}

export function setQuiz(s: Saved, id: string, correct: boolean): Saved {
  return { ...s, quiz: { ...s.quiz, [id]: correct } };
}

export function setVar(s: Saved, key: string, value: string): Saved {
  return { ...s, vars: { ...s.vars, [key]: value } };
}

export function quizScore(s: Saved, total: number) {
  const answered = Object.keys(s.quiz).length;
  const correct = Object.values(s.quiz).filter(Boolean).length;
  return { answered, correct, total };
}
