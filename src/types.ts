export type Place = 'work' | 'stage' | 'local' | 'remote';

export type StepError = { message: string; fix: string };

export type Step = {
  title: string;
  command?: string;
  explain: string;
  analogy?: string;
  expect?: string;
  danger?: boolean;
  dangerNote?: string;
  place?: Place;
  web?: boolean; // 터미널이 아니라 GitHub 웹에서 하는 단계
  pr?: string; // GitHub 웹 단계: 이 브랜치로 만든 PR 상태 보기
  verify?: { command: string; see: string }; // 제대로 됐는지 확인하는 명령어와 볼 곳
  check?: string; // push 단계: GitHub에 올라갔는지 확인할 브랜치 (빈 글자면 기본 브랜치)
  errors?: StepError[];
};

export type Scenario = {
  id: string;
  title: string;
  short: string; // 홈 '나의 Git 지도'에 쓰는 짧은 이름
  level: 'solo' | 'team';
  summary: string;
  steps: Step[];
};

export type CompareCard = {
  id: string;
  left: string;
  right: string;
  star?: boolean;
  danger?: boolean;
  rows: { label: string; left: string; right: string }[];
  summary: string;
  quiz: { q: string; answer: boolean; why: string };
};

export type Term = {
  term: string;
  en: string;
  level: 'must' | 'work' | 'later';
  explain: string;
  analogy: string;
};

export type PlaceInfo = { id: Place; name: string; en: string; analogy: string; command: string };

export type Rule = { title: string; items: string[] };

export type Guides = {
  places: PlaceInfo[];
  pullBack: string; // 큰 그림 아래 ← pull 화살표 옆 말
  commitWhen: Rule[];
  messageTypes: { type: string; meaning: string; example: string }[];
  badMessages: string[];
  donts: { title: string; why: string; instead: string }[];
  errors: { error: string; meaning: string; fix: string }[];
};
