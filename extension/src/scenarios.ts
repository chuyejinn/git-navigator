// 웹사이트와 같은 상황·단계 데이터에 {아이디}, {저장소} 채우기
import data from '../../src/data/scenarios.json';
import { fill, type Vars } from '../../src/lib/github';
import type { Scenario, Step } from '../../src/types';

export const scenarios = data as Scenario[];

export function findStep(id: string, index: number): Step | undefined {
  return scenarios.find((s) => s.id === id)?.steps[index];
}

const f = (t: string | undefined, v: Vars) => (t === undefined ? undefined : fill(t, v));

export function filled(vars: Vars): Scenario[] {
  return scenarios.map((sc) => ({
    ...sc,
    steps: sc.steps.map((st) => ({
      ...st,
      command: f(st.command, vars),
      explain: fill(st.explain, vars),
      expect: f(st.expect, vars),
      verify: st.verify && { command: fill(st.verify.command, vars), see: fill(st.verify.see, vars) },
      errors: st.errors?.map((e) => ({ message: fill(e.message, vars), fix: fill(e.fix, vars) })),
    })),
  }));
}
