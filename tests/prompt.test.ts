import { describe, expect, it } from 'vitest';
import { SYSTEM_PROMPT, buildContext, startOfTodayKST, validate } from '../src/lib/prompt';

describe('AI 질문 프롬프트', () => {
  it('시스템 프롬프트에 조별과제 비유표가 들어감', () => {
    expect(SYSTEM_PROMPT).toContain('조별과제');
    expect(SYSTEM_PROMPT).toContain('push: 조 공유 드라이브에 올리기');
    expect(SYSTEM_PROMPT).toContain('주의:');
    expect(SYSTEM_PROMPT).toContain('clean -f'); // 파일을 지우는 명령어도 주의 (평가 q40)
    expect(SYSTEM_PROMPT).toContain('두 용어 모두 이 비유로'); // 차이 질문도 비유로 (평가 q18)
  });
  it('지금 보는 단계를 문맥으로 넣음', () => {
    const c = buildContext('first-push', 7);
    expect(c).toContain('8/8단계');
    expect(c).toContain('git push -u origin main');
  });
  it('모르는 단계면 기본 문구', () => {
    expect(buildContext('nope', 0)).toContain('보고 있지 않아요');
  });
  it('질문 검사', () => {
    expect(validate({ question: '  ' }).ok).toBe(false);
    expect(validate({ question: 'a'.repeat(1001) }).ok).toBe(false);
    expect(validate({ question: '왜 rejected?', stepIndex: -1 })).toEqual({ ok: true, question: '왜 rejected?', scenarioId: undefined, stepIndex: undefined });
  });
  it('기기 번호는 형식이 맞을 때만', () => {
    const id = '3f2b8c1e-1234-4abc-9def-0123456789ab';
    expect(validate({ question: 'q', deviceId: id })).toMatchObject({ deviceId: id });
    expect(validate({ question: 'q', deviceId: 'short' })).not.toHaveProperty('deviceId');
    expect(validate({ question: 'q', deviceId: "x'; drop table" })).not.toHaveProperty('deviceId');
    expect(validate({ question: 'q', deviceId: 42 })).not.toHaveProperty('deviceId');
  });
  it('저장소 요약은 문자열만, 길면 자름', () => {
    expect(validate({ question: 'q', repo: 123 })).not.toHaveProperty('repo');
    const v = validate({ question: 'q', repo: 'x'.repeat(5000) });
    expect(v.ok && v.repo?.length).toBe(1500);
  });
  it('하루 시작은 한국 시간 자정', () => {
    // 한국 12/10 00:30 = UTC 12/09 15:30
    const d = startOfTodayKST(new Date('2026-12-09T15:30:00Z'));
    expect(d.toISOString()).toBe('2026-12-09T15:00:00.000Z');
  });
});
