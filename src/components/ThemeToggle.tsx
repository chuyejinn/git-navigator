import { useState } from 'react';
import { applyTheme, type Theme } from '../lib/theme';

// 위쪽 막대의 밝은/어두운 화면 버튼
export default function ThemeToggle() {
  const [t, setT] = useState<Theme>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  const next: Theme = t === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className="theme-btn"
      aria-label={next === 'dark' ? '어두운 화면으로' : '밝은 화면으로'}
      title={next === 'dark' ? '어두운 화면으로' : '밝은 화면으로'}
      onClick={() => {
        applyTheme(next);
        setT(next);
      }}
    >
      {t === 'dark' ? (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor" /><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" /></svg>
      )}
    </button>
  );
}
