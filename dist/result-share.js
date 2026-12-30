import {verifyReplay} from './replay.js';
import {titleFor} from './titles.js';
export const LAST_RESULT_KEY='oshi-song-rush-last-result-v3';
export const RESULT_FILENAME='kyokumei-rush-result.png';
// Every result comes from verifyReplay(), and only its record is ever put in a URL or saved.
export function resultPageURL(result,base){
 const u=new URL('./card.html',base);if(!result?.replay)throw Error('Invalid result');u.search='';u.hash='r='+result.replay;return u.toString();
}
// Posts link to play.html, a copy of the game without link-card metadata (made by build:pages).
// X cannot attach an image while a link card is shown, and the result image is the point of the post.
// With a result, the link carries its record: whoever opens it sees the recalculated score and can play the same board.
export function playURL(base,result){const u=new URL('./play.html',base);u.search='';u.hash=result?.replay?'r='+result.replay:'';return u.toString()}
export function siteLabel(base){const u=new URL('./',base);return (u.host+u.pathname).replace(/\/$/,'')}
export function shareText(result){
 const r=result,title=titleFor(r);
 return '曲名ラッシュ、今回のポジションは「'+title.name+'」！\n'+r.score.toLocaleString('ja-JP')+'点・'+r.found+'曲・最大'+r.maxCombo+'コンボ\n\n画像のブロックを並べかえると、AKB48の何の曲？\n#曲名ラッシュ';
}
export const postText=(result,base)=>shareText(result)+'\n同じ盤面に挑戦：'+playURL(base,result);
export function xPostURL(result,base){
 const u=new URL('https://x.com/intent/post');u.searchParams.set('text',postText(result,base));return u.toString();
}
export function decodeResultHash(hash){return typeof hash==='string'&&hash.startsWith('#r=')?verifyReplay(hash.slice(3)):null}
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
export function readLastResult(storage){try{return verifyReplay((storage??globalThis.localStorage).getItem(LAST_RESULT_KEY))}catch{return null}}
export function writeLastResult(result,storage){try{const s=storage??globalThis.localStorage;s.setItem(LAST_RESULT_KEY,result.replay);s.removeItem('oshi-song-rush-last-result-v2')}catch{}}

export function retireResultFile(media,schedule=globalThis.setTimeout,revoke=url=>URL.revokeObjectURL(url)){
 const url=media?.downloadURL;
 if(typeof url==='string'&&url.startsWith('blob:'))schedule(()=>{try{revoke(url)}catch{}},60000);
}
