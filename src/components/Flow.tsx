import { Inline } from './RichText';

// 순서가 있는 흐름. 컴퓨터는 가로(→), 휴대폰은 세로(↓)
export default function Flow({ items, label }: { items: string[]; label: string }) {
  return (
    <ol className="flow" aria-label={label}>
      {items.map((t) => (
        <li key={t}>
          <span>
            <Inline text={t} />
          </span>
        </li>
      ))}
    </ol>
  );
}
