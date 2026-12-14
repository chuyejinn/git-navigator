import { guides } from '../lib/data';
import type { Place } from '../types';

const verbs = ['add', 'commit', 'push'];

// 코드가 지나가는 4개 장소. 컴퓨터에서는 왼쪽→오른쪽, 휴대폰에서는 위→아래 (화살표는 CSS로 돌려요)
export default function PlaceMap({ active, compact }: { active?: Place; compact?: boolean }) {
  return (
    <div className={'placemap' + (compact ? ' compact' : '')} aria-label="코드가 지나가는 4개의 장소">
      <ol className="route">
        {guides.places.map((p, i) => (
          <li key={p.id} className={'stop' + (active === p.id ? ' active' : '')}>
            <div className="stop-box" aria-current={active === p.id ? 'step' : undefined}>
              <strong>{p.name}</strong>
              {!compact && <small>{p.analogy}</small>}
            </div>
            {i < verbs.length && (
              <div className="hop">
                <span aria-hidden="true">↓</span>
                <code>{verbs[i]}</code>
              </div>
            )}
          </li>
        ))}
      </ol>
      {!compact && (
        <p className="pull-back">
          <span aria-hidden="true">←</span>
          <code>git pull</code> {guides.pullBack}
        </p>
      )}
    </div>
  );
}
