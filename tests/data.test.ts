import { DEFAULTS } from '../src/lib/github';
import { describe, expect, it } from 'vitest';
import { compares, glossary, guides, scenarios } from '../src/lib/data';

const dangerous = /reset|--force|-f\b|--amend|rebase/;

describe('콘텐츠 데이터', () => {
  it('상황 8개, 비교 카드 8개', () => {
    expect(scenarios).toHaveLength(8);
    expect(compares).toHaveLength(8);
  });
  it('상황 id가 겹치지 않음', () => {
    expect(new Set(scenarios.map((s) => s.id)).size).toBe(scenarios.length);
  });
  it('모든 단계에 제목과 설명이 있음', () => {
    for (const s of scenarios) for (const st of s.steps) {
      expect(st.title, s.id).toBeTruthy();
      expect(st.explain, `${s.id}/${st.title}`).toBeTruthy();
    }
  });
  it('기록을 지우는 명령어는 danger 표시 (CLAUDE.md 규칙)', () => {
    for (const s of scenarios) for (const st of s.steps)
      if (st.command && dangerous.test(st.command)) expect(st.danger, `${s.id}: ${st.command}`).toBe(true);
  });
  it('비교 카드마다 퀴즈와 한 줄 정리', () => {
    for (const c of compares) {
      expect(c.summary).toBeTruthy();
      expect(typeof c.quiz.answer).toBe('boolean');
      expect(c.rows.length).toBeGreaterThan(1);
    }
  });
  it('용어 사전, 장소 4개', () => {
    expect(glossary.length).toBeGreaterThan(10);
    expect(guides.places.map((p) => p.id)).toEqual(['work', 'stage', 'local', 'remote']);
  });
  it('명령어 빈칸은 아는 이름만 ({아이디} 등, src/lib/github.ts)', () => {
    for (const s of scenarios) for (const st of s.steps)
      for (const t of [st.command, st.expect, st.verify?.command])
        for (const m of t?.match(/\{[^}\s]+\}/g) ?? []) expect(Object.keys(DEFAULTS), `${s.id}: ${m}`).toContain(m.slice(1, -1));
  });
  it('굵게(**)와 코드(`) 표시가 짝이 맞음', () => {
    for (const s of scenarios) for (const st of s.steps)
      for (const t of [st.explain, st.analogy, st.dangerNote, st.verify?.see, ...(st.errors ?? []).map((e) => e.fix)]) {
        if (!t) continue;
        expect((t.match(/\*\*/g) ?? []).length % 2, `${s.id}: ${t}`).toBe(0);
        expect((t.match(/`/g) ?? []).length % 2, `${s.id}: ${t}`).toBe(0);
      }
  });
});
