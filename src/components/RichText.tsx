// 데이터 글의 **굵게**, `코드` 표시를 화면에 그려요. HTML을 넣지 않아 안전해요.
export function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((seg, k) =>
        seg.startsWith('**') && seg.endsWith('**') ? (
          <strong key={k}>{seg.slice(2, -2)}</strong>
        ) : seg.startsWith('`') && seg.endsWith('`') ? (
          <code key={k}>{seg.slice(1, -1)}</code>
        ) : (
          seg
        ),
      )}
    </>
  );
}

// 줄바꿈(\n) 하나마다 문단 하나
export default function RichText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {text
        .split(/\n+/)
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i}>
            <Inline text={p} />
          </p>
        ))}
    </div>
  );
}
