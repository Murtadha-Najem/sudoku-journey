// Visual explanations: every technique becomes a sequence of frames.
// Each frame adds marks on the board (rays, X's, rings, outlines, ghosts, links, sight lines)
// and one short line of text, so the reasoning is seen rather than read.
const SCN = (() => {
  const S = SDK, R = S.R, C = S.C, BX = S.BX, U = S.UNITS;
  const join = a => a.join('، ');
  function builder() {
    const acc = { fx: [], cand: [], cells: [], units: [], elim: [], place: [], showElim: false, showPlace: false, tray: null, branch: null };
    const frames = [];
    const api = {
      add(o = {}) { for (const k of ['fx', 'cand', 'cells', 'units', 'elim', 'place']) if (o[k]) acc[k] = acc[k].concat(o[k]); for (const k of ['showElim', 'showPlace', 'tray', 'branch']) if (k in o) acc[k] = o[k]; return api; },
      frame(cap, o, tmp) {
        if (o) api.add(o);
        frames.push({ cap, hl: { cells: acc.cells.slice(), units: acc.units.slice(), cand: acc.cand.slice(), elim: acc.elim, place: acc.place, showElim: acc.showElim, showPlace: acc.showPlace }, fx: acc.fx.concat((tmp && tmp.fx) || []), tray: (tmp && tmp.tray) || acc.tray, branch: (tmp && tmp.branch) || acc.branch, ghostCells: (tmp && tmp.ghostCells) || null });
        return api;
      },
      frames,
    };
    return api;
  }
  const ring = (i, c, d) => ({ t: 'ring', i, d, c });
  const out = (cells, c, dash) => ({ t: 'out', cells, c, dash });
  const ghost = (i, text, c, d) => ({ t: 'ghost', i, text, c, d });
  const x = i => ({ t: 'x', i });
  const link = (a, da, b, db, k, c) => ({ t: 'link', a, da, b, db, k, c });
  const sees = (a, da, b, db) => ({ t: 'sees', a, da, b, db });
  const lineName = (o, l) => (o ? 'العمود ' : 'الصف ') + (l + 1);
  const finish = (b, st, cap, ends) => {
    const fx = [];
    if (ends) for (const [i, d] of st.elim.slice(0, 4)) for (const [j, dj] of ends) fx.push(sees(i, d, j, dj));
    for (const [i, d] of st.elim) fx.push(ring(i, 'r', d));
    b.frame(cap, { elim: st.elim, showElim: true, fx });
  };
  const elimText = st => st.elim.map(([i, d]) => d + ' من ' + CN(i)).join('، ');

  // ----- singles -----
  function fullHouse(st, s) {
    const b = builder(), u = st.info.u, e = st.cells[0];
    let have = 0; for (const i of U[u]) if (s.v[i]) have |= 1 << s.v[i];
    b.frame(`${UNAME(u)} بيه خانة فاضية وحدة`, { units: [u], fx: [out(U[u], 'k'), ghost(e, '?', 'faint')] });
    b.frame(`الأرقام الموجودة تنشطب من الشريط. الناقص: ${st.d}`, { tray: { have, need: st.d } });
    b.frame(`${CN(e)} = ${st.d}`, { place: st.place, showPlace: true, fx: [ring(e, 'g')] });
    return b.frames;
  }
  function hidden(st, s) {
    const b = builder(), u = st.info.u, d = st.d, e = st.cells[0];
    const E = U[u].filter(i => !s.v[i]);
    b.frame(`وين ممكن يروح الـ ${d} داخل ${UNAME(u)}؟`, { units: [u], fx: [out(U[u], 'k'), ...E.map(i => ghost(i, d, 'faint'))] });
    // every (blocker, line) pair and the empty cells of the unit it burns
    const cand = new Map();
    for (const i of E) {
      if (i === e) continue;
      for (const j of S.PEERS[i]) if (s.v[j] === d) {
        const how = R(j) === R(i) ? 'r' : C(j) === C(i) ? 'c' : 'b', key = j + how;
        if (!cand.has(key)) cand.set(key, { j, how, cells: [] }); cand.get(key).cells.push(i);
      }
    }
    // greedy: show the blocker that burns the most still-open cells first
    const left = new Set(E.filter(i => i !== e)), groups = new Map();
    while (left.size) {
      let best = null, bn = 0;
      for (const g of cand.values()) { const n = g.cells.filter(i => left.has(i)).length; if (n > bn) { bn = n; best = g; } }
      if (!best) break;
      groups.set(best.j + best.how, best); best.cells.forEach(i => left.delete(i));
    }
    for (const g of groups.values()) {
      const fx = [ring(g.j, 'b')];
      let ln;
      if (g.how === 'b') { fx.push(out(U[18 + BX(g.j)], 'b', true)); ln = 'المربع ' + (BX(g.j) + 1); }
      else {
        const key = i => g.how === 'r' ? C(i) : R(i);
        const far = g.cells.reduce((a, i) => Math.abs(key(i) - key(g.j)) > Math.abs(key(a) - key(g.j)) ? i : a, g.cells[0]);
        fx.push({ t: 'ray', a: g.j, b: far, c: 'b' });
        ln = (g.how === 'r' ? 'الصف ' + (R(g.j) + 1) : 'العمود ' + (C(g.j) + 1));
      }
      fx.push(...g.cells.map(x));
      b.frame(`الـ ${d} اللي بـ ${CN(g.j)} يحرق ${ln}`, { fx, cells: [g.j] });
    }
    b.frame(`بقى مكان واحد للـ ${d}: ${CN(e)}`, { place: st.place, showPlace: true, fx: [ring(e, 'g')] });
    return b.frames;
  }
  function nakedSingle(st, s) {
    const b = builder(), e = st.cells[0];
    b.frame(`شنو ممكن يكون بـ ${CN(e)}؟`, { cells: [e], fx: [ghost(e, '?', 'faint')], tray: { have: 0 } });
    let have = 0;
    for (const u of S.CU[e]) {
      const nw = []; for (const i of U[u]) if (s.v[i] && !(have & (1 << s.v[i]))) { nw.push(s.v[i]); have |= 1 << s.v[i]; }
      b.frame(nw.length ? `${UNAME(u)} يشطب ${join(nw.sort())}` : `${UNAME(u)} ما يضيف شي جديد`, { tray: { have } }, { fx: [out(U[u], 'b')] });
    }
    b.frame(`ما بقى غير ${st.d}: ${CN(e)} = ${st.d}`, { place: st.place, showPlace: true, tray: { have, need: st.d }, fx: [ring(e, 'g')] });
    return b.frames;
  }

  // ----- intersections -----
  function pointing(st) {
    const b = builder(), box = st.info.box, line = st.info.line, d = st.d;
    b.frame(`داخل ${UNAME(box)}، الـ ${d} ما يصير إلا هنا`, { units: [box], cand: st.cand, fx: [out(U[box], 'k')] });
    b.frame(`وكلها على ${UNAME(line)}. فالـ ${d} مال هذا الخط راح يكون داخل المربع`, { fx: [out(U[line], 'b', true)] });
    finish(b, st, `فباقي ${UNAME(line)} ما بيه ${d}: نشطب ${elimText(st)}`);
    return b.frames;
  }
  function claiming(st) {
    const b = builder(), box = st.info.box, line = st.info.line, d = st.d;
    b.frame(`على ${UNAME(line)}، الـ ${d} ما يصير إلا هنا`, { units: [line], cand: st.cand, fx: [out(U[line], 'k')] });
    b.frame(`وكلها داخل ${UNAME(box)}. فالمربع ياخذ الـ ${d} من هذا الخط`, { fx: [out(U[box], 'b', true)] });
    finish(b, st, `فباقي المربع ما بيه ${d}: نشطب ${elimText(st)}`);
    return b.frames;
  }

  // ----- subsets -----
  function nakedSub(st) {
    const b = builder(), u = st.info.u, cs = st.cells, dg = st.info.digits;
    b.frame(`${cs.length} خانات بـ ${UNAME(u)}، احتمالاتها مجتمعة {${dg.join(',')}} بس`, { units: [u], cand: st.cand, cells: cs, fx: cs.map(i => ring(i, 'b')) });
    const lk = []; for (let k = 0; k + 1 < cs.length; k++) lk.push(link(cs[k], 0, cs[k + 1], 0, 'p', 'b'));
    b.frame(`${cs.length} خانات لـ ${cs.length} أرقام: الأرقام محجوزة إلهن`, { fx: [out(U[u], 'k', true), ...lk] });
    finish(b, st, `فتنشطب من باقي ${UNAME(u)}: ${elimText(st)}`);
    return b.frames;
  }
  function hiddenSub(st, s) {
    const b = builder(), u = st.info.u, cs = st.cells;
    b.frame(`ندور بالأرقام داخل ${UNAME(u)}`, { units: [u], fx: [out(U[u], 'k')] });
    for (const d of st.info.digits) {
      const P = U[u].filter(i => s.c[i] & (1 << d));
      b.frame(`الـ ${d} ما يصير إلا بـ ${CN(P[0])}${P.length > 1 ? ' و ' + P.slice(1).map(CN).join(' و ') : ''}`, { cand: P.map(i => [i, d, 'k']) }, { fx: P.map(i => ring(i, 'b', d)) });
    }
    b.frame(`${st.info.digits.length} أرقام محصورة بنفس ${cs.length} خانات: الخانات محجوزة إلهم`, { cells: cs, fx: cs.map(i => ring(i, 'b')) });
    finish(b, st, `فباقي الاحتمالات بهالخانات تنشطب: ${elimText(st)}`);
    return b.frames;
  }

  // ----- fish -----
  function fish(st, s) {
    const b = builder(), d = st.d, o = st.info.o, base = st.info.base, cover = st.info.cover;
    const lineOf = i => o ? C(i) : R(i), crossOf = i => o ? R(i) : C(i);
    const fins = st.info.fins || [];
    for (const l of base) {
      const P = st.cand.filter(c => lineOf(c[0]) === l).map(c => c[0]);
      const lk = []; for (let k = 0; k + 1 < P.length; k++) lk.push(link(P[k], d, P[k + 1], d, 's', 'b'));
      const normal = P.filter(i => !fins.includes(i));
      b.frame(`${lineName(o, l)}: الـ ${d} بس بـ ${join([...new Set(normal.map(i => lineName(!o, crossOf(i))))])}${P.some(i => fins.includes(i)) ? ' (وزعنفة)' : ''}`, { cand: st.cand.filter(c => lineOf(c[0]) === l), fx: [...lk, out(U[o ? 9 + l : l], 'k', true)] });
    }
    b.frame(`كلها على ${join(cover.map(k => lineName(!o, k)))}`, { fx: cover.map(k => out(U[o ? k : 9 + k], 'o')) });
    if (st.t === 'xWing') {
      const P = st.cand.map(c => c[0]);
      const A = P.filter(i => lineOf(i) === base[0]), B = P.filter(i => lineOf(i) === base[1]);
      const diag1 = [A[0], B.find(i => crossOf(i) !== crossOf(A[0]))], diag2 = [A[1], B.find(i => crossOf(i) !== crossOf(A[1]))];
      b.frame(`يا الـ ${d} على هذا القطر...`, null, { fx: [...diag1.map(i => ghost(i, d, 'g', d)), ...diag2.map(i => ({ t: 'x', i, d }))] });
      b.frame(`...يا على هذا. بالحالتين الخطين مشغولين بالـ ${d}`, null, { fx: [...diag2.map(i => ghost(i, d, 'g', d)), ...diag1.map(i => ({ t: 'x', i, d }))] });
    }
    if (fins.length) b.frame(`الزعنفة: يا السمكة صحيحة، يا الزعنفة هي الـ ${d}`, { fx: [...fins.map(i => ring(i, 'p', d)), out(U[18 + BX(fins[0])], 'p', true)] });
    finish(b, st, fins.length ? `اللي بالخطوط وبمربع الزعنفة ينشطب بالحالتين: ${elimText(st)}` : `فالـ ${d} ينشطب من باقي هذي الخطوط: ${elimText(st)}`);
    return b.frames;
  }

  // ----- chains: one frame per link, then sight lines -----
  function linkCaption(l) {
    const [a, da, bb, db, k] = l;
    if (k === 's') return a === bb ? `${CN(a)} خانة ثنائية: إذا مو ${da}، فهي ${db}` : `إذا ${CN(a)} مو ${da}، فـ ${CN(bb)} = ${db} (مكانين بس بالوحدة)`;
    return a === bb ? `إذا ${CN(a)} = ${da}، فما تكون ${db}` : `إذا ${CN(a)} = ${da}، فـ ${CN(bb)} مو ${db} (يشوفون بعض)`;
  }
  function chain(st, intro) {
    const b = builder();
    if (intro) b.frame(intro, { cand: st.cand.slice(0, 1), fx: [ring(st.links[0][0], 'o', st.links[0][1])] });
    st.links.forEach((l, k) => {
      const nodes = [[l[0], l[1]], [l[2], l[3]]];
      b.frame(linkCaption(l), { cand: st.cand.filter(c => nodes.some(n => n[0] === c[0] && n[1] === c[1])), fx: [link(l[0], l[1], l[2], l[3], l[4], l[4] === 's' ? 'k' : 'k')] });
    });
    const s0 = st.links[0], e0 = st.links[st.links.length - 1];
    const ends = [[s0[0], s0[1]], [e0[2], e0[3]]];
    b.frame(`النتيجة: يا ${CN(ends[0][0])} = ${ends[0][1]}، يا ${CN(ends[1][0])} = ${ends[1][1]}`, { fx: ends.map(([i, d]) => ring(i, 'g', d)) });
    finish(b, st, `اللي يشوف الطرفين ينشطب: ${elimText(st)}`, ends);
    return b.frames;
  }
  function emptyRect(st, s) {
    const b = builder(), d = st.d, box = 18 + st.info.box, Rr = st.info.row, Cc = st.info.col;
    const P = st.cand.filter(c => c[2] === 'k');
    const rowCells = U[box].filter(i => R(i) === Rr), colCells = U[box].filter(i => C(i) === Cc);
    b.frame(`داخل ${UNAME(box)}، الـ ${d} كله على صليب: الصف ${Rr + 1} أو العمود ${Cc + 1}`, { cand: P, units: [box], fx: [out(U[box], 'k'), out(rowCells, 'b', true), out(colCells, 'b', true)] });
    const l = st.links[0];
    b.frame(`رابط قوي: الـ ${d} بمكانين بس بهذا الخط`, { cand: st.cand.filter(c => c[2] === 'a'), fx: [link(l[0], l[1], l[2], l[3], 's', 'k')] });
    const tgt = st.elim[0][0];
    b.frame(`لو ${CN(tgt)} = ${d}: يطفي الطرف الأول، فالثاني ${d}، فيطفي صف الصليب، فالمربع يجبر العمود... ويحرق ${CN(tgt)}. تناقض`, null, { fx: [ghost(tgt, d, 'r', d), ring(l[2], 'g', d), { t: 'x', i: l[0], d }] });
    finish(b, st, `فنشطب ${elimText(st)}`);
    return b.frames;
  }
  function wWing(st) {
    const b = builder(), { a, b: c2, x: X, y: Y, u } = st.info, l = st.links;
    b.frame(`خانتين بعيدات، كل وحدة {${X},${Y}}`, { cells: [a, c2], cand: st.cand.filter(q => q[0] === a || q[0] === c2), fx: [ring(a, 'b'), ring(c2, 'b')] });
    b.frame(`الـ ${X} بـ ${UNAME(u)} بمكانين بس، كل طرف يشوف خانة`, { units: [u], cand: st.cand, fx: [link(l[1][0], X, l[1][2], X, 's', 'k'), link(l[0][0], X, l[0][2], X, 'w', 'k'), link(l[2][0], X, l[2][2], X, 'w', 'k')] });
    b.frame(`لو الخانتين ${X}: ينحرق الطرفين، و${UNAME(u)} يبقى بدون ${X}. مستحيل`, null, { fx: [ghost(a, X, 'r', X), ghost(c2, X, 'r', X), { t: 'x', i: l[1][0], d: X }, { t: 'x', i: l[1][2], d: X }] });
    finish(b, st, `فوحدة منهن على الأقل ${Y}. اللي يشوفهن الاثنين ينشطب منه ${Y}`, [[a, Y], [c2, Y]]);
    return b.frames;
  }
  function wing(st, s) {
    const b = builder(), { pivot: p, a, b: c2, z } = st.info;
    const pd = S.ds(s.c[p]);
    b.frame(`المحور ${CN(p)}: {${pd.join(',')}}`, { cells: [p], cand: st.cand.filter(q => q[0] === p), fx: [ring(p, 'b')] });
    b.frame(`جناحين يشوفون المحور، والاثنين بيهم ${z}`, { cells: [a, c2], cand: st.cand, fx: [link(p, 0, a, 0, 'p', 'o'), link(p, 0, c2, 0, 'p', 'o'), ring(a, 'o'), ring(c2, 'o')] });
    for (const d of pd) {
      if (d === z) { b.frame(`إذا المحور ${z}: المحور نفسه هو الـ ${z}`, null, { fx: [ghost(p, z, 'g', z)] }); continue; }
      const w = (s.c[a] & (1 << d)) ? a : c2;
      b.frame(`إذا المحور ${d}: الجناح ${CN(w)} يصير ${z}`, null, { fx: [ghost(p, d, 'g', d), ghost(w, z, 'g', z)] });
    }
    const ends = st.t === 'xyzWing' ? [[p, z], [a, z], [c2, z]] : [[a, z], [c2, z]];
    finish(b, st, `بكل الحالات الـ ${z} موجود بوحدة منهن. اللي يشوفهن كلهن ينشطب`, ends);
    return b.frames;
  }
  function ur(st, s) {
    const b = builder(), cs = st.cells, { a, b: bb } = st.info;
    const poly = { t: 'poly', cells: [cs[0], cs[1], cs[3], cs[2]], c: 'o' };
    b.frame(`أربع زوايا على مربعين، كلهن بيهن {${a},${bb}}`, { cells: cs, cand: st.cand, fx: [poly] });
    b.frame(`لو الأربعة {${a},${bb}} بس: نگدر نحط ${a} ${bb} ${bb} ${a}...`, null, { fx: [ghost(cs[0], a, 'g'), ghost(cs[1], bb, 'g'), ghost(cs[2], bb, 'g'), ghost(cs[3], a, 'g')] });
    b.frame(`...أو ${bb} ${a} ${a} ${bb}. حلين، واللغز الصحيح إله حل واحد`, null, { fx: [ghost(cs[0], bb, 'r'), ghost(cs[1], a, 'r'), ghost(cs[2], a, 'r'), ghost(cs[3], bb, 'r')] });
    if (st.t === 'ur1') finish(b, st, `فالزاوية ${CN(st.info.f)} لازم تاخذ رقم ثاني: نشطب ${a} و ${bb}`);
    else finish(b, st, `فالـ ${st.info.z} لازم بوحدة من الزاويتين البرتقالية. اللي يشوفهن ينشطب`, [[st.info.e1, st.info.z], [st.info.e2, st.info.z]]);
    return b.frames;
  }
  function bug(st, s) {
    const b = builder(), t = st.cells[0], d = st.d;
    const bv = []; for (let i = 0; i < 81; i++) if (!s.v[i] && i !== t) bv.push(i);
    b.frame(`كل الخانات الفاضية ثنائية إلا ${CN(t)}`, { cells: [t], fx: [ring(t, 'o')] }, { fx: bv.map(i => ring(i, 'k')) });
    const row = U[R(t)].filter(i => s.c[i] & (1 << d));
    b.frame(`الـ ${d} يظهر 3 مرات بالصف (والعمود والمربع). الباقي مرتين`, { units: [R(t)], fx: [out(U[R(t)], 'b'), ...row.map(i => ring(i, 'b', d))] });
    b.frame(`لو ${CN(t)} مو ${d}، تصير اللوحة كلها أزواج وإلها حلين. فـ ${CN(t)} = ${d}`, { place: st.place, showPlace: true, fx: [ring(t, 'g')] });
    return b.frames;
  }
  function coloring(st, s) {
    const b = builder();
    const A = st.cand.filter(c => c[2] === 'k'), B = st.cand.filter(c => c[2] === 'a');
    b.frame(st.t === 'remotePairs' ? `خانات {${st.info.a},${st.info.b}} متسلسلة، كل وحدة تشوف اللي بعدها` : `كل روابط الـ ${st.d} القوية: مكانين بس بكل وحدة`, { fx: st.links.map(l => link(l[0], l[1] || 0, l[2], l[3] || 0, l[4] === 'p' ? 'p' : 's', 'k')) });
    b.frame(st.t === 'remotePairs' ? 'تتناوب: الأزرق رقم، والبرتقالي الرقم الثاني' : 'لوّن بالتناوب: يا كل الأزرق صح، يا كل البرتقالي', { cand: st.cand });
    if (st.info.kind === 'wrap') {
      const S0 = st.info.color ? B : A; let pr = null;
      for (let i = 0; i < S0.length && !pr; i++) for (let j = i + 1; j < S0.length; j++) if (S.sees(S0[i][0], S0[j][0])) { pr = [S0[i], S0[j]]; break; }
      b.frame('خانتين بنفس اللون يشوفون بعض: ما يصير الاثنين صح', { fx: pr ? [ring(pr[0][0], 'r', pr[0][1]), ring(pr[1][0], 'r', pr[1][1]), sees(pr[0][0], pr[0][1], pr[1][0], pr[1][1])] : [] });
      finish(b, st, `فهذا اللون كله خطأ: ${elimText(st)}`);
    } else {
      const ends = [];
      for (const [i, d] of st.elim.slice(0, 3)) { const a = A.find(c => S.sees(c[0], i)), bb = B.find(c => S.sees(c[0], i)); if (a) ends.push([a[0], a[1]]); if (bb) ends.push([bb[0], bb[1]]); }
      b.frame('هذي الخانة تشوف لون أزرق ولون برتقالي، وواحد منهم أكيد صح', { fx: st.elim.slice(0, 3).flatMap(([i, d]) => ends.filter(e => S.sees(e[0], i)).map(e => sees(i, d, e[0], e[1]))) });
      finish(b, st, `فتنشطب: ${elimText(st)}`);
    }
    return b.frames;
  }
  function als(st, s) {
    const b = builder(), { A, B, x: X, z: Z } = st.info;
    b.frame(`المجموعة الأولى: ${A.length} خانات بيهن ${A.length + 1} أرقام`, { cells: A, cand: st.cand.filter(c => A.includes(c[0])), fx: A.map(i => ring(i, 'b')) });
    b.frame(`المجموعة الثانية: ${B.length} خانات بيهن ${B.length + 1} أرقام`, { cells: B, cand: st.cand.filter(c => B.includes(c[0])), fx: B.map(i => ring(i, 't')) });
    const xa = A.filter(i => s.c[i] & (1 << X)), xb = B.filter(i => s.c[i] & (1 << X));
    b.frame(`كل ${X} بالأولى يشوف كل ${X} بالثانية: الـ ${X} ببس وحدة منهن`, { fx: xa.flatMap(i => xb.map(j => link(i, X, j, X, 'w', 'g'))) });
    const zs = A.concat(B).filter(i => s.c[i] & (1 << Z));
    b.frame(`المجموعة اللي تخسر ${X} تنقفل، وتحتاج ${Z}. فالـ ${Z} أكيد بوحدة منهن`, { fx: zs.map(i => ring(i, 'o', Z)) });
    finish(b, st, `اللي يشوف كل الـ ${Z} البرتقالية ينشطب: ${elimText(st)}`, zs.map(i => [i, Z]));
    return b.frames;
  }
  function forcing(st, s) {
    const b = builder(), cell = st.info.cell, [tg, td] = st.info.target;
    b.frame(`${CN(cell)} إلها خيارين بس: ${st.info.branches.map(x => x.d).join(' أو ')}`, { cells: [cell], cand: st.cand, fx: [ring(cell, 'b')] });
    st.info.branches.forEach(br => {
      const m = new Map(br.placed);
      b.frame(`لو ${CN(cell)} = ${br.d}: هذي النتايج (بالوحيدات بس)`, null, { branch: m, fx: [ghost(cell, br.d, 'g'), ring(tg, 'g')] });
    });
    b.frame(`بالفرعين ${CN(tg)} = ${td}. فهو أكيد`, { place: st.place, showPlace: true, fx: [ring(tg, 'g')] });
    return b.frames;
  }
  function nishio(st, s) {
    const b = builder(), cell = st.info.cell, d = st.d, w = st.info.why;
    b.frame(`نفترض ${CN(cell)} = ${d}`, { cells: [cell] }, { fx: [ghost(cell, d, 'g')] });
    b.frame('ونكمل بالوحيدات بس', null, { branch: new Map(st.info.placed), fx: [ghost(cell, d, 'g')] });
    const bad = w.cell !== undefined ? [ring(w.cell, 'r')] : [out(U[w.unit], 'r')];
    b.frame(w.cell !== undefined ? `${CN(w.cell)} صارت بدون أي احتمال. تناقض` : `${UNAME(w.unit)} ما بقى بيه مكان للـ ${w.d}. تناقض`, null, { branch: new Map(st.info.placed), fx: [ghost(cell, d, 'g'), ...bad] });
    finish(b, st, `فالفرض غلط: نشطب ${d} من ${CN(cell)}`);
    return b.frames;
  }

  const MAP = {
    fullHouse, hiddenBox: hidden, hiddenLine: hidden, nakedSingle, pointing, claiming,
    nakedPair: nakedSub, nakedTriple: nakedSub, nakedQuad: nakedSub, hiddenPair: hiddenSub, hiddenTriple: hiddenSub, hiddenQuad: hiddenSub,
    xWing: fish, swordfish: fish, jellyfish: fish, finnedX: fish, finnedSword: fish,
    skyscraper: st => chain(st, `الـ ${st.d}: خطين، بكل واحد مكانين بس`), kite: st => chain(st, `الـ ${st.d}: صف بمكانين وعمود بمكانين، يلتقون بمربع`), emptyRect, wWing,
    xyWing: wing, xyzWing: wing, ur1: ur, ur2: ur, bug,
    simpleColor: coloring, remotePairs: coloring, xChain: st => chain(st), xyChain: st => chain(st), aic: st => chain(st),
    alsXZ: als, cellForcing: forcing, nishio,
  };
  return { frames: (st, s) => (MAP[st.t] ? MAP[st.t](st, s) : [{ cap: '', hl: {}, fx: [] }]) };
})();
