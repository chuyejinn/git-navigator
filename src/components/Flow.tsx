import { Inline } from './RichText';

// 순서가 있는 흐름을 위에서 아래로, 사이에 ↓
export default function Flow({ items, label }: { items: string[]; label: string }) {
  return (
    <ol className="flow" aria-label={label}>
      {items.map((t) => (
        <li key={t}>
          <Inline text={t} />
        </li>
      ))}
    </ol>
  );
}
