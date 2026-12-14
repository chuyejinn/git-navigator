// 홈 '나의 Git 지도'와 '이어서 하기' 계산 (진행률은 progress.ts의 localStorage 값만 씀)
import type { Saved } from './progress';
import type { Scenario } from '../types';

export type Stop = {
  id: string;
  short: string;
  total: number;
  status: 'done' | 'now' | 'todo';
  at?: number; // 다음에 볼 단계 (0부터)
  danger: boolean; // 기록을 지우는 단계가 있는 상황
};

export type Journey = {
  stops: Stop[];
  done: number;
  total: number;
  next?: { scenario: Scenario; step: number; resume: boolean; last: boolean }; // resume: 하던 걸 이어서인지, last: 남은 게 주의 상황뿐
};

export function journey(saved: Saved, list: Scenario[]): Journey {
  const stops: Stop[] = list.map((s) => {
    const at = saved.steps[s.id];
    const status = saved.done.includes(s.id) ? 'done' : at !== undefined ? 'now' : 'todo';
    return { id: s.id, short: s.short, total: s.steps.length, status, at, danger: s.steps.some((x) => x.danger) };
  });
  // 하던 상황이 있으면 그걸, 없으면 아직 안 한 첫 상황을 추천 (위험한 상황은 맨 마지막에)
  const now = stops.find((x) => x.status === 'now');
  const todo = stops.find((x) => x.status === 'todo' && !x.danger);
  const risky = stops.find((x) => x.status === 'todo' && x.danger);
  const pick = now ?? todo ?? risky;
  const scenario = pick && list.find((s) => s.id === pick.id);
  return {
    stops,
    done: stops.filter((x) => x.status === 'done').length,
    total: stops.length,
    next: scenario ? { scenario, step: Math.min(pick!.at ?? 0, scenario.steps.length - 1), resume: !!now, last: !now && !todo } : undefined,
  };
}
