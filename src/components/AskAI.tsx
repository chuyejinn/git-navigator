import { useState } from 'react';
import { ask } from '../lib/ask';
import { useMe } from './useMe';
import { repoSummary, validRepo, validUser, type Vars } from '../lib/github';
import Answer from './Answer';

type Props = { scenarioId?: string; stepIndex?: number; placeholder?: string; startOpen?: boolean; initial?: string; vars?: Vars };

export default function AskAI({ scenarioId, stepIndex, placeholder, startOpen, initial, vars }: Props) {
  const user = vars?.아이디?.trim() ?? '';
  const repo = vars?.저장소?.trim() ?? '';
  const canShare = validUser(user) && validRepo(repo);
  const [share, setShare] = useState(true);
  const [open, setOpen] = useState(!!startOpen);
  const [q, setQ] = useState(initial ?? '');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [who] = useMe();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim() || loading) return;
    setLoading(true);
    setError('');
    setAnswer('');
    try {
      const context = canShare && share ? await repoSummary(user, repo) : null;
      setAnswer(await ask(q, scenarioId, stepIndex, context ?? undefined));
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
      {who?.enabled && (
        <p className="ask-login">
          {who.login
            ? `${who.login}님으로 로그인됨 · 하루 ${who.loginLimit}번까지 물어볼 수 있어요.`
            : `하루 ${who.limit}번까지 물어볼 수 있어요. 오른쪽 위 "GitHub 로그인"을 하면 ${who.loginLimit}번까지 돼요.`}
        </p>
      )}
      {canShare && (
        <label className="ask-share">
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
          내 저장소({user}/{repo})의 브랜치, 최근 커밋, 열린 PR도 같이 보내기
        </label>
      )}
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
