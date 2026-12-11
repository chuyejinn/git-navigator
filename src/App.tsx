import { useState } from 'react';
import BigPicture from './pages/BigPicture';
import Compare from './pages/Compare';
import Glossary from './pages/Glossary';
import Guide from './pages/Guide';
import Help from './pages/Help';
import Home from './pages/Home';
import Scenarios from './pages/Scenarios';
import Tips from './pages/Tips';
import { load, markDone, save, setQuiz, setStep, type Saved } from './lib/progress';
import { useRoute } from './lib/route';

const nav = [
  ['', '홈'],
  ['map', '큰 그림'],
  ['compare', '용어 비교'],
  ['scenarios', '길찾기'],
  ['tips', '실무 규칙'],
  ['glossary', '용어'],
  ['help', '도움말'],
];

export default function App() {
  const [page, param, param2] = useRoute();
  const [saved, setSaved] = useState<Saved>(() => load());
  const update = (s: Saved) => {
    setSaved(s);
    save(s);
  };

  let body;
  switch (page) {
    case 'map': body = <BigPicture />; break;
    case 'compare': body = <Compare saved={saved} onQuiz={(id, ok) => update(setQuiz(saved, id, ok))} />; break;
    case 'scenarios': body = <Scenarios saved={saved} />; break;
    case 'guide':
      body = (
        <Guide
          key={`${param}/${param2 ?? ''}`}
          id={param ?? ''}
          startAt={param2 !== undefined ? Number(param2) : undefined}
          saved={saved}
          onStep={(id, n) => update(setStep(saved, id, n))}
          onDone={(id) => update(markDone(saved, id))}
        />
      );
      break;
    case 'tips': body = <Tips />; break;
    case 'glossary': body = <Glossary />; break;
    case 'help': body = <Help />; break;
    default: body = <Home />;
  }

  const current = page === 'guide' ? 'scenarios' : page ?? '';
  return (
    <>
      <header>
        <div className="bar">
        <a className="logo" href="#/">Git 네비게이터</a>
        <nav>
          {nav.map(([href, label]) => (
            <a key={href} href={'#/' + href} className={current === href ? 'on' : ''}>
              {label}
            </a>
          ))}
        </nav>
        </div>
      </header>
      <main>{body}</main>
      <footer>막히면 <a href="#/help">도움말</a>에서 AI 선배에게 질문하세요.</footer>
    </>
  );
}
