import { useState } from 'react';
import { compares } from '../lib/data';
import type { Saved } from '../lib/progress';
import { quizScore } from '../lib/progress';
import type { CompareCard } from '../types';

function Card({ c, result, onAnswer }: { c: CompareCard; result?: boolean; onAnswer: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<boolean | null>(null);
  const answered = picked !== null;
  return (
    <article className={'card compare' + (c.danger ? ' danger' : '')} id={c.id}>
      <h2>
        {c.left} <span className="vs">vs</span> {c.right}
        {c.star && <span className="pill">가장 중요</span>}
        {c.danger && <span className="pill warn-pill">주의</span>}
      </h2>
      <table>
        <thead>
          <tr>
            <th></th>
            <th>{c.left}</th>
            <th>{c.right}</th>
          </tr>
        </thead>
        <tbody>
          {c.rows.map((r) => (
            <tr key={r.label}>
              <th>{r.label}</th>
              <td>{r.left}</td>
              <td>{r.right}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="summary">{c.summary}</p>
      <div className="quiz">
        <p>
          <strong>OX 퀴즈.</strong> {c.quiz.q}
          {result !== undefined && !answered && <span className="badge">{result ? '맞혔어요' : '다시 풀어 봐요'}</span>}
        </p>
        <div className="ox">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              disabled={answered}
              className={answered && v === c.quiz.answer ? 'right' : answered && v === picked ? 'wrong' : ''}
              onClick={() => {
                setPicked(v);
                onAnswer(v === c.quiz.answer);
              }}
            >
              {v ? 'O' : 'X'}
            </button>
          ))}
        </div>
        {answered && (
          <p className={picked === c.quiz.answer ? 'right-text' : 'wrong-text'}>
            {picked === c.quiz.answer ? '정답! ' : '아쉬워요. '}
            {c.quiz.why}
          </p>
        )}
      </div>
    </article>
  );
}

export default function Compare({ saved, onQuiz }: { saved: Saved; onQuiz: (id: string, ok: boolean) => void }) {
  const s = quizScore(saved, compares.length);
  return (
    <>
      <h1>헷갈리는 용어 비교</h1>
      <p className="lead">
        비슷해 보이는 용어는 따로 외우지 말고 나란히 놓고 비교해요. 지금 퀴즈 {s.correct}/{s.total}개 정답.
      </p>
      <nav className="chips">
        {compares.map((c) => (
          <a key={c.id} href={'#/compare'} onClick={(e) => { e.preventDefault(); document.getElementById(c.id)?.scrollIntoView({ behavior: 'smooth' }); }}>
            {c.left.split(' ')[0]} vs {c.right.split(' ')[0]}
          </a>
        ))}
      </nav>
      {compares.map((c) => (
        <Card key={c.id} c={c} result={saved.quiz[c.id]} onAnswer={(ok) => onQuiz(c.id, ok)} />
      ))}
    </>
  );
}
