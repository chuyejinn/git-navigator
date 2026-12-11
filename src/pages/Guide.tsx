import { useState } from 'react';
import AskAI from '../components/AskAI';
import Command from '../components/Command';
import GitHubBox from '../components/GitHubBox';
import PushCheck from '../components/PushCheck';
import RichText, { Inline } from '../components/RichText';
import PlaceMap from '../components/PlaceMap';
import { scenarios } from '../lib/data';
import { fill, keysIn } from '../lib/github';
import type { Saved } from '../lib/progress';

type Props = {
  id: string;
  saved: Saved;
  onStep: (id: string, step: number) => void;
  onDone: (id: string) => void;
  onVar: (key: string, value: string) => void;
  startAt?: number;
};

export default function Guide({ id, saved, onStep, onDone, onVar, startAt }: Props) {
  const sc = scenarios.find((s) => s.id === id);
  const [i, setI] = useState(() => {
    const want = Number.isInteger(startAt) && startAt! >= 0 ? startAt! : saved.steps[id] ?? 0;
    return Math.min(want, (sc?.steps.length ?? 1) - 1);
  });
  const [finished, setFinished] = useState(false);

  if (!sc) return <p>길찾기를 찾을 수 없어요. <a href="#/scenarios">목록으로</a></p>;

  const step = sc.steps[i];
  const vars = saved.vars;
  // 이 길찾기에 나오는 빈칸 + push 확인이 있으면 아이디·저장소
  const keys = keysIn(sc.steps.flatMap((s) => [s.command, s.expect]));
  if (sc.steps.some((s) => s.check !== undefined || s.pr)) for (const k of ['아이디', '저장소']) if (!keys.includes(k)) keys.push(k);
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
      <nav className="crumbs" aria-label="현재 위치">
        <a href="#/scenarios">길찾기</a>
        <span aria-hidden="true">›</span>
        <span>{sc.title}</span>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{i + 1}단계</span>
      </nav>
      <h1>{sc.title}</h1>
      {/* 단계 표시: 지난 단계는 ✓, 눌러서 바로 이동 */}
      <ol className="stepper" aria-label={`${sc.steps.length}단계 중 ${i + 1}단계`}>
        {sc.steps.map((s, n) => (
          <li key={n} className={n < i ? 'past' : n === i ? 'now' : ''}>
            <button
              type="button"
              onClick={() => n !== i && move(n)}
              aria-current={n === i ? 'step' : undefined}
              aria-label={`${n + 1}단계: ${s.title}${n < i ? ' (지남)' : ''}`}
              title={s.title}
            >
              {n < i ? '✓' : n + 1}
            </button>
          </li>
        ))}
      </ol>
      <p className="muted">
        {i + 1} / {sc.steps.length} 단계 · {step.title}
      </p>

      {keys.length > 0 && <GitHubBox keys={keys} vars={vars} onChange={onVar} />}

      {step.place && <PlaceMap active={step.place} compact />}

      <article key={i} className={'step' + (step.danger ? ' danger' : '')}>
        <h2>
          <span className="step-no">{i + 1}</span>
          {step.title}
          {step.danger && <span className="pill warn-pill">주의</span>}
        </h2>
        {step.web && <p className="tag">GitHub 웹사이트에서 해요</p>}
        {step.command && <Command text={step.command} vars={vars} />}
        <RichText className="explain" text={step.explain} />
        {step.analogy && <p className="analogy"><b>조별과제로 치면</b> <Inline text={step.analogy} /></p>}
        {step.danger && step.dangerNote && <RichText className="warn" text={step.dangerNote} />}
        {step.expect && (
          <div className="expect">
            <small>성공하면 이렇게 보여요</small>
            <pre>{fill(step.expect, vars)}</pre>
          </div>
        )}
        {step.verify && (
          <div className="verify">
            <small>제대로 됐는지 확인하려면</small>
            <Command text={step.verify.command} />
            <p>
              <Inline text={step.verify.see} />
            </p>
          </div>
        )}
        {step.check !== undefined && <PushCheck key={i} vars={vars} branch={step.check} />}
        {step.pr && <PushCheck key={i} vars={vars} branch={step.pr} kind="pr" />}
        {step.errors?.length ? (
          <details>
            <summary>이런 에러가 나요</summary>
            <ul>
              {step.errors.map((e) => (
                <li key={e.message}>
                  <code>{e.message}</code>
                  <p>
                    <Inline text={e.fix} />
                  </p>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <AskAI key={`${sc.id}-${i}`} scenarioId={sc.id} stepIndex={i} vars={vars} />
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
