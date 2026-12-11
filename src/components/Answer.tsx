import CopyButton from './CopyButton';
import { Inline } from './RichText';

// AI 답의 ``` 코드 블록만 따로 보여 주는 아주 작은 렌더러 (HTML을 넣지 않아 안전)
export default function Answer({ text }: { text: string }) {
  const parts = text.split(/```[a-zA-Z]*\n?/);
  return (
    <div className="answer">
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <div key={i} className="command block">
            <pre>{p.trim()}</pre>
            <CopyButton text={p.trim()} />
          </div>
        ) : (
          p
            .trim()
            .split(/\n{2,}/)
            .filter(Boolean)
            .map((para, j) => (
              <p key={`${i}-${j}`}>
                <Inline text={para} />
              </p>
            ))
        ),
      )}
    </div>
  );
}
