import AskAI from '../components/AskAI';
import { guides } from '../lib/data';
import type { Vars } from '../lib/github';

export default function Help({ vars }: { vars: Vars }) {
  return (
    <>
      <h1>AI 질문</h1>
      <p className="lead">막힌 곳이나 에러 메시지를 그대로 붙여넣으면 AI 선배가 쉬운 말로 알려 줘요.</p>
      <AskAI startOpen vars={vars} placeholder="예: git push 했더니 rejected 라고 떠요. 어떻게 해요?" />
      <h2>자주 만나는 에러</h2>
      <div className="errors">
        {guides.errors.map((e) => (
          <details key={e.error}>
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
