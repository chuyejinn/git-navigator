import { scenarios } from '../lib/data';
import type { Saved } from '../lib/progress';

export default function Scenarios({ saved }: { saved: Saved }) {
  const groups = [
    { level: 'solo', title: '혼자 쓸 때' },
    { level: 'team', title: '같이 쓸 때 (실무)' },
  ] as const;
  return (
    <>
      <h1>🧭 무엇을 하고 싶나요?</h1>
      {groups.map((g) => (
        <section key={g.level}>
          <h2>{g.title}</h2>
          <div className="grid">
            {scenarios
              .filter((s) => s.level === g.level)
              .map((s) => {
                const done = saved.done.includes(s.id);
                const at = saved.steps[s.id];
                return (
                  <a key={s.id} className="card scenario" href={'#/guide/' + s.id}>
                    <span className="emoji">{s.emoji}</span>
                    <h3>{s.title}</h3>
                    <p>{s.summary}</p>
                    <small>
                      {done ? '✅ 완료' : at ? `▶ ${at + 1}단계부터 이어서` : `${s.steps.length}단계`}
                    </small>
                  </a>
                );
              })}
          </div>
        </section>
      ))}
    </>
  );
}
