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
  errors?: StepError[];
};

export type Scenario = {
  id: string;
  title: string;
  emoji: string;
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
  commitWhen: Rule[];
  messageTypes: { type: string; meaning: string; example: string }[];
  badMessages: string[];
  donts: { title: string; why: string }[];
  errors: { error: string; meaning: string; fix: string }[];
};
