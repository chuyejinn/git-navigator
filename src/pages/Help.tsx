import AskAI from '../components/AskAI';
import { guides } from '../lib/data';

export default function Help() {
  return (
    <>
      <h1>🆘 도움말</h1>
      <AskAI startOpen placeholder="예: git push 했더니 rejected 라고 떠요. 어떻게 해요?" />
      <h2>자주 만나는 에러</h2>
      <div className="errors">
        {guides.errors.map((e) => (
          <details key={e.error} className="card">
            <summary>
              <code>{e.error}</code>
            </summary>
            <p>
              <strong>뜻:</strong> {e.meaning}
            </p>
            <p>
              <strong>해결:</strong> {e.fix}
            </p>
          </details>
        ))}
      </div>
    </>
  );
}
