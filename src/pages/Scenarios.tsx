import { scenarios } from '../lib/data';
import type { Saved } from '../lib/progress';

export default function Scenarios({ saved }: { saved: Saved }) {
  const groups = [
    { level: 'solo', title: '혼자 쓸 때' },
    { level: 'team', title: '같이 쓸 때 (실무)' },
  ] as const;
  return (
    <>
      <h1>무엇을 하고 싶나요?</h1>
      {groups.map((g) => (
        <section key={g.level}>
          <h2>{g.title}</h2>
          <ul className="list">
            {scenarios
              .filter((s) => s.level === g.level)
              .map((s) => {
                const done = saved.done.includes(s.id);
                const at = saved.steps[s.id];
                return (
                  <li key={s.id}>
                    <a href={'#/guide/' + s.id}>
                      <strong>{s.title}</strong>
                      <span>{s.summary}</span>
                      <small className={done ? 'is-done' : ''}>
                        {done ? '완료' : at ? `${at + 1}단계부터 이어서` : `${s.steps.length}단계`}
                      </small>
                    </a>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </>
  );
}
