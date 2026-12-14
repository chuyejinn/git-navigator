import { describe, expect, it } from 'vitest';
import { deviceId } from '../src/lib/ask';
import { validDevice } from '../src/lib/prompt';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('기기 번호', () => {
  it('처음 한 번 만들고 다음부터 같은 번호', () => {
    const store = memory();
    const a = deviceId(store);
    expect(validDevice(a)).toBe(true);
    expect(deviceId(store)).toBe(a);
  });
  it('저장소를 못 쓰면 없이 보냄', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => {} };
    expect(deviceId(broken)).toBeUndefined();
  });
});
