import {SONG_TITLES,songKey} from './songs.js';
import {points} from './engine.js';
import {titleFor} from './titles.js';
import {quizFor,isQuiz} from './quiz.js';
const allowed=new Set(SONG_TITLES);
const limit=(n,max)=>Number.isFinite(Number(n))?Math.max(0,Math.min(max,Math.floor(Number(n)))):0;
export const LAST_RESULT_KEY='oshi-song-rush-last-result-v2';
export const RESULT_FILENAME='kyokumei-rush-result.png';
const maximumBlocks=SONG_TITLES.map(t=>Array.from(songKey(t)).length).sort((a,b)=>b-a);
// The bound only rejects impossible payloads; this client-only game cannot authenticate a score.
export function plausibleSharedResult(raw){
 if(!raw||![raw.score,raw.found,raw.maxCombo].every(Number.isSafeInteger))return false;
 const {score,found,maxCombo}=raw;if(found<0||found>SONG_TITLES.length||maxCombo<0||maxCombo>found)return false;
 if(found===0)return score===0&&maxCombo===0;
 if(maxCombo===0||score<found*60)return false;
 const ceiling=maximumBlocks.slice(0,found).reduce((total,blocks)=>total+points('',maxCombo,blocks),0);
 return score<=ceiling;
}
export function normalizeResult(raw={}){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 if(![raw.score,raw.found,raw.maxCombo].every(n=>typeof n==='number'&&Number.isFinite(n)))return null;
 const found=limit(raw.found,SONG_TITLES.length),songs=Array.isArray(raw.songs)?[...new Set(raw.songs.filter(x=>typeof x==='string'&&allowed.has(x)))].slice(0,Math.min(found,3)):[];
 const entryMap=new Map();if(Array.isArray(raw.entries))for(const e of raw.entries){if(e&&typeof e.name==='string'&&allowed.has(e.name)&&!entryMap.has(e.name))entryMap.set(e.name,{name:e.name,combo:limit(e.combo,found),earned:limit(e.earned,9999999)});if(entryMap.size>=found)break}
 const entries=found?[...entryMap.values()].slice(0,found):[];
 const result={score:limit(raw.score,9999999),maxCombo:limit(raw.maxCombo,found),found,completed:found===SONG_TITLES.length,songs,entries,mode:'song',title:'曲名ラッシュ',unit:'曲'};
 // Kept with the result so the save page, which has no full song list, draws the same question.
 return {...result,quiz:isQuiz(raw.quiz)?raw.quiz:quizFor(result)};
}
export function resultPageURL(result,base){
 const u=new URL('./card.html',base);const r=normalizeResult(result);if(!r)throw Error('Invalid result');u.hash=encodeURIComponent(JSON.stringify({score:r.score,maxCombo:r.maxCombo,found:r.found,songs:r.songs,quiz:r.quiz}));return u.toString();
}
// Posts link to play.html, a copy of the game without link-card metadata (made by build:pages).
// X cannot attach an image while a link card is shown, and the result image is the point of the post.
export function playURL(base){const u=new URL('./play.html',base);u.search='';u.hash='';return u.toString()}
export function siteLabel(base){const u=new URL('./',base);return (u.host+u.pathname).replace(/\/$/,'')}
export function shareText(result){
 const r=normalizeResult(result);if(!r)throw Error('Invalid result');
 const title=titleFor(r);
 return '曲名ラッシュ、今回のポジションは「'+title.name+'」！\n'+r.score.toLocaleString('ja-JP')+'点・'+r.found+'曲・最大'+r.maxCombo+'コンボ\n\n画像のブロックを並べかえると、AKB48の何の曲？\n#曲名ラッシュ';
}
export function xPostURL(result,base){
 const u=new URL('https://x.com/intent/post');u.searchParams.set('text',shareText(result)+'\n'+playURL(base));return u.toString();
}
export function decodeResultHash(hash){
 if(typeof hash!=='string'||hash.length>4096||hash.length<2)return null;
 try{const raw=JSON.parse(decodeURIComponent(hash.replace(/^#/,'')));if(!plausibleSharedResult(raw))return null;return normalizeResult({...raw,entries:[]})}catch{return null}
}
export function fileFromDataURL(dataURL){
 if(typeof dataURL!=='string'||!dataURL.startsWith('data:image/png;base64,'))throw Error('PNG image not available');
 const bytes=atob(dataURL.slice('data:image/png;base64,'.length)),array=new Uint8Array(bytes.length);
 for(let i=0;i<bytes.length;i++)array[i]=bytes.charCodeAt(i);
 return new File([array],RESULT_FILENAME,{type:'image/png'});
}
export function getResultFile(canvas){
 const dataURL=canvas.toDataURL('image/png');
 if(!dataURL.startsWith('data:image/png;base64,'))throw Error('PNG image not available');
 let file=null,downloadURL=dataURL;
 try{file=fileFromDataURL(dataURL);downloadURL=URL.createObjectURL(file)}catch{}
 // The active object URL is retained; retire only obsolete media after a generous grace period.
 return {dataURL,file,downloadURL};
}
export function canShareImage(file,nav=globalThis.navigator){try{return Boolean(file&&nav?.share&&nav?.canShare?.({files:[file]}))}catch{return false}}
export function readLastResult(storage){try{return normalizeResult(JSON.parse((storage??globalThis.localStorage).getItem(LAST_RESULT_KEY)))}catch{return null}}
export function writeLastResult(result,storage){try{(storage??globalThis.localStorage).setItem(LAST_RESULT_KEY,JSON.stringify(normalizeResult(result)))}catch{}}

export function retireResultFile(media,schedule=globalThis.setTimeout,revoke=url=>URL.revokeObjectURL(url)){
 const url=media?.downloadURL;
 if(typeof url==='string'&&url.startsWith('blob:'))schedule(()=>{try{revoke(url)}catch{}},60000);
}
