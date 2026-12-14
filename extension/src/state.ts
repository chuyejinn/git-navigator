// 내 폴더의 Git 상태 (VS Code 내장 Git 확장에서 읽어 온 값만 담음)
import { T } from './texts';

export type GitState = {
  folder: boolean; // VS Code에 폴더가 열려 있음
  repo: boolean; // Git 저장소임 (git init 됨)
  branch?: string;
  hasCommits: boolean;
  remoteUrl?: string; // origin 주소
  changes: number; // 고쳤지만 아직 commit 안 한 파일 (고른 것 포함)
  ahead: number; // 내 컴퓨터에만 있는 커밋 (아직 push 안 함)
  behind: number; // GitHub에만 있는 커밋 (아직 pull 안 함)
  conflicts: number;
  upstream: boolean; // 올릴 곳(원격 브랜치)이 연결됨
};

export const EMPTY: GitState = { folder: false, repo: false, hasCommits: false, changes: 0, ahead: 0, behind: 0, conflicts: 0, upstream: false };

// https://github.com/아이디/저장소(.git) 또는 git@github.com:아이디/저장소(.git)
export function parseGitHub(url?: string): { owner: string; repo: string } | undefined {
  const m = url?.trim().match(/github\.com[:/]([A-Za-z\d-]{1,39})\/([\w.-]{1,100}?)(?:\.git)?\/?$/);
  return m ? { owner: m[1], repo: m[2] } : undefined;
}

// 화면 맨 위에 보여 줄 상태 한 줄
export function describe(s: GitState): string {
  if (!s.folder) return T.state.noFolder;
  if (!s.repo) return T.state.noRepo;
  const parts = [T.state.branch(s.branch ?? '?')];
  if (s.conflicts) parts.push(T.state.conflicts(s.conflicts));
  if (s.changes) parts.push(T.state.changes(s.changes));
  if (s.ahead) parts.push(T.state.ahead(s.ahead));
  if (s.behind) parts.push(T.state.behind(s.behind));
  if (s.ahead && s.behind) parts.push(T.state.diverged);
  if (!s.remoteUrl) parts.push(T.state.noRemote);
  else if (!s.changes && !s.ahead && !s.behind && !s.conflicts) parts.push(T.state.clean);
  return parts.join(' · ');
}

// AI 질문에 함께 보내는 요약 (파일 이름·내용은 넣지 않음)
export function summarize(s: GitState): string {
  if (!s.repo) return '내 폴더는 아직 Git 저장소가 아니에요 (git init 안 함).';
  const gh = parseGitHub(s.remoteUrl);
  return [
    `브랜치: ${s.branch ?? '알 수 없음'}`,
    `커밋 있음: ${s.hasCommits ? '예' : '아니요'}`,
    `원격(origin): ${gh ? `github.com/${gh.owner}/${gh.repo}` : s.remoteUrl ? 'GitHub 아님' : '없음'}`,
    `올릴 곳 연결(upstream): ${s.upstream ? '예' : '아니요'}`,
    `고친 파일 수: ${s.changes}`,
    `아직 push 안 한 커밋: ${s.ahead}`,
    `아직 pull 안 한 커밋: ${s.behind}`,
    `충돌 파일 수: ${s.conflicts}`,
  ].join('\n');
}
