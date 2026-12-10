import scenariosJson from '../data/scenarios.json';
import compareJson from '../data/compare.json';
import glossaryJson from '../data/glossary.json';
import guidesJson from '../data/guides.json';
import type { CompareCard, Guides, Scenario, Term } from '../types';

export const scenarios = scenariosJson as Scenario[];
export const compares = compareJson as CompareCard[];
export const glossary = glossaryJson as Term[];
export const guides = guidesJson as Guides;
