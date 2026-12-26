{
const S = SDK, NS = 'http://www.w3.org/2000/svg';
const $ = (q, r = document) => r.querySelector(q);
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const FINE = matchMedia('(pointer:fine)').matches;
const KEY = 'sudoku-journey-v1';
let P = { done: {}, tests: {}, best: {} };
try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw) P = Object.assign(P, raw); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[(Math.random() * a.length) | 0];
const fmt = t => { t = Math.max(0, Math.round(t)); return ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0'); };

const I = {
  check: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  lock: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
  next: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
  prev: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  bulb: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0012 3z"/></svg>',
  eye: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  undo: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
  erase: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20H9L4 15a2 2 0 010-2.8L13.2 3a2 2 0 012.8 0l4 4a2 2 0 010 2.8L11 19"/></svg>',
  pen: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3l5 5L8 21H3v-5z"/></svg>',
  grid: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>',
  bolt: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  book: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 4h6a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-6a3 3 0 00-3 3v13a2 2 0 012-2h7z"/></svg>',
  play: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',
  target: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  flag: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4h11l-2 4 2 4H5"/></svg>',
};

// ---------- data helpers ----------
const lessonLevel = {}; LEVELS.forEach(L => L.lessons.forEach(id => lessonLevel[id] = L.n));
const ALL_LESSONS = LEVELS.flatMap(L => L.lessons);
const unlocked = n => n === 1 || (P.tests[n - 1] && P.tests[n - 1].pass);
// Lessons on singles hide the candidates, so a board counts only if its answer follows from the digits on screen.
const PLAIN = new Set(['fullHouse', 'hiddenBox', 'hiddenLine', 'nakedSingle']), exCache = {};
const plain = s => ({ v: s.v, c: S.basicCands(s.v) });
const exOf = tech => exCache[tech] || (exCache[tech] = (EX[tech] || []).map(e => ({ ...e, tech })).filter(e => !PLAIN.has(tech) || S.TECH[tech].fn(load(e).s).length));
// example 0 is the lesson demo; the rest are split so practice boards never reappear in tests
const half = a => Math.max(1, Math.ceil((a.length - 1) / 2));
const practiceOf = t => { const a = exOf(t); return a.length > 1 ? a.slice(1, 1 + half(a)) : a; };
const testOf = t => { const a = exOf(t); const r = a.slice(1 + half(a)); return r.length ? r : a.slice(1).length ? a.slice(1) : a; };
const load = ex => { const s = S.decode(ex.st); return { s: PLAIN.has(ex.tech) ? plain(s) : s, giv: ex.p }; };
const solCache = {};
const solOf = p => solCache[p] || (solCache[p] = S.solution(p));
const stepsOf = (techs, s) => techs.flatMap(t => S.TECH[t].fn(S.clone(s)));
const titleOf = t => LESSONS[TECH_LESSON[t]] ? LESSONS[TECH_LESSON[t]].title : t;

// ---------- board ----------
class Board {
  constructor(host, o = {}) {
    this.o = o; this.st = { showC: true };
    this.root = h('div', 'bd');
    const top = h('div', 'bd-top'), side = h('div', 'bd-side');
    for (let k = 1; k <= 9; k++) { top.appendChild(h('span', null, k)); side.appendChild(h('span', null, k)); }
    this.grid = h('div', 'grid'); this.cells = [];
    for (let i = 0; i < 81; i++) {
      const r = (i / 9) | 0, c = i % 9;
      const d = h('div', 'cell'); d.dataset.i = i; this.cells.push(d); this.grid.appendChild(d);
      d.dataset.base = 'cell' + (c % 3 === 2 && c < 8 ? ' br' : '') + (r % 3 === 2 && r < 8 ? ' bb' : '') + (r === 8 ? ' lastrow' : '');
    }
    this.svg = document.createElementNS(NS, 'svg'); this.svg.setAttribute('viewBox', '0 0 900 900'); this.svg.setAttribute('class', 'links'); this.grid.appendChild(this.svg);
    this.tray = h('div', 'tray');
    this.root.append(h('span'), top, side, this.grid, h('span'), this.tray);
    this.uid = 'm' + Math.random().toString(36).slice(2, 8);
    this.grid.addEventListener('click', e => {
      const cell = e.target.closest('.cell'); if (!cell) return;
      const i = +cell.dataset.i, cd = e.target.closest('[data-d]');
      if (cd && FINE && this.o.onCand) { this.o.onCand(i, +cd.dataset.d); return; }
      this.o.onCell && this.o.onCell(i);
    });
    host.appendChild(this.root);
  }
  set(o) { Object.assign(this.st, o); this.draw(); this.prev = this.st.v ? Int8Array.from(this.st.v) : null; this.prevGiv = this.st.giv || ''; return this; }
  flash(cells, origin) {
    const oc = origin != null ? origin : cells[0];
    this.flashing = new Map(cells.map(i => [i, Math.hypot(S.R(i) - S.R(oc), S.C(i) - S.C(oc)) * 45]));
    for (const [i, dl] of this.flashing) { const el = this.cells[i]; el.classList.remove('flash'); void el.offsetWidth; el.style.animationDelay = dl + 'ms'; el.classList.add('flash'); }
    clearTimeout(this.ft); this.ft = setTimeout(() => { this.flashing = null; this.cells.forEach(el => { el.classList.remove('flash'); el.style.animationDelay = ''; }); }, 1400);
  }
  draw() {
    const s = this.st, v = s.v, c = s.c, giv = s.giv || '', hl = s.hl || {};
    const role = new Map(), cellCls = new Map();
    const addC = (i, k) => cellCls.set(i, (cellCls.get(i) || '') + ' ' + k);
    for (const u of hl.units || []) for (const i of S.UNITS[u]) addC(i, 'unit');
    if (hl.peers != null) { for (const j of S.PEERS[hl.peers]) addC(j, 'peer'); }
    for (const i of hl.cells || []) addC(i, 'hl');
    for (const i of hl.src || []) addC(i, 'src');
    for (const [i, d, r] of hl.cand || []) role.set(i * 10 + d, r);
    if (hl.showElim) for (const [i, d] of hl.elim || []) role.set(i * 10 + d, 'x');
    const tgt = new Map(); if (hl.showPlace) for (const [i, d] of hl.place || []) { tgt.set(i, d); addC(i, 'tgt'); }
    const user = s.user || {}, strikes = user.strikes || new Set(), marks = user.marks || new Map();
    const br = s.branch || new Map();
    const selD = s.sel != null ? (v[s.sel] || (user.place && user.place.get(s.sel)) || 0) : 0;
    const sameD = s.focus === false ? 0 : selD;
    const zone = new Set(); if (s.sel != null && s.focus !== false) for (const j of S.PEERS[s.sel]) zone.add(j);
    const prev = this.prev && this.prevGiv === giv ? this.prev : null;
    for (let i = 0; i < 81; i++) {
      const el = this.cells[i];
      let cls = el.dataset.base + (cellCls.get(i) || '');
      if (zone.has(i)) cls += ' zone';
      if (s.sel === i) cls += ' sel';
      if (s.err && s.err.has(i)) cls += ' err';
      let html = '';
      const up = user.place && user.place.get(i);
      if (v[i]) {
        cls += giv[i] && giv[i] !== '0' && giv[i] !== '.' ? ' giv' : (s.userCells && s.userCells.has(i) ? ' usr' : '');
        if (sameD && v[i] === sameD) cls += ' same samebg';
        html = '<b class="dg' + (prev && prev[i] !== v[i] ? ' pop' : '') + '">' + v[i] + '</b>';
      } else if (tgt.has(i)) {
        html = '<b class="dg">' + tgt.get(i) + '</b>';
      } else if (up) {
        cls += ' usr' + (marks.get(i * 10 + up) === 'no' ? ' bad' : '') + (sameD === up ? ' samebg' : ''); html = '<b class="dg pop">' + up + '</b>';
      } else if (s.showC && c) {
        let sp = '';
        const notes = s.notes ? s.notes[i] : null;
        for (let d = 1; d <= 9; d++) {
          const on = notes != null ? notes & (1 << d) : c[i] & (1 << d);
          if (!on) { sp += '<span></span>'; continue; }
          const k = i * 10 + d; let rc = role.get(k) || '';
          if (strikes.has(k)) rc = 'us';
          const m = marks.get(k); if (m) rc = m;
          if (notes != null) rc += ' nt';
          if (d === sameD && !role.get(k)) rc += ' sd';
          sp += '<span data-d="' + d + '" class="' + rc + '">' + d + '</span>';
        }
        html = '<div class="cands">' + sp + '</div>';
      }
      if (br.has(i) && !v[i]) html += '<span class="br-d">' + br.get(i) + '</span>';
      el.className = cls; el.innerHTML = html;
      if (this.flashing && this.flashing.has(i)) { el.classList.add('flash'); el.style.animationDelay = this.flashing.get(i) + 'ms'; }
    }
    // links
    let L = '';
    const pt = (i, d) => { const r = (i / 9) | 0, cc = i % 9; if (!d) return [cc * 100 + 50, r * 100 + 50]; return [cc * 100 + ((d - 1) % 3) * 31 + 19, r * 100 + (((d - 1) / 3) | 0) * 31 + 19]; };
    for (const [a, da, b, db, t] of hl.links || []) {
      const [x1, y1] = pt(a, da), [x2, y2] = pt(b, db);
      L += '<line class="' + t + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
    }
    // explanation marks
    const uid = this.uid, cen = i => [(i % 9) * 100 + 50, ((i / 9) | 0) * 100 + 50];
    const P = (i, d) => d ? pt(i, d) : cen(i);
    const trim = (x1, y1, x2, y2, a, b) => { const dx = x2 - x1, dy = y2 - y1, L0 = Math.hypot(dx, dy) || 1; return [x1 + dx * a / L0, y1 + dy * a / L0, x2 - dx * b / L0, y2 - dy * b / L0]; };
    let F = '<defs>' + ['b', 'r', 'k', 'o', 'g', 'p', 't'].map(c => '<marker id="' + uid + c + '" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M0 0L10 5L0 10z" class="mk-' + c + '"/></marker>').join('') + '</defs>';
    for (const f of s.fx || []) {
      if (f.t === 'out') {
        const rs = f.cells.map(i => (i / 9) | 0), cs = f.cells.map(i => i % 9);
        const r0 = Math.min(...rs), r1 = Math.max(...rs), c0 = Math.min(...cs), c1 = Math.max(...cs);
        const rect = (r0n, r1n, c0n, c1n) => '<rect class="fo fx-' + f.c + (f.dash ? ' dash' : '') + '" x="' + (c0n * 100 + 6) + '" y="' + (r0n * 100 + 6) + '" width="' + ((c1n - c0n + 1) * 100 - 12) + '" height="' + ((r1n - r0n + 1) * 100 - 12) + '" rx="16"/>';
        if ((r1 - r0 + 1) * (c1 - c0 + 1) === f.cells.length) F += rect(r0, r1, c0, c1); else for (const i of f.cells) F += rect((i / 9) | 0, (i / 9) | 0, i % 9, i % 9);
      } else if (f.t === 'ray') {
        const [a1, b1] = cen(f.a), [a2, b2] = cen(f.b); const [x1, y1, x2, y2] = trim(a1, b1, a2, b2, 36, 0);
        F += '<line class="fr fx-' + f.c + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" marker-end="url(#' + uid + f.c + ')"/>';
      } else if (f.t === 'x' && f.d && s.showC) {
        const [cx, cy] = pt(f.i, f.d); F += '<path class="fxx sm" d="M' + (cx - 15) + ' ' + (cy - 15) + 'L' + (cx + 15) + ' ' + (cy + 15) + 'M' + (cx + 15) + ' ' + (cy - 15) + 'L' + (cx - 15) + ' ' + (cy + 15) + '"/>';
      } else if (f.t === 'x') {
        const [cx, cy] = cen(f.i); F += '<path class="fxx" d="M' + (cx - 30) + ' ' + (cy - 30) + 'L' + (cx + 30) + ' ' + (cy + 30) + 'M' + (cx + 30) + ' ' + (cy - 30) + 'L' + (cx - 30) + ' ' + (cy + 30) + '"/>';
      } else if (f.t === 'ring') {
        const [cx, cy] = P(f.i, f.d); F += '<circle class="fring fx-' + f.c + (f.d ? ' sm' : '') + '" cx="' + cx + '" cy="' + cy + '" r="' + (f.d ? 17 : 44) + '"/>';
      } else if (f.t === 'ghost') {
        const [cx, cy] = f.d && s.showC ? pt(f.i, f.d) : cen(f.i); const sm = f.d && s.showC;
        if (sm) { F += '<circle class="gdot gd-' + f.c + '" cx="' + cx + '" cy="' + cy + '" r="19"/><text class="gh gt" x="' + cx + '" y="' + (cy + 10) + '" font-size="28" text-anchor="middle">' + f.text + '</text>'; continue; }
        F += '<text class="gh tx-' + f.c + '" x="' + cx + '" y="' + (cy + (sm ? 10 : 22)) + '" font-size="' + (sm ? 30 : 62) + '" text-anchor="middle">' + f.text + '</text>';
      } else if (f.t === 'link' || f.t === 'sees') {
        const [a1, b1] = P(f.a, f.da), [a2, b2] = P(f.b, f.db); const tr = f.da ? 18 : 40; const [x1, y1, x2, y2] = trim(a1, b1, a2, b2, tr, tr + 2);
        const cls = f.t === 'sees' ? 'fsee' : 'fl fx-' + (f.c || 'k') + (f.k === 'w' ? ' dash' : '') + (f.k === 'p' ? ' pair' : '');
        F += '<line class="' + cls + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"' + (f.t === 'link' && f.k !== 'p' ? ' marker-end="url(#' + uid + (f.c || 'k') + ')"' : '') + '/>';
      } else if (f.t === 'poly') {
        F += '<polygon class="fo fx-' + f.c + '" points="' + f.cells.map(i => cen(i).join(',')).join(' ') + '"/>';
      }
    }
    this.svg.innerHTML = L + F;
    // digit tray (which digits a unit already has)
    if (s.tray) { let t = ''; for (let d = 1; d <= 9; d++) t += '<span class="' + (s.tray.have & (1 << d) ? 'have' : s.tray.need === d ? 'need' : '') + '">' + d + '</span>'; this.tray.innerHTML = t; this.tray.hidden = false; }
    else { this.tray.innerHTML = ''; this.tray.hidden = true; }
  }
}
const stepHL = (st, stage) => stage <= 0 ? {} : { cells: st.cells, units: st.units, cand: st.cand, links: st.links, src: st.info && st.info.src, elim: st.elim, place: st.place, showElim: stage >= 2, showPlace: stage >= 2 };
const LEG = '<div class="legend"><span><i style="background:var(--blue)"></i>النمط والسبب</span><span><i style="background:var(--org)"></i>طرف ثاني</span><span><i style="background:var(--red)"></i>ينشطب أو ينحرق</span><span><i style="background:var(--grn)"></i>الحالة أو النتيجة</span><span>السهم: يحرق أو يجبر</span><span>المتقطع: رابط ضعيف</span><span>الأحمر المنقط: يشوف</span></div>';

// ---------- scene player: steps through the visual explanation ----------
function Player(host, board, base, frames, o = {}) {
  const cap = h('p', 'cap scap'), w = h('div', 'stepper');
  const pv = h('button', 'btn sm', I.prev), play = h('button', 'btn sm', I.play + ' تشغيل'), nx = h('button', 'btn sm main', 'التالي ' + I.next), dots = h('div', 'dots');
  frames.forEach(() => dots.appendChild(h('i')));
  w.append(pv, dots, play, nx); host.append(cap, w);
  let k = 0, timer = null;
  const stop = () => { clearInterval(timer); timer = null; play.innerHTML = I.play + ' تشغيل'; };
  const show = i => {
    k = i; const f = frames[i];
    board.set(Object.assign({}, base, { hl: f.hl, fx: f.fx, tray: f.tray, branch: f.branch || new Map() }));
    cap.innerHTML = '<b class="fn">' + (i + 1) + '/' + frames.length + '</b> ' + f.cap;
    [...dots.children].forEach((d, j) => d.classList.toggle('on', j <= i)); pv.disabled = i === 0; nx.disabled = i === frames.length - 1;
  };
  pv.onclick = () => { stop(); if (k > 0) show(k - 1); };
  nx.onclick = () => { stop(); if (k < frames.length - 1) show(k + 1); };
  play.onclick = () => {
    if (timer) return stop();
    if (k === frames.length - 1) show(0);
    play.innerHTML = 'إيقاف';
    timer = setInterval(() => { if (!document.body.contains(w) || k >= frames.length - 1) return stop(); show(k + 1); }, 2200);
  };
  show(o.start === 'end' ? frames.length - 1 : o.start || 0);
  return { show, remove() { stop(); cap.remove(); w.remove(); } };
}
const sceneOf = (st, s) => SCN.frames(st, s);

// ---------- pad ----------
function Pad(host, o) {
  const el = h('div', 'pad'), msg = h('div', 'pad-msg');
  host.append(el, msg);
  const api = {
    show(mode, cell, s, user) {
      el.innerHTML = ''; msg.textContent = '';
      if (cell == null) { msg.textContent = o.hint || 'اختار خانة من اللوحة.'; return; }
      if (s.v[cell]) { msg.textContent = 'هذي خانة محلولة. مأشر على كل الـ ' + s.v[cell] + ' باللوحة، وعلى احتمالاته.'; return; }
      for (let d = 1; d <= 9; d++) {
        const b = h('button', null, d); b.type = 'button';
        if (mode === 'elim') {
          if (!(s.c[cell] & (1 << d))) b.disabled = true;
          else if (user.strikes.has(cell * 10 + d)) b.classList.add('struck');
        } else if (mode === 'place') {
          if (user.place.get(cell) === d) b.classList.add('on');
        }
        b.onclick = () => o.press(d);
        el.appendChild(b);
      }
      msg.textContent = mode === 'elim' ? 'اضغط الرقم حتى تشطبه من ' + CN(cell) + ' (ومرة ثانية ترجعه).' : 'اختار الرقم لـ ' + CN(cell) + '.';
    },
  };
  return api;
}

// ---------- exercise ----------
// cfg: {ex, techs, mode, showC, q, onDone(correct)}
function Exercise(host, cfg) {
  const { s, giv } = load(cfg.ex);
  const sol = solOf(giv);
  const steps = stepsOf(cfg.techs, s);
  const user = { strikes: new Set(), place: new Map(), marks: new Map() };
  let sel = null, finished = false, revealed = false;
  const wrap = h('div', 'ex');
  const bcol = h('div', 'bdcol'); const side = h('div', 'side');
  wrap.append(bcol, side); host.appendChild(wrap);
  const board = new Board(bcol, {
    onCell: i => { sel = sel === i && s.v[i] ? null : i; refresh(); },
    onCand: (i, d) => { if (cfg.mode !== 'elim' || finished) { sel = i; refresh(); return; } sel = i; toggle(i, d); },
  });
  const pad = Pad(bcol, { press: d => { if (sel == null || finished || s.v[sel]) return; if (cfg.mode === 'elim') toggle(sel, d); else { user.place.clear(); user.place.set(sel, d); user.marks.clear(); hush(); refresh(); } }, hint: cfg.mode === 'elim' ? 'اضغط خانة، وبعدين اشطب من احتمالاتها' + (FINE ? '، أو اضغط الاحتمال مباشرة.' : '.') : 'اضغط الخانة اللي تعرف جوابها.' });
  side.innerHTML = (cfg.count ? '<div class="count">' + cfg.count + '</div>' : '') + '<div class="q">' + cfg.q + '</div>';
  const fb = h('div', 'fb'); const btns = h('div', 'row');
  const bCheck = h('button', 'btn main', I.check + ' تحقق'), bHint = h('button', 'btn sm', I.bulb + ' تلميح'), bShow = h('button', 'btn sm', I.eye + ' الجواب');
  btns.append(bCheck, bHint, bShow); side.append(btns, fb);
  const cap = h('div', 'cap'); side.appendChild(cap);
  if (cfg.legend !== false && cfg.showC) side.insertAdjacentHTML('beforeend', LEG);
  let hl = {}, fx = [], tray = null, player = null; const pHost = h('div'); side.appendChild(pHost);
  function toggle(i, d) { if (!(s.c[i] & (1 << d))) return; const k = i * 10 + d; user.marks.clear(); hush(); user.strikes.has(k) ? user.strikes.delete(k) : user.strikes.add(k); refresh(); }
  function refresh() { if (player) return pad.show(null, null, s, user); board.set({ v: s.v, c: s.c, giv, showC: cfg.showC, hl, fx, tray, branch: new Map(), sel, user }); pad.show(finished ? null : cfg.mode, finished ? null : sel, s, user); }
  function say(cls, t) { fb.className = 'fb ' + cls; fb.innerHTML = t; }
  function hush() { fb.className = 'fb'; fb.innerHTML = ''; } // a message is about the last checked answer, so it goes when the answer changes
  function done(ok) { if (finished) return; finished = true; bCheck.disabled = true; bHint.disabled = true; cfg.onDone && cfg.onDone(ok); }
  bCheck.onclick = () => {
    if (cfg.mode === 'place') {
      const [e] = [...user.place.entries()];
      if (!e) return say('info', 'ما كتبت رقم بعد. اضغط خانة واختار رقم.');
      const [i, d] = e;
      const ok = cfg.validPlace ? cfg.validPlace(s, i, d, steps) : steps.some(st => st.place.some(([a, b]) => a === i && b === d));
      if (ok) { user.marks.set(i * 10 + d, 'ok'); say('ok', 'صح. ' + CN(i) + ' = ' + d + '.'); done(!revealed); showStep(steps.find(st => st.place.some(([a, b]) => a === i && b === d)) || steps[0]); }
      else if (sol && sol[i] === d) say('info', 'الرقم صحيح، بس مو بهذي الطريقة. دور على الخانة اللي تنحل بيها مباشرة.');
      else { user.marks.set(i * 10 + d, 'no'); say('no', 'مو صحيح. ' + d + ' ما يصير بـ ' + CN(i) + '. جرب مرة ثانية أو خذ تلميح.'); }
      refresh(); return;
    }
    const U = [...user.strikes];
    if (!U.length) return say('info', 'ما شطبت شي بعد.');
    const wrongTrue = U.filter(k => sol && sol[(k / 10) | 0] === k % 10);
    const unionE = new Set(steps.flatMap(st => st.elim.map(([i, d]) => i * 10 + d)));
    const extra = U.filter(k => !unionE.has(k) && !wrongTrue.includes(k) && !(cfg.validElim && cfg.validElim(s, k)));
    user.marks.clear();
    if (wrongTrue.length) { wrongTrue.forEach(k => user.marks.set(k, 'no')); refresh(); return say('no', 'شطبت ' + wrongTrue.map(k => (k % 10) + ' من ' + CN((k / 10) | 0)).join('، ') + '، وهذا هو الرقم الصحيح للخانة. ارجعه وفكر بالنمط مرة ثانية.'); }
    if (extra.length) { extra.forEach(k => user.marks.set(k, 'no')); refresh(); return say('no', 'هذي الحذوفات ما تجي من هذي الطريقة هنا: ' + extra.map(k => (k % 10) + ' من ' + CN((k / 10) | 0)).join('، ') + '.'); }
    const Us = new Set(U);
    const full = steps.find(st => st.elim.every(([i, d]) => Us.has(i * 10 + d)));
    if (full || (cfg.validElim && U.every(k => cfg.validElim(s, k)))) {
      U.forEach(k => user.marks.set(k, 'ok')); say('ok', 'صح، كل الحذف مضبوط.'); done(!revealed); refresh(); showStep(full || steps[0]); return;
    }
    let best = steps[0], bo = -1; for (const st of steps) { const o = st.elim.filter(([i, d]) => Us.has(i * 10 + d)).length; if (o > bo) { bo = o; best = st; } }
    U.forEach(k => user.marks.set(k, 'ok'));
    const left = best.elim.filter(([i, d]) => !Us.has(i * 10 + d)).length;
    say('info', 'اللي شطبته صحيح، بس باقي ' + left + ' حذف بنفس النمط. كمّل.'); refresh();
  };
  let hintN = 0;
  bHint.onclick = () => {
    const st = steps[0]; if (!st) return;
    hintN++;
    const fr = sceneOf(st, s);
    const f = hintN === 1 ? fr[0] : fr[Math.max(0, fr.length - 2)];
    if (hintN > 1) revealed = true;
    hl = f.hl; fx = f.fx; tray = f.tray;
    cap.innerHTML = '<b>تلميح ' + hintN + ':</b> ' + f.cap + (hintN === 1 ? ' (اضغط تلميح مرة ثانية للمزيد)' : '');
    if (hintN >= 2) bHint.disabled = true;
    refresh();
  };
  bShow.onclick = () => { revealed = true; const st = steps[0]; if (!st) return; user.marks.clear(); say('info', 'هذا الجواب. شغّل الشرح وشوفه خطوة خطوة.'); done(false); refresh(); showStep(st); };
  function showStep(st) {
    cap.textContent = 'شوف الشرح خطوة خطوة:';
    player = Player(pHost, board, { v: s.v, c: s.c, giv, showC: cfg.showC, sel: null, user }, sceneOf(st, s), { start: 'end' });
  }
  refresh();
  return { el: wrap };
}

// ---------- views ----------
const main = $('#main');
function setNav(r) { document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + r)); }
function nextLesson() { return ALL_LESSONS.find(id => !P.done[id] && unlocked(lessonLevel[id])) || ALL_LESSONS.find(id => !P.done[id]) || 'strategy'; }

function viewMap() {
  const doneN = ALL_LESSONS.filter(id => P.done[id]).length, passN = LEVELS.filter(L => P.tests[L.n] && P.tests[L.n].pass).length;
  main.innerHTML = '';
  const hero = h('section', 'hero');
  hero.innerHTML = `<div class="wrap"><div><h1>رحلة السودوكو</h1>
  <p class="lead">منهج كامل من أول وحيد مخفي إلى سلاسل الإجبار. كل طريقة بمثال حقيقي تشوفه خطوة خطوة، وتمارين تحلها بإيدك ويتحقق منها المحرك، واختبار بنهاية كل مستوى.</p>
  <div class="stat"><div>${doneN}<small>من ${ALL_LESSONS.length} درس</small></div><div>${passN}<small>من 8 اختبارات</small></div><div>${P.best.race || P.best.drill ? fmt(P.best.race || P.best.drill) : '–'}<small>أحسن وقت بالسباق</small></div></div>
  <div class="pbar"><i style="width:${(doneN / ALL_LESSONS.length * 100).toFixed(1)}%"></i></div>
  <div class="row"><a class="btn inv" href="#l-${nextLesson()}">${I.play} ${doneN ? 'كمّل من وين وقفت' : 'ابدأ الرحلة'}</a><a class="btn ghost-inv" href="#play">${I.grid} الملعب</a></div></div>
  <div class="hero-board" id="hb"></div></div>`;
  main.appendChild(hero);
  const ex = exOf('xWing')[0];
  if (ex) { const { s, giv } = load(ex); const st = S.TECH.xWing.fn(S.clone(s))[0]; const b = new Board($('#hb')); const fr = sceneOf(st, s); const f = fr[fr.length - 1]; b.set({ v: s.v, c: s.c, giv, hl: f.hl, fx: f.fx }); $('#hb').insertAdjacentHTML('beforeend', '<p class="cap">إكس وينغ من المستوى الرابع: ' + LESSONS.xWing.cap(st)[0] + '</p>'); }
  const j = h('section', 'journey wrap');
  j.innerHTML = '<h2>المستويات</h2><p>كل مستوى يفتح لما تنجح باختبار اللي قبله (5 من 6 أو أكثر). إذا تعرف المستوى، روح للاختبار مباشرة.</p>';
  for (const L of LEVELS) {
    const open = unlocked(L.n), t = P.tests[L.n];
    const sec = h('section', 'lvl' + (open ? '' : ' locked'));
    const items = L.lessons.map(id => `<li><a href="#l-${id}" class="${P.done[id] ? 'done' : ''}"><span class="dot">${P.done[id] ? I.check : ''}</span>${LESSONS[id].title}</a></li>`).join('');
    sec.innerHTML = `<div class="num">${L.n}</div><div><h3>${L.name}</h3><div class="tag">${L.tag}</div><p class="blurb">${L.blurb}</p>
    <ol class="path">${items}<li><a href="#t-${L.n}" class="test ${t && t.pass ? 'pass' : ''}">${I.flag} ${L.n === 8 ? 'الاختبار النهائي' : 'اختبار المستوى'}${t ? ' ' + t.score + '/6' : ''}</a></li></ol>
    ${open ? '' : `<div class="lockmsg">${I.lock} مقفول لحد ما تنجح باختبار المستوى ${L.n - 1}. تگدر تقرا الدروس، أو تختبر نفسك مباشرة.</div>`}</div>`;
    j.appendChild(sec);
  }
  main.appendChild(j);
  const tl = h('section', 'tools');
  tl.innerHTML = `<div class="wrap grid3">
  <a href="#play"><h3>${I.grid} الملعب</h3><p>ألغاز كاملة مصنفة حسب الطريقة اللي تحتاجها، مع تلميح بثلاث درجات يسمي لك الطريقة ويأشر على النمط.</p></a>
  <a href="#drill"><h3>${I.bolt} سباق الوحيدات</h3><p>عشر لوحات، لگّي رقم مُجبَر بكل وحدة بأسرع وقت. هنا تنبني السرعة الحقيقية.</p></a>
  <a href="#ref"><h3>${I.book} المرجع السريع</h3><p>كل الطرق بجدول واحد: الفكرة ووين تدور عليها، مرتبة من الأسهل للأصعب.</p></a></div>`;
  main.appendChild(tl);
}

function viewLesson(id) {
  const Ls = LESSONS[id]; if (!Ls) return viewMap();
  const n = lessonLevel[id], L = LEVELS[n - 1], idx = ALL_LESSONS.indexOf(id);
  const prev = ALL_LESSONS[idx - 1], next = ALL_LESSONS[idx + 1], lastInLevel = L.lessons[L.lessons.length - 1] === id;
  main.innerHTML = '';
  const head = h('section', 'lhead');
  head.innerHTML = `<div class="wrap"><a class="crumb" href="#map">${I.prev} المستوى ${n}: ${L.name}</a><h1>${Ls.title}</h1><p class="en">${Ls.en}</p><p class="idea">${Ls.idea}</p>
  ${unlocked(n) ? '' : `<div class="notice">${I.lock} هذا المستوى بعده مقفول. تگدر تقرا وتتمرن، بس الأفضل تخلص المستوى ${n - 1} أول.</div>`}</div>`;
  main.appendChild(head);
  const pool = POOLS[id], hasDemo = pool || Ls.demo;
  const body = h('section', 'lbody wrap' + (hasDemo ? '' : ' single'));
  const text = h('div', 'text');
  text.innerHTML = `<h3>${I.book} الفكرة</h3>${Ls.body.map(p => '<p>' + p + '</p>').join('')}
  <div class="why"><h3>ليش تشتغل؟</h3><p>${Ls.why}</p></div><h3>${I.target} وين تدور عليها</h3><p>${Ls.look}</p>`;
  if (hasDemo) { const demo = h('div', 'demo'); body.append(demo, text); buildDemo(demo, id); } else body.append(text);
  main.appendChild(body);
  if (Ls.mode === 'drill') { const sec = h('section', 'practice'); const w = h('div', 'wrap'); sec.appendChild(w); w.innerHTML = '<h2>سباق الوحيدات</h2><p>عشر لوحات بدون احتمالات. بكل وحدة لگّي أي رقم مُجبَر (خانة أخيرة، وحيد مخفي، أو وحيد ظاهر) واكتبه. الغلط يضيف 5 ثواني. سباق الأساس يكفي حتى تخلص الدرس.</p>'; main.appendChild(sec); Drill(w, () => { P.done[id] = 1; save(); }); }
  if (pool) {
    const sec = h('section', 'practice'); const w = h('div', 'wrap'); sec.appendChild(w);
    w.innerHTML = `<h2>جرّب بنفسك</h2><p>${Ls.mode === 'place' ? 'لگّي الخانة اللي تنحل بهذي الطريقة واكتب رقمها.' : 'لگّي النمط واشطب كل الاحتمالات اللي ينحذفن بيه، بعدين اضغط تحقق.'} ثلاث لوحات من ألغاز حقيقية.</p>`;
    main.appendChild(sec);
    const list = shuffle(pool).flatMap(t => shuffle(practiceOf(t))).slice(0, 3);
    let k = 0, good = 0; const slot = h('div'); w.appendChild(slot);
    const nextBtn = h('button', 'btn main', 'اللوحة الجاية ' + I.next); nextBtn.style.marginTop = '18px'; nextBtn.hidden = true; w.appendChild(nextBtn);
    const run = () => {
      slot.innerHTML = '';
      Exercise(slot, { ex: list[k], techs: pool, mode: Ls.mode, showC: !['fullHouse', 'hiddenBox', 'hiddenLine', 'nakedSingle'].includes(id), count: 'تمرين ' + (k + 1) + ' من ' + list.length, q: qText(id), validPlace: id === 'cellForcing' ? forcingOK : null, validElim: id === 'nishio' ? nishioOK : null,
        onDone: ok => { if (ok) good++; nextBtn.hidden = false; if (k === list.length - 1) { nextBtn.innerHTML = I.check + ' خلصت التمارين'; } } });
    };
    nextBtn.onclick = () => { nextBtn.hidden = true; if (k < list.length - 1) { k++; run(); slot.scrollIntoView({ behavior: 'smooth', block: 'start' }); } else { P.done[id] = 1; save(); slot.innerHTML = `<div class="fb ok" style="display:block">خلصت الدرس: ${good} من ${list.length} صح بدون مساعدة.${' إذا تحب تتمرن أكثر، حدّث الصفحة وتطلع لك ثلاث لوحات ثانية.'}</div>`; } };
    if (list.length) run();
  }
  const nav = h('nav', 'lnav wrap');
  if (Ls.mode === 'read') { const b = h('button', 'btn main', (P.done[id] ? I.check + ' مقروء' : 'خلصت الدرس')); b.onclick = () => { P.done[id] = 1; save(); b.innerHTML = I.check + ' مقروء'; }; nav.appendChild(b); }
  nav.insertAdjacentHTML('beforeend', `<div class="row" style="margin-inline-start:auto">${prev ? `<a class="btn" href="#l-${prev}">${I.prev} ${LESSONS[prev].title}</a>` : ''}${lastInLevel ? `<a class="btn main" href="#t-${n}">${I.flag} ${n === 8 ? 'الاختبار النهائي' : 'اختبار المستوى ' + n}</a>` : next ? `<a class="btn main" href="#l-${next}">${LESSONS[next].title} ${I.next}</a>` : ''}</div>`);
  main.appendChild(nav);
  scrollTo(0, 0);
}
function qText(id) {
  const Ls = LESSONS[id];
  return Ls.mode === 'place' ? 'لگّي خانة تنحل بـ «' + Ls.title + '» واكتب رقمها.' : 'لگّي «' + Ls.title + '» واشطب كل اللي ينحذف بيه.';
}
function forcingOK(s, i, d) {
  for (let c = 0; c < 81; c++) {
    if (s.v[c] || S.pc(s.c[c]) !== 2) continue;
    if (S.ds(s.c[c]).every(x => { const t = S.clone(s); S.place(t, c, x); const r = S.propagate(t); return r.ok && t.v[i] === d; })) return true;
  }
  return false;
}
function nishioOK(s, k) { const i = (k / 10) | 0, d = k % 10; const t = S.clone(s); S.place(t, i, d); return !S.propagate(t).ok; }

function buildDemo(host, id) {
  const Ls = LESSONS[id];
  if (Ls.demo === 'peers') {
    const p = PUZ[1][0], s = S.fromString(p); let sel = 40;
    const b = new Board(host, { onCell: i => { sel = i; draw(); } });
    const cap = h('p', 'cap'); host.appendChild(cap);
    const draw = () => { b.set({ v: s.v, c: s.c, giv: p, showC: false, sel, hl: { peers: sel } }); cap.innerHTML = 'الخانة ' + CN(sel) + ' وجيرانها العشرين مظللين: صفها (' + UNAME(S.R(sel)) + ')، عمودها، ومربعها (' + UNAME(18 + S.BX(sel)) + '). اضغط أي خانة.'; };
    draw(); return;
  }
  if (Ls.demo === 'cands') {
    const p = PUZ[2][1] || PUZ[2][0], s = S.fromString(p); let mode = 1, sel = null;
    const b = new Board(host, { onCell: i => { sel = i; draw(); } });
    const tabs = h('div', 'chips'); tabs.style.marginTop = '12px';
    const names = ['بدون', 'سنايدر', 'كاملة'];
    names.forEach((nm, k) => { const bt = h('button', null, nm); bt.onclick = () => { mode = k; draw(); }; tabs.appendChild(bt); });
    const cap = h('p', 'cap'); host.append(tabs, cap);
    const snyder = () => { const c = new Uint16Array(81); for (let bx = 18; bx < 27; bx++) for (let d = 1; d <= 9; d++) { const q = S.UNITS[bx].filter(i => s.c[i] & (1 << d)); if (q.length === 2) q.forEach(i => c[i] |= 1 << d); } return c; };
    const draw = () => { [...tabs.children].forEach((x, k) => x.classList.toggle('on', k === mode)); b.set({ v: s.v, c: mode === 1 ? snyder() : s.c, giv: p, showC: mode > 0, sel, hl: {} });
      cap.innerHTML = [ 'بدون احتمالات: هنا تشتغل بالمسح بس.', 'سنايدر: بس الأرقام اللي إلها مكانين بالمربع. قليلة، وتكشف المؤشر والأزواج المخفية.', 'الاحتمالات الكاملة: كل رقم بمكانه الثابت داخل الخانة.' ][mode] + (sel != null && !s.v[sel] ? ' احتمالات ' + CN(sel) + ': ' + S.ds(s.c[sel]).join('، ') + '.' : ''); };
    draw(); return;
  }
  if (Ls.demo === 'chain') {
    const ex = exOf('xChain')[0]; const { s, giv } = load(ex); const st = S.TECH.xChain.fn(S.clone(s))[0];
    const b = new Board(host);
    Player(host, b, { v: s.v, c: s.c, giv, showC: true }, [{ cap: 'سلسلة على الرقم ' + st.d + '. اضغط التالي أو تشغيل وشوف كل حلقة تنبني.', hl: {}, fx: [] }, ...sceneOf(st, s)]);
    host.insertAdjacentHTML('beforeend', LEG);
    return;
  }
  // technique demo: a plain board first (try to spot it), then the visual explanation
  const tech = POOLS[id][0], ex = exOf(tech)[0]; if (!ex) { host.innerHTML = '<p class="cap">ما في مثال.</p>'; return; }
  const { s, giv } = load(ex); const st = S.TECH[tech].fn(S.clone(s))[0];
  const showC = !['fullHouse', 'hiddenBox', 'hiddenLine', 'nakedSingle'].includes(id);
  const b = new Board(host);
  Player(host, b, { v: s.v, c: s.c, giv, showC }, [{ cap: 'لوحة من لغز حقيقي. حاول تلگى «' + Ls.title + '» بنفسك، بعدين اضغط التالي أو تشغيل.', hl: {}, fx: [] }, ...sceneOf(st, s)]);
  host.insertAdjacentHTML('beforeend', LEG);
}
function stepper(host, n, go) {
  const w = h('div', 'stepper'); const pv = h('button', 'btn sm', I.prev + ' السابق'), nx = h('button', 'btn sm main', 'التالي ' + I.next), dots = h('div', 'dots');
  for (let i = 0; i < n; i++) dots.appendChild(h('i'));
  w.append(pv, dots, nx); host.appendChild(w); let k = 0;
  pv.onclick = () => { if (k > 0) go(k - 1); }; nx.onclick = () => { if (k < n - 1) go(k + 1); };
  return { set(i) { k = i; [...dots.children].forEach((d, j) => d.classList.toggle('on', j <= i)); pv.disabled = i === 0; nx.disabled = i === n - 1; } };
}

// ---------- test ----------
function viewTest(n) {
  const L = LEVELS[n - 1]; if (!L) return viewMap();
  main.innerHTML = '';
  const head = h('section', 'lhead');
  head.innerHTML = `<div class="wrap"><a class="crumb" href="#map">${I.prev} الرحلة</a><h1>${n === 8 ? 'الاختبار النهائي' : 'اختبار المستوى ' + n}: ${L.name}</h1><p class="idea">ست أسئلة: ثلاث عن الفهم وثلاث على لوحات حقيقية. تحتاج 5 من 6 حتى تنجح وتفتح المستوى الجاي.</p></div>`;
  main.appendChild(head);
  const box = h('section', 'quiz wrap'); main.appendChild(box);
  const techs = L.lessons.filter(id => POOLS[id]).flatMap(id => POOLS[id]);
  const res = new Array(6).fill(null);
  const qs = shuffle(CONCEPTS[n]).slice(0, 3).map(c => ({ kind: 'mcq', c }));
  if (n === 1) { qs.push({ kind: 'find' }, { kind: 'find' }, { kind: 'find' }); }
  else { qs.push({ kind: 'name' }, { kind: 'find' }, { kind: 'find' }); }
  const lvTechs = n === 8 ? techs.filter(t => t !== 'nishio') : techs;
  let qi = 0;
  const finish = () => {
    if (res.some(r => r === null)) return;
    const score = res.filter(Boolean).length, pass = score >= 5;
    const prevT = P.tests[n]; P.tests[n] = { score: Math.max(score, prevT ? prevT.score : 0), pass: pass || !!(prevT && prevT.pass) }; save();
    const sc = h('div', 'score' + (pass ? '' : ' fail'));
    sc.innerHTML = `<div class="big">${score}/6</div><p style="margin-top:10px;font-size:18px">${pass ? (n === 8 ? 'خلصت الرحلة كلها. هسه الملعب مالتك: كل يوم لغز، وقيس وقتك.' : 'نجحت. المستوى ' + (n + 1) + ' مفتوح.') : 'تحتاج 5 حتى تنجح. راجع الدروس اللي غلطت بيها وعيد الاختبار، كل مرة تطلع لوحات وأسئلة جديدة.'}</p>
    <div class="row">${pass && n < 8 ? `<a class="btn inv" href="#l-${LEVELS[n].lessons[0]}">ابدأ المستوى ${n + 1} ${I.next}</a>` : ''}<button class="btn ${pass ? 'ghost-inv' : ''}" id="again">عيد الاختبار</button><a class="btn ${pass ? 'ghost-inv' : ''}" href="#map">الرحلة</a></div>`;
    box.appendChild(sc); $('#again').onclick = () => viewTest(n); sc.scrollIntoView({ behavior: 'smooth' });
  };
  qs.forEach((q, k) => {
    const card = h('div', 'qcard'); card.innerHTML = `<div class="qn">سؤال ${k + 1} من 6</div>`; box.appendChild(card);
    if (q.kind === 'mcq') {
      const [qq, opts, right, why] = q.c;
      card.insertAdjacentHTML('beforeend', `<h3>${qq}</h3>`);
      const o = h('div', 'opts'); const order = shuffle(opts.map((t, x) => x));
      const fb = h('div', 'fb');
      order.forEach(x => { const b = h('button', null, opts[x]); b.onclick = () => { if (res[k] !== null) return; res[k] = x === right; o.querySelectorAll('button').forEach((bb, y) => { const xx = order[y]; if (xx === right) bb.classList.add('right'); else if (bb === b) bb.classList.add('wrong'); }); fb.className = 'fb ' + (res[k] ? 'ok' : 'no'); fb.textContent = why; finish(); }; o.appendChild(b); });
      card.append(o, fb); fb.style.marginTop = '10px';
    } else if (q.kind === 'name') {
      const t = pick(lvTechs.filter(t => (EX[t] || []).length)); const ex = pick(testOf(t));
      const { s, giv } = load(ex); const st = S.TECH[t].fn(S.clone(s))[0];
      card.insertAdjacentHTML('beforeend', '<h3>شنو اسم الطريقة اللي باللوحة؟</h3>');
      const g = h('div', 'qboard'); card.appendChild(g); const bc = h('div'), side = h('div'); g.append(bc, side);
      const nb = new Board(bc); nb.set({ v: s.v, c: s.c, giv, showC: true, hl: stepHL(st, 2) }); const ph = h('div'); bc.appendChild(ph);
      const right = TECH_LESSON[t]; const pool = shuffle([...new Set(LEVELS.slice(0, n).flatMap(x => x.lessons).filter(id => POOLS[id] && id !== right))]).slice(0, 3);
      const opts = shuffle([right, ...pool]); const o = h('div', 'opts'); const fb = h('div', 'fb'); fb.style.marginTop = '10px';
      opts.forEach(id => { const b = h('button', null, LESSONS[id].title + ' <span style="opacity:.6;font-size:.88em">(' + LESSONS[id].en + ')</span>'); b.onclick = () => { if (res[k] !== null) return; res[k] = id === right; o.querySelectorAll('button').forEach((bb, y) => { if (opts[y] === right) bb.classList.add('right'); else if (bb === b) bb.classList.add('wrong'); }); fb.className = 'fb ' + (res[k] ? 'ok' : 'no'); fb.textContent = 'الجواب: ' + LESSONS[right].title + '. شوف الشرح تحت اللوحة.'; Player(ph, nb, { v: s.v, c: s.c, giv, showC: true }, sceneOf(st, s), { start: 'end' }); finish(); }; o.appendChild(b); });
      side.append(o, fb);
    } else {
      const t = pick(lvTechs.filter(t => (EX[t] || []).length > 2)); const ex = pick(testOf(t));
      const mode = S.TECH[t].lv === 1 || t === 'bug' || t === 'cellForcing' ? 'place' : 'elim';
      card.insertAdjacentHTML('beforeend', `<h3>${mode === 'place' ? 'لگّي رقم مُجبَر بطرق هذا المستوى واكتبه.' : 'باللوحة نمط من هذا المستوى. لگّيه واشطب كل اللي ينحذف بيه.'}</h3>`);
      const techsHere = lvTechs.filter(x => (S.TECH[x].lv === 1 || x === 'bug' || x === 'cellForcing' ? 'place' : 'elim') === mode);
      Exercise(card, { ex, techs: techsHere, mode, showC: n > 1, q: 'إذا لگيت أكثر من نمط، يكفي واحد كامل.', legend: false, validPlace: t === 'cellForcing' ? forcingOK : null,
        onDone: ok => { res[k] = ok; finish(); } });
    }
  });
  scrollTo(0, 0);
}

// ---------- drill ----------
// Two races. The basic one is built fresh from level 1 puzzles and climbs gently; the hard one uses the mixed boards, easiest first.
// Every board is judged by what the screen shows (no erased candidates), so its answer can always be seen.
const SINGLES = ['fullHouse', 'hiddenBox', 'hiddenLine', 'nakedSingle'];
const singlesOf = s => SINGLES.flatMap(t => S.TECH[t].fn(S.clone(s)));
const cellsIn = l => new Set(l.map(x => x.place[0][0])).size;
const RACES = {
  easy: { key: 'race', name: 'سباق الأساس', about: 'يبدي سهل ويصعد شوي شوي. كل لوحة بيها كم جواب.' },
  hard: { key: 'hard', name: 'السباق الصعب', about: 'وحيدات أقل وأخفى، وبآخر اللوحات جواب واحد بس.' },
};
function easyBoard(r, used) {
  const [lo, hi] = r < 3 ? [26, 36] : r < 7 ? [36, 45] : [40, 50];
  let best = null;
  for (let n = 0; n < 250; n++) {
    const p = pick(PUZ[1]); if (used.has(p)) continue;
    const s = S.fromString(p), want = lo + ((Math.random() * (hi - lo + 1)) | 0); let left = s.v.filter(v => !v).length, l = singlesOf(s);
    while (left > want && l.length) { S.place(s, ...pick(l).place[0]); left--; l = singlesOf(s); }
    const box = cellsIn(l.filter(x => x.t === 'hiddenBox')), full = l.some(x => x.t === 'fullHouse');
    if (box && (!best || box > best.box)) best = { p, s, box };
    if (r < 3 ? full && box >= 3 : r < 7 ? box >= 3 : box >= 1 && box <= 3 && cellsIn(l) >= 4) { best = { p, s }; break; }
  }
  used.add(best.p); return { s: best.s, giv: best.p };
}
let hardPool = null;
function hardBoards() {
  if (!hardPool) hardPool = DRILL.map(x => { const s = { v: S.decode(x.st).v }; s.c = S.basicCands(s.v); return { s, giv: x.p, n: cellsIn(singlesOf(s)) }; }).filter(x => x.n);
  return hardPool;
}
function Drill(host, onFinish) {
  const area = h('div'); host.appendChild(area);
  const menu = () => {
    area.innerHTML = '';
    for (const id of ['easy', 'hard']) {
      const R = RACES[id], best = P.best[R.key], box = h('div', 'racepick');
      const b = h('button', 'btn' + (id === 'easy' ? ' main' : ''), I.bolt + ' ' + R.name); b.onclick = () => race(id);
      box.append(b, h('p', null, R.about + (best ? ' أحسن وقت إلك: ' + fmt(best) + '.' : ''))); area.appendChild(box);
    }
  };
  function race(id) {
    area.innerHTML = '';
    const R = RACES[id], used = new Set(); let list = [];
    if (id === 'hard') list = shuffle(hardBoards()).slice(0, 10).sort((a, b) => b.n - a.n);
    const spare = i => { const n = list[i].n, have = new Set(list); return shuffle(hardBoards().filter(x => !have.has(x))).sort((a, b) => Math.abs(a.n - n) - Math.abs(b.n - n))[0]; };
    let r = 0, pen = 0, sel = null, hints = 0, skips = 0, wrong = 0, hint = 0, hv = null, cur, ok, steps, over = false;
    let ran = 0, from = performance.now(), paused = false; // the clock counts only while the race is on screen and not paused
    const time = () => (ran + (paused ? 0 : performance.now() - from)) / 1000 + pen;
    const hud = h('div', 'drillhud'), g = h('div', 'ex'), bc = h('div', 'bdcol'), side = h('div', 'side'); g.append(bc, side); area.append(hud, g);
    hud.innerHTML = '<span class="n"></span><span class="tm"><span class="timer"></span><button class="btn sm pz" type="button"></button></span>';
    const bPause = $('.pz', hud);
    const board = new Board(bc, { onCell: i => { if (paused) return; sel = i; if (hint < 2) say('', ''); draw(); } });
    const ov = h('div', 'pov'); ov.hidden = true; board.grid.appendChild(ov);
    const pad = h('div', 'pad'); bc.appendChild(pad);
    for (let d = 1; d <= 9; d++) { const b = h('button', null, d); b.type = 'button'; b.onclick = () => answer(d); pad.appendChild(b); }
    const fb = h('div', 'fb'), row = h('div', 'row racerow'); bc.append(fb, row);
    const bHint = h('button', 'btn sm'), bSkip = h('button', 'btn sm', 'غير اللوحة (+10 ث)'); bHint.type = bSkip.type = 'button'; row.append(bHint, bSkip);
    side.innerHTML = '<p class="q">اضغط خانة بيها رقم مُجبَر، وبعدين الرقم.</p><p style="color:var(--mute)"><b>١.</b> ابدي بالرقم الأكثر تكرار وامسح بيه المربعات.<br><b>٢.</b> ما طلع شي؟ باوع على أكثر صف أو عمود مليان، وشوف شنو ناقصه.<br><b>٣.</b> الخانة تقبل رقمين؟ اتركها وروح لغيرها.</p>' + (FINE ? '<p style="color:var(--mute)">لوحة الكيبورد تشتغل: الأرقام والأسهم.</p>' : '');
    const say = (cls, t) => { fb.className = 'fb' + (cls ? ' ' + cls : ''); fb.innerHTML = t; };
    const draw = () => board.set({ v: cur.s.v, c: cur.s.c, giv: cur.giv, showC: false, sel: hv && hint > 1 ? null : sel, hl: hv ? hv.hl : {}, fx: hv ? hv.fx : [], tray: hv ? hv.tray : null });
    const upd = () => { $('.n', hud).textContent = `لوحة ${r + 1} من 10`; $('.timer', hud).textContent = fmt(time()); };
    const load1 = () => {
      cur = id === 'easy' ? easyBoard(r, used) : list[r];
      steps = singlesOf(cur.s); ok = new Set(steps.map(x => x.place[0][0] * 10 + x.place[0][1]));
      sel = null; hint = 0; hv = null; bHint.disabled = false; bHint.innerHTML = I.bulb + ' تلميح (+5 ث)'; draw();
    };
    const setPause = p => {
      if (over || p === paused) return;
      if (p) ran += performance.now() - from; else from = performance.now();
      paused = p; ov.hidden = !p; board.root.classList.toggle('paused', p); bSkip.disabled = p; bHint.disabled = p || hint > 1; bPause.setAttribute('aria-label', p ? 'كمّل' : 'إيقاف');
      bPause.innerHTML = p ? I.play + ' كمّل' : '<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg> إيقاف';
      ov.innerHTML = p ? `<div class="povc"><b>متوقف</b><span>${fmt(time())}</span><button class="btn main" type="button">${I.play} كمّل</button></div>` : '';
      if (p) $('button', ov).onclick = e => { e.stopPropagation(); setPause(false); };
      upd();
    };
    // why a wrong answer is wrong, so the five seconds teach something
    const why = (i, d) => {
      const j = S.PEERS[i].find(j => cur.s.v[j] === d);
      if (j != null) return `الرقم ${d} موجود أصلاً ب${S.R(j) === S.R(i) ? 'نفس الصف' : S.C(j) === S.C(i) ? 'نفس العمود' : 'نفس المربع'} (${CN(j)}).`;
      return `${CN(i)} بعدها تقبل ${S.ds(cur.s.c[i]).join(' أو ')}، والـ${d} إله أماكن ثانية بصفها وعمودها ومربعها. اتركها هسه.`;
    };
    const answer = d => {
      if (paused || over) return;
      if (sel == null || cur.s.v[sel]) return say('info', 'اختار خانة فاضية أول.');
      if (ok.has(sel * 10 + d)) { say('ok', CN(sel) + ' = ' + d + '. صح.'); r++; if (r === 10) return end(); load1(); }
      else { pen += 5; wrong++; say('no', why(sel, d) + ' +5 ثواني.'); bc.classList.remove('shake'); void bc.offsetWidth; bc.classList.add('shake'); }
      upd();
    };
    bHint.onclick = () => {
      if (paused || over || hint > 1) return;
      const st = steps[0], naked = st.t === 'nakedSingle', i = st.place[0][0]; hint++; hints++;
      if (hint === 1) {
        // the fullest unit shows a naked single best
        const u = naked ? S.CU[i].slice().sort((a, b) => S.UNITS[a].filter(x => !cur.s.v[x]).length - S.UNITS[b].filter(x => !cur.s.v[x]).length)[0] : st.info.u;
        pen += 5; hv = { hl: { units: [u], cells: [], cand: [], elim: [], place: [] }, fx: [], tray: null };
        say('info', `باوع على <b>${UNAME(u)}</b>. ` + (st.t === 'fullHouse' ? 'بيه خانة فاضية وحدة.' : naked ? 'بيه خانة ما يصير بيها غير رقم واحد. شوف شنو ناقصه، وشيل اللي موجود بعمود الخانة وصفها ومربعها.' : 'أكو رقم ناقصه، وإله مكان واحد بس بيه.'));
        bHint.innerHTML = I.eye + ' الجواب (+10 ث)';
      } else {
        const fr = sceneOf(st, cur.s), f = fr[fr.length - 1]; pen += 10; hv = f; sel = i; bHint.disabled = true;
        say('info', fr.slice(1).map(x => x.cap).join('. ') + `. اكتب ${st.place[0][1]} حتى تكمل.`);
      }
      draw(); upd();
    };
    bSkip.onclick = () => { if (paused || over) return; pen += 10; skips++; if (id === 'hard') list[r] = spare(r); load1(); say('info', 'لوحة جديدة.'); upd(); };
    bPause.onclick = () => setPause(!paused);
    const key = e => { if (paused || over) return; if (e.key >= '1' && e.key <= '9') answer(+e.key); const mv = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (mv) { e.preventDefault(); sel = Math.min(80, Math.max(0, (sel ?? 40) + mv)); draw(); } };
    const away = () => { if (document.hidden) setPause(true); };
    const off = () => { over = true; clearInterval(tick); removeEventListener('keydown', key); document.removeEventListener('visibilitychange', away); };
    const tick = setInterval(() => { if (!document.body.contains(area)) return off(); if (!paused) upd(); }, 250);
    addEventListener('keydown', key); document.addEventListener('visibilitychange', away);
    const end = () => {
      const t = time(); off(); const best = P.best[R.key]; if (!best || t < best) P.best[R.key] = t; save();
      area.innerHTML = `<div class="score"><div class="big">${fmt(t)}</div><p style="margin-top:10px;font-size:18px">${R.name}. ${!best || t < best ? 'رقم قياسي جديد.' : 'أحسن وقت إلك: ' + fmt(best) + '.'} الغلطات: ${wrong}، التلميحات: ${hints}، اللوحات المتغيرة: ${skips}.</p><div class="row"><button class="btn inv" id="dr">مرة ثانية</button><button class="btn ghost-inv" id="dm">اختار سباق</button></div></div>`;
      $('#dr').onclick = () => race(id); $('#dm').onclick = menu;
      onFinish && onFinish(t);
    };
    bPause.innerHTML = ''; paused = true; ran = 0; setPause(false); load1(); upd();
  }
  menu();
}
function viewDrill() {
  main.innerHTML = '';
  const head = h('section', 'lhead'); head.innerHTML = `<div class="wrap"><h1>سباق الوحيدات</h1><p class="idea">عشر لوحات بدون احتمالات. لگّي أي رقم مُجبَر بكل وحدة واكتبه. الغلط يضيف 5 ثواني.</p></div>`;
  main.appendChild(head); const w = h('section', 'wrap'); w.style.paddingBlock = '28px 56px'; main.appendChild(w); Drill(w);
}

// ---------- play ----------
const PKEY = 'sudoku-journey-play';
function viewPlay() {
  main.innerHTML = '';
  let G = null; try { G = JSON.parse(localStorage.getItem(PKEY)); } catch (e) {}
  const wrap = h('section', 'play wrap'); main.appendChild(wrap);
  const bc = h('div', 'bdcol'), side = h('aside', 'pside'); wrap.append(bc, side);
  // header over the board
  const hud = h('div', 'phud');
  hud.innerHTML = `<div class="plv"></div><div class="pst"><span class="mist"></span><span class="timer">0:00</span><button class="ibtn" id="pause" aria-label="إيقاف مؤقت"></button></div>`;
  bc.appendChild(hud);
  const board = new Board(bc, { onCell: i => { if (paused) return; sel = i; leaveHint(); draw(); } });
  board.root.classList.add('pbd');
  const ov = h('div', 'pov'); ov.hidden = true; board.grid.appendChild(ov);
  const pad = h('div', 'ppad'); bc.appendChild(pad);
  const bar = h('div', 'ptools'); bc.appendChild(bar);
  side.innerHTML = `<h1>الملعب</h1><p class="lede">كل لغز مصنف حسب أصعب طريقة يحتاجها. اختار المستوى وابدأ.</p>`;
  const lvls = h('div', 'plevels'); side.appendChild(lvls);
  const fb = h('div', 'fb'), cap = h('div', 'cap'), ph = h('div'); side.append(fb, cap, ph);
  side.insertAdjacentHTML('beforeend', `<div class="keys"><b>الكيبورد:</b> الأرقام للكتابة، الأسهم للتنقل، N للملاحظات، Backspace للمسح، Ctrl+Z للتراجع.</div>`);
  LEVELS.forEach(L => { const b = h('button', 'plvl', `<b>${L.n}</b><span>${L.name}<small>${L.tag}</small></span>`); b.onclick = () => newGame(L.n); lvls.appendChild(b); });
  let sel = null, notesMode = false, hintView = null, hintN = 0, paused = false, errs = new Set();
  const B = {};
  const TOOLS = [['undo', I.undo, 'تراجع'], ['erase', I.erase, 'امسح'], ['notes', I.pen, 'ملاحظات'], ['auto', I.grid, 'احتمالات'], ['hint', I.bulb, 'تلميح'], ['check', I.check, 'الأخطاء']];
  TOOLS.forEach(([k, ic, t]) => { const b = h('button', 'ptool', ic + '<span>' + t + '</span>' + (k === 'notes' ? '<i class="sw"></i>' : '')); b.onclick = () => act(k); bar.appendChild(b); B[k] = b; });
  for (let d = 1; d <= 9; d++) { const b = h('button', 'pkey', `<b>${d}</b><small></small>`); b.onclick = () => input(d); pad.appendChild(b); }
  const sol = () => solOf(G.p);
  const persist = () => { try { localStorage.setItem(PKEY, JSON.stringify(G)); } catch (e) {} };
  function newGame(n) {
    const p = pick(PUZ[n].filter(x => !G || x !== G.p)); G = { n, p, v: [...p].map(Number), notes: new Array(81).fill(0), hist: [], t: 0, done: false, miss: 0 };
    hintN = 0; hintView = null; sel = null; errs = new Set(); paused = false; fb.className = 'fb'; cap.textContent = ''; ph.innerHTML = ''; ov.hidden = true; persist(); draw();
  }
  function snapshot() { G.hist.push({ v: G.v.slice(), notes: G.notes.slice() }); if (G.hist.length > 300) G.hist.shift(); }
  function leaveHint() { if (hintView) { hintView = null; ph.innerHTML = ''; cap.textContent = ''; } }
  function input(d) {
    if (sel == null || G.done || paused) return;
    if (G.p[sel] !== '0') { sel = S.PEERS[sel] ? sel : null; return; }
    leaveHint(); hintN = 0; snapshot();
    if (notesMode) { if (!G.v[sel]) G.notes[sel] ^= 1 << d; }
    else {
      G.v[sel] = G.v[sel] === d ? 0 : d;
      if (G.v[sel]) {
        for (const j of S.PEERS[sel]) G.notes[j] &= ~(1 << d);
        const sl = sol();
        if (sl[sel] !== d) G.miss = (G.miss || 0) + 1;
        else { // celebrate finished units
          const done = S.CU[sel].filter(u => S.UNITS[u].every(i => G.v[i] === sl[i]));
          if (done.length) setTimeout(() => board.flash([...new Set(done.flatMap(u => S.UNITS[u]))], sel), 30);
        }
      }
    }
    errs.delete(sel); fb.className = 'fb'; persist(); draw(); checkWin();
  }
  function act(k) {
    if (paused && k !== 'pause') return;
    if (k === 'notes') notesMode = !notesMode;
    if (k === 'erase' && sel != null && G.p[sel] === '0') { snapshot(); G.v[sel] = 0; G.notes[sel] = 0; }
    if (k === 'undo') { const hst = G.hist.pop(); if (hst) { G.v = hst.v; G.notes = hst.notes; } }
    if (k === 'auto') { snapshot(); const c = S.basicCands(Int8Array.from(G.v)); for (let i = 0; i < 81; i++) G.notes[i] = G.v[i] ? 0 : c[i]; }
    if (k === 'check') { const sl = sol(); const bad = G.v.map((x, i) => x && x !== sl[i] ? i : -1).filter(i => i >= 0); errs = new Set(bad); fb.className = 'fb ' + (bad.length ? 'no' : 'ok'); fb.textContent = bad.length ? 'في ' + bad.length + ' رقم غلط، معلّم بالأحمر.' : 'ما في أي غلط لحد هسه.'; }
    if (k === 'hint') { hint(); persist(); if (hintView) return; }
    else leaveHint();
    persist(); draw();
  }
  function hint() {
    const sl = sol(); const bad = G.v.map((x, i) => x && x !== sl[i] ? i : -1).filter(i => i >= 0);
    if (bad.length) { errs = new Set(bad); fb.className = 'fb no'; fb.textContent = 'قبل التلميح: عندك ' + bad.length + ' رقم غلط (بالأحمر). صلحهم أول.'; return; }
    const s = S.fromString(G.v.join('')); const seq = [];
    for (let g = 0; g < 300; g++) { const st = S.nextStep(s); if (!st) break; seq.push({ st, snap: S.clone(s) }); S.apply(s, st); if (st.place.length) break; }
    if (!seq.length) return;
    hintN++;
    const last = seq[seq.length - 1], key = seq.filter(x => !x.st.place.length).pop() || last;
    const names = [...new Set(seq.map(x => titleOf(x.st.t)))];
    if (hintN === 1) { fb.className = 'fb info'; fb.innerHTML = 'الخطوة الجاية تحتاج: <b>' + names.join('، ') + '</b>.'; cap.textContent = 'اضغط التلميح مرة ثانية حتى تشوف الشرح على اللوحة.'; }
    else if (hintN === 2) {
      hintView = { s: key.snap, st: key.st }; fb.className = 'fb info'; fb.innerHTML = '<b>' + titleOf(key.st.t) + '</b>: شغّل الشرح تحت.'; cap.textContent = 'اللوحة تعرض احتمالات المحرك. اضغط أي خانة حتى ترجع للعبة، أو التلميح مرة ثالثة حتى يتكتب الرقم.';
      ph.innerHTML = ''; Player(ph, board, { v: key.snap.v, c: key.snap.c, giv: G.p, showC: true, sel: null, notes: null, user: {}, userCells: null, err: null, focus: false }, sceneOf(key.st, key.snap));
    } else { leaveHint(); snapshot(); for (const [i, d] of last.st.place) { G.v[i] = d; for (const j of S.PEERS[i]) G.notes[j] &= ~(1 << d); sel = i; } hintN = 0; fb.className = 'fb info'; fb.textContent = 'انكتب: ' + last.st.place.map(([i, d]) => CN(i) + ' = ' + d).join('، ') + ' (' + titleOf(last.st.t) + ').'; cap.textContent = ''; draw(); checkWin(); }
  }
  function checkWin() {
    const sl = sol(); if (!G.v.every((x, i) => x === sl[i])) return;
    G.done = true; persist();
    board.flash([...Array(81).keys()], 40);
    ov.hidden = false; ov.className = 'pov win';
    ov.innerHTML = `<div class="povc"><b>خلصته</b><span>${LEVELS[G.n - 1].name} بـ ${fmt(G.t)}${G.miss ? '، ' + G.miss + ' غلط' : '، بدون غلط'}</span><button class="btn main" id="ng">لغز جديد</button></div>`;
    $('#ng').onclick = () => newGame(G.n);
  }
  function setPause(p) {
    if (G.done) return; paused = p; ov.hidden = !p; ov.className = 'pov';
    ov.innerHTML = p ? `<div class="povc"><b>متوقف</b><span>${fmt(G.t)}</span><button class="btn main" id="rs">${I.play} كمّل</button></div>` : '';
    if (p) $('#rs').onclick = () => setPause(false);
    board.root.classList.toggle('paused', p); drawHud();
  }
  $('#pause', hud).onclick = () => setPause(!paused);
  function drawHud() {
    const L = LEVELS[G.n - 1];
    $('.plv', hud).innerHTML = `<b>${L.n}</b> ${L.name}`;
    $('.mist', hud).textContent = G.miss ? G.miss + ' غلط' : '';
    $('.timer', hud).textContent = fmt(G.t);
    $('#pause', hud).innerHTML = paused ? I.play : '<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  }
  function draw() {
    [...lvls.children].forEach((b, k) => b.classList.toggle('on', k + 1 === G.n));
    B.notes.classList.toggle('on', notesMode); pad.classList.toggle('notes', notesMode);
    const counts = new Array(10).fill(0); G.v.forEach(x => counts[x]++);
    const sd = sel != null ? G.v[sel] : 0;
    [...pad.children].forEach((b, k) => { const d = k + 1, left = 9 - counts[d]; b.querySelector('small').textContent = left > 0 ? left : ''; b.classList.toggle('full', left <= 0); b.classList.toggle('cur', sd === d); });
    drawHud();
    if (hintView) return;
    const v = Int8Array.from(G.v); const uc = new Set(); G.v.forEach((x, i) => { if (x && G.p[i] === '0') uc.add(i); });
    const conf = new Set(); for (let i = 0; i < 81; i++) if (v[i]) for (const j of S.PEERS[i]) if (v[j] === v[i]) conf.add(i);
    const allErr = new Set([...conf, ...[...errs].filter(i => G.v[i])]);
    board.set({ v, c: new Uint16Array(81), giv: G.p, showC: true, notes: G.notes, sel, hl: {}, fx: [], tray: null, branch: new Map(), userCells: uc, err: allErr, user: {}, focus: true });
  }
  if (!G || !G.p) newGame(1);
  if (G.miss == null) G.miss = 0;
  clearInterval(window.__pt); window.__pt = setInterval(() => { if (!document.body.contains(wrap)) { clearInterval(window.__pt); return; } if (!G.done && !paused && !document.hidden) { G.t++; $('.timer', hud).textContent = fmt(G.t); if (G.t % 5 === 0) persist(); } }, 1000);
  const key = e => { if (!document.body.contains(wrap)) { removeEventListener('keydown', key); return; } if (e.target.closest('input,textarea')) return;
    if (e.key >= '1' && e.key <= '9') input(+e.key); else if (e.key === 'Backspace' || e.key === 'Delete') act('erase'); else if (e.key === 'n' || e.key === 'N') act('notes'); else if ((e.ctrlKey || e.metaKey) && e.key === 'z') act('undo');
    const mv = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (mv) { e.preventDefault(); sel = Math.min(80, Math.max(0, (sel ?? 40) + mv)); leaveHint(); draw(); } };
  addEventListener('keydown', key);
  draw();
  if (G.done) checkWin();
}

// ---------- reference ----------
function viewRef() {
  main.innerHTML = '';
  const head = h('section', 'lhead'); head.innerHTML = '<div class="wrap"><h1>المرجع السريع</h1><p class="idea">كل الطرق من الأسهل للأصعب. اضغط الاسم حتى تروح للدرس.</p></div>';
  main.appendChild(head);
  const w = h('section', 'wrap'); w.style.paddingBlock = '28px 56px';
  let rows = '';
  for (const L of LEVELS) {
    rows += `<tr class="lv"><td colspan="4">المستوى ${L.n}: ${L.name}</td></tr>`;
    for (const id of L.lessons) { const x = LESSONS[id]; rows += `<tr><td><a href="#l-${id}">${x.title}</a></td><td class="en">${x.en}</td><td>${x.idea}</td><td>${x.look}</td></tr>`; }
  }
  w.innerHTML = `<table class="stack"><thead><tr><th>الطريقة</th><th>بالإنكليزي</th><th>الفكرة</th><th>وين تدور عليها</th></tr></thead><tbody>${rows}</tbody></table>`;
  main.appendChild(w);
}

// ---------- router ----------
function route() {
  const r = (location.hash || '#map').slice(1);
  setNav(r.startsWith('l-') ? 'map' : r.startsWith('t-') ? 'map' : r);
  if (r.startsWith('l-')) viewLesson(r.slice(2));
  else if (r.startsWith('t-')) viewTest(+r.slice(2));
  else if (r === 'play') viewPlay();
  else if (r === 'drill') viewDrill();
  else if (r === 'ref') viewRef();
  else viewMap();
  if (!r.startsWith('l-') && !r.startsWith('t-')) scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();
}
