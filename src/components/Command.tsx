import { fill, SLOT, type Vars } from '../lib/github';
import CopyButton from './CopyButton';

// vars를 주면 {아이디} 같은 빈칸을 채우고 표시해서, 그대로 복사해도 되는지 알 수 있게 함
export default function Command({ text, vars }: { text: string; vars?: Vars }) {
  const parts = vars ? text.split(SLOT) : [text];
  return (
    <div className="command">
      <code>
        <span className="prompt">$</span>{' '}
        {parts.map((p, i) =>
          i % 2 ? (
            <mark key={i} className={vars![p.slice(1, -1)]?.trim() ? 'slot filled' : 'slot'} title="내 정보로 바꿔야 하는 곳">
              {fill(p, vars!)}
            </mark>
          ) : (
            p
          ),
        )}
      </code>
      <CopyButton text={vars ? fill(text, vars) : text} />
    </div>
  );
}
