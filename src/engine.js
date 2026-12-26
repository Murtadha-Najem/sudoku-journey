// Sudoku logic engine: candidates, human techniques, solver, generator helpers.
// Shared by the Node example generator and the page.
const SDK = (() => {
  const R = i => (i / 9) | 0, C = i => i % 9, BX = i => ((i / 27) | 0) * 3 + (((i % 9) / 3) | 0);
  const UNITS = [];
  for (let r = 0; r < 9; r++) { const u = []; for (let c = 0; c < 9; c++) u.push(r * 9 + c); UNITS.push(u); }
  for (let c = 0; c < 9; c++) { const u = []; for (let r = 0; r < 9; r++) u.push(r * 9 + c); UNITS.push(u); }
  for (let b = 0; b < 9; b++) { const u = [], br = ((b / 3) | 0) * 3, bc = (b % 3) * 3; for (let k = 0; k < 9; k++) u.push((br + ((k / 3) | 0)) * 9 + bc + k % 3); UNITS.push(u); }
  const CU = []; for (let i = 0; i < 81; i++) CU.push([R(i), 9 + C(i), 18 + BX(i)]);
  const SEE = [], PEERS = [];
  for (let i = 0; i < 81; i++) {
    const a = new Uint8Array(81);
    for (const u of CU[i]) for (const j of UNITS[u]) if (j !== i) a[j] = 1;
    SEE.push(a); const p = []; for (let j = 0; j < 81; j++) if (a[j]) p.push(j); PEERS.push(p);
  }
  const sees = (a, b) => SEE[a][b] === 1;
  const bit = d => 1 << d, ALL = 1022;
  const pc = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
  const ds = m => { const a = []; for (let d = 1; d <= 9; d++) if (m & (1 << d)) a.push(d); return a; };
  const first = m => { for (let d = 1; d <= 9; d++) if (m & (1 << d)) return d; return 0; };
  function combos(arr, k) {
    const out = [], acc = [];
    const rec = s => { if (acc.length === k) { out.push(acc.slice()); return; } for (let i = s; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1); acc.pop(); } };
    rec(0); return out;
  }

  // ---------- state ----------
  function basicCands(v) {
    const c = new Uint16Array(81);
    for (let i = 0; i < 81; i++) { if (v[i]) continue; let m = ALL; for (const j of PEERS[i]) if (v[j]) m &= ~bit(v[j]); c[i] = m; }
    return c;
  }
  function fromString(str) {
    const v = new Int8Array(81);
    for (let i = 0; i < 81; i++) { const ch = str[i]; v[i] = ch >= '1' && ch <= '9' ? +ch : 0; }
    return { v, c: basicCands(v) };
  }
  const clone = s => ({ v: Int8Array.from(s.v), c: Uint16Array.from(s.c) });
  function place(s, i, d) { s.v[i] = d; s.c[i] = 0; for (const j of PEERS[i]) s.c[j] &= ~bit(d); }
  function apply(s, st) { for (const [i, d] of st.place) place(s, i, d); for (const [i, d] of st.elim) s.c[i] &= ~bit(d); }
  const solved = s => s.v.every(x => x > 0);
  const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
  function encode(s) {
    let a = '', b = '';
    for (let i = 0; i < 81; i++) { a += s.v[i]; const m = s.c[i] >> 1; b += B36[(m / 36) | 0] + B36[m % 36]; }
    return a + b;
  }
  function decode(str) {
    const v = new Int8Array(81), c = new Uint16Array(81);
    for (let i = 0; i < 81; i++) { v[i] = +str[i]; const k = 81 + i * 2; c[i] = (B36.indexOf(str[k]) * 36 + B36.indexOf(str[k + 1])) << 1; }
    return { v, c };
  }

  // ---------- helpers ----------
  const pos = (s, u, d) => UNITS[u].filter(i => s.c[i] & bit(d));
  const has = (s, u, d) => UNITS[u].some(i => s.v[i] === d);
  function commonPeers(list) {
    const out = [];
    for (let j = 0; j < 81; j++) {
      if (list.includes(j)) continue;
      let ok = true; for (const i of list) if (!SEE[i][j]) { ok = false; break; }
      if (ok) out.push(j);
    }
    return out;
  }
  const mk = (t, o) => ({ t, place: o.place || [], elim: o.elim || [], cells: o.cells || [], cand: o.cand || [], units: o.units || [], links: o.links || [], d: o.d || 0, info: o.info || {} });
  function uniq(steps) {
    const seen = new Set(), out = [];
    for (const s of steps) {
      const k = s.place.map(x => x.join('.')).sort().join('|') + '/' + s.elim.map(x => x.join('.')).sort().join('|');
      if (!seen.has(k)) { seen.add(k); out.push(s); }
    }
    return out;
  }

  // ---------- level 1: singles ----------
  function fullHouse(s) {
    const out = [];
    for (let u = 0; u < 27; u++) {
      let e = -1, n = 0, m = ALL;
      for (const i of UNITS[u]) { if (!s.v[i]) { n++; e = i; } else m &= ~bit(s.v[i]); }
      if (n === 1) { const d = first(m); if (d && (s.c[e] & bit(d))) out.push(mk('fullHouse', { place: [[e, d]], units: [u], cells: [e], d, info: { u } })); }
    }
    return uniq(out);
  }
  function hiddenIn(s, lo, hi, t) {
    const out = [];
    for (let u = lo; u < hi; u++) for (let d = 1; d <= 9; d++) {
      if (has(s, u, d)) continue;
      const p = pos(s, u, d);
      if (p.length !== 1) continue;
      const e = p[0], src = [], lines = [];
      for (const i of UNITS[u]) if (!s.v[i] && i !== e) {
        let blk = -1; for (const j of PEERS[i]) if (s.v[j] === d) { blk = j; break; }
        if (blk < 0) continue;
        if (!src.includes(blk)) src.push(blk);
        const ln = R(blk) === R(i) ? R(i) : C(blk) === C(i) ? 9 + C(i) : 18 + BX(i);
        if (ln !== u && !lines.includes(ln)) lines.push(ln);
      }
      out.push(mk(t, { place: [[e, d]], units: [u].concat(lines), cells: [e], d, info: { u, src, lines } }));
    }
    return uniq(out);
  }
  const hiddenBox = s => hiddenIn(s, 18, 27, 'hiddenBox');
  const hiddenLine = s => hiddenIn(s, 0, 18, 'hiddenLine');
  function nakedSingle(s) {
    const out = [];
    for (let i = 0; i < 81; i++) if (!s.v[i] && pc(s.c[i]) === 1) {
      const d = first(s.c[i]);
      out.push(mk('nakedSingle', { place: [[i, d]], cells: [i], d, units: CU[i].slice(), info: { cell: i } }));
    }
    return out;
  }

  // ---------- level 2: intersections ----------
  function pointing(s) {
    const out = [];
    for (let b = 18; b < 27; b++) for (let d = 1; d <= 9; d++) {
      const p = pos(s, b, d); if (p.length < 2) continue;
      for (const [f, base] of [[R, 0], [C, 9]]) {
        const l = f(p[0]); if (!p.every(i => f(i) === l)) continue;
        const u = base + l;
        const el = UNITS[u].filter(j => BX(j) !== b - 18 && (s.c[j] & bit(d)));
        if (el.length) out.push(mk('pointing', { elim: el.map(j => [j, d]), cand: p.map(i => [i, d, 'k']), units: [b, u], d, info: { box: b, line: u } }));
      }
    }
    return out;
  }
  function claiming(s) {
    const out = [];
    for (let u = 0; u < 18; u++) for (let d = 1; d <= 9; d++) {
      const p = pos(s, u, d); if (p.length < 2) continue;
      const b = BX(p[0]); if (!p.every(i => BX(i) === b)) continue;
      const el = UNITS[18 + b].filter(j => !UNITS[u].includes(j) && (s.c[j] & bit(d)));
      if (el.length) out.push(mk('claiming', { elim: el.map(j => [j, d]), cand: p.map(i => [i, d, 'k']), units: [u, 18 + b], d, info: { box: 18 + b, line: u } }));
    }
    return out;
  }

  // ---------- level 3: subsets ----------
  function nakedSub(n, t) {
    return s => {
      const out = [];
      for (let u = 0; u < 27; u++) {
        const empt = UNITS[u].filter(i => !s.v[i]);
        if (empt.length <= n) continue;
        const E = empt.filter(i => pc(s.c[i]) >= 2 && pc(s.c[i]) <= n);
        if (E.length < n) continue;
        for (const cs of combos(E, n)) {
          let m = 0; for (const i of cs) m |= s.c[i];
          if (pc(m) !== n) continue;
          const el = [];
          for (const j of UNITS[u]) if (!cs.includes(j) && (s.c[j] & m)) for (const d of ds(s.c[j] & m)) el.push([j, d]);
          if (!el.length) continue;
          out.push(mk(t, { elim: el, cells: cs, cand: cs.flatMap(i => ds(s.c[i]).map(d => [i, d, 'k'])), units: [u], info: { u, digits: ds(m) } }));
        }
      }
      return uniq(out);
    };
  }
  function hiddenSub(n, t) {
    return s => {
      const out = [];
      for (let u = 0; u < 27; u++) {
        const empt = UNITS[u].filter(i => !s.v[i]);
        if (empt.length <= n) continue;
        const D = [];
        for (let d = 1; d <= 9; d++) { if (has(s, u, d)) continue; const p = pos(s, u, d); if (p.length >= 2 && p.length <= n) D.push(d); }
        if (D.length < n) continue;
        for (const cd of combos(D, n)) {
          const cells = new Set(); for (const d of cd) for (const i of pos(s, u, d)) cells.add(i);
          if (cells.size !== n) continue;
          const cs = [...cells], m = cd.reduce((a, d) => a | bit(d), 0), el = [], cand = [];
          for (const i of cs) for (const d of ds(s.c[i])) { if (m & bit(d)) cand.push([i, d, 'k']); else el.push([i, d]); }
          if (!el.length) continue;
          out.push(mk(t, { elim: el, cells: cs, cand, units: [u], info: { u, digits: cd } }));
        }
      }
      return uniq(out);
    };
  }

  // ---------- level 4: fish & single-digit patterns ----------
  function fish(n, t) {
    return s => {
      const out = [];
      for (let d = 1; d <= 9; d++) for (const o of [0, 1]) {
        const base = [];
        for (let l = 0; l < 9; l++) { const u = o ? 9 + l : l; const p = pos(s, u, d); if (p.length >= 2 && p.length <= n) base.push({ l, p }); }
        if (base.length < n) continue;
        for (const cb of combos(base, n)) {
          let cm = 0; for (const b of cb) for (const i of b.p) cm |= 1 << (o ? R(i) : C(i));
          if (pc(cm) !== n) continue;
          const covers = []; for (let k = 0; k < 9; k++) if (cm & (1 << k)) covers.push(k);
          const bl = cb.map(b => b.l), el = [];
          for (const k of covers) { const u = o ? k : 9 + k; for (const j of UNITS[u]) { const jl = o ? C(j) : R(j); if (!bl.includes(jl) && (s.c[j] & bit(d))) el.push([j, d]); } }
          if (el.length) out.push(mk(t, { elim: el, cand: cb.flatMap(b => b.p.map(i => [i, d, 'k'])), units: bl.map(l => o ? 9 + l : l).concat(covers.map(k => o ? k : 9 + k)), d, info: { o, base: bl, cover: covers } }));
        }
      }
      return uniq(out);
    };
  }
  function finned(n, t) {
    return s => {
      const out = [];
      for (let d = 1; d <= 9; d++) for (const o of [0, 1]) {
        const idx = i => o ? R(i) : C(i), bidx = i => o ? C(i) : R(i);
        const base = [];
        for (let l = 0; l < 9; l++) { const u = o ? 9 + l : l; const p = pos(s, u, d); if (p.length >= 1 && p.length <= n + 2) base.push({ l, p }); }
        if (base.length < n) continue;
        for (const cb of combos(base, n)) {
          let cm = 0; for (const b of cb) for (const i of b.p) cm |= 1 << idx(i);
          const k = pc(cm); if (k <= n || k > n + 2) continue;
          const U = []; for (let q = 0; q < 9; q++) if (cm & (1 << q)) U.push(q);
          const bl = cb.map(b => b.l);
          for (const cov of combos(U, n)) {
            const all = cb.flatMap(b => b.p);
            const fins = all.filter(i => !cov.includes(idx(i)));
            if (!fins.length) continue;
            const fb = BX(fins[0]); if (!fins.every(i => BX(i) === fb)) continue;
            if (!cb.every(b => b.p.some(i => cov.includes(idx(i))))) continue;
            const el = [];
            for (const j of UNITS[18 + fb]) if ((s.c[j] & bit(d)) && cov.includes(idx(j)) && !bl.includes(bidx(j)) && !fins.includes(j)) el.push([j, d]);
            if (!el.length) continue;
            out.push(mk(t, { elim: el, cand: all.map(i => [i, d, fins.includes(i) ? 'f' : 'k']), units: bl.map(l => o ? 9 + l : l).concat(cov.map(q => o ? q : 9 + q)), d, info: { o, base: bl, cover: cov, fins } }));
          }
        }
      }
      return uniq(out);
    };
  }
  function conj(s, d, lo, hi) { const L = []; for (let u = lo; u < hi; u++) { const p = pos(s, u, d); if (p.length === 2) L.push({ u, p }); } return L; }
  function skyscraper(s) {
    const out = [];
    for (let d = 1; d <= 9; d++) for (const o of [0, 1]) {
      const idx = i => o ? R(i) : C(i);
      const L = conj(s, d, o ? 9 : 0, o ? 18 : 9);
      for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
        const x = L[a], y = L[b];
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
          if (idx(x.p[i]) !== idx(y.p[j])) continue;
          const e1 = x.p[1 - i], e2 = y.p[1 - j];
          if (idx(e1) === idx(e2)) continue;
          const chain = [x.p[i], y.p[j], e1, e2];
          const el = commonPeers([e1, e2]).filter(q => !chain.includes(q) && (s.c[q] & bit(d))).map(q => [q, d]);
          if (el.length) out.push(mk('skyscraper', { elim: el, cand: [[x.p[i], d, 'a'], [y.p[j], d, 'a'], [e1, d, 'k'], [e2, d, 'k']], units: [x.u, y.u], links: [[e1, d, x.p[i], d, 's'], [x.p[i], d, y.p[j], d, 'w'], [y.p[j], d, e2, d, 's']], d, info: { o } }));
        }
      }
    }
    return uniq(out);
  }
  function kite(s) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      const RP = conj(s, d, 0, 9), CP = conj(s, d, 9, 18);
      for (const rp of RP) for (const cp of CP) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const a = rp.p[i], b = cp.p[j], ea = rp.p[1 - i], eb = cp.p[1 - j];
        if (a === b || BX(a) !== BX(b) || ea === b || eb === a || ea === eb) continue;
        if (BX(ea) === BX(a) || BX(eb) === BX(a)) continue;
        const chain = [a, b, ea, eb];
        const el = commonPeers([ea, eb]).filter(q => !chain.includes(q) && (s.c[q] & bit(d))).map(q => [q, d]);
        if (el.length) out.push(mk('kite', { elim: el, cand: [[a, d, 'a'], [b, d, 'a'], [ea, d, 'k'], [eb, d, 'k']], units: [rp.u, cp.u, 18 + BX(a)], links: [[ea, d, a, d, 's'], [a, d, b, d, 'w'], [b, d, eb, d, 's']], d, info: {} }));
      }
    }
    return uniq(out);
  }
  function emptyRect(s) {
    const out = [];
    for (let d = 1; d <= 9; d++) for (let b = 0; b < 9; b++) {
      const P = pos(s, 18 + b, d); if (P.length < 2) continue;
      const br = ((b / 3) | 0) * 3, bc = (b % 3) * 3;
      for (let Rr = br; Rr < br + 3; Rr++) for (let Cc = bc; Cc < bc + 3; Cc++) {
        if (!P.every(p => R(p) === Rr || C(p) === Cc)) continue;
        if (P.every(p => R(p) === Rr) || P.every(p => C(p) === Cc)) continue;
        for (let Y = 0; Y < 9; Y++) {
          if (Y >= bc && Y < bc + 3) continue;
          const p = pos(s, 9 + Y, d); if (p.length !== 2) continue;
          for (let k = 0; k < 2; k++) {
            const q = p[k], o = p[1 - k];
            if (R(q) !== Rr || (R(o) >= br && R(o) < br + 3)) continue;
            const tgt = R(o) * 9 + Cc;
            if (s.c[tgt] & bit(d)) out.push(mk('emptyRect', { elim: [[tgt, d]], cand: P.map(i => [i, d, 'k']).concat([[q, d, 'a'], [o, d, 'a']]), units: [18 + b, 9 + Y], cells: [], links: [[o, d, q, d, 's']], d, info: { box: b, row: Rr, col: Cc } }));
          }
        }
        for (let X = 0; X < 9; X++) {
          if (X >= br && X < br + 3) continue;
          const p = pos(s, X, d); if (p.length !== 2) continue;
          for (let k = 0; k < 2; k++) {
            const q = p[k], o = p[1 - k];
            if (C(q) !== Cc || (C(o) >= bc && C(o) < bc + 3)) continue;
            const tgt = Rr * 9 + C(o);
            if (s.c[tgt] & bit(d)) out.push(mk('emptyRect', { elim: [[tgt, d]], cand: P.map(i => [i, d, 'k']).concat([[q, d, 'a'], [o, d, 'a']]), units: [18 + b, X], links: [[o, d, q, d, 's']], d, info: { box: b, row: Rr, col: Cc } }));
          }
        }
      }
    }
    return uniq(out);
  }

  // ---------- level 5: wings ----------
  const bivalues = s => { const a = []; for (let i = 0; i < 81; i++) if (!s.v[i] && pc(s.c[i]) === 2) a.push(i); return a; };
  function xyWing(s) {
    const out = [], bv = bivalues(s);
    for (const p of bv) {
      const m = s.c[p];
      const W = bv.filter(a => a !== p && sees(a, p) && pc(s.c[a] & m) === 1);
      for (let x = 0; x < W.length; x++) for (let y = x + 1; y < W.length; y++) {
        const a = W[x], b = W[y], ma = s.c[a], mb = s.c[b];
        if ((ma & m) === (mb & m)) continue;
        const z = ma & ~m; if (pc(z) !== 1 || (mb & ~m) !== z) continue;
        const zd = first(z);
        const el = commonPeers([a, b]).filter(j => j !== p && (s.c[j] & z)).map(j => [j, zd]);
        if (el.length) out.push(mk('xyWing', { elim: el, cells: [p, a, b], cand: [...ds(m).map(d => [p, d, 'k']), ...ds(ma).map(d => [a, d, d === zd ? 'a' : 'k']), ...ds(mb).map(d => [b, d, d === zd ? 'a' : 'k'])], d: zd, info: { pivot: p, a, b, z: zd } }));
      }
    }
    return uniq(out);
  }
  function xyzWing(s) {
    const out = [], bv = bivalues(s);
    for (let p = 0; p < 81; p++) {
      if (s.v[p] || pc(s.c[p]) !== 3) continue;
      const m = s.c[p];
      const W = bv.filter(a => sees(a, p) && (s.c[a] & ~m) === 0);
      for (let x = 0; x < W.length; x++) for (let y = x + 1; y < W.length; y++) {
        const a = W[x], b = W[y], ma = s.c[a], mb = s.c[b];
        if (ma === mb || (ma | mb) !== m) continue;
        const z = ma & mb; if (pc(z) !== 1) continue;
        const zd = first(z);
        const el = commonPeers([p, a, b]).filter(j => s.c[j] & z).map(j => [j, zd]);
        if (el.length) out.push(mk('xyzWing', { elim: el, cells: [p, a, b], cand: [p, a, b].flatMap(i => ds(s.c[i]).map(d => [i, d, d === zd ? 'a' : 'k'])), d: zd, info: { pivot: p, a, b, z: zd } }));
      }
    }
    return uniq(out);
  }
  function wWing(s) {
    const out = [], bv = bivalues(s);
    for (let x = 0; x < bv.length; x++) for (let y = x + 1; y < bv.length; y++) {
      const a = bv[x], b = bv[y];
      if (s.c[a] !== s.c[b] || sees(a, b)) continue;
      const dd = ds(s.c[a]);
      for (const k of dd) {
        const other = dd[0] === k ? dd[1] : dd[0];
        for (let u = 0; u < 27; u++) {
          const p = pos(s, u, k); if (p.length !== 2) continue;
          const [q1, q2] = p; if ([a, b].includes(q1) || [a, b].includes(q2)) continue;
          let qa, qb;
          if (sees(q1, a) && sees(q2, b)) { qa = q1; qb = q2; } else if (sees(q1, b) && sees(q2, a)) { qa = q2; qb = q1; } else continue;
          const el = commonPeers([a, b]).filter(j => j !== q1 && j !== q2 && (s.c[j] & bit(other))).map(j => [j, other]);
          if (el.length) out.push(mk('wWing', { elim: el, cells: [a, b], cand: [[a, k, 'k'], [a, other, 'a'], [b, k, 'k'], [b, other, 'a'], [q1, k, 'k'], [q2, k, 'k']], units: [u], links: [[a, k, qa, k, 'w'], [qa, k, qb, k, 's'], [qb, k, b, k, 'w']], d: other, info: { a, b, x: k, y: other, u } }));
        }
      }
    }
    return uniq(out);
  }

  // ---------- level 6: uniqueness ----------
  function urs(s, want) {
    const out = [];
    for (let r1 = 0; r1 < 9; r1++) for (let r2 = r1 + 1; r2 < 9; r2++) for (let c1 = 0; c1 < 9; c1++) for (let c2 = c1 + 1; c2 < 9; c2++) {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      if (cells.some(i => s.v[i])) continue;
      if (new Set(cells.map(BX)).size !== 2) continue;
      let cm = ALL; for (const i of cells) cm &= s.c[i];
      if (pc(cm) < 2) continue;
      for (const [a, b] of combos(ds(cm), 2)) {
        const ab = bit(a) | bit(b);
        const exact = cells.filter(i => s.c[i] === ab), extra = cells.filter(i => s.c[i] !== ab);
        const cand = cells.flatMap(i => ds(s.c[i]).map(d => [i, d, (ab & bit(d)) ? 'k' : 'a']));
        if (want === 1 && exact.length === 3) {
          const f = extra[0];
          out.push(mk('ur1', { elim: [[f, a], [f, b]], cells, cand, info: { a, b, f } }));
        }
        if (want === 2 && exact.length === 2) {
          const [e1, e2] = extra, z1 = s.c[e1] & ~ab, z2 = s.c[e2] & ~ab;
          if (z1 !== z2 || pc(z1) !== 1) continue;
          const zd = first(z1);
          const el = commonPeers([e1, e2]).filter(j => !cells.includes(j) && (s.c[j] & z1)).map(j => [j, zd]);
          if (el.length) out.push(mk('ur2', { elim: el, cells, cand, d: zd, info: { a, b, z: zd, e1, e2 } }));
        }
      }
    }
    return uniq(out);
  }
  const ur1 = s => urs(s, 1), ur2 = s => urs(s, 2);
  function bug(s) {
    let tri = -1;
    for (let i = 0; i < 81; i++) {
      if (s.v[i]) continue; const k = pc(s.c[i]);
      if (k === 2) continue; if (k === 3 && tri < 0) { tri = i; continue; } return [];
    }
    if (tri < 0) return [];
    for (const d of ds(s.c[tri])) {
      if (pos(s, R(tri), d).length === 3 && pos(s, 9 + C(tri), d).length === 3 && pos(s, 18 + BX(tri), d).length === 3)
        return [mk('bug', { place: [[tri, d]], cells: [tri], cand: ds(s.c[tri]).map(x => [tri, x, x === d ? 'k' : 'a']), units: CU[tri].slice(), d, info: { cell: tri } })];
    }
    return [];
  }

  // ---------- level 7: coloring & chains ----------
  function simpleColor(s) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      const adj = new Map();
      for (let u = 0; u < 27; u++) { const p = pos(s, u, d); if (p.length === 2) { for (const [x, y] of [[p[0], p[1]], [p[1], p[0]]]) { if (!adj.has(x)) adj.set(x, new Set()); adj.get(x).add(y); } } }
      const col = new Map();
      for (const st of adj.keys()) {
        if (col.has(st)) continue;
        const comp = [st]; col.set(st, 0); const q = [st]; let bip = true;
        while (q.length) { const x = q.shift(); for (const y of adj.get(x)) { if (!col.has(y)) { col.set(y, 1 - col.get(x)); comp.push(y); q.push(y); } else if (col.get(y) === col.get(x)) bip = false; } }
        if (!bip || comp.length < 4) continue;
        const A = comp.filter(i => col.get(i) === 0), Bc = comp.filter(i => col.get(i) === 1);
        const links = []; for (const x of comp) for (const y of adj.get(x)) if (x < y) links.push([x, d, y, d, 's']);
        const cand = comp.map(i => [i, d, col.get(i) ? 'a' : 'k']);
        for (const [S, name] of [[A, 0], [Bc, 1]]) {
          let clash = false; for (let i = 0; i < S.length && !clash; i++) for (let j = i + 1; j < S.length; j++) if (sees(S[i], S[j])) { clash = true; break; }
          if (clash) out.push(mk('simpleColor', { elim: S.map(i => [i, d]), cand, links, d, info: { kind: 'wrap', color: name } }));
        }
        const el = [];
        for (let j = 0; j < 81; j++) if ((s.c[j] & bit(d)) && !col.has(j) && A.some(i => sees(i, j)) && Bc.some(i => sees(i, j))) el.push([j, d]);
        if (el.length) out.push(mk('simpleColor', { elim: el, cand, links, d, info: { kind: 'trap' } }));
      }
    }
    return uniq(out);
  }
  function remotePairs(s) {
    const out = [], bv = bivalues(s), done = new Set();
    for (const st of bv) {
      if (done.has(st)) continue;
      const m = s.c[st], grp = bv.filter(i => s.c[i] === m);
      const col = new Map([[st, 0]]), comp = [st], q = [st]; let bip = true; const links = [];
      while (q.length) { const x = q.shift(); for (const y of grp) if (y !== x && sees(x, y)) { if (!col.has(y)) { col.set(y, 1 - col.get(x)); comp.push(y); q.push(y); links.push([x, 0, y, 0, 'p']); } else if (col.get(y) === col.get(x)) bip = false; } }
      comp.forEach(i => done.add(i));
      if (!bip || comp.length < 4) continue;
      const [a, b] = ds(m), el = [];
      for (let j = 0; j < 81; j++) {
        if (col.has(j) || !(s.c[j] & m)) continue;
        const s0 = comp.filter(i => col.get(i) === 0 && sees(i, j)), s1 = comp.filter(i => col.get(i) === 1 && sees(i, j));
        if (!s0.length || !s1.length) continue;
        if (s0.some(x => s1.some(y => sees(x, y)))) continue; // that would be a plain naked pair
        for (const d of [a, b]) if (s.c[j] & bit(d)) el.push([j, d]);
      }
      if (el.length) out.push(mk('remotePairs', { elim: el, cells: comp, cand: comp.flatMap(i => [[i, a, col.get(i) ? 'a' : 'k'], [i, b, col.get(i) ? 'k' : 'a']]), links: links.map(([x, , y]) => [x, 0, y, 0, 'p']), info: { a, b } }));
    }
    return out;
  }
  // Generic alternating inference chain search (BFS over candidate nodes).
  function chains(s, mode, t, minStrong, limit) {
    const node = (i, d) => i * 10 + d;
    const cellOf = n => (n / 10) | 0, dOf = n => n % 10;
    const strongN = n => {
      const i = cellOf(n), d = dOf(n), r = [];
      if (mode.conj) for (const u of CU[i]) { const p = pos(s, u, d); if (p.length === 2) { const o = p[0] === i ? p[1] : p[0]; r.push(node(o, d)); } }
      if (mode.cell && pc(s.c[i]) === 2) { const o = first(s.c[i] & ~bit(d)); r.push(node(i, o)); }
      return r;
    };
    const weakN = n => {
      const i = cellOf(n), d = dOf(n), r = [];
      for (const j of PEERS[i]) if (s.c[j] & bit(d)) r.push(node(j, d));
      if (mode.cellWeak) for (const e of ds(s.c[i])) if (e !== d) r.push(node(i, e));
      return r;
    };
    const weakLinked = (a, b) => { if (a === b) return false; const ia = cellOf(a), ib = cellOf(b), da = dOf(a), db = dOf(b); if (ia === ib) return da !== db; return da === db && sees(ia, ib); };
    const out = [];
    const starts = [];
    for (let i = 0; i < 81; i++) for (const d of ds(s.c[i])) { if (mode.digit && d !== mode.digit) continue; if (mode.cell && !mode.conj && pc(s.c[i]) !== 2) continue; starts.push(node(i, d)); }
    const allCands = []; for (let i = 0; i < 81; i++) for (const d of ds(s.c[i])) allCands.push(node(i, d));
    for (const S of starts) {
      const par = new Map(); // key node*2+parity -> prev key
      const dist = new Map();
      const k0 = S * 2; par.set(k0, -1); dist.set(k0, 0);
      const q = [k0];
      while (q.length) {
        const k = q.shift(), n = k >> 1, on = k & 1, ds0 = dist.get(k);
        const nb = on ? weakN(n) : strongN(n);
        for (const m of nb) {
          if (mode.digit && dOf(m) !== mode.digit) continue;
          if (mode.cell && !mode.conj && pc(s.c[cellOf(m)]) !== 2) continue;
          const km = m * 2 + (on ? 0 : 1);
          if (par.has(km) || m === S) continue;
          par.set(km, k); const nd = ds0 + (on ? 0 : 1); dist.set(km, nd); q.push(km);
          if (!on && nd >= minStrong && nd <= 8) {
            const E = m;
            const el = [];
            for (const X of allCands) if (X !== S && X !== E && weakLinked(X, S) && weakLinked(X, E)) el.push([cellOf(X), dOf(X)]);
            if (!el.length) continue;
            const path = []; let c = km; while (c !== -1) { path.push(c >> 1); c = par.get(c); } path.reverse();
            if (new Set(path).size !== path.length) continue;
            const cellsInPath = path.map(cellOf);
            const elx = el.filter(([ci, di]) => !path.includes(node(ci, di)));
            if (!elx.length) continue;
            const links = []; for (let x = 0; x + 1 < path.length; x++) links.push([cellOf(path[x]), dOf(path[x]), cellOf(path[x + 1]), dOf(path[x + 1]), x % 2 === 0 ? 's' : 'w']);
            const cand = path.map((p, x) => [cellOf(p), dOf(p), x % 2 === 0 ? 'a' : 'k']);
            out.push(mk(t, { elim: elx, cand, links, cells: mode.cell && !mode.conj ? [...new Set(cellsInPath)] : [], d: dOf(S) === dOf(E) ? dOf(S) : 0, info: { len: nd, start: [cellOf(S), dOf(S)], end: [cellOf(E), dOf(E)] } }));
            if (out.length >= limit) return uniq(out);
          }
        }
      }
    }
    return uniq(out);
  }
  function xChain(s) { let out = []; for (let d = 1; d <= 9 && out.length < 12; d++) out = out.concat(chains(s, { conj: true, digit: d }, 'xChain', 3, 12)); return uniq(out); }
  const xyChain = s => chains(s, { cell: true }, 'xyChain', 4, 12);
  function aic(s) {
    const r = chains(s, { conj: true, cell: true, cellWeak: true }, 'aic', 3, 40);
    // keep genuinely mixed chains: at least one link inside a cell and one along a unit
    return r.filter(st => { const L = st.links; return L.some(l => l[0] === l[2]) && L.some(l => l[0] !== l[2] && l[4] === 's'); }).concat(r).slice(0, 20);
  }

  // ---------- level 8: advanced ----------
  function alsXZ(s) {
    const list = [], seen = new Set();
    for (let u = 0; u < 27; u++) {
      const E = UNITS[u].filter(i => !s.v[i]);
      for (let k = 1; k <= Math.min(4, E.length - 1); k++) for (const cs of combos(E, k)) {
        let m = 0; for (const i of cs) m |= s.c[i];
        if (pc(m) !== k + 1) continue;
        const key = cs.join(','); if (seen.has(key)) continue; seen.add(key); list.push({ cs, m, u });
      }
    }
    const out = [];
    for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
      const A = list[x], Bs = list[y];
      if (A.cs.length + Bs.cs.length < 3) continue;
      if (A.cs.some(i => Bs.cs.includes(i))) continue;
      const common = A.m & Bs.m; if (pc(common) < 2) continue;
      for (const X of ds(common)) {
        const xa = A.cs.filter(i => s.c[i] & bit(X)), xb = Bs.cs.filter(i => s.c[i] & bit(X));
        if (!xa.every(i => xb.every(j => sees(i, j)))) continue;
        for (const Z of ds(common)) {
          if (Z === X) continue;
          const zs = A.cs.filter(i => s.c[i] & bit(Z)).concat(Bs.cs.filter(i => s.c[i] & bit(Z)));
          const el = commonPeers(zs).filter(j => !A.cs.includes(j) && !Bs.cs.includes(j) && (s.c[j] & bit(Z))).map(j => [j, Z]);
          if (!el.length) continue;
          out.push(mk('alsXZ', { elim: el, cells: A.cs.concat(Bs.cs), cand: [...A.cs.flatMap(i => ds(s.c[i]).map(d => [i, d, d === X ? 'x2' : d === Z ? 'a' : 'k'])), ...Bs.cs.flatMap(i => ds(s.c[i]).map(d => [i, d, d === X ? 'x2' : d === Z ? 'a' : 'b']))], units: [A.u, Bs.u], d: Z, info: { A: A.cs, B: Bs.cs, x: X, z: Z } }));
          if (out.length > 20) return uniq(out);
        }
      }
    }
    return uniq(out);
  }
  // propagate singles until stuck; reports contradiction
  function propagate(s) {
    const placed = []; let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < 81; i++) if (!s.v[i]) {
        const m = s.c[i]; if (!m) return { ok: false, placed, why: { cell: i } };
        if (pc(m) === 1) { const d = first(m); place(s, i, d); placed.push([i, d]); changed = true; }
      }
      for (let u = 0; u < 27; u++) for (let d = 1; d <= 9; d++) {
        let cnt = 0, last = -1, hv = false;
        for (const i of UNITS[u]) { if (s.v[i] === d) { hv = true; break; } if (s.c[i] & bit(d)) { cnt++; last = i; } }
        if (hv) continue;
        if (cnt === 0) return { ok: false, placed, why: { unit: u, d } };
        if (cnt === 1) { place(s, last, d); placed.push([last, d]); changed = true; }
      }
    }
    for (let u = 0; u < 27; u++) { let m = 0; for (const i of UNITS[u]) if (s.v[i]) { if (m & bit(s.v[i])) return { ok: false, placed, why: { unit: u, d: s.v[i] } }; m |= bit(s.v[i]); } }
    return { ok: true, placed };
  }
  function cellForcing(s) {
    const out = [];
    for (let i = 0; i < 81; i++) {
      if (s.v[i] || pc(s.c[i]) !== 2) continue;
      const br = [];
      let bad = false;
      for (const d of ds(s.c[i])) { const t = clone(s); place(t, i, d); const r = propagate(t); if (!r.ok) { bad = true; break; } br.push({ d, t, placed: r.placed }); }
      if (bad) continue;
      const pl = [];
      for (let j = 0; j < 81; j++) if (!s.v[j] && j !== i) { const v0 = br[0].t.v[j]; if (v0 && br.every(b => b.t.v[j] === v0)) pl.push([j, v0]); }
      if (pl.length) {
        out.push(mk('cellForcing', { place: [pl[0]], cells: [i, pl[0][0]], cand: ds(s.c[i]).map(d => [i, d, 'k']), d: pl[0][1], info: { cell: i, branches: br.map(b => ({ d: b.d, placed: b.placed })), target: pl[0] } }));
        if (out.length >= 6) break;
      }
    }
    return out;
  }
  function nishio(s) {
    const out = [];
    for (let i = 0; i < 81; i++) {
      if (s.v[i]) continue;
      for (const d of ds(s.c[i])) {
        const t = clone(s); place(t, i, d); const r = propagate(t);
        if (!r.ok) { out.push(mk('nishio', { elim: [[i, d]], cells: [i], cand: [[i, d, 'k']], d, info: { cell: i, placed: r.placed, why: r.why } })); if (out.length >= 6) return out; }
      }
    }
    return out;
  }

  // ---------- catalogue ----------
  const TECHS = [
    ['fullHouse', fullHouse, 1], ['hiddenBox', hiddenBox, 1], ['hiddenLine', hiddenLine, 1], ['nakedSingle', nakedSingle, 1],
    ['pointing', pointing, 2], ['claiming', claiming, 2],
    ['nakedPair', nakedSub(2, 'nakedPair'), 3], ['hiddenPair', hiddenSub(2, 'hiddenPair'), 3], ['nakedTriple', nakedSub(3, 'nakedTriple'), 3], ['hiddenTriple', hiddenSub(3, 'hiddenTriple'), 3], ['nakedQuad', nakedSub(4, 'nakedQuad'), 3], ['hiddenQuad', hiddenSub(4, 'hiddenQuad'), 3],
    ['xWing', fish(2, 'xWing'), 4], ['skyscraper', skyscraper, 4], ['kite', kite, 4], ['emptyRect', emptyRect, 4], ['swordfish', fish(3, 'swordfish'), 4], ['finnedX', finned(2, 'finnedX'), 4], ['finnedSword', finned(3, 'finnedSword'), 4], ['jellyfish', fish(4, 'jellyfish'), 4],
    ['xyWing', xyWing, 5], ['xyzWing', xyzWing, 5], ['wWing', wWing, 5],
    ['ur1', ur1, 6], ['ur2', ur2, 6], ['bug', bug, 6],
    ['simpleColor', simpleColor, 7], ['remotePairs', remotePairs, 7], ['xChain', xChain, 7], ['xyChain', xyChain, 7], ['aic', aic, 7],
    ['alsXZ', alsXZ, 8], ['cellForcing', cellForcing, 8], ['nishio', nishio, 8],
  ];
  const TECH = Object.fromEntries(TECHS.map(([id, fn, lv]) => [id, { id, fn, lv }]));
  // first step available using techniques up to maxLevel
  function nextStep(s, maxLevel = 9, skip) {
    for (const [id, fn, lv] of TECHS) {
      if (lv > maxLevel || (skip && skip.has(id))) continue;
      const r = fn(s); if (r.length) return r[0];
    }
    return null;
  }
  function stuckOrBroken(s) { for (let i = 0; i < 81; i++) if (!s.v[i] && !s.c[i]) return true; return false; }
  function rate(str, maxLevel = 9) {
    const s = fromString(str); let hard = 0, steps = 0; const used = new Set();
    while (!solved(s)) {
      const st = nextStep(s, maxLevel); if (!st) return { level: 99, used, steps };
      hard = Math.max(hard, TECH[st.t].lv); used.add(st.t); apply(s, st); steps++;
      if (stuckOrBroken(s)) return { level: -1, used, steps };
    }
    return { level: hard, used, steps };
  }

  // ---------- brute force ----------
  const RI = [], CI = [], BI = []; for (let i = 0; i < 81; i++) { RI.push(R(i)); CI.push(C(i)); BI.push(BX(i)); }
  function count(g, limit = 2, out) {
    const v = Int8Array.from(g), rows = new Uint16Array(9), cols = new Uint16Array(9), boxes = new Uint16Array(9);
    for (let i = 0; i < 81; i++) if (v[i]) { const b = bit(v[i]); if ((rows[RI[i]] | cols[CI[i]] | boxes[BI[i]]) & b) return 0; rows[RI[i]] |= b; cols[CI[i]] |= b; boxes[BI[i]] |= b; }
    let n = 0;
    const rec = () => {
      let best = -1, bm = 0, bc = 10;
      for (let i = 0; i < 81; i++) if (!v[i]) { const m = ALL & ~(rows[RI[i]] | cols[CI[i]] | boxes[BI[i]]); const k = pc(m); if (k < bc) { bc = k; best = i; bm = m; if (k <= 1) break; } }
      if (best < 0) { n++; if (out && n === 1) out.push(Int8Array.from(v)); return; }
      if (bc === 0) return;
      for (let d = 1; d <= 9; d++) if (bm & bit(d)) {
        const b = bit(d); v[best] = d; rows[RI[best]] |= b; cols[CI[best]] |= b; boxes[BI[best]] |= b;
        rec();
        v[best] = 0; rows[RI[best]] &= ~b; cols[CI[best]] &= ~b; boxes[BI[best]] &= ~b;
        if (n >= limit) return;
      }
    };
    rec(); return n;
  }
  function solution(str) { const v = fromString(str).v; const o = []; count(v, 2, o); return o[0] || null; }

  return { R, C, BX, UNITS, CU, PEERS, sees, bit, pc, ds, first, combos, fromString, basicCands, clone, place, apply, solved, encode, decode, TECHS, TECH, nextStep, rate, count, solution, propagate, commonPeers };
})();
if (typeof module !== 'undefined') module.exports = SDK;
