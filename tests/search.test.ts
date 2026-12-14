import { describe, expect, it } from 'vitest';
import { findGoal, goals } from '../src/lib/search';
import { scenarios } from '../src/lib/data';

describe('홈 검색', () => {
  it('rejected 에러는 push가 안 돼요로', () => {
    expect(findGoal('push 했더니 rejected 라고 떠요')?.id).toBe('push-rejected');
    expect(findGoal('error: failed to push some refs to github')?.id).toBe('push-rejected');
  });
  it('충돌, 되돌리기, 설정', () => {
    expect(findGoal('CONFLICT 났어요')?.id).toBe('conflict');
    expect(findGoal('커밋 취소하고 싶어요')?.id).toBe('undo');
    expect(findGoal('Author identity unknown')?.id).toBe('setup');
  });
  it('모르는 말이면 없음', () => {
    expect(findGoal('점심 메뉴 추천')).toBeUndefined();
    expect(findGoal('   ')).toBeUndefined();
  });
  it('모든 상황이 실제 길찾기와 단계를 가리킴', () => {
    for (const g of goals) {
      const sc = scenarios.find((s) => s.id === g.scenarioId);
      expect(sc, g.id).toBeTruthy();
      if (g.stepIndex !== undefined) expect(sc!.steps[g.stepIndex], g.id).toBeTruthy();
    }
  });
});
