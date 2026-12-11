import { useState } from 'react';
import AskAI from '../components/AskAI';
import CopyButton from '../components/CopyButton';
import { findGoal, goals, type HomeGoal } from '../lib/search';

type Picked = { goal?: HomeGoal; via: 'search' | 'pick'; query?: string };

export default function Home() {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Picked>({ goal: goals[3], via: 'pick' });

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setPicked({ goal: findGoal(query), via: 'search', query });
  };

  const g = picked.goal;
  const href = g ? `#/guide/${g.scenarioId}${g.stepIndex !== undefined ? `/${g.stepIndex}` : ''}` : '#/help';

  return (
    <div className="home">
      <h1>어디서 막혔나요?</h1>
      <p className="lead">에러 메시지를 붙여넣거나, 아래에서 상황을 골라요.</p>

      <form className="home-search" onSubmit={search} role="search">
        <input
          aria-label="하고 싶은 일이나 에러 메시지"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="예: push 했더니 rejected 라고 떠요"
        />
        <button type="submit">길 찾기</button>
      </form>

      <div className="goal-chips">
        {goals.map((x) => (
          <button
            key={x.id}
            type="button"
            className={g?.id === x.id && picked.via === 'pick' ? 'on' : ''}
            aria-pressed={g?.id === x.id && picked.via === 'pick'}
            onClick={() => setPicked({ goal: x, via: 'pick' })}
          >
            {x.label}
          </button>
        ))}
      </div>

      <section className="result" aria-live="polite">
        {g ? (
          <>
            <p className="result-lead">{picked.via === 'search' ? '찾은 길' : '고른 상황'}</p>
            <h2>{g.title}</h2>
            <p className="muted-text">{g.why}</p>
            <div className="terminal">
              <div className="terminal-bar">
                <span>~/my-project</span>
                <span>{g.lines.length}단계</span>
              </div>
              <ol>
                {g.lines.map((l) => (
                  <li key={l.cmd}>
                    <div className="terminal-cmd">
                      <code>
                        <span className="prompt">$</span> {l.cmd}
                      </code>
                      <CopyButton text={l.cmd} />
                    </div>
                    <p># {l.note}</p>
                  </li>
                ))}
              </ol>
            </div>
            <p className="analogy">
              <b>조별과제로 치면</b> {g.analogy}
            </p>
            <div className="actions">
              <a className="btn" href={href}>
                이 길찾기 시작하기
              </a>
              <a href="#/help">그래도 모르겠으면 AI 선배에게 질문하기</a>
            </div>
          </>
        ) : (
          <>
            <p className="result-lead">찾은 길</p>
            <h2>맞는 길찾기를 못 찾았어요</h2>
            <p className="muted-text">적은 내용 그대로 AI 선배에게 물어볼 수 있어요.</p>
            <AskAI key={picked.query} startOpen initial={picked.query} />
          </>
        )}
      </section>
    </div>
  );
}
