import { guides } from '../lib/data';
import type { Place } from '../types';

const verbs = ['add', 'commit', 'push'];

// 코드가 지나가는 4개 장소를 위에서 아래로. 장소 사이 ↓ 옆에 옮기는 명령어
export default function PlaceMap({ active, compact }: { active?: Place; compact?: boolean }) {
  return (
    <div className={'placemap' + (compact ? ' compact' : '')} aria-label="코드가 지나가는 4개의 장소">
      <ol className="route">
        {guides.places.map((p, i) => (
          <li key={p.id} className={'stop' + (active === p.id ? ' active' : '')} aria-current={active === p.id ? 'step' : undefined}>
            <div className="stop-box">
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
    </div>
  );
}
