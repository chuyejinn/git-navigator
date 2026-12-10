import CopyButton from './CopyButton';

export default function Command({ text }: { text: string }) {
  return (
    <div className="command">
      <code>
        <span className="prompt">$</span> {text}
      </code>
      <CopyButton text={text} />
    </div>
  );
}
