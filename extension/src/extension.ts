// Git 네비게이터 VS Code 확장 (SPEC 5-3)
import { randomUUID, randomBytes } from 'node:crypto';
import * as vscode from 'vscode';
import { validRepo } from '../../src/lib/github';
import { askSite, askUrl } from './ask';
import { recommend } from './recommend';
import { filled, findStep } from './scenarios';
import {
  EMPTY,
  describe,
  parseGitHub,
  summarize,
  type GitState,
} from './state';
import { T } from './texts';

// VS Code 내장 Git 확장 API
type Change = {
  uri: vscode.Uri;
};

type Repository = {
  rootUri: vscode.Uri;
  state: {
    HEAD?: {
      name?: string;
      commit?: string;
      ahead?: number;
      behind?: number;
      upstream?: unknown;
    };
    remotes: {
      name: string;
      fetchUrl?: string;
      pushUrl?: string;
    }[];
    workingTreeChanges: Change[];
    indexChanges: Change[];
    mergeChanges: Change[];
    untrackedChanges?: Change[];
    onDidChange: vscode.Event<void>;
  };
};

type GitAPI = {
  repositories: Repository[];
  onDidOpenRepository: vscode.Event<Repository>;
  onDidCloseRepository: vscode.Event<Repository>;
};

const SCOPES = ['read:user'];

// 명령어 길이 제한
const MAX_COMMAND_LENGTH = 1000;

// ========================================
// 터미널 명령어 보안 검증
// ========================================

function isSafeCommand(command: unknown): command is string {
  if (typeof command !== 'string') {
    return false;
  }

  if (
    !command.trim() ||
    command.length > MAX_COMMAND_LENGTH
  ) {
    return false;
  }

  // 개행, 탭, ESC 등 제어문자 차단
  if (/[\x00-\x1F\x7F-\x9F]/.test(command)) {
    return false;
  }

  return true;
}

// ========================================
// Git 저장소 상태 읽기
// ========================================

function readState(git: GitAPI | undefined): GitState {
  const folder = vscode.workspace.workspaceFolders?.[0];

  if (!folder) return EMPTY;

  const repo =
    git?.repositories.find((r) =>
      folder.uri.fsPath.startsWith(r.rootUri.fsPath)
    ) ?? git?.repositories[0];

  if (!repo) {
    return { ...EMPTY, folder: true };
  }

  const s = repo.state;

  const origin =
    s.remotes.find((r) => r.name === 'origin') ??
    s.remotes[0];

  const changed = new Set(
    [
      ...s.workingTreeChanges,
      ...s.indexChanges,
      ...(s.untrackedChanges ?? []),
    ].map((c) => c.uri.toString())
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

// ========================================
// Webview 패널
// ========================================

class Panel implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;
  private user?: string;
  private git?: GitAPI;
  private watched = new Set<Repository>();

  constructor(private ctx: vscode.ExtensionContext) {}

  async init() {
    const ext = vscode.extensions.getExtension<{
      getAPI(v: 1): GitAPI;
    }>('vscode.git');

    try {
      this.git = (await ext?.activate())?.getAPI(1);
    } catch {
      this.git = undefined;
    }

    this.git?.repositories.forEach((r) => this.watch(r));

    if (this.git) {
      this.ctx.subscriptions.push(
        this.git.onDidOpenRepository((r) => {
          this.watch(r);
          this.push();
        }),
        this.git.onDidCloseRepository(() => this.push())
      );
    }

    this.ctx.subscriptions.push(
      vscode.workspace.onDidChangeWorkspaceFolders(
        () => this.push()
      ),

      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('gitNavigator')) {
          this.push();
        }
      }),

      vscode.authentication.onDidChangeSessions((e) => {
        if (e.provider.id === 'github') {
          void this.loadUser(false);
        }
      })
    );

    await this.loadUser(false);
  }

  private watch(r: Repository) {
    if (this.watched.has(r)) return;

    this.watched.add(r);

    this.ctx.subscriptions.push(
      r.state.onDidChange(() => this.push())
    );
  }

  // ========================================
  // GitHub 인증
  // ========================================

  async loadUser(ask: boolean) {
    if (ask) {
      await this.ctx.globalState.update(
        'signedOut',
        false
      );
    } else if (
      this.ctx.globalState.get('signedOut')
    ) {
      this.user = undefined;
      return this.push();
    }

    try {
      const s = await vscode.authentication.getSession(
        'github',
        SCOPES,
        ask
          ? { createIfNone: true }
          : { silent: true }
      );

      this.user = s?.account.label;
    } catch {
      this.user = undefined;

      if (ask) {
        vscode.window.showErrorMessage(
          T.msg.signInFail
        );
      }
    }

    this.push();
  }

  async signOut() {
    this.user = undefined;

    await this.ctx.globalState.update(
      'signedOut',
      true
    );

    this.push();
  }

  // ========================================
  // Webview 생성 및 CSP 설정
  // ========================================

  resolveWebviewView(view: vscode.WebviewView) {
    this.view = view;

    const media = vscode.Uri.joinPath(
      this.ctx.extensionUri,
      'media'
    );

    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [media],
    };

    // 암호학적으로 안전한 CSP nonce 생성
    const nonce = randomBytes(32).toString('hex');

    const css = view.webview.asWebviewUri(
      vscode.Uri.joinPath(media, 'style.css')
    );

    const js = view.webview.asWebviewUri(
      vscode.Uri.joinPath(media, 'main.js')
    );

    const ui = JSON.stringify(T.ui)
      .replace(/</g, '\\u003c');

    view.webview.html = `
<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta
  http-equiv="Content-Security-Policy"
  content="default-src 'none';
           style-src ${view.webview.cspSource};
           script-src 'nonce-${nonce}';"
>
<meta
  name="viewport"
  content="width=device-width, initial-scale=1.0"
>
<link href="${css}" rel="stylesheet">
</head>
<body>
<div id="app"></div>

<script nonce="${nonce}">
window.T=${ui}
</script>

<script nonce="${nonce}" src="${js}"></script>
</body>
</html>`;

    this.ctx.subscriptions.push(
      view.webview.onDidReceiveMessage(
        (m) => this.onMessage(m)
      ),

      view.onDidChangeVisibility(() => {
        if (view.visible) this.push();
      })
    );
  }

  private state(): GitState {
    return readState(this.git);
  }

  // 현재 저장소에 맞는 명령어 생성
  private currentScenarios() {
    const st = this.state();
    const gh = parseGitHub(st.remoteUrl);

    const folderName =
      vscode.workspace.workspaceFolders?.[0]?.name ??
      '';

    return filled({
      아이디: this.user ?? gh?.owner ?? '',
      저장소:
        gh?.repo ??
        (validRepo(folderName) ? folderName : ''),
    });
  }

  push() {
    if (!this.view) return;

    const st = this.state();
    const gh = parseGitHub(st.remoteUrl);

    const cfg =
      vscode.workspace.getConfiguration('gitNavigator');

    this.view.webview.postMessage({
      type: 'state',
      status: describe(st),
      picks: recommend(st),
      scenarios: this.currentScenarios(),
      user: this.user,

      repoUrl: gh
        ? `https://github.com/${gh.owner}/${gh.repo}`
        : undefined,

      siteSet: !!askUrl(
        String(cfg.get('siteUrl') ?? '')
      ),

      // 개인정보 보호를 위해 기본 OFF
      sendState: cfg.get<boolean>(
        'sendRepoState',
        false
      ),
    });
  }

  // ========================================
  // 허용된 시나리오 명령어 검증
  // ========================================

  private resolveCommand(
    scenarioId: unknown,
    stepIndex: unknown,
    command: unknown
  ): string | undefined {
    if (
      typeof scenarioId !== 'string' ||
      typeof stepIndex !== 'number' ||
      !Number.isSafeInteger(stepIndex) ||
      stepIndex < 0 ||
      !isSafeCommand(command)
    ) {
      return undefined;
    }

    const scenario = this.currentScenarios().find(
      (s) => s.id === scenarioId
    );

    const expected =
      scenario?.steps[stepIndex]?.command;

    if (
      !isSafeCommand(expected) ||
      command !== expected
    ) {
      return undefined;
    }

    return expected;
  }

  // ========================================
  // Webview 메시지 처리
  // ========================================

  private async onMessage(
    m: { type: string; [k: string]: unknown }
  ) {
    if (
      !m ||
      typeof m !== 'object' ||
      typeof m.type !== 'string'
    ) {
      return;
    }

    switch (m.type) {
      case 'ready':
        return this.push();

      case 'terminal':
        return this.toTerminal(
          m.scenarioId,
          m.stepIndex,
          m.command
        );

      case 'copy':
        if (isSafeCommand(m.command)) {
          await vscode.env.clipboard.writeText(
            m.command
          );
        }
        return;

      case 'open':
        if (typeof m.url !== 'string') return;

        try {
          const url = new URL(m.url);

          if (
            url.origin === 'https://github.com' &&
            !url.username &&
            !url.password
          ) {
            await vscode.env.openExternal(
              vscode.Uri.parse(url.toString())
            );
          }
        } catch {
          return;
        }

        return;

      case 'signIn':
        return this.loadUser(true);

      case 'signOut':
        return this.signOut();

      case 'settings':
        return vscode.commands.executeCommand(
          'workbench.action.openSettings',
          'gitNavigator'
        );

      case 'ask':
        return this.ask(m);

      default:
        return;
    }
  }

  // ========================================
  // 안전한 터미널 명령어 전달
  // ========================================

  private async toTerminal(
    scenarioId: unknown,
    stepIndex: unknown,
    command: unknown
  ) {
    // 신뢰하지 않는 작업 공간에서는 차단
    if (!vscode.workspace.isTrusted) {
      vscode.window.showWarningMessage(
        '신뢰하지 않는 작업 공간에서는 터미널 명령어를 전달할 수 없어요.'
      );

      return;
    }

    const safeCommand = this.resolveCommand(
      scenarioId,
      stepIndex,
      command
    );

    if (!safeCommand) {
      vscode.window.showWarningMessage(
        '허용되지 않은 명령어는 터미널로 전달할 수 없어요.'
      );

      return;
    }

    const step = findStep(
      scenarioId as string,
      stepIndex as number
    );

    if (!step?.command) return;

    // 위험한 명령어는 반드시 사용자 확인
    if (step.danger) {
      const ok = await vscode.window.showWarningMessage(
        T.msg.dangerConfirm,
        {
          modal: true,
          detail: step.dangerNote,
        },
        T.msg.dangerYes
      );

      if (ok !== T.msg.dangerYes) return;
    }

    const term =
      vscode.window.activeTerminal ??
      vscode.window.terminals.find(
        (t) => t.name === T.msg.terminalName
      ) ??
      vscode.window.createTerminal(
        T.msg.terminalName
      );

    term.show();

    // 자동 실행 금지: Enter는 사용자가 직접 입력
    term.sendText(safeCommand, false);

    vscode.window.setStatusBarMessage(
      T.msg.inserted,
      5000
    );
  }

  // ========================================
  // AI 질문 및 개인정보 보호
  // ========================================

  private async ask(m: { [k: string]: unknown }) {
    const cfg =
      vscode.workspace.getConfiguration('gitNavigator');

    try {
      // 사용자 입력 검증
      if (
        typeof m.question !== 'string' ||
        !m.question.trim() ||
        m.question.length > 1000
      ) {
        throw new Error(
          '질문은 1자 이상 1,000자 이하로 입력해 주세요.'
        );
      }

      // 허용된 서버인지 먼저 확인
      const siteUrl = String(
        cfg.get('siteUrl') ?? ''
      );

      if (!askUrl(siteUrl)) {
        throw new Error(T.ui.askNoSite);
      }

      // 명시적으로 허용한 경우에만 Git 상태 전송
      const withState = m.sendState === true;

      if (
        cfg.get<boolean>(
          'sendRepoState',
          false
        ) !== withState
      ) {
        await cfg.update(
          'sendRepoState',
          withState,
          vscode.ConfigurationTarget.Global
        );
      }

      // 무작위 기기 번호
      let deviceId =
        this.ctx.globalState.get<string>('deviceId');

      if (!deviceId) {
        deviceId = randomUUID();

        await this.ctx.globalState.update(
          'deviceId',
          deviceId
        );
      }

      // 로그인한 사용자만 GitHub 인증 정보 확인
      const session = this.user
        ? await vscode.authentication
            .getSession(
              'github',
              SCOPES,
              { silent: true }
            )
            .then(
              undefined,
              () => undefined
            )
        : undefined;

      const answer = await askSite(
        siteUrl,
        {
          deviceId,
          question: m.question.trim(),

          scenarioId:
            typeof m.scenarioId === 'string'
              ? m.scenarioId
              : undefined,

          stepIndex:
            typeof m.stepIndex === 'number' &&
            Number.isSafeInteger(m.stepIndex) &&
            m.stepIndex >= 0
              ? m.stepIndex
              : undefined,

          repo: withState
            ? `[VS Code 확장이 읽은 내 폴더 Git 상태]\n${summarize(this.state())}`
            : undefined,
        },
        fetch,
        session?.accessToken
      );

      this.view?.webview.postMessage({
        type: 'answer',
        answer,
      });
    } catch (e) {
      this.view?.webview.postMessage({
        type: 'answer',
        error:
          e instanceof Error
            ? e.message
            : T.msg.askFail,
      });
    }
  }
}

// ========================================
// 확장 프로그램 시작 및 종료
// ========================================

export async function activate(
  ctx: vscode.ExtensionContext
) {
  const panel = new Panel(ctx);

  ctx.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'gitNavigator.panel',
      panel
    ),

    vscode.commands.registerCommand(
      'gitNavigator.refresh',
      () => panel.push()
    ),

    vscode.commands.registerCommand(
      'gitNavigator.signIn',
      () => panel.loadUser(true)
    ),

    vscode.commands.registerCommand(
      'gitNavigator.signOut',
      () => panel.signOut()
    )
  );

  await panel.init();
}

export function deactivate() {}