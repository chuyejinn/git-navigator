import { useEffect, useState } from 'react';
import { DEFAULTS, listRepos, validUser, type Vars } from '../lib/github';

const LABEL: Record<string, string> = {
  아이디: 'GitHub 아이디',
  저장소: '저장소 이름',
  이름: '내 이름 (영어 추천)',
  이메일: 'GitHub에 가입한 이메일',
};

type Props = { keys: string[]; vars: Vars; onChange: (key: string, value: string) => void };

// 선택 입력: 비워 두면 명령어에 예시 글자가 그대로 나와요
export default function GitHubBox({ keys, vars, onChange }: Props) {
  const user = vars.아이디?.trim() ?? '';
  const [repos, setRepos] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [open] = useState(() => !keys.every((k) => vars[k]?.trim())); // 처음에만 정함, 입력 중에 닫히지 않게

  useEffect(() => {
    if (!keys.includes('저장소') || !validUser(user)) return setRepos([]);
    const t = setTimeout(async () => {
      const r = await listRepos(user);
      setRepos(Array.isArray(r) ? r : []);
      setNote(r === 'no-user' ? 'GitHub에서 이 아이디를 찾을 수 없어요.' : r === 'limit' ? 'GitHub 확인 횟수가 다 찼어요. 잠시 뒤 다시 돼요.' : '');
    }, 600); // 글자 칠 때마다 부르지 않게
    return () => clearTimeout(t);
  }, [user, keys.join()]);

  return (
    <details className="ghbox" open={open}>
      <summary>내 정보로 명령어 채우기 (선택)</summary>
      <p className="muted">넣으면 명령어의 칸이 채워져서 그대로 복사하면 돼요. 이 브라우저에만 저장돼요.</p>
      {keys.map((k) => (
        <label key={k}>
          {LABEL[k]}
          <input
            value={vars[k] ?? ''}
            placeholder={DEFAULTS[k]}
            list={k === '저장소' ? 'gh-repos' : undefined}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => onChange(k, e.target.value)}
          />
        </label>
      ))}
      <datalist id="gh-repos">
        {repos.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
      {note && <p className="warn">{note}</p>}
    </details>
  );
}
