import { guides } from '../lib/data';

export default function Tips() {
  return (
    <>
      <h1>💡 실무 규칙</h1>
      <p className="lead">10년 동안 개발하면서 매일 지키는 것들만 모았어요.</p>

      <h2>언제 커밋하고, 언제 푸시하나</h2>
      <div className="grid">
        {guides.commitWhen.map((r) => (
          <div key={r.title} className="card">
            <h3>{r.title}</h3>
            <ul>
              {r.items.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        ))}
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
      <p className="warn">❌ 이런 메시지는 나중에 아무도 못 알아봐요: {guides.badMessages.map((b) => `"${b}"`).join(', ')}</p>

      <h2>⚠️ 실무에서 절대 하지 말 것</h2>
      <div className="grid">
        {guides.donts.map((d) => (
          <div key={d.title} className="card danger">
            <h3>{d.title}</h3>
            <p>{d.why}</p>
          </div>
        ))}
      </div>
      <p className="summary">한 줄 정리: 작게 자주 커밋, 다 되면 브랜치로 푸시, main은 PR로만.</p>
    </>
  );
}
