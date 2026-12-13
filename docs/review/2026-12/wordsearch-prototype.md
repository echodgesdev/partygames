# Word search placing prototype (A1)

The simulation that compared four variants over about 850 Quick Play grids. `place2` is the proposed placing rule: balanced directions, no same-line overlap, no side-by-side words in one direction. `cap` is the letter budget. Run it from the repo root; it writes nothing.

Results (easy grids): now 55% of grids had 80%+ of words in one direction and 5.9 side-by-side pairs; fewer words only 43% and 1.5; placing rule only 5% and 1.1; both 0% and 0. No words were left unplaced in any variant.

```sh
node --input-type=module -e "
const m=new Map();globalThis.localStorage={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()};
const {demoParty,SEED_CHARS}=await import('./js/components/demo-logic.js');
const {preloadPacks,playDef}=await import('./js/data/packs.js');
const {buildGrid,gridSeed,wordsOf,sizeOf,isHard,mulberry32,hashSeed}=await import('./js/games/wordsearch-logic.js');
const EASY=[[0,1],[1,0]],HARD=[[0,1],[1,0],[1,1],[-1,1],[0,-1],[-1,0],[-1,-1],[1,-1]];
const axisOf=d=>d[0]===0?0:d[1]===0?1:(d[0]===d[1]?2:3);
function shuffled(l,r){const o=[...l];for(let i=o.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[o[i],o[j]]=[o[j],o[i]];}return o;}
// candidate: balanced axes, no same-axis touching (shared cell or side-by-side run), crossing allowed
function place2(words,n,dirs,rand){
  const cells=new Array(n*n).fill(''),own=new Array(n*n).fill(null).map(()=>[]),placed=[],unplaced=[],use=[0,0,0,0];
  const order=words.map((word,index)=>({word,index})).sort((x,y)=>y.word.length-x.word.length||x.index-y.index);
  for(const {word,index} of order){
    const opts=[];
    for(const dir of dirs)for(let r=0;r<n;r++)for(let c=0;c<n;c++){const er=r+dir[0]*(word.length-1),ec=c+dir[1]*(word.length-1);if(er<0||er>=n||ec<0||ec>=n)continue;opts.push([r,c,dir]);}
    let best=null,bestScore=Infinity;
    for(const [r,c,dir] of shuffled(opts,rand)){
      const ax=axisOf(dir);const path=[...word].map((_,k)=>(r+dir[0]*k)*n+c+dir[1]*k);
      if(!path.every((cell,k)=>cells[cell]===''||cells[cell]===word[k]))continue;
      if(path.some(cell=>own[cell].includes(ax)))continue; // same-line overlap
      let side=0; // side-by-side cells with a same-axis word
      for(const cell of path){const rr=Math.floor(cell/n),cc=cell%n;for(const [ar,ac] of [[rr-1,cc],[rr+1,cc],[rr,cc-1],[rr,cc+1]]){if(ar<0||ar>=n||ac<0||ac>=n)continue;const nb=ar*n+ac;if(!path.includes(nb)&&own[nb].includes(ax))side++;}}
      const score=use[ax]*3+side*2;
      if(score<bestScore){bestScore=score;best={path,dir,ax};if(score===0)break;}
    }
    if(!best){unplaced.push(word);continue;}
    best.path.forEach((cell,k)=>{cells[cell]=word[k];own[cell].push(best.ax);});use[best.ax]++;
    placed.push({word,index,dir:best.dir,cells:best.path});
  }
  return {cells,placed,unplaced};
}
function build2(words,n,hard,seed){const rand=mulberry32(hashSeed(String(seed)));let best=null;for(let a=0;a<60;a++){const r=place2(words,n,hard?HARD:EASY,rand);if(!best||r.unplaced.length<best.unplaced.length)best=r;if(!r.unplaced.length)break;}return best;}
function measure(grid,n){const ax=p=>axisOf(p.dir);const counts={};grid.placed.forEach(p=>counts[ax(p)]=(counts[ax(p)]||0)+1);const dom=Math.max(...Object.values(counts))/grid.placed.length;let adj=0,col=0;
  for(let a=0;a<grid.placed.length;a++)for(let b=a+1;b<grid.placed.length;b++){const A=grid.placed[a],B=grid.placed[b];if(ax(A)!==ax(B))continue;if(A.cells.some(c=>B.cells.includes(c)))col++;if(ax(A)<2){const line=p=>ax(p)===1?p.cells[0]%n:Math.floor(p.cells[0]/n);const pos=p=>p.cells.map(c=>ax(p)===1?Math.floor(c/n):c%n);if(Math.abs(line(A)-line(B))===1&&pos(A).filter(x=>pos(B).includes(x)).length>=3)adj++;}}
  return {dom,adj,col,unp:grid.unplaced.length,dens:new Set(grid.placed.flatMap(p=>p.cells)).size/(n*n)};}
let s=12345;const rnd=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff;
const variants={now:(w,n,h,sd)=>buildGrid(w,n,h,sd),fewer:(w,n,h,sd)=>buildGrid(cap(w,n),n,h,sd),smart:(w,n,h,sd)=>build2(w,n,h,sd),both:(w,n,h,sd)=>build2(cap(w,n),n,h,sd)};
function cap(words,n){const budget=n*n*0.30;const out=[];let t=0;for(const w of words){if(w.length>n-2&&n<=10)continue;if(t+w.length>budget&&out.length>=5)break;out.push(w);t+=w.length;}return out;}
const acc={};
for(let i=0;i<1200;i++){const seed=[...Array(4)].map(()=>SEED_CHARS[Math.floor(rnd()*SEED_CHARS.length)]).join('');let party;try{party=demoParty('2026-12-13',seed);}catch{continue;}
  const games=party.games.filter(g=>g.type==='wordsearch');if(!games.length)continue;await preloadPacks(games);
  for(const g of games){const def=playDef('wordsearch',g.def,g.id);const words=wordsOf(def),n=sizeOf(def),hard=isHard(def);
    for(const [name,fn] of Object.entries(variants)){const grid=fn(words,n,hard,gridSeed(g.id,words));const r=measure(grid,n);const key=name+(hard?'/hard':'/easy');const a=acc[key]??={n:0,dom:0,one:0,adj:0,col:0,unp:0,dens:0,words:0};a.n++;a.dom+=r.dom;a.one+=r.dom>=0.8?1:0;a.adj+=r.adj;a.col+=r.col;a.unp+=r.unp;a.dens+=r.dens;a.words+=grid.placed.length;}}}
for(const [k,a] of Object.entries(acc))console.log(k.padEnd(12),'grids',a.n,'words',(a.words/a.n).toFixed(1),'domAxis',(a.dom/a.n).toFixed(2),'>=80%oneAxis',(100*a.one/a.n).toFixed(0)+'%','sideBySide',(a.adj/a.n).toFixed(1),'sameLineOverlap/100',(100*a.col/a.n).toFixed(1),'unplaced/100',(100*a.unp/a.n).toFixed(1),'density',(a.dens/a.n).toFixed(2));
"
```
