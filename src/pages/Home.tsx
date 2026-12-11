import PlaceMap from '../components/PlaceMap';
import { compares, scenarios } from '../lib/data';
import type { Saved } from '../lib/progress';
import { quizScore } from '../lib/progress';

const menu = [
  { href: 'map', title: '큰 그림', desc: '내 코드가 지금 어디에 있는지 4개의 장소로 봐요.' },
  { href: 'compare', title: '헷갈리는 용어 비교', desc: '커밋과 푸시, 브랜치와 머지처럼 비슷한 말을 나란히 놓고 퀴즈로 확인해요.' },
  { href: 'scenarios', title: '상황별 길찾기', desc: '하고 싶은 일을 고르면 따라 칠 명령어를 한 단계씩 알려 줘요.' },
  { href: 'guide/team-flow', title: '실무 하루 흐름', desc: '회사에서 하루 동안 Git을 쓰는 순서를 그대로 따라 해요.' },
  { href: 'tips', title: '실무 규칙', desc: '언제 커밋하고 언제 푸시하는지, 커밋 메시지, 하면 안 되는 것.' },
  { href: 'help', title: '도움말', desc: '자주 나는 에러를 찾아보고, 모르면 AI 선배에게 질문해요.' },
];

export default function Home({ saved }: { saved: Saved }) {
  const score = quizScore(saved, compares.length);
  return (
    <>
      <section className="hero">
        <h1>Git을 조별과제처럼 배우는 길찾기</h1>
        <p className="lead">
          커밋은 내 폴더에 버전 저장, 푸시는 조 공유 드라이브에 올리기. 코드는 항상 이 네 곳 중 한 곳에 있어요.
        </p>
        <PlaceMap />
        <p className="stats">
          길찾기 {saved.done.length}/{scenarios.length}개 완료, 퀴즈 {score.correct}/{score.total}개 정답
        </p>
      </section>
      <ol className="menu">
        {menu.map((m) => (
          <li key={m.href}>
            <a href={'#/' + m.href}>
              <strong>{m.title}</strong>
              <span>{m.desc}</span>
            </a>
          </li>
        ))}
      </ol>
    </>
  );
}
