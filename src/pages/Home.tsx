import { useState } from 'react';
import AskAI from '../components/AskAI';
import CopyButton from '../components/CopyButton';
import { useMe } from '../components/useMe';
import { scenarios } from '../lib/data';
import { journey } from '../lib/journey';
import type { Saved } from '../lib/progress';
import { findGoal, goals, type HomeGoal } from '../lib/search';

const MARKET = 'https://marketplace.visualstudio.com/items?itemName=chuyejinn.git-navigator-kr';

type Picked = { goal?: HomeGoal; via: 'search' | 'pick'; query?: string };

// 진행률 동그라미 (done/total)
function Ring({ done, total }: { done: number; total: number }) {
  const c = 2 * Math.PI * 15;
  return (
    <svg viewBox="0 0 36 36" className="ring" aria-hidden="true">
      <circle cx="18" cy="18" r="15" className="ring-bg" />
      <circle cx="18" cy="18" r="15" className="ring-fg" strokeDasharray={`${(done / total) * c} ${c}`} transform="rotate(-90 18 18)" />
    </svg>
  );
}

export default function Home({ saved }: { saved: Saved }) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [who] = useMe();
  const j = journey(saved, scenarios);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setPicked({ goal: findGoal(query), via: 'search', query });
  };

  const g = picked?.goal;
  const href = g ? `#/guide/${g.scenarioId}${g.stepIndex !== undefined ? `/${g.stepIndex}` : ''}` : '#/ask';
  const next = j.next;

  return (
    <div className="home">
      <section className="home-top">
        <div className="hello card">
          <p className="hello-hi">{who?.login ? `안녕하세요, ${who.login}님 👋` : 'Git 처음이어도 괜찮아요'}</p>
          <h1>오늘은 어디서 막혔나요?</h1>
          <form className="home-search" onSubmit={search} role="search">
            <input
              aria-label="하고 싶은 일이나 에러 메시지"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="에러를 붙여넣거나, 하고 싶은 일을 적어요"
            />
            <button type="submit">길 찾기</button>
          </form>
          <div className="goal-chips">
            {goals.map((x) => (
              <button
                key={x.id}
                type="button"
                className={g?.id === x.id && picked?.via === 'pick' ? 'on' : ''}
                aria-pressed={g?.id === x.id && picked?.via === 'pick'}
                onClick={() => setPicked({ goal: x, via: 'pick' })}
              >
                {x.label}
              </button>
            ))}
          </div>
        </div>

        <div className="cont">
          {next ? (
            <div>
              <p className="cont-k">{next.resume ? '이어서 하기' : j.done ? '다음 추천' : '여기서 시작해요'}</p>
              <h2>
                {next.scenario.title}
                <span>
                  {next.step + 1}단계: {next.scenario.steps[next.step].title}
                </span>
              </h2>
            </div>
          ) : (
            <div>
              <p className="cont-k">축하해요</p>
              <h2>기본 길찾기를 모두 마쳤어요</h2>
            </div>
          )}
          <div className="cont-ring">
            <Ring done={j.done} total={j.total} />
            <div>
              <b>
                {j.total}개 중 {j.done}개 완료
              </b>
              <span>진행률은 이 브라우저에 저장돼요</span>
            </div>
          </div>
          {next && (
            <a className="btn cont-go" href={`#/guide/${next.scenario.id}${next.step ? `/${next.step}` : ''}`}>
              {next.resume ? '이어서 하기' : '시작하기'}
            </a>
          )}
        </div>
      </section>

      {picked && (
        <section className="result card" aria-live="polite">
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
                <a href="#/ask">그래도 모르겠으면 AI 선배에게 질문하기</a>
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
      )}

      <section className="road-card card">
        <div className="road-h">
          <h2>나의 Git 지도</h2>
          <span>왼쪽부터 차례로 가면 좋아요</span>
        </div>
        <ol className="road">
          {j.stops.map((s, i) => (
            <li key={s.id} className={`stop2 ${s.status}${s.danger ? ' danger' : ''}`}>
              <a href={`#/guide/${s.id}${s.at ? `/${s.at}` : ''}`}>
                <span className="dot">{s.status === 'done' ? '✓' : i + 1}</span>
                <b>{s.short}</b>
                <small>{s.status === 'done' ? '완료' : s.status === 'now' ? `${(s.at ?? 0) + 1}/${s.total} 진행 중` : s.danger ? '주의 필요' : `${s.total}단계`}</small>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <section className="duo">
        <a className="card duo-card" href="#/ask">
          <h2>AI 선배에게 물어보기</h2>
          <p>막힌 단계와 함께 보내면 쉬운 말로 답해 줘요.</p>
          <span className="duo-meta">{who?.enabled ? `하루 ${who.login ? who.loginLimit : who.limit}번까지 물어볼 수 있어요` : '에러 메시지를 그대로 붙여넣어도 돼요'}</span>
          <span className="duo-go">질문하러 가기</span>
        </a>
        <a className="card duo-card" href={MARKET} target="_blank" rel="noreferrer">
          <h2>VS Code에서도 써요</h2>
          <p>지금 폴더의 Git 상태를 읽고 할 일을 추천해요. 명령어는 터미널에 넣기만, Enter는 내가.</p>
          <span className="duo-meta">무료 VS Code 확장</span>
          <span className="duo-go">VS Code에서 설치</span>
        </a>
      </section>
    </div>
  );
}
