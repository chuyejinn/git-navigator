// Git 네비게이터 패널 화면 (데이터는 확장이 보내 줌, 글자는 window.T)
(function () {
  const vscode = acquireVsCodeApi();
  const T = window.T;
  const app = document.getElementById('app');
  let data = null;
  let view = vscode.getState() || { scenarioId: null, step: 0 };
  let askOpen = false;
  let asking = false;
  let answer = null;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // **굵게**, `코드`만 그림 (HTML은 모두 글자로)
  const inline = (s) =>
    esc(s)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  const rich = (s) => String(s ?? '').split(/\n+/).filter((p) => p.trim()).map((p) => `<p>${inline(p)}</p>`).join('');
  // AI 답: ``` 코드 블록은 그대로, 나머지는 rich
  const md = (s) => String(s ?? '').split(/```[a-z]*\n?/).map((part, k) => (k % 2 ? `<pre class="cmd">${esc(part.trim())}</pre>` : rich(part))).join('');
  const save = () => vscode.setState(view);
  const send = (m) => vscode.postMessage(m);

  function header() {
    const login = data.user
      ? `<div class="login signed">${esc(T.signedIn.replace('{u}', data.user))} <button class="link" data-act="signOut">${esc(T.signOut)}</button></div>`
      : `<div class="login"><button class="secondary" data-act="signIn">${esc(T.signIn)}</button><small>${esc(T.signInWhy)}</small></div>`;
    return `<div class="status"><span>${esc(data.status)}</span><button class="link" data-act="refresh">${esc(T.refresh)}</button></div>${login}`;
  }

  function list() {
    const byId = Object.fromEntries(data.scenarios.map((s) => [s.id, s]));
    const [first, ...rest] = data.picks;
    const card = (p, top) => {
      const s = byId[p.id];
      if (!s) return '';
      return `<button class="card${top ? ' top' : ''}" data-open="${esc(s.id)}">
        <span class="title">${esc(s.title)}${s.level === 'team' ? ` <span class="tag">${esc(T.team)}</span>` : ''}</span>
        ${p.reason ? `<span class="reason">${esc(p.reason)}</span>` : `<span class="summary">${esc(s.summary)}</span>`}
      </button>`;
    };
    return `${first && first.reason ? `<h3>${esc(T.recommended)}</h3>${card(first, true)}<h3>${esc(T.others)}</h3>${rest.map((p) => card(p)).join('')}` : `<h3>${esc(T.others)}</h3>${data.picks.map((p) => card(p)).join('')}`}`;
  }

  // 다 끝낸 뒤 지금 상태로 다시 고른 추천 (지금 상황과 다를 때만)
  function nextPick(sc) {
    const p = data.picks[0];
    const next = p && p.reason && p.id !== sc.id && data.scenarios.find((s) => s.id === p.id);
    return next ? `<p>${esc(p.reason)}</p><button class="wide" data-open="${esc(next.id)}">${esc(T.nextPick + next.title)}</button>` : '';
  }

  function guide(sc) {
    const i = Math.min(view.step, sc.steps.length - 1);
    const st = sc.steps[i];
    const last = i === sc.steps.length - 1;
    const ghUrl = st.web ? (data.repoUrl ? (st.pr !== undefined ? `${data.repoUrl}/pulls` : data.repoUrl) : 'https://github.com/new') : null;
    return `<button class="link" data-act="back">← ${esc(T.back)}</button>
      <h2>${esc(sc.title)}</h2>
      <div class="progress"><div style="width:${((i + 1) / sc.steps.length) * 100}%"></div></div>
      <small>${esc(T.step.replace('{i}', i + 1).replace('{n}', sc.steps.length))}</small>
      <h3>${esc(st.title)}</h3>
      ${st.danger ? `<div class="danger"><strong>${esc(T.danger)}</strong>${st.dangerNote ? rich(st.dangerNote) : ''}</div>` : ''}
      ${st.command ? `<pre class="cmd">${esc(st.command)}</pre>
        <div class="row"><button data-act="terminal">${esc(T.toTerminal)}</button><button class="secondary" data-act="copy">${esc(T.copy)}</button></div>` : ''}
      ${st.command && /^cd\s/.test(st.command) ? `<div class="note">${esc(T.cdHere)}</div>` : ''}
      ${st.web ? `<div class="note">${esc(T.web)}</div><div class="row"><button data-act="open" data-url="${esc(ghUrl)}">${esc(T.openGitHub)}</button></div>` : ''}
      <div class="explain">${rich(st.explain)}</div>
      ${st.analogy ? `<div class="analogy">${inline(st.analogy)}</div>` : ''}
      ${st.expect ? `<div class="box"><strong>${esc(T.expect)}</strong><pre>${esc(st.expect)}</pre></div>` : ''}
      ${st.verify ? `<div class="box"><strong>${esc(T.verify)}</strong><pre>${esc(st.verify.command)}</pre>${rich(st.verify.see)}</div>` : ''}
      ${st.errors && st.errors.length ? `<details><summary>${esc(T.errors)}</summary>${st.errors.map((e) => `<div class="err"><code>${esc(e.message)}</code>${rich(e.fix)}</div>`).join('')}</details>` : ''}
      <div class="row nav">
        <button class="secondary" data-act="prev" ${i === 0 ? 'disabled' : ''}>${esc(T.prev)}</button>
        <button data-act="next">${esc(last ? T.finish : T.done)}</button>
      </div>
      ${view.finished ? `<div class="note done">${esc(T.finished)}${nextPick(sc)}</div>` : ''}`;
  }

  function askBox() {
    if (!askOpen) return `<div class="ask"><button class="secondary wide" data-act="askOpen">${esc(T.ask)}</button></div>`;
    if (!data.siteSet) return `<div class="ask"><p>${esc(T.askNoSite)}</p><button class="secondary" data-act="settings">${esc(T.askSettings)}</button></div>`;
    return `<div class="ask">
      <textarea id="q" rows="4" maxlength="1000" placeholder="${esc(T.askPlaceholder)}"></textarea>
      <label><input type="checkbox" id="withState" ${data.sendState ? 'checked' : ''}> ${esc(T.sendState)}</label>
      <button data-act="ask" ${asking ? 'disabled' : ''}>${esc(asking ? T.asking : T.askSend)}</button>
      ${answer ? `<div class="answer${answer.error ? ' error' : ''}">${answer.error ? esc(answer.error) : md(answer.text)}</div>` : ''}
    </div>`;
  }

  function render() {
    if (!data) return;
    const q = document.getElementById('q');
    const keep = q ? q.value : '';
    const sc = view.scenarioId && data.scenarios.find((s) => s.id === view.scenarioId);
    app.innerHTML = header() + (sc ? guide(sc) : list()) + askBox();
    const nq = document.getElementById('q');
    if (nq) nq.value = keep;
  }

  app.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    const sc = view.scenarioId && data.scenarios.find((s) => s.id === view.scenarioId);
    const st = sc && sc.steps[view.step];
    if (el.dataset.open) {
      view = { scenarioId: el.dataset.open, step: 0 };
    } else
      switch (el.dataset.act) {
        case 'back': view = { scenarioId: null, step: 0 }; break;
        case 'prev': view.step = Math.max(0, view.step - 1); view.finished = false; break;
        case 'next':
          if (view.step < sc.steps.length - 1) view.step += 1;
          else view.finished = true;
          break;
        case 'terminal': return send({ type: 'terminal', scenarioId: sc.id, stepIndex: view.step, command: st.command });
        case 'copy': send({ type: 'copy', command: st.command }); el.textContent = T.copied; return;
        case 'open': return send({ type: 'open', url: el.dataset.url });
        case 'signIn': return send({ type: 'signIn' });
        case 'signOut': return send({ type: 'signOut' });
        case 'refresh': return send({ type: 'ready' });
        case 'settings': return send({ type: 'settings' });
        case 'askOpen': askOpen = true; break;
        case 'ask': {
          const question = document.getElementById('q').value.trim();
          if (!question) return;
          asking = true;
          answer = null;
          send({ type: 'ask', question, scenarioId: sc ? sc.id : undefined, stepIndex: sc ? view.step : undefined, sendState: document.getElementById('withState').checked });
          break;
        }
      }
    save();
    render();
    if (el.dataset.open || ['back', 'prev', 'next'].includes(el.dataset.act)) window.scrollTo(0, 0);
  });

  window.addEventListener('message', (e) => {
    const m = e.data;
    if (m.type === 'state') data = m;
    if (m.type === 'answer') {
      asking = false;
      answer = m.error ? { error: m.error } : { text: m.answer };
    }
    render();
  });

  send({ type: 'ready' });
})();
