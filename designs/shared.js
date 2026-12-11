// 시안 공용: 실제 데이터(src/data)를 읽고, 주소(#)로 화면을 바꿔요. 시안 확인용이라 앱 코드와 분리.
export const esc = (s = '') => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const [scenarios, guides] = await Promise.all([
  fetch('/src/data/scenarios.json').then(r => r.json()),
  fetch('/src/data/guides.json').then(r => r.json()),
]);
export const places = guides.places;
export const placeOf = id => places.find(p => p.id === id);

// #s=first-push&i=2 → 상황 화면, 없으면 첫 화면
export function start(render) {
  const draw = () => {
    const q = new URLSearchParams(location.hash.slice(1));
    const sc = scenarios.find(s => s.id === q.get('s'));
    const i = Math.min(Number(q.get('i') || 0), sc ? sc.steps.length - 1 : 0);
    document.getElementById('app').innerHTML = render({ scenarios, sc, i });
    window.scrollTo(0, 0);
  };
  addEventListener('hashchange', draw);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    navigator.clipboard?.writeText(b.dataset.copy);
    b.textContent = '복사됨';
    setTimeout(() => (b.textContent = '복사'), 1200);
  });
  draw();
}

export const link = (sc, i = 0) => (sc ? `#s=${sc.id}&i=${i}` : '#');

// ---- 검색 + 터미널 시안(D~G) 공용 조각 ----
export const words = s => [s.title, s.summary, ...s.steps.flatMap(x => [x.title, x.command || ''])].join(' ').toLowerCase();
export const levelName = lv => (lv === 'solo' ? '혼자 쓸 때' : '팀으로 쓸 때');

export const termLines = (sc, i) => sc.steps.slice(0, i + 1).map((x, j) =>
  `<div class="tl ${j === i ? 'cur' : ''}"><span class="tp">${x.command ? '$' : '#'}</span><span>${esc(x.command || '웹에서 할 일: ' + x.title)}</span></div>` +
  (j === i && x.expect ? `<div class="to">${esc(x.expect)}</div>` : '')).join('');

export const stepNotes = st =>
  (st.analogy ? `<div class="note"><span class="note-k">비유</span><span>${esc(st.analogy)}</span></div>` : '') +
  (st.danger ? `<div class="warn">${esc(st.dangerNote || '기록이 지워질 수 있는 명령어예요.')}</div>` : '');

export const errorList = st => (st.errors || []).map(e => `<div class="er"><b>${esc(e.message)}</b><span>${esc(e.fix)}</span></div>`).join('');

export const navBtns = (sc, i) => {
  const last = i === sc.steps.length - 1;
  return `<div class="btns">${i > 0 ? `<a class="btn" href="${link(sc, i - 1)}">이전</a>` : `<a class="btn" href="#">목록</a>`}
    <a class="btn pri" href="${last ? '#' : link(sc, i + 1)}">${last ? '다 했어요' : '했어요, 다음'}</a></div>`;
};

// 검색창 여러 개를 같은 값으로 맞추고, data-w 를 가진 항목만 숨겨요(다시 그리지 않아 입력이 끊기지 않음).
export function installSearch() {
  const run = q => {
    q = q.trim().toLowerCase();
    document.querySelectorAll('[data-w]').forEach(el => el.classList.toggle('hide', !!q && !el.dataset.w.includes(q)));
    document.querySelectorAll('.empty').forEach(e => e.classList.toggle('hide', !!document.querySelector('[data-r]:not(.hide)')));
  };
  document.addEventListener('input', e => {
    if (!e.target.matches('[data-search]')) return;
    document.querySelectorAll('[data-search]').forEach(x => x !== e.target && (x.value = e.target.value));
    run(e.target.value);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    const i = document.querySelector('[data-search]');
    i.value = b.dataset.q;
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
