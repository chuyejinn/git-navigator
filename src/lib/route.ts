import { useEffect, useState } from 'react';

// 아주 작은 해시 라우터: #/guide/first-push
export function parse(hash: string): string[] {
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

export function useRoute(): string[] {
  const [parts, setParts] = useState(() => parse(location.hash));
  useEffect(() => {
    const on = () => {
      setParts(parse(location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parts;
}

export const go = (path: string) => {
  location.hash = '#/' + path;
};
