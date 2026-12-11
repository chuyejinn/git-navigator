import { useState } from 'react';
import { ask } from '../lib/ask';
import Answer from './Answer';

type Props = { scenarioId?: string; stepIndex?: number; placeholder?: string; startOpen?: boolean; initial?: string };

export default function AskAI({ scenarioId, stepIndex, placeholder, startOpen, initial }: Props) {
  const [open, setOpen] = useState(!!startOpen);
  const [q, setQ] = useState(initial ?? '');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim() || loading) return;
    setLoading(true);
    setError('');
    setAnswer('');
    try {
      setAnswer(await ask(q, scenarioId, stepIndex));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (!open)
    return (
      <button className="ask-open" onClick={() => setOpen(true)}>
        AI 선배에게 질문하기
      </button>
    );

  return (
    <form className="ask" onSubmit={submit}>
      <label htmlFor="ask-q">AI 선배에게 질문하기</label>
      <textarea
        id="ask-q"
        value={q}
        maxLength={1000}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder ?? '궁금한 점이나 에러 메시지를 그대로 붙여넣어 보세요.'}
        rows={3}
      />
      <div className="ask-row">
        <small>비밀번호나 토큰은 넣지 마세요.</small>
        <button type="submit" disabled={loading || !q.trim()}>
          {loading ? '답을 쓰는 중' : '질문하기'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {answer && <Answer text={answer} />}
    </form>
  );
}
