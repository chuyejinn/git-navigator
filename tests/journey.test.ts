import { describe, expect, it } from 'vitest';
import { scenarios } from '../src/lib/data';
import { journey } from '../src/lib/journey';
import { initialTheme } from '../src/lib/theme';

const empty = { steps: {}, done: [], quiz: {}, vars: {} };

describe('나의 Git 지도', () => {
  it('처음이면 첫 상황부터 추천, 0개 완료', () => {
    const j = journey(empty, scenarios);
    expect(j.total).toBe(8);
    expect(j.done).toBe(0);
    expect(j.next?.scenario.id).toBe('setup');
    expect(j.next?.resume).toBe(false);
  });
  it('하던 상황이 있으면 그 단계부터 이어서', () => {
    const j = journey({ ...empty, done: ['setup', 'first-push'], steps: { 'save-again': 2 } }, scenarios);
    expect(j.done).toBe(2);
    expect(j.next).toMatchObject({ step: 2, resume: true });
    expect(j.next?.scenario.id).toBe('save-again');
    expect(j.stops.find((s) => s.id === 'save-again')?.status).toBe('now');
  });
  it('되돌리기(위험)는 다음 추천으로 고르지 않고 주의 표시', () => {
    const done = scenarios.map((s) => s.id).filter((id) => id !== 'undo');
    const j = journey({ ...empty, done }, scenarios);
    expect(j.next).toBeUndefined();
    expect(j.stops.find((s) => s.id === 'undo')?.danger).toBe(true);
  });
  it('모든 상황에 짧은 이름이 있음', () => scenarios.forEach((s) => expect(s.short, s.id).toBeTruthy()));
});

describe('밝은/어두운 화면', () => {
  const store = (v: string | null) => ({ getItem: () => v });
  it('고른 적 있으면 그대로, 없으면 컴퓨터 설정', () => {
    expect(initialTheme(store('dark'), false)).toBe('dark');
    expect(initialTheme(store('light'), true)).toBe('light');
    expect(initialTheme(store(null), true)).toBe('dark');
    expect(initialTheme(store('이상한값'), false)).toBe('light');
  });
});
