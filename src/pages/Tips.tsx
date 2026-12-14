import { useState } from 'react';
import Flow from '../components/Flow';
import { guides } from '../lib/data';

export default function Tips() {
  const [tab, setTab] = useState(0);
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
      <p className="lead">10년 동안 개발하면서 매일 지키는 것들만 모았어요.</p>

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
      <p>
        형식: <code>종류: 무엇을 했는지</code>
      </p>
      <table>
        <thead>
          <tr>
            <th>종류</th>
            <th>뜻</th>
            <th>예시</th>
          </tr>
        </thead>
        <tbody>
          {guides.messageTypes.map((m) => (
            <tr key={m.type}>
              <td>
                <code>{m.type}</code>
              </td>
              <td>{m.meaning}</td>
              <td>{m.example}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="warn">이런 메시지는 나중에 아무도 못 알아봐요: {guides.badMessages.map((b) => `"${b}"`).join(', ')}</p>

      <h2>실무에서 절대 하지 말 것</h2>
      <dl className="donts">
        {guides.donts.map((d) => (
          <div key={d.title}>
            <dt>{d.title}</dt>
            <dd>{d.why}</dd>
          </div>
        ))}
      </dl>
      <h2>한 줄로 정리</h2>
      <Flow label="실무 작업 순서" items={['**작게 자주** 커밋', '다 되면 **브랜치로** 푸시', '`main`에는 **PR로만** 합치기']} />
    </>
  );
}
