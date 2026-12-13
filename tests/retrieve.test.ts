import { describe, expect, it } from 'vitest';
import { buildDocs, buildReferences, retrieve, tokens } from '../src/lib/retrieve';

describe('AI 질문 근거 찾기 (RAG)', () => {
  it('사이트 데이터로 자료 조각을 만듦', () => {
    const ids = buildDocs().map((d) => d.id);
    expect(ids).toContain('save-again#4');
    expect(ids).toContain('compare:commit-vs-push');
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('한글은 두 글자씩, 말끝은 뺌', () => {
    const t = tokens('커밋했어요 git push');
    expect(t.has('커밋')).toBe(true);
    expect(t.has('push')).toBe(true);
    expect(t.has('어요')).toBe(false);
  });
  it('rejected 에러면 에러 안내를 찾음', () => {
    expect(retrieve('git push 했더니 rejected 떠요')[0].id).toBe('error:rejected ... fetch first');
  });
  it('용어 차이를 물으면 용어 비교를 찾음', () => {
    expect(retrieve('커밋이랑 푸시 차이가 뭐예요?')[0].id).toBe('compare:commit-vs-push');
  });
  it('되돌리기를 물으면 되돌리기 길찾기를 찾음', () => {
    expect(retrieve('실수로 커밋했는데 되돌리고 싶어요').every((d) => d.id.startsWith('undo#'))).toBe(true);
  });
  it('Git과 상관없거나 너무 짧은 질문이면 붙이지 않음', () => {
    expect(retrieve('오늘 날씨 어때?')).toEqual([]);
    expect(buildReferences('이거 왜 안 돼요?', 'save-again', 4)).toBe('');
  });
  it('지금 보는 단계는 이미 들어가므로 빼고, 최대 3개', () => {
    const found = retrieve('git push 했더니 rejected 떠요', { exclude: 'first-push#7' });
    expect(found.map((d) => d.id)).not.toContain('first-push#7');
    expect(found.length).toBeLessThanOrEqual(3);
  });
});
