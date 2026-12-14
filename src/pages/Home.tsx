import { useEffect, useRef, useState } from 'react';
import AskAI from '../components/AskAI';
import CopyButton from '../components/CopyButton';
import { useMe } from '../components/useMe';
import { scenarios } from '../lib/data';
import { journey } from '../lib/journey';
import type { Saved } from '../lib/progress';
import { chips, findGoal, type HomeGoal } from '../lib/search';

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
  const [empty, setEmpty] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [who] = useMe();
  const j = journey(saved, scenarios);
  const resultRef = useRef<HTMLHeadingElement>(null);

  // 결과가 생기면 그 자리로 화면을 옮기고 제목에 초점 (휴대폰에서 결과가 화면 밖에 생기지 않게)
  useEffect(() => {
    const h = resultRef.current;
    if (!picked || !h) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    h.focus({ preventScroll: true });
    h.closest('section')?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  }, [picked]);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setEmpty(true);
      inputRef.current?.focus();
      return;
    }
    setEmpty(false);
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
          <p className="hello-sub">Git은 조별과제 보고서를 버전별로 저장하고, 공유 드라이브에 올리는 일이에요.</p>
          <form className="home-search" onSubmit={search} role="search">
            <input
              ref={inputRef}
              aria-describedby={empty ? 'search-hint' : undefined}
              aria-label="하고 싶은 일이나 에러 메시지"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setEmpty(false);
              }}
              placeholder="에러나 하고 싶은 일을 적어요"
            />
            <button type="submit">길 찾기</button>
          </form>
          {empty && (
            <p id="search-hint" className="search-hint">
              에러 한 줄만 붙여넣어도 돼요. 아래에서 골라도 돼요.
            </p>
          )}
          <div className="goal-chips" aria-label="자주 막히는 곳">
            {chips.map((x) => (
              <button
                key={x.id}
                type="button"
                className={g?.id === x.id && picked?.via === 'pick' ? 'on' : ''}
                aria-pressed={g?.id === x.id && picked?.via === 'pick'}
                onClick={() => setPicked(g?.id === x.id && picked?.via === 'pick' ? null : { goal: x, via: 'pick' })}
              >
                {x.chip}
              </button>
            ))}
          </div>
        </div>

        <div className="cont">
          {next ? (
            <div>
              <p className="cont-k">{next.resume ? '하던 곳' : next.last ? '마지막 하나 (천천히 해도 돼요)' : j.done ? '다음 추천' : '여기서 시작해요'}</p>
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
              <h2>
                길찾기를 모두 마쳤어요
                <span>막히면 언제든 위에서 찾아요.</span>
              </h2>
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
              <h2 ref={resultRef} tabIndex={-1}>{g.title}</h2>
              <p className="muted-text">{g.why}</p>
              <div className="terminal">
                <div className="terminal-bar">
                  <span>~/my-project</span>
                  <span>명령어 {g.lines.length}개</span>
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
              <p className="result-lead">AI 선배에게 물어봐요</p>
              <h2 ref={resultRef} tabIndex={-1}>맞는 길찾기를 못 찾았어요</h2>
              <p className="muted-text">적은 내용 그대로 AI 선배에게 물어볼 수 있어요.</p>
              <AskAI key={picked.query} startOpen initial={picked.query} />
            </>
          )}
        </section>
      )}

      <section className="road-card card">
        <div className="road-h">
          <h2>나의 Git 지도</h2>
          <span>순서대로 가면 좋아요. 주의 표시는 마지막에</span>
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

      <section className="ask-card card">
        <div>
          <h2>그래도 모르겠으면 AI 선배에게</h2>
          <p>막힌 단계와 함께 보내면 쉬운 말로 답해 줘요. {who?.enabled ? `하루 ${who.login ? who.loginLimit : who.limit}번까지 물어볼 수 있어요.` : '에러 메시지를 그대로 붙여넣어도 돼요.'}</p>
        </div>
        <a className="btn" href="#/ask">
          질문하러 가기
        </a>
      </section>

      <p className="vsc-line">
        VS Code를 쓴다면, 지금 폴더 상태를 보고 할 일을 알려 주는 무료 확장도 있어요. 명령어를 대신 적어 주고, 실행은 내가 눌러요.{' '}
        <a href={MARKET} target="_blank" rel="noreferrer">
          VS Code 확장 설치
        </a>
      </p>
    </div>
  );
}
