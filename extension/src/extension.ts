// Git 네비게이터 VS Code 확장 (SPEC 5-3)
import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import { validRepo } from '../../src/lib/github';
import { askSite } from './ask';
import { recommend } from './recommend';
import { filled, findStep } from './scenarios';
import { EMPTY, describe, parseGitHub, summarize, type GitState } from './state';
import { T } from './texts';

// VS Code 내장 Git 확장 API 중 쓰는 부분만
type Change = { uri: vscode.Uri };
type Repository = {
  rootUri: vscode.Uri;
  state: {
    HEAD?: { name?: string; commit?: string; ahead?: number; behind?: number; upstream?: unknown };
    remotes: { name: string; fetchUrl?: string; pushUrl?: string }[];
    workingTreeChanges: Change[];
    indexChanges: Change[];
    mergeChanges: Change[];
    untrackedChanges?: Change[];
    onDidChange: vscode.Event<void>;
  };
};
type GitAPI = { repositories: Repository[]; onDidOpenRepository: vscode.Event<Repository>; onDidCloseRepository: vscode.Event<Repository> };

const SCOPES = ['read:user'];

function readState(git: GitAPI | undefined): GitState {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) return EMPTY;
  const repo =
    git?.repositories.find((r) => folder.uri.fsPath.startsWith(r.rootUri.fsPath)) ?? git?.repositories[0];
  if (!repo) return { ...EMPTY, folder: true };
  const s = repo.state;
  const origin = s.remotes.find((r) => r.name === 'origin') ?? s.remotes[0];
  const changed = new Set(
    [...s.workingTreeChanges, ...s.indexChanges, ...(s.untrackedChanges ?? [])].map((c) => c.uri.toString()),
  );
  return {
    folder: true,
    repo: true,
    branch: s.HEAD?.name,
    hasCommits: !!s.HEAD?.commit,
    remoteUrl: origin?.pushUrl ?? origin?.fetchUrl,
    changes: changed.size,
    ahead: s.HEAD?.ahead ?? 0,
    behind: s.HEAD?.behind ?? 0,
    conflicts: s.mergeChanges.length,
    upstream: !!s.HEAD?.upstream,
  };
}

class Panel implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;
  private user?: string;
  private git?: GitAPI;
  private watched = new Set<Repository>();

  constructor(private ctx: vscode.ExtensionContext) {}

  async init() {
    const ext = vscode.extensions.getExtension<{ getAPI(v: 1): GitAPI }>('vscode.git');
    try {
      this.git = (await ext?.activate())?.getAPI(1);
    } catch {
      this.git = undefined; // Git이 꺼져 있어도 안내는 동작
    }
    this.git?.repositories.forEach((r) => this.watch(r));
    this.git?.onDidOpenRepository((r) => (this.watch(r), this.push()));
    this.git?.onDidCloseRepository(() => this.push());
    vscode.workspace.onDidChangeWorkspaceFolders(() => this.push());
    vscode.workspace.onDidChangeConfiguration((e) => e.affectsConfiguration('gitNavigator') && this.push());
    vscode.authentication.onDidChangeSessions((e) => e.provider.id === 'github' && this.loadUser(false));
    await this.loadUser(false);
  }

  private watch(r: Repository) {
    if (this.watched.has(r)) return;
    this.watched.add(r);
    this.ctx.subscriptions.push(r.state.onDidChange(() => this.push()));
  }

  // 로그인 창은 사용자가 버튼을 눌렀을 때만 (createIfNone)
  async loadUser(ask: boolean) {
    if (ask) await this.ctx.globalState.update('signedOut', false);
    else if (this.ctx.globalState.get('signedOut')) return this.push();
    try {
      const s = await vscode.authentication.getSession('github', SCOPES, ask ? { createIfNone: true } : { silent: true });
      this.user = s?.account.label;
    } catch {
      if (ask) vscode.window.showErrorMessage(T.msg.signInFail);
    }
    this.push();
  }

  async signOut() {
    // VS Code 계정 자체는 그대로 두고, 이 확장에서만 아이디를 쓰지 않음 (다시 로그인 누를 때까지)
    this.user = undefined;
    await this.ctx.globalState.update('signedOut', true);
    this.push();
  }

  resolveWebviewView(view: vscode.WebviewView) {
    this.view = view;
    const media = vscode.Uri.joinPath(this.ctx.extensionUri, 'media');
    view.webview.options = { enableScripts: true, localResourceRoots: [media] };
    const nonce = Array.from({ length: 32 }, () => Math.random().toString(36)[2]).join('');
    const css = view.webview.asWebviewUri(vscode.Uri.joinPath(media, 'style.css'));
    const js = view.webview.asWebviewUri(vscode.Uri.joinPath(media, 'main.js'));
    view.webview.html = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${view.webview.cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0"><link href="${css}" rel="stylesheet"></head>
<body><div id="app"></div><script nonce="${nonce}">window.T=${JSON.stringify(T.ui)}</script><script nonce="${nonce}" src="${js}"></script></body></html>`;
    view.webview.onDidReceiveMessage((m) => this.onMessage(m));
    view.onDidChangeVisibility(() => view.visible && this.push());
  }

  private state(): GitState {
    return readState(this.git);
  }

  push() {
    if (!this.view) return;
    const st = this.state();
    const gh = parseGitHub(st.remoteUrl);
    const cfg = vscode.workspace.getConfiguration('gitNavigator');
    // 원격이 아직 없으면 열린 폴더 이름을 저장소 이름으로 (GitHub 저장소를 폴더와 같은 이름으로 만들도록 안내)
    const folderName = vscode.workspace.workspaceFolders?.[0]?.name ?? '';
    const vars = { 아이디: this.user ?? gh?.owner ?? '', 저장소: gh?.repo ?? (validRepo(folderName) ? folderName : '') };
    this.view.webview.postMessage({
      type: 'state',
      status: describe(st),
      picks: recommend(st),
      scenarios: filled(vars),
      user: this.user,
      repoUrl: gh ? `https://github.com/${gh.owner}/${gh.repo}` : undefined,
      siteSet: !!String(cfg.get('siteUrl') ?? '').trim(),
      sendState: cfg.get('sendRepoState', true),
    });
  }

  private async onMessage(m: { type: string; [k: string]: unknown }) {
    switch (m.type) {
      case 'ready':
        return this.push();
      case 'terminal':
        return this.toTerminal(String(m.scenarioId), Number(m.stepIndex), String(m.command));
      case 'copy':
        await vscode.env.clipboard.writeText(String(m.command));
        return;
      case 'open':
        if (typeof m.url === 'string' && m.url.startsWith('https://github.com/')) vscode.env.openExternal(vscode.Uri.parse(m.url));
        return;
      case 'signIn':
        return this.loadUser(true);
      case 'signOut':
        return this.signOut();
      case 'settings':
        return vscode.commands.executeCommand('workbench.action.openSettings', 'gitNavigator');
      case 'ask':
        return this.ask(m);
    }
  }

  private async toTerminal(scenarioId: string, stepIndex: number, command: string) {
    const step = findStep(scenarioId, stepIndex);
    if (!step?.command) return;
    if (step.danger) {
      const ok = await vscode.window.showWarningMessage(T.msg.dangerConfirm, { modal: true, detail: step.dangerNote }, T.msg.dangerYes);
      if (ok !== T.msg.dangerYes) return;
    }
    const term =
      vscode.window.activeTerminal ?? vscode.window.terminals.find((t) => t.name === T.msg.terminalName) ?? vscode.window.createTerminal(T.msg.terminalName);
    term.show();
    term.sendText(command, false); // Enter는 사용자가 직접
    vscode.window.setStatusBarMessage(T.msg.inserted, 5000);
  }

  private async ask(m: { [k: string]: unknown }) {
    const cfg = vscode.workspace.getConfiguration('gitNavigator');
    const withState = m.sendState !== false;
    if (cfg.get('sendRepoState', true) !== withState) await cfg.update('sendRepoState', withState, vscode.ConfigurationTarget.Global);
    try {
      // 이 VS Code의 무작위 기기 번호 (하루 질문 수를 사람마다 따로 세는 데만 씀)
      let deviceId = this.ctx.globalState.get<string>('deviceId');
      if (!deviceId) {
        deviceId = randomUUID();
        await this.ctx.globalState.update('deviceId', deviceId);
      }
      // 로그인했으면 계정으로 세요 (로그인 창은 띄우지 않음)
      const session = this.user ? await vscode.authentication.getSession('github', SCOPES, { silent: true }).then(undefined, () => undefined) : undefined;
      const answer = await askSite(String(cfg.get('siteUrl') ?? ''), {
        deviceId,
        question: String(m.question ?? ''),
        scenarioId: typeof m.scenarioId === 'string' ? m.scenarioId : undefined,
        stepIndex: typeof m.stepIndex === 'number' ? m.stepIndex : undefined,
        repo: withState ? `[VS Code 확장이 읽은 내 폴더 Git 상태]\n${summarize(this.state())}` : undefined,
      }, fetch, session?.accessToken);
      this.view?.webview.postMessage({ type: 'answer', answer });
    } catch (e) {
      this.view?.webview.postMessage({ type: 'answer', error: e instanceof Error ? e.message : T.msg.askFail });
    }
  }
}

export async function activate(ctx: vscode.ExtensionContext) {
  const panel = new Panel(ctx);
  ctx.subscriptions.push(
    vscode.window.registerWebviewViewProvider('gitNavigator.panel', panel),
    vscode.commands.registerCommand('gitNavigator.refresh', () => panel.push()),
    vscode.commands.registerCommand('gitNavigator.signIn', () => panel.loadUser(true)),
    vscode.commands.registerCommand('gitNavigator.signOut', () => panel.signOut()),
  );
  await panel.init();
}

export function deactivate() {}
