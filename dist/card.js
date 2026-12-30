import {createResultImage,fontsReady} from './result.js';
import {quizBlocks} from './quiz.js';
import {decodeResultHash,getResultFile,RESULT_FILENAME,canShareImage,siteLabel} from './result-share.js';
const $=id=>document.getElementById(id);
try{
 await fontsReady;
 const result=decodeResultHash(location.hash);
 if(!result)throw Error('Invalid result');
 const media=getResultFile(createResultImage(result.replay,{site:siteLabel(location.href)}));
 const img=$('pagePoster');img.src=media.dataURL;
 img.alt='スコア '+result.score.toLocaleString('ja-JP')+'点、最大コンボ '+result.maxCombo+'連、見つけた曲 '+result.found+'曲。クイズ「並べかえると、何の曲？」'+quizBlocks(result.quiz).join('、');
 const download=document.createElement('a');download.className='primary action-link';download.href=media.downloadURL;download.download=RESULT_FILENAME;download.id='downloadCard';download.textContent='画像を保存';
 download.addEventListener('click',()=>{$('pageStatus').textContent='保存が始まらない場合は画像を長押ししてください。'});
 $('pageActions').append(download);
 if(media.downloadURL!==media.dataURL){const alt=document.createElement('a');alt.href=media.dataURL;alt.download=RESULT_FILENAME;alt.className='secondary action-link';alt.textContent='別の方法で保存';$('pageActions').append(alt)}
 if(canShareImage(media.file)){
  const share=document.createElement('button');share.className='secondary';share.type='button';share.textContent='画像を共有';
  share.addEventListener('click',async()=>{try{await navigator.share({files:[media.file],title:'曲名ラッシュ'})}catch(e){if(e.name!=='AbortError')$('pageStatus').textContent='共有できませんでした。画像を長押しして保存してください。'}});$('pageActions').append(share);
 }
 $('pageResult').hidden=false;
}catch{$('pageError').hidden=false}
