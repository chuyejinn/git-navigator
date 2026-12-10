import { describe, expect, it } from 'vitest';
import { load, markDone, quizScore, save, setQuiz, setStep } from '../src/lib/progress';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('진행률 저장', () => {
  it('저장한 걸 다시 불러옴', () => {
    const store = mem();
    let s = load(store);
    s = setStep(s, 'first-push', 3);
    s = setQuiz(s, 'commit-vs-push', true);
    save(s, store);
    expect(load(store)).toEqual(s);
  });
  it('완료하면 이어하기 단계가 지워지고 중복 없음', () => {
    let s = setStep(load(mem()), 'a', 2);
    s = markDone(markDone(s, 'a'), 'a');
    expect(s.steps.a).toBeUndefined();
    expect(s.done).toEqual(['a']);
  });
  it('깨진 데이터면 빈 상태', () => {
    const store = mem();
    store.setItem('git-navigator:v1', '{broken');
    expect(load(store).done).toEqual([]);
  });
  it('퀴즈 점수', () => {
    const s = setQuiz(setQuiz(load(mem()), 'a', true), 'b', false);
    expect(quizScore(s, 8)).toEqual({ answered: 2, correct: 1, total: 8 });
  });
});
