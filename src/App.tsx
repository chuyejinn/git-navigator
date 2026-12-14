import { useState } from 'react';
import LoginButton from './components/LoginButton';
import ThemeToggle from './components/ThemeToggle';
import BigPicture from './pages/BigPicture';
import Compare from './pages/Compare';
import Glossary from './pages/Glossary';
import Guide from './pages/Guide';
import Help from './pages/Help';
import Home from './pages/Home';
import Scenarios from './pages/Scenarios';
import Tips from './pages/Tips';
import { load, markDone, save, setQuiz, setStep, setVar, type Saved } from './lib/progress';
import { useRoute } from './lib/route';

const nav = [
  ['', '홈'],
  ['map', '큰 그림'],
  ['compare', '용어 비교'],
  ['scenarios', '길찾기'],
  ['tips', '실무 규칙'],
  ['glossary', '용어'],
  ['ask', 'AI 질문'],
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
          onVar={(k, v) => update(setVar(saved, k, v))}
        />
      );
      break;
    case 'tips': body = <Tips />; break;
    case 'glossary': body = <Glossary />; break;
    case 'ask':
    case 'help': // 예전 주소(#/help)도 열리게
      body = <Help vars={saved.vars} />;
      break;
    default: body = <Home saved={saved} />;
  }

  const current = page === 'guide' ? 'scenarios' : page === 'help' ? 'ask' : page ?? '';
  return (
    <>
      <header>
        <div className="bar">
        <a className="logo" href="#/">
          <svg viewBox="0 0 128 128" aria-hidden="true">
            <rect width="128" height="128" rx="30" className="logo-bg" />
            <path d="M64 108s-32-30-32-56a32 32 0 0 1 64 0c0 26-32 56-32 56z" className="logo-pin" />
            <g className="logo-line">
              <path d="M54 38v30" />
              <path d="M76 46c0 12-10 12-22 20" />
            </g>
            <circle cx="54" cy="36" r="7" className="logo-dot" />
            <circle cx="54" cy="70" r="7" className="logo-bg" />
            <circle cx="76" cy="44" r="7" className="logo-bg" />
          </svg>
          Git 네비게이터
        </a>
        <nav>
          {nav.map(([href, label]) => (
            <a key={href} href={'#/' + href} className={current === href ? 'on' : ''}>
              {label}
            </a>
          ))}
        </nav>
        <div className="bar-right">
          <ThemeToggle />
          <LoginButton />
        </div>
        </div>
      </header>
      <main>{body}</main>
      <footer>막히면 <a href="#/ask">AI 질문</a>에서 선배에게 물어보세요.</footer>
    </>
  );
}
