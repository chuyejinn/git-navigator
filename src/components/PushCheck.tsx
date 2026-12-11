import { useState } from 'react';
import { checkPr, checkPush, type Check, type PrCheck, type Vars } from '../lib/github';

const TEXT: Record<string, string> = {
  'bad-input': '위 "내 정보로 명령어 채우기"에 GitHub 아이디와 저장소 이름을 넣어 주세요.',
  'no-repo': '저장소를 찾을 수 없어요. 이름이 맞는지 보고, 비공개 저장소라면 GitHub 페이지에서 직접 확인해 주세요.',
  empty: '저장소는 있는데 아직 올라간 커밋이 없어요. push가 성공했는지 터미널을 다시 봐 주세요.',
  'no-branch': '저장소에 이 브랜치가 아직 없어요. push가 성공했는지 터미널을 다시 봐 주세요.',
  none: '이 브랜치로 만든 PR이 아직 없어요. GitHub 저장소 페이지의 "Compare & pull request" 버튼으로 만들어요.',
  limit: 'GitHub 확인 횟수가 다 찼어요. 잠시 뒤 다시 눌러 주세요.',
  error: 'GitHub에 연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.',
};
const PR_STATE = { open: '열려 있어요 (리뷰 기다리는 중)', merged: '머지됐어요', closed: '머지 없이 닫혔어요' };

// push 단계: 올라갔는지 확인 / PR 단계(kind="pr"): PR 상태 보기
export default function PushCheck({ vars, branch, kind = 'push' }: { vars: Vars; branch: string; kind?: 'push' | 'pr' }) {
  const [res, setRes] = useState<Check | PrCheck | null>(null);
  const [loading, setLoading] = useState(false);
  const run = async () => {
    setLoading(true);
    const [u, r] = [vars.아이디?.trim() ?? '', vars.저장소?.trim() ?? ''];
    setRes(kind === 'pr' ? await checkPr(u, r, branch) : await checkPush(u, r, branch));
    setLoading(false);
  };
  return (
    <div className="pushcheck" aria-live="polite">
      <button className="secondary" onClick={run} disabled={loading}>
        {loading ? '확인하는 중…' : kind === 'pr' ? '내 PR 상태 보기' : 'GitHub에 올라갔는지 확인'}
      </button>
      {res && 'message' in res && (
        <p>
          올라갔어요. <b>{res.branch}</b> 브랜치의 마지막 커밋: <code>{res.message}</code> (
          {new Date(res.date).toLocaleString('ko-KR')}). 방금 쓴 메시지면 성공이에요.
        </p>
      )}
      {res && 'url' in res && (
        <p>
          <a href={res.url} target="_blank" rel="noreferrer">{res.title}</a> PR이 {PR_STATE[res.status]}.
        </p>
      )}
      {res && !('message' in res) && !('url' in res) && <p className="warn">{TEXT[res.status]}</p>}
    </div>
  );
}
