// 밝은/어두운 화면 (처음엔 컴퓨터 설정을 따르고, 버튼으로 바꾸면 기억해요)
export type Theme = 'light' | 'dark';
export const THEME_KEY = 'git-navigator:theme';

export function initialTheme(
  store: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage,
  prefersDark = globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
): Theme {
  try {
    const v = store?.getItem(THEME_KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    /* 저장소를 못 쓰면 컴퓨터 설정대로 */
  }
  return prefersDark ? 'dark' : 'light';
}

export function applyTheme(t: Theme, store: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  document.documentElement.dataset.theme = t;
  try {
    store?.setItem(THEME_KEY, t);
  } catch {
    /* 기억 못 해도 화면은 바뀜 */
  }
}
