import { guides } from '../lib/data';
import type { Place } from '../types';

const verbs = ['add', 'commit', 'push'];

export default function PlaceMap({ active, compact }: { active?: Place; compact?: boolean }) {
  return (
    <div className={'placemap' + (compact ? ' compact' : '')} aria-label="코드가 지나가는 4개의 장소">
      <ol className="route">
        {guides.places.map((p, i) => (
          <li key={p.id} className={'stop' + (active === p.id ? ' active' : '')} aria-current={active === p.id ? 'step' : undefined}>
            <span className="dot" />
            <strong>{p.name}</strong>
            {!compact && <small>{p.analogy}</small>}
            {i < verbs.length && <code className="verb">{verbs[i]}</code>}
          </li>
        ))}
      </ol>
    </div>
  );
}
