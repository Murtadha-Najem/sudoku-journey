# رحلة السودوكو

منهج تفاعلي بالعربي لتعلم حل السودوكو، من أول وحيد مخفي إلى سلاسل الإجبار.

**الموقع:** https://murtadha-najem.github.io/sudoku-journey/

- 37 درس بثمانية مستويات، واختبار بنهاية كل مستوى.
- كل طريقة تنشرح خطوة خطوة على ألغاز حقيقية، وتمارينها يتحقق منها محرك الحل.
- ملعب ألغاز مصنفة مع تلميحات، وسباق سرعة، ومرجع سريع لكل الطرق.
- التقدم ينحفظ بالمتصفح فقط، بلا حساب وبلا سيرفر.

## In English

An interactive Arabic course in solving sudoku, from hidden singles to forcing chains: 37 lessons in 8 levels, each level ending in a test. The whole site is one static `index.html`.

## Rebuild

`index.html` is ready to use as it is. To build it again with new puzzles:

```
node src/gen.js 120 src/p1.json
node src/build.js
```

`gen.js` generates puzzles for the given number of seconds, solves them with the engine in `engine.js` and checks every step against the true solution. `build.js` picks the examples and writes everything into `index.html`.
