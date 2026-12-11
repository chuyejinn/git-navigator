import { useState } from 'react';
import AskAI from '../components/AskAI';
import Command from '../components/Command';
import PlaceMap from '../components/PlaceMap';
import { scenarios } from '../lib/data';
import type { Saved } from '../lib/progress';

type Props = {
  id: string;
  saved: Saved;
  onStep: (id: string, step: number) => void;
  onDone: (id: string) => void;
  startAt?: number;
};

export default function Guide({ id, saved, onStep, onDone, startAt }: Props) {
  const sc = scenarios.find((s) => s.id === id);
  const [i, setI] = useState(() => {
    const want = Number.isInteger(startAt) && startAt! >= 0 ? startAt! : saved.steps[id] ?? 0;
    return Math.min(want, (sc?.steps.length ?? 1) - 1);
  });
  const [finished, setFinished] = useState(false);

  if (!sc) return <p>길찾기를 찾을 수 없어요. <a href="#/scenarios">목록으로</a></p>;

  const step = sc.steps[i];
  const last = i === sc.steps.length - 1;
  const move = (n: number) => {
    setI(n);
    onStep(sc.id, n);
    window.scrollTo(0, 0);
  };

  if (finished)
    return (
      <div className="done">
        <h1>{sc.title} 완료</h1>
        <p className="lead">잘했어요. 다음에 해 볼 만한 길찾기예요.</p>
        <ul className="list">
          {scenarios
            .filter((s) => s.id !== sc.id && !saved.done.includes(s.id))
            .slice(0, 3)
            .map((s) => (
              <li key={s.id}>
                <a href={'#/guide/' + s.id}>
                  <strong>{s.title}</strong>
                  <span>{s.summary}</span>
                </a>
              </li>
            ))}
        </ul>
        <a className="btn" href="#/scenarios">
          목록으로
        </a>
      </div>
    );

  return (
    <>
      <a className="back" href="#/scenarios">
        길찾기 목록
      </a>
      <h1>{sc.title}</h1>
      <div className="progress" aria-label={`${i + 1} / ${sc.steps.length} 단계`}>
        <div style={{ width: `${((i + 1) / sc.steps.length) * 100}%` }} />
      </div>
      <p className="muted">
        {i + 1} / {sc.steps.length} 단계
      </p>

      {step.place && <PlaceMap active={step.place} compact />}

      <article key={i} className={'step' + (step.danger ? ' danger' : '')}>
        <h2>
          <span className="step-no">{i + 1}</span>
          {step.title}
          {step.danger && <span className="pill warn-pill">주의</span>}
        </h2>
        {step.web && <p className="tag">GitHub 웹사이트에서 해요</p>}
        {step.command && <Command text={step.command} />}
        <p>{step.explain}</p>
        {step.analogy && <p className="analogy"><b>조별과제로 치면</b> {step.analogy}</p>}
        {step.danger && step.dangerNote && <p className="warn">{step.dangerNote}</p>}
        {step.expect && (
          <div className="expect">
            <small>성공하면 이렇게 보여요</small>
            <pre>{step.expect}</pre>
          </div>
        )}
        {step.errors?.length ? (
          <details>
            <summary>이런 에러가 나요</summary>
            <ul>
              {step.errors.map((e) => (
                <li key={e.message}>
                  <code>{e.message}</code>
                  <p>{e.fix}</p>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <AskAI key={`${sc.id}-${i}`} scenarioId={sc.id} stepIndex={i} />
      </article>

      <div className="nav-buttons">
        <button className="secondary" disabled={i === 0} onClick={() => move(i - 1)}>
          이전
        </button>
        {last ? (
          <button
            onClick={() => {
              onDone(sc.id);
              setFinished(true);
              window.scrollTo(0, 0);
            }}
          >
            완료
          </button>
        ) : (
          <button onClick={() => move(i + 1)}>했어요, 다음 단계</button>
        )}
      </div>
    </>
  );
}
