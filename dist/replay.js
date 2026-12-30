// A result is never passed around as numbers. It travels as a record of the round (board seed plus what was
// tapped and when), and the score is worked out again by playing that record through the real game engine.
// Changing a number in the URL, the saved data or the console therefore cannot change a result.
// Not a proof of identity: a program that really solves the board, or an edited picture, is out of reach here.
import {GameEngine,CAPACITY,ROUND_SECONDS,seededRandom} from './engine.js';
import {SONG_TITLES,songTokens} from './songs.js';
import {quizFor} from './quiz.js';
const LIMIT=ROUND_SECONDS*1000,MIN_MS_PER_BLOCK=25,CELL='abcdefghijklmnopqrstuvwxy',MAX_LENGTH=4096;
const hash=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0};
// Records only replay against the same songs and rules. Raise RULES when scoring or board filling changes.
const RULES='1',EDITION=hash(RULES+SONG_TITLES.map(t=>t+songTokens(t).join('|')).join('\n')).toString(36);
export const newRound=(seed,origin=0)=>{const game=new GameEngine(SONG_TITLES,seededRandom(seed),{tokenize:songTokens,flexible:true});game.seed=seed>>>0;game.origin=origin;return game};
const body=game=>[EDITION,game.seed.toString(36),...game.log.map(({at,cells},i)=>(at-(game.log[i-1]?.at??0)).toString(36)+'-'+(cells?cells.map(c=>CELL[c]).join(''):'z'))].join('.');
export const replayCode=game=>{const text=body(game);return text+'.'+hash(text).toString(36)};
// The same record is checked when a round ends, is shown and is drawn; replay it only once.
let last=null;
export function verifyReplay(code){
 if(last&&last.replay===code)return last;
 const result=replay(code);if(result)last=result;return result;
}
function replay(code){
 try{
  if(typeof code!=='string'||code.length>MAX_LENGTH||!/^[0-9a-z.-]+$/.test(code))return null;
  const cut=code.lastIndexOf('.'),parts=code.slice(0,cut).split('.');
  if(hash(code.slice(0,cut)).toString(36)!==code.slice(cut+1)||parts.shift()!==EDITION)return null;
  const seed=parseInt(parts.shift(),36);if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)return null;
  const game=newRound(seed);let at=0;
  for(const part of parts){
   const [,wait,cells]=part.match(/^([0-9a-z]{1,4})-([a-y]{1,25}|z)$/)??[];if(!wait)return null;
   at+=parseInt(wait,36);if(at>LIMIT)return null;
   if(cells==='z'){if(!game.shuffle(at))return null;continue}
   if(parseInt(wait,36)<cells.length*MIN_MS_PER_BLOCK)return null;
   const ids=[...cells].map(c=>game.board[CELL.indexOf(c)]?.id);
   if(ids.length>CAPACITY||game.submit(ids,at).type!=='correct')return null;
  }
  // One spelling per round, so a record cannot be padded or rewritten.
  if(replayCode(game)!==code)return null;
  const entries=game.found.map(item=>Object.freeze({...item})),result={score:game.score,maxCombo:game.maxCombo,found:entries.length,completed:game.allFound,songs:Object.freeze(entries.slice(0,3).map(e=>e.name)),entries:Object.freeze(entries)};
  return Object.freeze({...result,quiz:quizFor(result),seed,replay:code});
 }catch{return null}
}
