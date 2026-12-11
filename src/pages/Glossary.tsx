import { useState } from 'react';
import { glossary } from '../lib/data';

const levels = [
  { id: 'must', label: '필수' },
  { id: 'work', label: '실무에서 쓰는 말' },
  { id: 'later', label: '익숙해진 뒤에' },
] as const;

export default function Glossary() {
  const [q, setQ] = useState('');
  const k = q.trim().toLowerCase();
  const list = glossary.filter((t) => !k || (t.term + t.en + t.explain).toLowerCase().includes(k));
  return (
    <>
      <h1>용어 사전</h1>
      <input className="search" placeholder="용어 찾기 (예: push, 브랜치)" value={q} onChange={(e) => setQ(e.target.value)} />
      {levels.map((l) => {
        const items = list.filter((t) => t.level === l.id);
        if (!items.length) return null;
        return (
          <section key={l.id}>
            <h2>{l.label}</h2>
            <dl className="terms">
              {items.map((t) => (
                <div key={t.term}>
                  <dt>
                    {t.term} <small>{t.en}</small>
                  </dt>
                  <dd>{t.explain}</dd>
                  <dd className="analogy"><b>조별과제로 치면</b> {t.analogy}</dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
      {!list.length && <p>찾는 용어가 없어요. 도움말에서 AI 선배에게 물어보세요.</p>}
    </>
  );
}
