// Picks examples from pool.json and inlines everything into ../index.html
const fs = require('fs'), path = require('path');
const S = require('./engine.js');
const rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
// merge the parallel runs
const pool = {}, puzzles = {};
for (const f of fs.readdirSync(__dirname).filter(f => /^p\d+\.json$/.test(f))) {
  const j = JSON.parse(rd(f));
  if (j.errCount) throw new Error(f + ' has ' + j.errCount + ' wrong steps');
  for (const [t, l] of Object.entries(j.pool)) pool[t] = (pool[t] || []).concat(l);
  for (const [k, l] of Object.entries(j.puzzles)) puzzles[k] = (puzzles[k] || []).concat(l);
}
if (fs.existsSync(path.join(__dirname, 'rp.json'))) pool.remotePairs = JSON.parse(rd('rp.json'));
const EX = {};
for (const [t, list] of Object.entries(pool)) {
  const sorted = list.map(x => ({ x, r: (x.q ?? 0) + Math.random() * 0.5 })).sort((a, b) => b.r - a.r).map(o => o.x);
  const seen = new Set(), out = [];
  for (const x of sorted) {
    if (seen.has(x.p)) continue;
    if (!S.TECH[t].fn(S.decode(x.st)).length) continue;
    seen.add(x.p); out.push({ p: x.p, st: x.st }); if (out.length >= 30) break;
  }
  // best example leads (lesson demo); the rest shuffled so practice and tests get a mix
  const [head, ...rest] = out; for (let i = rest.length - 1; i > 0; i--) { const k = (Math.random() * (i + 1)) | 0; [rest[i], rest[k]] = [rest[k], rest[i]]; }
  EX[t] = head ? [head, ...rest] : [];
}
const DRILL = [];
for (const t of ['hiddenBox', 'hiddenLine', 'fullHouse', 'nakedSingle']) for (const x of pool[t].slice(0, 40)) DRILL.push({ p: x.p, st: x.st });
const PUZ = {};
for (const [k, v] of Object.entries(puzzles)) if (+k >= 1 && +k <= 8) PUZ[k] = [...new Set(v)].slice(0, 40);
const data = 'const EX=' + JSON.stringify(EX) + ';\nconst DRILL=' + JSON.stringify(DRILL) + ';\nconst PUZ=' + JSON.stringify(PUZ) + ';\n';
const engine = rd('engine.js').replace("if (typeof module !== 'undefined') module.exports = SDK;", '');
const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>رحلة السودوكو</title>
<meta name="claude:search" content="منهج تفاعلي كامل لتعلم حل السودوكو بالعربي، من الوحيد المخفي إلى إكس وينغ والأجنحة والمستطيل الفريد والسلاسل وسلاسل الإجبار. ثمان مستويات بدروس وأمثلة من ألغاز حقيقية تُعرض خطوة خطوة، وتمارين يتحقق منها محرك حل، واختبار بنهاية كل مستوى. فيه ملعب ألغاز مصنفة مع تلميحات وسباق سرعة للوحيدات. يشبه دورة تعليمية مثل SudokuWiki أو تطبيقات تدريب السودوكو.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@500;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
${rd('style.css')}
</style>
</head>
<body>
<header class="top"><div class="wrap">
<a class="brand" href="#map"><svg viewBox="0 0 28 28"><rect x="1" y="1" width="26" height="26" rx="6" fill="var(--blue)"/><path d="M10 3v22M18 3v22M3 10h22M3 18h22" stroke="#fff" stroke-width="1.6" opacity=".7"/><rect x="10" y="10" width="8" height="8" fill="#ffe27a"/></svg><span>رحلة السودوكو</span></a>
<nav class="nav"><a href="#map">الرحلة</a><a href="#play">الملعب</a><a href="#drill">السباق</a><a href="#ref">المرجع</a></nav>
</div></header>
<main id="main"><div class="wrap" style="padding-block:60px">جاري التحميل...</div></main>
<footer><div class="wrap">كل الأمثلة من ألغاز مولّدة إلها حل واحد، وكل حذف بيها متحقق منه مقابل الحل الصحيح. تقدمك ينحفظ بهذا المتصفح بس.</div></footer>
<script>
${engine}
${rd('content.js')}
${rd('scenes.js')}
${data}
${rd('app.js')}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(__dirname, '..', 'index.html'), html);
console.log('bytes', html.length, 'techs', Object.entries(EX).map(([k, v]) => k + ':' + v.length).join(' '));
