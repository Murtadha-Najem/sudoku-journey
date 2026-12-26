const S=require('./engine.js');const fs=require('fs');
const found=[];const t0=Date.now();
function shuffle(a){for(let i=a.length-1;i>0;i--){const k=(Math.random()*(i+1))|0;[a[i],a[k]]=[a[k],a[i]]}return a}
function fullGrid(){const v=new Int8Array(81);const rec=i=>{if(i===81)return true;const u=new Set();for(const q of S.PEERS[i])if(v[q])u.add(v[q]);for(const d of shuffle([1,2,3,4,5,6,7,8,9]))if(!u.has(d)){v[i]=d;if(rec(i+1))return true}v[i]=0;return false};rec(0);return v}
while(found.length<30&&Date.now()-t0<200000){const sol=fullGrid(),p=Int8Array.from(sol);for(const i of shuffle([...Array(41).keys()])){const a=p[i],b=p[80-i];p[i]=0;p[80-i]=0;if(S.count(p,2)!==1){p[i]=a;p[80-i]=b}}
 const str=[...p].join('');const s=S.fromString(str);
 while(!S.solved(s)){const st=S.nextStep(s,9);if(!st)break;if(S.TECH[st.t].lv>=7){const r=S.TECH.remotePairs.fn(s);if(r.length){for(const x of r)for(const [i,d] of x.elim)if(sol[i]===d)throw 'bad';found.push({p:str,st:S.encode(s),n:r.length,e:r[0].elim.length,q:5});break}}S.apply(s,st)}}
fs.writeFileSync('rp.json',JSON.stringify(found));console.log('rp',found.length);
