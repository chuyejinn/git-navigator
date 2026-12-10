import { guides } from '../lib/data';
import type { Place } from '../types';

const arrows = ['add', 'commit', 'push'];

export default function PlaceMap({ active, compact }: { active?: Place; compact?: boolean }) {
  return (
    <div className={'placemap' + (compact ? ' compact' : '')} aria-label="코드가 지나가는 4개의 장소">
      {guides.places.map((p, i) => (
        <div key={p.id} className="place-wrap">
          <div className={'place' + (active === p.id ? ' active' : '')}>
            <strong>{p.name}</strong>
            {!compact && <small>{p.analogy}</small>}
          </div>
          {i < arrows.length && <span className="arrow">{arrows[i]} →</span>}
        </div>
      ))}
    </div>
  );
}
