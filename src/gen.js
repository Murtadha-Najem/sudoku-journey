// Generates puzzles, solves them with the human-technique engine, checks every
// step against the true solution, and collects teaching examples per technique.
// usage: node gen.js <seconds> <outfile>
const S = require('./engine.js');
const fs = require('fs');
const secs = +process.argv[2] || 60, outFile = process.argv[3] || 'pool.json';

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function fullGrid() {
  const v = new Int8Array(81);
  const rec = i => {
    if (i === 81) return true;
    const used = new Set(); for (const j of S.PEERS[i]) if (v[j]) used.add(v[j]);
    for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) if (!used.has(d)) { v[i] = d; if (rec(i + 1)) return true; }
    v[i] = 0; return false;
  };
  rec(0); return v;
}
function makePuzzle() {
  const sol = fullGrid(), p = Int8Array.from(sol);
  const order = shuffle([...Array(41).keys()]);
  for (const i of order) {
    const j = 80 - i, a = p[i], b = p[j];
    p[i] = 0; p[j] = 0;
    if (S.count(p, 2) !== 1) { p[i] = a; p[j] = b; }
  }
  return { str: [...p].join(''), sol };
}

const pool = {}; // tech -> [{p, st}]
const puzzles = {}; // level -> [str]
const errors = [];
const t0 = Date.now(); let n = 0;
const CAP = 80;
// null = degenerate example (explainable by something easier, or trivially small); else a quality score
function quality(id, st, s) {
  const empt = u => S.UNITS[u].filter(i => !s.v[i]).length;
  const basic = S.basicCands(s.v);
  switch (id) {
    case 'fullHouse': return 1;
    case 'hiddenBox': case 'hiddenLine': {
      const e = empt(st.info.u), c = st.cells[0];
      if (e < 4 || S.pc(basic[c]) < 2 || st.info.src.length < 2) return null;
      return Math.min(e, 7) + st.info.src.length;
    }
    case 'nakedSingle': return st.units.every(u => empt(u) >= 3) ? st.units.reduce((a, u) => a + Math.min(empt(u), 5), 0) : null;
    case 'nakedPair': case 'nakedTriple': case 'nakedQuad': case 'hiddenPair': case 'hiddenTriple': case 'hiddenQuad': {
      const n = st.info.digits.length, e = empt(st.info.u);
      if (e < n + 2) return null;
      return Math.min(e, 7) - Math.abs(st.elim.length - 2);
    }
    default: return 5 - Math.abs(st.elim.length - 2);
  }
}
while ((Date.now() - t0) / 1000 < secs) {
  const { str, sol } = makePuzzle(); n++;
  const s = S.fromString(str); let hard = 0, ok = true;
  const seenHere = new Set();
  while (!S.solved(s)) {
    // find chosen step
    let chosen = null, ci = -1;
    for (let k = 0; k < S.TECHS.length; k++) { const r = S.TECHS[k][1](s); if (r.length) { chosen = r; ci = k; break; } }
    if (!chosen) { ok = false; break; }
    const lv = S.TECHS[ci][2];
    // record only the technique that is actually needed here (nothing easier applies),
    // and only when its first instance is a genuine, non-degenerate case of it
    const enc = S.encode(s);
    const id = S.TECHS[ci][0], r = chosen;
    for (const st of r) {
      for (const [i, d] of st.elim) if (sol[i] === d) errors.push({ id, str, enc, i, d, kind: 'elim' });
      for (const [i, d] of st.place) if (sol[i] !== d) errors.push({ id, str, enc, i, d, kind: 'place' });
    }
    const q = quality(id, r[0], s);
    if (q !== null && !seenHere.has(id) && (lv > 1 || Math.random() < 0.25)) {
      seenHere.add(id);
      pool[id] = pool[id] || [];
      const rec = { p: str, st: enc, n: r.length, e: r[0].elim.length, q };
      if (pool[id].length < CAP) pool[id].push(rec);
      else { // keep the best-quality ones
        let w = 0; for (let k = 1; k < CAP; k++) if (pool[id][k].q < pool[id][w].q) w = k;
        if (pool[id][w].q < q || (pool[id][w].q === q && Math.random() < 0.3)) pool[id][w] = rec;
      }
    }
    hard = Math.max(hard, lv);
    S.apply(s, chosen[0]);
  }
  if (ok) { (puzzles[hard] = puzzles[hard] || []); if (puzzles[hard].length < 120) puzzles[hard].push(str); }
  else { (puzzles[99] = puzzles[99] || []); if (puzzles[99].length < 20) puzzles[99].push(str); }
}
fs.writeFileSync(outFile, JSON.stringify({ n, pool, puzzles, errors: errors.slice(0, 50), errCount: errors.length }));
console.log('puzzles', n, 'errors', errors.length, Object.entries(pool).map(([k, v]) => k + ':' + v.length).join(' '));
console.log('levels', Object.entries(puzzles).map(([k, v]) => k + ':' + v.length).join(' '));
