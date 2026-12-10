import { useState } from 'react';

export default function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      /* 복사 권한이 없으면 조용히 무시 */
    }
  };
  return (
    <button className="copy" onClick={copy} aria-label="명령어 복사">
      {done ? '복사됨 ✓' : '복사'}
    </button>
  );
}
