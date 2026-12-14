import { useEffect, useState } from 'react';
import { logout, me, type Me } from '../lib/auth';

// 로그인 상태를 여러 곳(위쪽 막대, AI 질문 칸)이 같이 보게 해요. 로그아웃하면 모두 바뀌어요.
const EVENT = 'git-navigator:auth';

export function useMe(): [Me | null, () => Promise<void>] {
  const [who, setWho] = useState<Me | null>(null);
  useEffect(() => {
    const load = () => void me().then(setWho);
    load();
    window.addEventListener(EVENT, load);
    return () => window.removeEventListener(EVENT, load);
  }, []);
  const signOut = async () => {
    await logout();
    window.dispatchEvent(new Event(EVENT));
  };
  return [who, signOut];
}
