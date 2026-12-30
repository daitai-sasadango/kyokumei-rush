// One small puzzle on the result image, so people who only see the post can play along and reply.
import {SONG_TITLES,songTokens} from './songs.js';
const japanese=/[\u3040-\u30ff\u4e00-\u9fff]/;
export const QUIZ_TITLES=Object.freeze(SONG_TITLES.filter(title=>{const t=songTokens(title);return t.length>=3&&t.length<=5&&new Set(t).size>=3&&t.some(x=>japanese.test(x))}));
const allowed=new Set(QUIZ_TITLES);
const seedOf=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0};
export function random(seed){let t=(typeof seed==='string'?seedOf(seed):seed)>>>0;return()=>{t=(t+0x6D2B79F5)>>>0;let r=Math.imul(t^(t>>>15),t|1);r^=r+Math.imul(r^(r>>>7),r|61);return((r^(r>>>14))>>>0)/4294967296}}
export const isQuiz=title=>allowed.has(title);
// A song this player did not find. The same result always gives the same question.
export function quizFor({score=0,found=0,maxCombo=0,songs=[],entries=[]}={}){
 const known=new Set([...songs,...entries.map(e=>e.name)]),left=QUIZ_TITLES.filter(t=>!known.has(t)),pool=left.length?left:QUIZ_TITLES;
 return pool[Math.floor(random([score,found,maxCombo,...known].join('|'))()*pool.length)];
}
// Never shows the blocks in the right order, and never starts with the right one.
export function quizBlocks(title){
 const answer=songTokens(title),next=random(title);
 for(let n=0;n<60;n++){
  const mixed=answer.map(ch=>({ch,at:next()})).sort((a,b)=>a.at-b.at).map(x=>x.ch);
  if(mixed[0]!==answer[0]&&mixed.join('|')!==answer.join('|'))return mixed;
 }
 return [...answer].reverse();
}
