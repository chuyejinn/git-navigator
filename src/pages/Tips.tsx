import { useState } from 'react';
import Flow from '../components/Flow';
import { guides } from '../lib/data';

export default function Tips() {
  const [tab, setTab] = useState(0);
  const [pick, setPick] = useState(0);
  const shown = guides.messageTypes[pick];
  const rules = guides.commitWhen;
  // 왼쪽/오른쪽 화살표 키로 탭 옮기기
  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const n = (tab + d + rules.length) % rules.length;
    setTab(n);
    document.getElementById(`when-tab-${n}`)?.focus();
  };
  return (
    <>
      <h1>실무 규칙</h1>
      <p className="lead">실제로 개발할 때 꼭 알아야 할 규칙만 모았어요.</p>

      <h2>언제 커밋하고, 언제 푸시하나</h2>
      <div className="tabs" role="tablist" aria-label="언제 커밋하고, 언제 푸시하나" onKeyDown={onKey}>
        {rules.map((r, i) => (
          <button
            key={r.title}
            id={`when-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={tab === i}
            aria-controls="when-panel"
            tabIndex={tab === i ? 0 : -1}
            onClick={() => setTab(i)}
          >
            {r.title}
          </button>
        ))}
      </div>
      <div className="tab-panel" id="when-panel" role="tabpanel" aria-labelledby={`when-tab-${tab}`}>
        <ul>
          {rules[tab].items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>

      <h2>커밋 메시지 쓰는 법</h2>
      <div className="msg-anatomy" aria-live="polite" aria-label={`예시: ${shown.example}`}>
        <code key={shown.type}>
          <span className="cmd wrap">git commit -m "</span>
          <span className="part type">
            {shown.type}
            <small>종류</small>
          </span>
          <span className="cmd">: </span>
          <span className="part what">
            {shown.example.slice(shown.type.length + 2)}
            <small>무엇을 했는지</small>
          </span>
          <span className="cmd wrap">"</span>
        </code>
      </div>

      <p className="msg-hint">종류를 누르면 위 예시가 바뀌어요.</p>
      <ul className="msg-types">
        {guides.messageTypes.map((m, i) => (
          <li key={m.type}>
            <button type="button" aria-pressed={i === pick} onClick={() => setPick(i)}>
              <code className="type-chip">{m.type}</code>
              <span className="meaning">{m.meaning}</span>
              <code className="example">
                <b>{m.type}</b>
                {m.example.slice(m.type.length)}
              </code>
            </button>
          </li>
        ))}
      </ul>

      <div className="msg-vs">
        <div className="msg-bad">
          <p>이렇게 쓰면 나중에 아무도 못 알아봐요</p>
          <div>
            {guides.badMessages.map((b) => (
              <s key={b}>{b}</s>
            ))}
          </div>
        </div>
        <div className="msg-good">
          <p>이렇게 쓰면 무엇을 했는지 바로 보여요</p>
          <div>
            {guides.messageTypes.slice(0, 2).map((m) => (
              <code key={m.type}>{m.example}</code>
            ))}
          </div>
        </div>
      </div>

      <h2>실무에서 절대 하지 말 것</h2>
      <ul className="donts">
        {guides.donts.map((d) => (
          <li key={d.title}>
            <div className="dont">
              <span className="mark" aria-hidden="true">✕</span>
              <div>
                <p className="dont-title">{d.title}</p>
                <p className="dont-why">{d.why}</p>
              </div>
            </div>
            <p className="instead">
              <span className="mark" aria-hidden="true">✓</span>
              <span>
                <span className="sr-only">대신: </span>
                {d.instead}
              </span>
            </p>
          </li>
        ))}
      </ul>
      <h2>한 줄로 정리</h2>
      <Flow label="실무 작업 순서" items={['**작게 자주** 커밋', '다 되면 **브랜치로** 푸시', '`main`에는 **PR로만** 합치기']} />
    </>
  );
}
