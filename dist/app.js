import {SIZE,ROUND_SECONDS,COMBO_SECONDS,COMBO_MS,multiplier} from './engine.js';
import {SONG_TITLES,SONGS_AS_OF,SONGS_SOURCE} from './songs.js';
import {createResultImage,fontsReady} from './result.js';
import {titleFor,promotion} from './titles.js';
import {quizBlocks} from './quiz.js';
import {newRound,replayCode,verifyReplay} from './replay.js';
import {GameAudio,canVibrate} from './audio.js';
import {getResultFile,canShareImage,resultPageURL,RESULT_FILENAME,readLastResult,writeLastResult,retireResultFile,siteLabel,postText,xPostURL,decodeResultHash} from './result-share.js';
const $=id=>document.getElementById(id), fmt=n=>n.toLocaleString('ja-JP');
const el=(tag,cls,content)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e};
const btn=(cls,label,action)=>{const e=el('button',cls,label);e.type='button';e.addEventListener('click',action);return e};
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const stage=document.querySelector('.stage-frame');
const timeStat=document.querySelector('.time-stat');
const track=document.querySelector('.timer-track'),comboTrack=document.querySelector('.combo-track');
const slots=document.querySelector('.slots');
for(let i=0;i<SIZE*SIZE;i++)slots.append(el('div','slot'));
// First release is song-only. The reusable engine remains independent of its dataset.
const config={title:'曲名ラッシュ',entries:SONG_TITLES,unit:'曲',noun:'曲名',history:'見つけた曲',glyph:'曲',tagline:'90秒でシングル表題曲を見つけよう。',description:'AKB48の歴代シングル表題曲を作ろう。',ready:'曲名が完成すると自動で正解！',done:'全曲発見！',file:'kyokumei-rush-result.png'},sound=new GameAudio();
// A post links to the record of its round. Opening it shows the recalculated score and offers the same board.
const linked=location.hash.startsWith('#r='),rival=linked?decodeResultHash(location.hash):null;
let versus=false;
const newGame=()=>newRound(versus?rival.seed:crypto.getRandomValues(new Uint32Array(1))[0]);
let game=newGame(),state='idle',selected=[],deadline=0,lockedUntil=0,clock=0,roundToken=0,lastSecond=-1,callTimeout=0,toastTimeout=0,dialogKind='',lastResult=readLastResult();
const tileNodes=new Map();
const DROP_SETTLE_MS=300;
let settleTimer=0,previousMedia=null;
function settleBoard(){
 clearTimeout(settleTimer);const delay=motion.matches?0:DROP_SETTLE_MS;lockedUntil=performance.now()+delay;
 $('board').classList.toggle('settling',delay>0);$('board').setAttribute('aria-busy',String(delay>0));
 if(delay)settleTimer=setTimeout(()=>{
 $('board').classList.remove('settling');$('board').setAttribute('aria-busy','false');
 },delay);
}
function releaseBoard(){clearTimeout(settleTimer);lockedUntil=0;$('board').classList.remove('settling');$('board').setAttribute('aria-busy','false')}
function position(node,i){node.style.setProperty('--r',Math.floor(i/SIZE));node.style.setProperty('--c',i%SIZE)}
const hueOf=id=>'hue'+(Number(id.slice(1))*7%3);
let soundedId=null;
// Squash and sound start on touch, so the block answers the finger. Selection itself stays on click.
function pressable(node,id){
 const release=wobble=>{if(!node.classList.contains('press'))return;node.classList.remove('press');if(wobble&&!motion.matches)animateClass(node,'jelly')};
 node.addEventListener('pointerdown',e=>{
  soundedId=null;if(e.button||state!=='playing'||performance.now()<lockedUntil)return;
  node.classList.remove('enter','jelly');node.classList.add('press');
  const off=selected.includes(id);if(!off&&selected.length>=game.maxLength)return;
  sound.tap(selected.length,off);soundedId=id;
 });
 node.addEventListener('pointerup',()=>release(true));
 for(const type of ['pointerleave','pointercancel'])node.addEventListener(type,()=>{if(node.classList.contains('press')){soundedId=null;release(true)}});
}
function makeTile(t){
 const node=btn('tile '+hueOf(t.id),'',()=>choose(t.id));pressable(node,t.id);node.dataset.id=t.id;node.dataset.char=t.ch;node.dataset.length=Array.from(t.ch).length;
 node.append(el('span','glyph',t.ch));node.setAttribute('aria-label',t.ch);node.setAttribute('aria-pressed','false');return node;
}
function drawBoard({animate=false,old=[],removed=[]}={}){
 const current=new Set(game.board.filter(Boolean).map(t=>t.id));
 const removeSet=new Set(removed);
 for(const [id,node] of tileNodes){
  if(current.has(id))continue;
  if(removeSet.has(id)&&!motion.matches){
   const i=old.findIndex(t=>t?.id===id);
   if(i>=0){const burst=el('span','burst-tile '+hueOf(id),old[i].ch);burst.style.setProperty('--delay',removed.indexOf(id)*28+'ms');position(burst,i);$('boardEffects').append(burst);setTimeout(()=>burst.remove(),380+removed.length*28)}
  }
  node.remove();tileNodes.delete(id);
 }
 game.board.forEach((t,i)=>{
  if(!t)return;
  let node=tileNodes.get(t.id);
  if(!node){
   node=makeTile(t);tileNodes.set(t.id,node);
   if(animate&&!motion.matches){node.classList.add('enter');node.style.setProperty('--delay',((i%SIZE)*12)+'ms');node.addEventListener('animationend',()=>node.classList.remove('enter'),{once:true})}
   position(node,i);$('tileLayer').append(node);
  }else position(node,i);
  node.disabled=state!=='playing';
 });
}
function feedback(msg,tone=''){$('feedback').className='feedback'+(tone?' '+tone:'');$('feedback').textContent=msg}
function drawSelection(){
 for(const node of tileNodes.values()){
  const i=selected.indexOf(node.dataset.id);node.classList.toggle('selected',i>=0);node.setAttribute('aria-pressed',String(i>=0));
  node.querySelector('.order')?.remove();if(i>=0)node.append(el('span','order',String(i+1)));
 }
 const answer=$('answerSlots');answer.replaceChildren();
 selected.forEach(id=>{const t=game.lookup(id);if(t)answer.append(el('span','answer-char '+hueOf(id),t.ch))});
 if(!selected.length)answer.append(el('span','answer-placeholder','順番にタップしよう'));
 $('selectionCount').textContent=selected.length+'個';
 if(selected.length)answer.scrollLeft=answer.scrollWidth;
 $('undoBtn').disabled=$('clearBtn').disabled=state!=='playing'||!selected.length;
}
function historyNode(item){
 const node=el('div','found-item'),desc=el('div');desc.append(el('strong','',item.name));
 if(item.combo>1)desc.append(el('small','',item.combo+' COMBO'));
 node.append(desc,el('b','','+'+fmt(item.earned)));return node;
}
function fillHistory(node){
 node.replaceChildren();
 if(!game.found.length){const empty=el('div','empty-found');empty.append(el('span','empty-star','✧'),el('p','','見つけた'+config.unit+'がここに並びます。'));node.append(empty)}
 else for(const item of [...game.found].reverse())node.append(historyNode(item));
}
function drawHistory(){
 $('foundCount').textContent=game.found.length;$('foundRatio').textContent=game.found.length+' / '+config.entries.length;
 $('foundFill').style.width=(100*game.found.length/config.entries.length)+'%';fillHistory($('foundList'));
}
function drawHUD(){
 $('score').textContent=fmt(game.score);$('combo').replaceChildren(document.createTextNode(game.combo),el('small','','連'));
 $('shuffleLeft').textContent=game.shuffles;
 $('shuffleBtn').disabled=state!=='playing'||!game.shuffles;$('restartBtn').disabled=state!=='playing';
 stage.classList.toggle('combo-live',game.combo>=3);stage.classList.toggle('fever',game.combo>=5);
 document.body.classList.toggle('fever',game.combo>=5);
}
function drawTime(seconds,ratio=seconds/ROUND_SECONDS){
 const s=Math.max(0,Math.ceil(seconds));if(s!==lastSecond){lastSecond=s;
  $('time').replaceChildren(document.createTextNode(String(Math.floor(s/60)).padStart(2,'0')),el('span','',':'),document.createTextNode(String(s%60).padStart(2,'0')));
  track.setAttribute('aria-valuenow',s);timeStat.classList.toggle('danger',state==='playing'&&s<=10);
 }
 $('timeFill').style.width=(Math.max(0,Math.min(1,ratio))*100)+'%';
}
function drawCombo(now=performance.now(),reset=false){
 const running=state==='playing'&&game.combo>0,remaining=running?game.comboRemaining(now):0;
 const window=$('comboWindow'),fill=$('comboFill'),hint=$('comboHint'),time=$('comboTime');
 window.classList.toggle('active',running);window.classList.toggle('urgent',running&&remaining<=3000);
 const seconds=running?remaining/1000:0, displayed=running?Math.ceil(seconds*10)/10:game.found.length?0:COMBO_SECONDS;
 const label=displayed.toFixed(1);
 if(time.firstChild?.textContent!==label)time.replaceChildren(document.createTextNode(label),el('span','','秒'));
 const msg=running?'次の正解は得点'+multiplier(game.combo+1)+'倍':state==='ended'?'ゲーム終了':game.found.length?'次の正解からコンボ再スタート':'1曲正解するとスタート';
 if(hint.textContent!==msg)hint.textContent=msg;
 comboTrack.setAttribute('aria-valuenow',String(Math.ceil(seconds*10)/10));
 if(reset){fill.style.transition='none';fill.style.width=(remaining/COMBO_MS*100)+'%';void fill.offsetWidth;fill.style.transition=''}else fill.style.width=(remaining/COMBO_MS*100)+'%';
}
function refresh(animate=false){drawBoard({animate});drawSelection();drawHUD();drawHistory();drawCombo(performance.now(),true)}
function stillPlaying(){
 if(state!=='playing')return false;
 const now=performance.now();if(now>=deadline){endGame();return false}
 if(game.expireCombo(now)){drawHUD();drawCombo(now);feedback('コンボが途切れました。次の正解から再スタート！','bad')}
 return now>=lockedUntil;
}
function choose(id){
 if(!stillPlaying())return;
 const now=performance.now();if(now>=deadline){endGame();return}
 const token=game.lookup(id);if(!token)return;
 const idx=selected.indexOf(id),sounded=soundedId===id;soundedId=null;
 if(idx>=0){if(!sounded)sound.tap(0,true);selected.splice(idx,1);drawSelection();feedback('');return}
 if(selected.length>=game.maxLength){feedback('これ以上は選べません。1つ戻すか、クリアしよう。','bad');return}
 // Keyboard and assistive input arrive as a click only.
 if(!sounded){sound.tap(selected.length);const tile=tileNodes.get(id);if(tile&&!motion.matches)animateClass(tile,'jelly')}
 selected.push(id);
 const old=game.board.slice(),result=game.submit(selected,now);
 if(result.type==='correct'){
  selected=[];settleBoard();
  drawBoard({animate:true,old,removed:result.removed});drawSelection();drawHUD();drawHistory();drawCombo(now,true);
  celebrate(result.item,result.refreshed);sound.correct(result.item.combo);
  if(result.done)endGame(true);
 }else{
  drawSelection();
  if(result.type==='duplicate')feedback('「'+result.name+'」はもう見つけた曲です。','bad');
  else feedback('');
 }
}
function clearSelection(){if(!stillPlaying())return;sound.tap(0,true);selected=[];drawSelection();feedback('')}
function undo(){if(!stillPlaying()||!selected.length)return;sound.tap(0,true);selected.pop();drawSelection();feedback('')}
function shuffle(){
 if(!stillPlaying()||!game.shuffle(performance.now()))return;
 sound.play('drop',{volume:.8});selected=[];settleBoard();drawBoard({animate:true});drawSelection();drawHUD();feedback('ブロックをシャッフルしました。');
}
function animateClass(node,cls){node.classList.remove(cls);void node.offsetWidth;node.classList.add(cls)}
function celebrate(item,refreshed){
 const up=promotion(game.score-item.earned,game.score);
 feedback(item.name+'　+'+fmt(item.earned)+'点'+(item.combo>1?' · '+item.combo+' COMBO':'')+(up?' · '+up:refreshed?' · ブロック入れ替え':''),'good');
 $('scoreDelta').textContent='+'+fmt(item.earned);animateClass($('scoreDelta'),'burst');animateClass($('stageFlash'),'flash');
 $('callLabel').textContent=up||(item.combo>1?item.combo+' COMBO':'SONG FOUND!');
 $('callName').textContent=item.name;$('callScore').textContent='+'+fmt(item.earned)+'  ×'+multiplier(item.combo);
 $('correctCall').classList.toggle('promoted',Boolean(up));animateClass($('correctCall'),'show');clearTimeout(callTimeout);callTimeout=setTimeout(()=>$('correctCall').classList.remove('show'),up?950:650);
 burstParticles(item.combo);
}
let particles=[],fxFrame=0,prevFrame=0;
const fx=$('fx'),ctx=fx.getContext('2d');
function resizeFX(){const d=Math.min(1.5,devicePixelRatio||1);fx.width=Math.round(innerWidth*d);fx.height=Math.round(innerHeight*d);ctx.setTransform(d,0,0,d,0,0)}
resizeFX();addEventListener('resize',resizeFX);
function burstParticles(combo){
 if(motion.matches)return;
 const bounds=$('board').getBoundingClientRect(),n=combo>=5?48:combo>=3?28:13;
 for(let i=0;i<n;i++){const angle=Math.random()*Math.PI*2,s=40+Math.random()*210;particles.push({x:bounds.left+bounds.width/2+(Math.random()-.5)*bounds.width*.45,y:bounds.top+bounds.height*.52+(Math.random()-.5)*bounds.height*.32,vx:Math.cos(angle)*s,vy:Math.sin(angle)*s-40,life:.34+Math.random()*.48,age:0,size:1.5+Math.random()*3,color:['#f9c3ff','#acadff','#ffedc9'][i%3]})}
 particles=particles.slice(-140);if(!fxFrame){prevFrame=performance.now();fxFrame=requestAnimationFrame(drawParticles)}
}
function drawParticles(now){
 const dt=Math.min(.04,(now-prevFrame)/1000);prevFrame=now;ctx.clearRect(0,0,innerWidth,innerHeight);
 particles=particles.filter(p=>p.age<p.life);for(const p of particles){p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=95*dt;ctx.globalAlpha=Math.max(0,1-p.age/p.life);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill()}
 ctx.globalAlpha=1;fxFrame=particles.length?requestAnimationFrame(drawParticles):0;
}
const closeDialog=()=>$('dialog').open&&$('dialog').close();
function openDialog(title,kind){
 dialogKind=kind;$('dialog').dataset.kind=kind;$('dialogTitle').textContent=title;$('dialogBody').replaceChildren();$('dialogClose').hidden=false;
 if(!$('dialog').open)$('dialog').showModal();return $('dialogBody');
}
function start(sameBoard){
 versus=sameBoard===true&&Boolean(rival);
 sound.setPlaying(false);sound.cancelEffects();void sound.unlock();
 closeDialog();clearInterval(clock);const token=++roundToken;state='countdown';selected=[];game=newGame();for(const node of tileNodes.values())node.remove();tileNodes.clear();releaseBoard();
 $('startOverlay').hidden=false;$('startCard').hidden=true;$('countdown').hidden=false;drawTime(ROUND_SECONDS);refresh();feedback(config.ready);
 let n=3;function step(){if(token!==roundToken)return;if(n>0){$('countdown').textContent=n--;animateClass($('countdown'),'pop');setTimeout(step,700);return}
  state='playing';sound.setPlaying(true);$('startOverlay').hidden=true;$('countdown').hidden=true;game.origin=performance.now();deadline=game.origin+ROUND_SECONDS*1000;lastSecond=-1;refresh();tick();clock=setInterval(tick,80);
 }step();
}
function tick(){if(state!=='playing')return;const now=performance.now(),remain=(deadline-now)/1000;if(remain<=0){endGame();return}drawTime(remain);if(game.expireCombo(now)){drawHUD();feedback('コンボが途切れました。次の正解から再スタート！','bad')}drawCombo(now)}
function endGame(completed=false){
 if(state!=='playing')return;state='ended';sound.setPlaying(false);sound.finish();clearInterval(clock);selected=[];releaseBoard();drawTime(completed?Math.max(0,(deadline-performance.now())/1000):0);
 lastResult=verifyReplay(replayCode(game));writeLastResult(lastResult);$('lastResultBtn').hidden=false;
 refresh();feedback(completed?config.done:'タイムアップ！','good');showResult(lastResult,true);
}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$('toast').classList.remove('show'),2200)}
async function copyResult(text,label='結果をコピーしました。'){
 const announce=msg=>{const status=$('resultSaveStatus');if(status)status.textContent=msg;else toast(msg)};try{await navigator.clipboard.writeText(text);announce(label)}catch{if(dialogKind!=='result'||!$('dialog').open)return;const old=$('dialogBody').querySelector('.share-copy');old?.remove();const area=el('textarea','share-copy');area.setAttribute('aria-label','コピーする文章・URL');area.value=text;area.readOnly=true;$('dialogBody').append(area);area.focus();area.select();announce('文章を選択しました。コピーしてください。')}
}
function showResult(raw,live=false){
 const result=verifyReplay(raw?.replay);if(!result)return;
 if(previousMedia){retireResultFile(previousMedia);previousMedia=null}
 const body=openDialog('今回の結果','result');
 const text=postText(result,location.href),title=titleFor(result);
 const layout=el('div','result-layout'),visual=el('div','result-visual'),actions=el('div','result-actions');
 const sr=el('p','sr-only','スコア '+fmt(result.score)+'点、最大コンボ '+result.maxCombo+'連、見つけた曲 '+result.found+'曲');
 body.append(sr);layout.append(visual,actions);body.append(layout);
 let media;
 try{
  media=getResultFile(createResultImage(result.replay,{site:siteLabel(location.href)}));previousMedia=media;
  const img=el('img','result-poster');img.alt='曲名ラッシュ：スコア '+fmt(result.score)+'点、'+result.maxCombo+'コンボ、'+result.found+'曲。クイズ「並べかえると、何の曲？」'+quizBlocks(result.quiz).join('、');img.src=media.dataURL;img.draggable=false;
  visual.append(img);
 }catch{visual.append(el('p','save-warning','画像を生成できませんでした。保存用ページで再表示できます。'))}
 const summary=el('div','result-brief');summary.append(el('span','result-eyebrow',title.name),el('strong','result-mini-score',fmt(result.score)),el('div','result-mini-stats',result.maxCombo+'コンボ  ・  '+result.found+'曲'));actions.append(summary);
 if(live&&versus){
  const gap=result.score-rival.score,box=el('p','versus '+(gap>0?'win':gap<0?'lose':'draw'));
  box.append(el('strong','',gap>0?'勝ち！':gap<0?'あと少し！':'引き分け！'),document.createTextNode('相手 '+fmt(rival.score)+'点・あなた '+fmt(result.score)+'点'+(gap?'（'+fmt(Math.abs(gap))+'点差）':'')));actions.append(box);
 }
 if(title.goal)actions.append(el('p','next-title',title.goal));
 const primaryActions=el('div','poster-buttons');actions.append(primaryActions);
 const pageURL=resultPageURL(result,location.href);
 if(media?.dataURL){
  const save=el('a','primary action-link','画像を保存');save.href=media.downloadURL;save.download=RESULT_FILENAME;save.id='saveResultImage';
  save.addEventListener('click',()=>{$('resultSaveStatus').textContent='保存が始まらない場合は、下の保存用ページまたは画像の長押しをお試しください。'});primaryActions.append(save);
  if(canShareImage(media.file)){
   primaryActions.append(btn('secondary','画像を共有',async()=>{try{await navigator.share({files:[media.file],title:config.title,text})}catch(e){if(e.name!=='AbortError'){const status=$('resultSaveStatus');if(status)status.textContent='端末の共有が利用できません。画像の長押しまたは保存用ページをお試しください。'}}}));
  }
 }
 const post=el('a','secondary action-link x-post','Xに投稿');post.href=xPostURL(result,location.href);post.target='_blank';post.rel='noopener noreferrer';primaryActions.append(post);
 const other=el('div','result-other-actions');other.append(btn('secondary','結果をコピー',()=>copyResult(text)),btn('primary replay-btn',versus?'同じ盤面でもう一度':'もう一度遊ぶ',()=>start(versus)));actions.append(other);
 const fallback=el('div','save-fallback');fallback.append(el('p','save-note','Xに投稿するときは、先に画像を保存して、投稿画面で付けてください。'));fallback.append(el('p','save-note','スマホで保存できないときは、画像を長押しするか、保存用ページを開いてください。'));const status=el('p','save-status');status.id='resultSaveStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');fallback.append(status);
 const page=el('a','save-page-link','保存用ページを開く');page.href=pageURL;page.target='_blank';page.rel='noopener noreferrer';fallback.append(page);
 const copy=btn('plain-link','保存用URLをコピー',()=>copyResult(pageURL,'保存用URLをコピーしました。Chromeなどで開けます。'));fallback.append(copy);
 if(media?.downloadURL&&media.downloadURL!==media.dataURL){const alt=el('a','save-page-link alternate-download','別の方法で保存');alt.href=media.dataURL;alt.download=RESULT_FILENAME;fallback.append(alt)}
 actions.append(fallback);
 const answer=el('details','result-track-details');answer.append(el('summary','','画像のクイズの答えを見る'),el('p','quiz-answer','答えは「'+result.quiz+'」。返信がきたら答え合わせに使ってください。'));body.append(answer);
 if(result.entries.length){const details=el('details','result-track-details');details.append(el('summary','','見つけた曲をすべて見る（'+result.found+'曲）'));const found=el('div','found-list result-list');for(const item of result.entries)found.append(historyNode(item));details.append(found);body.append(details)}
}
function help(){
 const body=openDialog('遊び方','help');
 const first=['曲','90秒で曲名を作る','1〜3文字のブロックを曲名の順にタップ。メジャー1st〜68thの表題曲（両A面を含む・34thを除く）を収録。空白や記号は省略します。'];
 for(const [symbol,title,detail] of [first,['⚡','10秒以内に次の'+config.noun+'を完成','正解から10秒以内に次の'+config.noun+'を作るとコンボが続きます。正解するたびに残り時間は10秒に戻ります。間に合わないとコンボは0になりますが、得点は減りません。'],['×3','コンボでハイスコアを狙う','2連で1.5倍、3連で2倍、4連で2.5倍、5連以上で3倍。使用ブロックが多い曲の得点は高くなります。'],['⤨','行き詰まったらシャッフル','各ゲーム2回まで。']]){
  const row=el('div','rule-row'),desc=el('div');desc.append(el('strong','',title),el('small','',detail));row.append(el('span','rule-glyph',symbol),desc);body.append(row);
 }
 if(state==='playing')body.append(el('p','dialog-note','遊び方を表示中も時間は進みます。別のアプリ・タブに切り替えてもタイマーは止まりません。'));
 body.append(btn('primary full-btn','閉じる',closeDialog));
}
function history(){
 const body=openDialog(config.history+' ('+game.found.length+' / '+config.entries.length+')','history');
 if(state==='playing')body.append(el('p','dialog-note','一覧を表示中も時間は進みます。'));
 const node=el('div','found-list');fillHistory(node);body.append(node);
}
function terms(){
 const body=openDialog('利用・プライバシー','terms');
 body.append(el('p','','曲名パズルは'+SONGS_AS_OF.replaceAll('-','/')+'時点のメジャーシングル1st〜68th表題曲・全'+SONG_TITLES.length+'曲。両A面は個別収録。34thは曲名が長いため対象外です。記号・空白はブロックから省略し、正解時には正式表記で表示します。'),el('p','','有志による非公式ファンゲームで、AKB48およびその運営・所属事務所とは関係ありません。公式の写真・ロゴ・楽曲音源・歌詞は使用していません。効果音とBGMはオリジナルの生成音源です。'),el('p','','ログインや通信によるランキングはありません。前回の結果・音量設定はこのブラウザ内に保存され、他端末・他のブラウザとは同期しません。ブラウザのデータ消去などで記録は失われる場合があります。「研究生」「選抜メンバー」「センター」などのポジションは点数に応じたゲーム内の称号で、実在のメンバーや活動とは関係ありません。スコア画像・保存用URLは端末で生成され、認証済みの記録ではありません。共有は利用者ご自身で行います。'),el('p','','このゲームは氏名やメールアドレスの入力、広告・独自のアクセス解析、スコアのサーバー送信を行いません。公開先のGitHub Pagesでは、セキュリティ確保のためアクセス元IPアドレスがGitHubに記録・保存されます。保存用URLの断片にはスコアと一部曲名が含まれます。'));
 for(const [label,href] of [['公式ディスコグラフィー',SONGS_SOURCE],['GitHubプライバシーステートメント','https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement']]){const source=el('a','info-link',label);source.href=href;source.target='_blank';source.rel='noopener noreferrer';const row=el('div','source-link');row.append(source);body.append(row)}

}
function applyMode(){
 document.title=config.title+' | 90秒の曲名パズル';
 $('brandTitle').textContent=config.title;
 $('brandTagline').textContent='AKB48の曲で遊ぶ非公式パズル';$('brandLink').setAttribute('aria-label',config.title+' ホーム');
 $('startDescription').textContent='AKB48のシングル曲で遊ぶ非公式パズル（全'+config.entries.length+'曲）';
 $('selectionLabel').textContent='選んだブロック';
 $('answerSlots').setAttribute('aria-label','選んだブロック');document.querySelector('.game-area').setAttribute('aria-label','曲名パズル');
 $('undoBtn').setAttribute('aria-label','1ブロック戻す');$('undoBtn').title='1ブロック戻す';
 $('foundUnit').textContent=config.unit;$('historyHeading').textContent=config.history;
 $('ruleOneTitle').textContent='曲名を作る';$('ruleOneCopy').textContent='1〜3文字のブロックを順番にタップ。曲名が完成すると正解。';
 $('ruleTwoCopy').textContent='正解から10秒以内に次の'+config.noun+'を作るとコンボが続く。';
 const url=new URL(location.href);url.searchParams.delete('mode');if(!rival)url.hash='';
 window.history.replaceState(null,'',url.href);url.hash='';$('brandLink').href=url.href;
}
function askRestart(){
 if(state!=='playing')return;const body=openDialog('ゲームをやり直す？','restart');
 body.append(el('p','','ここまでのスコアと見つけた曲は消えます。この画面を開いている間も時間は進みます。'));
 const row=el('div','dialog-actions');row.append(btn('secondary','続ける',closeDialog),btn('primary','やり直す',()=>start(versus)));body.append(row);
}
function soundHUD(){
 const enabled=!sound.settings.muted&&(sound.settings.effects>0||sound.settings.bgm>0);
 $('soundToggle').setAttribute('aria-pressed',String(enabled));
 $('soundToggle').setAttribute('aria-label',enabled?'サウンドを消音':'サウンドを有効にする');
 $('soundStatus').textContent=enabled?'音 ON':'音 OFF';
}
function audioSettings(){
 const body=openDialog(canVibrate()?'音と振動の設定':'音量設定','audio');
 body.append(el('p','audio-intro','効果音とBGMの音量を別々に調整できます。'));
 for(const [key,label,description] of [['effects','効果音','タップ・正解・落下の音'],['bgm','BGM','ゲーム中の静かな音楽']]){
  const wrap=el('div','volume-row'), head=el('div','volume-head'),title=el('label','',label),number=el('output','',sound.settings[key]+'%'),range=el('input','volume-slider');
  range.type='range';range.id='volume-'+key;range.min='0';range.max='100';range.step='1';range.value=String(sound.settings[key]);title.htmlFor=range.id;
  range.setAttribute('aria-label',label+'の音量');number.htmlFor=range.id;
  range.addEventListener('input',()=>{sound.update({[key]:Number(range.value)});number.textContent=range.value+'%';soundHUD()});
  range.addEventListener('change',()=>{if(key==='effects')sound.tap()});
  head.append(title,number);wrap.append(head,range,el('small','',description));body.append(wrap);
 }
 if(canVibrate()){
  const row=el('label','volume-row vibration-row'),words=el('span'),box=el('input','vibration-switch');
  words.append(el('strong','','振動'),el('small','','タップと正解に合わせて震えます。音がOFFでも動きます。'));
  box.type='checkbox';box.id='vibrationSwitch';box.checked=sound.settings.vibration;box.setAttribute('role','switch');
  box.addEventListener('change',()=>{sound.update({vibration:box.checked});sound.vibrate(30)});row.append(words,box);body.append(row);
 }
 if(state==='playing')body.append(el('p','dialog-note','設定中も時間は進みます。'));
 const sample=btn('secondary full-btn','効果音を試聴する',async()=>{if(sound.settings.muted){sound.update({muted:false});soundHUD()}const ok=await sound.unlock();if(!ok){toast('音声を利用できません。');return}if(sound.settings.effects===0){toast('効果音の音量を上げてください。');return}sound.tap();sound.play('tap',{delay:.2,rate:1.04});sound.play('match',{delay:.5});sound.play('drop',{delay:1.65,volume:.8})});
 body.append(sample,btn('primary full-btn','閉じる',closeDialog));
}
$('soundToggle').addEventListener('click',()=>{const on=sound.settings.muted||(sound.settings.effects===0&&sound.settings.bgm===0);sound.update(on?{muted:false,...(sound.settings.effects===0&&sound.settings.bgm===0?{effects:70,bgm:12}:{})}:{muted:true});soundHUD();if(on)void sound.unlock()});
$('audioSettings').addEventListener('click',()=>{void sound.unlock();audioSettings()});
$('lastResultBtn').hidden=!lastResult;$('lastResultBtn').addEventListener('click',()=>{if(lastResult)fontsReady.then(()=>showResult(lastResult))});
if(rival){
 $('startCard').classList.add('has-rival');$('rival').hidden=false;$('rivalTitle').textContent=titleFor(rival).name;$('rivalPoints').textContent=fmt(rival.score)+'点';
 $('rivalStats').textContent=rival.found+'曲・最大'+rival.maxCombo+'コンボ';$('startBtn').className='secondary start-btn';$('startBtn').textContent='新しい盤面で遊ぶ';$('rivalBtn').addEventListener('click',()=>start(true));
}else if(linked)$('rivalBad').hidden=false;
// Another record, or the plain page, opened in the same tab.
addEventListener('hashchange',()=>location.reload());
$('startBtn').addEventListener('click',()=>start(false));$('startHelp').addEventListener('click',help);$('helpBtn').addEventListener('click',help);
$('undoBtn').addEventListener('click',undo);$('clearBtn').addEventListener('click',clearSelection);$('shuffleBtn').addEventListener('click',shuffle);
$('historyBtn').addEventListener('click',history);$('restartBtn').addEventListener('click',askRestart);$('termsBtn').addEventListener('click',terms);$('dialogClose').addEventListener('click',closeDialog);
$('dialog').addEventListener('close',()=>{if(state==='ended'){state='idle';$('startOverlay').hidden=false;$('startCard').hidden=false;$('countdown').hidden=true;drawHUD();drawBoard();drawSelection();drawCombo();if(!rival)$('startBtn').textContent='もう一度遊ぶ'}});
document.addEventListener('keydown',e=>{if(e.key==='Backspace'&&!$('dialog').open&&state==='playing'){e.preventDefault();undo()}});
document.addEventListener('visibilitychange',()=>{sound.setHidden(document.hidden);if(!document.hidden)tick()});
if(canVibrate()){$('audioSettings').textContent='音・振動';$('audioSettings').setAttribute('aria-label','音・振動の設定')}
applyMode();soundHUD();refresh();drawTime(ROUND_SECONDS);feedback(config.ready);
