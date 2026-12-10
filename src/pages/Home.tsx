import { compares, scenarios } from '../lib/data';
import type { Saved } from '../lib/progress';
import { quizScore } from '../lib/progress';

const menu = [
  { href: 'map', emoji: '🗺️', title: '1. 큰 그림', desc: '내 코드는 지금 어디 있을까? 4개의 장소' },
  { href: 'compare', emoji: '🆚', title: '2. 헷갈리는 쌍', desc: '커밋 vs 푸시, 브랜치 vs 머지 … 비교하고 퀴즈 풀기' },
  { href: 'scenarios', emoji: '🧭', title: '3. 상황별 길찾기', desc: '하고 싶은 일을 고르면 명령어를 한 단계씩' },
  { href: 'guide/team-flow', emoji: '🏢', title: '4. 실무 체험', desc: '회사에서 하루 동안 Git을 쓰는 흐름 따라 하기' },
  { href: 'tips', emoji: '💡', title: '5. 실무 규칙', desc: '언제 커밋? 언제 푸시? 커밋 메시지, 하지 말 것' },
  { href: 'help', emoji: '🆘', title: '6. 도움말', desc: '자주 나는 에러, AI 선배에게 묻기' },
];

export default function Home({ saved }: { saved: Saved }) {
  const score = quizScore(saved, compares.length);
  return (
    <>
      <section className="hero">
        <h1>Git 네비게이터</h1>
        <p>
          Git을 <strong>조별과제 보고서</strong>처럼 배워요. 개념을 잡고, 상황을 고르면 따라 칠 명령어를 한 단계씩
          알려 줄게요.
        </p>
        <div className="stats">
          <span>
            🧭 길찾기 완료 {saved.done.length}/{scenarios.length}
          </span>
          <span>
            🆚 퀴즈 정답 {score.correct}/{score.total}
          </span>
        </div>
      </section>
      <div className="menu">
        {menu.map((m) => (
          <a key={m.href} className="card menu-card" href={'#/' + m.href}>
            <span className="emoji">{m.emoji}</span>
            <div>
              <h3>{m.title}</h3>
              <p>{m.desc}</p>
            </div>
          </a>
        ))}
      </div>
    </>
  );
}
