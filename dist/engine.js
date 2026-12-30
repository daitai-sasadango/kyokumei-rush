// Original, deterministic game engine; no network, DOM, or wall clock dependencies.
export const SIZE=5,CAPACITY=SIZE*SIZE,ROUND_SECONDS=90,SHUFFLES=2,COMBO_SECONDS=10,COMBO_MS=COMBO_SECONDS*1000;
export const letters=text=>Array.from(text);
export function seededRandom(seed=1){
 let t=seed>>>0;
 return ()=>{t=(t+0x6D2B79F5)>>>0;let r=Math.imul(t^(t>>>15),t|1);r^=r+Math.imul(r^(r>>>7),r|61);return ((r^(r>>>14))>>>0)/4294967296};
}
const count=arr=>{const m=new Map();for(const c of arr)m.set(c,(m.get(c)||0)+1);return m};
const shuffled=(arr,rng)=>{const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function missingChars(chars,available){
 const pool=new Map(available),missing=[];
 for(const ch of chars){if((pool.get(ch)||0)>0)pool.set(ch,pool.get(ch)-1);else missing.push(ch)}return missing;
}
export function analyze(names,board,tokenize=letters){
 const available=count(board.filter(Boolean).map(x=>typeof x==='string'?x:x.ch));
 return names.map(name=>({name,plain:missingChars(tokenize(name),available)}));
}
export function canBuild(key,blocks){
 if(!key||blocks.reduce((sum,x)=>sum+x.length,0)<key.length)return false;
 const available=count(blocks),options=[...available.keys()];
 function search(index){
  if(index===key.length)return true;
  for(const token of options){
   const n=available.get(token);
   if(n>0&&key.startsWith(token,index)){available.set(token,n-1);const done=search(index+token.length);available.set(token,n);if(done)return true}
  }
  return false;
 }
 return search(0);
}
export const multiplier=combo=>Math.min(3,1+Math.max(0,combo-1)*.5);
export const points=(name,combo,blocks=letters(name).length)=>Math.round(Math.max(60,80+(blocks-3)*20)*multiplier(combo));
export class GameEngine{
 constructor(names,rng=Math.random,{tokenize=letters,flexible=false}={}){
  if(!Array.isArray(names)||!names.length)throw new Error('empty dataset');
  this.tokenize=tokenize;this.flexible=flexible;this.names=[...new Set(names.map(x=>x.trim().normalize('NFC')).filter(x=>x.length&&tokenize(x).length>0&&tokenize(x).length<=CAPACITY))];
  this.wordMap=new Map(this.names.map(name=>[tokenize(name).join(''),name]));this.nameSet=new Set(this.names);this.maxLength=flexible?CAPACITY:Math.max(...this.names.map(x=>tokenize(x).length));
  this.rng=rng;this.serial=0;this.score=0;this.combo=0;this.maxCombo=0;this.found=[];this.foundSet=new Set();
  this.lastCorrectAt=null;this.origin=0;this.log=[];this.shuffles=SHUFFLES;this.exposure=new Map();this.board=this.freshBoard();
 }
 get remaining(){return this.names.filter(x=>!this.foundSet.has(x))}
 get allFound(){return this.found.length===this.names.length}
 makeTile(ch){return{id:'b'+(++this.serial),ch,kind:'board'}}
 // Whole milliseconds since the round began. The record keeps the same numbers, so a replay scores identically.
 time(now){return Math.round(now-this.origin)}
 comboRemaining(now){return this.combo&&this.lastCorrectAt!==null?Math.max(0,Math.min(COMBO_MS,COMBO_MS-(this.time(now)-this.lastCorrectAt))):0}
 expireCombo(now){
  if(this.combo>0&&this.comboRemaining(now)<=0){this.combo=0;return true}return false;
 }
 fillChars(board,slots){
  const result=[];let avail=board.filter(Boolean).map(t=>typeof t==='string'?t:t.ch);
  const pool=this.remaining;if(!pool.length)return result;
  while(result.length<slots){
   const free=slots-result.length,stats=analyze(pool,avail,this.tokenize);
   const options=stats.filter(a=>a.plain.length>0).map(a=>({name:a.name,missing:a.plain}));
   const fitting=options.filter(p=>p.missing.length<=free);let pick=null;
   if(fitting.length){
    pick=fitting.map(p=>({...p,weight:(this.exposure.get(p.name)||0)*1.22+this.rng()*2.7+(p.missing.length===free?-.12:0)})).sort((a,b)=>a.weight-b.weight)[0];
   }else if(options.length){
    pick=options.map(p=>({...p,w:p.missing.length+(this.exposure.get(p.name)||0)*.75+this.rng()*1.1})).sort((a,b)=>a.w-b.w)[0];
   }
   if(pick){const next=shuffled(pick.missing,this.rng).slice(0,free);if(!next.length)break;result.push(...next);avail.push(...next)}
   else{const name=pool[Math.floor(this.rng()*pool.length)],chars=this.tokenize(name),c=chars[Math.floor(this.rng()*chars.length)];result.push(c);avail.push(c)}
  }
  return result;
 }
 // Refill is deliberately not a fresh-name generator. Preserve the board,
 // use partial matches from surviving tiles to maintain choices, and mix independent
 // distractors. No remaining name may be made only from the newly dropped tiles.
 refillChars(board,slots){
  const old=board.filter(Boolean).map(t=>t.ch),pool=this.remaining;
  const result=[],available=[...old],oldStats=new Map(analyze(pool,old,this.tokenize).map(a=>[a.name,this.tokenize(a.name).length-a.plain.length]));
  const short=pool.map(name=>this.tokenize(name)).filter(chars=>chars.length<=slots).map(chars=>({length:chars.length,need:count(chars)}));
  const keys=this.flexible?pool.map(name=>this.tokenize(name).join('')):null;
  const validNew=extra=>{
   const fresh=[...result,...extra],available=count(fresh);
   if(short.some(({length,need})=>length<=fresh.length&&[...need].every(([ch,n])=>(available.get(ch)||0)>=n)))return false;
   return !keys?.some(key=>canBuild(key,fresh));
  };
  const frequency=count(pool.flatMap(name=>this.tokenize(name)));
  const targetCount=Math.min(pool.length,3);
  // Supply only some missing letters of names already represented among older tiles.
  // Retain at least one random filler slot whenever an alternative is possible.
  while(result.length<slots){
   const free=slots-result.length,stats=analyze(pool,available,this.tokenize),ready=stats.filter(a=>!a.plain.length).length;
   if(ready>=targetCount)break;
   let fitting=stats.filter(a=>a.plain.length&&a.plain.length<=free&&(oldStats.get(a.name)||0)>=1&&validNew(a.plain));
   if(!fitting.length)break;
   if(ready>0){const withDecoy=fitting.filter(a=>a.plain.length<free);if(withDecoy.length)fitting=withDecoy}
   fitting=fitting.map(a=>({...a,weight:a.plain.length*1.7-(oldStats.get(a.name)||0)*1.4+(this.exposure.get(a.name)||0)*.5+this.rng()*2.8})).sort((a,b)=>a.weight-b.weight);
   const added=shuffled(fitting[0].plain,this.rng);
   result.push(...added);available.push(...added);
  }
  while(result.length<slots){
   const present=count(available),fresh=count(result);
   const choices=[...frequency].filter(([ch])=>validNew([ch])).map(([ch,n])=>({ch,w:(.6+Math.sqrt(n))/(1+(present.get(ch)||0)*1.3+(fresh.get(ch)||0)*2.8)}));
   if(!choices.length)break;
   const total=choices.reduce((n,x)=>n+x.w,0);let roll=this.rng()*total,chosen=choices.at(-1).ch;
   for(const x of choices){roll-=x.w;if(roll<=0){chosen=x.ch;break}}
   result.push(chosen);available.push(chosen);
  }
  return result;
 }
 markExposure(board){for(const x of analyze(this.remaining,board,this.tokenize))if(!x.plain.length)this.exposure.set(x.name,(this.exposure.get(x.name)||0)+1)}
 freshBoard(){
  if(!this.remaining.length)return Array(CAPACITY).fill(null);
  const chars=this.fillChars([],CAPACITY),out=shuffled(chars,this.rng).map(c=>this.makeTile(c));
  if(out.length!==CAPACITY)throw new Error('board generation failed');this.markExposure(out);return out;
 }
 possible(){return analyze(this.remaining,this.board,this.tokenize).filter(x=>!x.plain.length)}
 lookup(id){if(typeof id!=='string')return null;return this.board.find(t=>t?.id===id)||null}
 selection(ids){
  if(!Array.isArray(ids)||new Set(ids).size!==ids.length)return null;
  const tokens=ids.map(id=>this.lookup(id));if(tokens.some(t=>!t))return null;
  return{tokens,word:tokens.map(t=>t.ch).join('')};
 }
 submit(ids,now){
  if(!Number.isFinite(now))throw new Error('Expected monotonic timestamp');
  this.expireCombo(now);
  const s=this.selection(ids);
  const name=s?this.wordMap.get(s.word):null;
  if(!s||!s.tokens.length||!name)return{type:'notmatch'};
  if(this.foundSet.has(name))return{type:'duplicate',name};
  const old=this.board.slice(),removed=s.tokens.map(t=>t.id);
  this.log.push({at:this.time(now),cells:removed.map(id=>old.findIndex(t=>t?.id===id))});
  this.combo+=1;this.lastCorrectAt=this.time(now);this.maxCombo=Math.max(this.maxCombo,this.combo);
  const earned=points(name,this.combo,s.tokens.length);this.score+=earned;
  const item={name,combo:this.combo,earned};this.found.push(item);this.foundSet.add(name);
  const consumed=new Set(removed),board=Array(CAPACITY).fill(null);
  for(let col=0;col<SIZE;col++){
   let row=SIZE-1;
   for(let oldRow=SIZE-1;oldRow>=0;oldRow--){const tile=old[oldRow*SIZE+col];if(tile&&!consumed.has(tile.id))board[row--*SIZE+col]=tile}
  }
  let refreshed=false;
  if(!this.allFound){
   const empty=board.filter(x=>!x).length,fill=shuffled(this.refillChars(board,empty),this.rng);let ix=0;
   if(fill.length===empty){for(let i=0;i<CAPACITY;i++)if(!board[i])board[i]=this.makeTile(fill[ix++]);this.board=board;}else this.board=[];
   if(!this.possible().length){this.board=this.freshBoard();refreshed=true}else this.markExposure(this.board);
  }else this.board=board;
  return{type:'correct',item,removed,refreshed,done:this.allFound,board:this.board};
 }
 shuffle(now=this.origin+(this.log.at(-1)?.at??0)){if(this.shuffles<=0||this.allFound)return false;this.shuffles--;this.log.push({at:this.time(now)});this.board=this.freshBoard();return true}
}
