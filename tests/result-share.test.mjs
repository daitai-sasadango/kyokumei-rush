import assert from 'node:assert/strict';
import {resultPageURL,decodeResultHash,readLastResult,writeLastResult,getResultFile,canShareImage,RESULT_FILENAME,retireResultFile,shareText,xPostURL,siteLabel} from '../dist/result-share.js';
import {SONG_TITLES} from '../dist/songs.js';
import {createResultImage} from '../dist/result.js';
import {titleFor,promotion,TITLES} from '../dist/titles.js';
import {QUIZ_TITLES,quizFor,quizBlocks} from '../dist/quiz.js';
import {songTokens} from '../dist/songs.js';
import {newRound,replayCode,verifyReplay} from '../dist/replay.js';
// Plays a round the way a person's taps would: float clock, real tiles, optional shuffles.
function play(seed,songs,{gap=5000.37,origin=12345.678,shuffleAt=-1}={}){
 const game=newRound(seed,origin);let now=origin;
 for(let n=0;n<songs&&!game.allFound;n++){
  now+=gap;if(n===shuffleAt)assert.equal(game.shuffle(now-gap/2),true);
  const options=game.possible(),name=options[(seed+n)%options.length].name,used=new Set();
  const ids=songTokens(name).map(ch=>{const tile=game.board.find(t=>t&&t.ch===ch&&!used.has(t.id));used.add(tile.id);return tile.id});
  assert.equal(game.submit(ids,now).type,'correct');
 }
 return game;
}
const live=play(7,4),result=verifyReplay(replayCode(live));
assert.equal(result.score,live.score);assert.equal(result.found,4);assert.equal(result.maxCombo,4);assert.deepEqual(result.entries,live.found);assert.deepEqual(result.songs,live.found.slice(0,3).map(x=>x.name));
// The replay always agrees with the round that was played, including combos that run out near the 10 second edge.
for(let seed=1;seed<=24;seed++){
 const game=play(seed*7919,seed%9,{gap:[700.4,4000.6,9999.4,9999.5,9999.6,10000.4][seed%6],origin:seed*1000.123,shuffleAt:seed%3}),again=verifyReplay(replayCode(game));
 assert.ok(again,'seed '+seed);assert.deepEqual([again.score,again.found,again.maxCombo],[game.score,game.found.length,game.maxCombo]);
}
const empty=verifyReplay(replayCode(newRound(5)));assert.deepEqual([empty.score,empty.found,empty.maxCombo],[0,0,0]);
const all=play(3,99,{gap:1300}),complete=verifyReplay(replayCode(all));assert.equal(complete.completed,true);assert.equal(complete.score,all.score);assert.ok(resultPageURL(complete,'https://example.test/').length<2000);
// Tampering, with the checksum repaired each time as an attacker would.
const sum=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.codePointAt(0),16777619);return (h>>>0).toString(36)},sign=parts=>{const text=parts.join('.');return text+'.'+sum(text)};
const parts=result.replay.split('.').slice(0,-1);assert.equal(sign(parts),result.replay);
assert.equal(verifyReplay(result.replay.slice(0,-1)+'0'),null);
assert.equal(verifyReplay(sign([...parts,parts.at(-1)])),null,'the same song twice');
assert.equal(verifyReplay(sign([parts[0],'zz',...parts.slice(2)])),null,'another board');
assert.equal(verifyReplay(sign(['old',...parts.slice(1)])),null,'another edition');
assert.equal(verifyReplay(sign([...parts.slice(0,2),'1-'+parts[2].split('-')[1],...parts.slice(3)])),null,'faster than fingers');
assert.equal(verifyReplay(sign([...parts.slice(0,2),'zzzz-'+parts[2].split('-')[1],...parts.slice(3)])),null,'after time is up');
assert.equal(verifyReplay(sign([...parts.slice(0,2),'0'+parts[2],...parts.slice(3)])),null,'padded');
assert.equal(verifyReplay(sign([...parts,'5-z','5-z','5-z'])),null,'too many shuffles');
for(const bad of [null,undefined,'',{},'<script>','a'.repeat(5000),'{"score":2600,"found":11,"maxCombo":11}'])assert.equal(verifyReplay(bad),null);
const url=new URL(resultPageURL(result,'https://example.test/?private=value#x'));
assert.equal(url.pathname,'/card.html');assert.equal(url.search,'');assert.deepEqual(decodeResultHash(url.hash),result);assert.throws(()=>resultPageURL({score:9999},'https://example.test/'));
assert.equal(decodeResultHash('#'+encodeURIComponent('{"score":300,"found":2,"maxCombo":2}')),null);assert.equal(decodeResultHash('#r=broken'),null);
const memory=new Map(),storage={getItem:key=>memory.get(key)??null,setItem:(key,item)=>memory.set(key,item),removeItem:key=>memory.delete(key)};
assert.equal(readLastResult(storage),null);writeLastResult(result,storage);assert.deepEqual(readLastResult(storage),result);
const broken={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
assert.equal(readLastResult(broken),null);assert.doesNotThrow(()=>writeLastResult(result,broken));
// Inspect the actual canvas text.
const rendered=[];
const drawing=new Proxy({}, {get:(obj,key)=>key==='fillText'?(text)=>rendered.push(text):key==='measureText'?(text)=>({width:text.length*20}):/Gradient$/.test(String(key))?()=>({addColorStop(){}}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>drawing})};
globalThis.Path2D=class{};
assert.throws(()=>createResultImage({score:2600,found:11,maxCombo:11}));
createResultImage(result.replay,{site:'example.github.io/kyokumei-rush'});
assert.ok(rendered.includes('曲名ラッシュ'));
assert.ok(rendered.includes('今回のポジション'));
assert.ok(rendered.includes('#曲名ラッシュ'));
assert.ok(rendered.includes('example.github.io/kyokumei-rush'));
// The position is spelled one block per character, for every level.
const reached=new Set();for(let songs=0;songs<=16;songs++){const r=verifyReplay(replayCode(play(11,songs,{gap:3000}))),{name}=titleFor(r);reached.add(name);rendered.length=0;createResultImage(r.replay);assert.ok(rendered.join('').includes(name),name)}
assert.ok(reached.size>=TITLES.length-1);
// Quiz: a song the player did not find, stable, never already solved, the same on the save page.
assert.ok(QUIZ_TITLES.length>=20);assert.equal(new Set(QUIZ_TITLES.map(t=>[...songTokens(t)].sort().join('|'))).size,QUIZ_TITLES.length);
for(const t of QUIZ_TITLES){const mixed=quizBlocks(t),answer=songTokens(t);assert.deepEqual([...mixed].sort(),[...answer].sort());assert.notDeepEqual(mixed,[...answer]);assert.deepEqual(quizBlocks(t),mixed)}
for(let score=100;score<3000;score+=70)assert.ok(!result.entries.some(e=>e.name===quizFor({...result,score})));
assert.ok(quizFor({score:9,found:68,maxCombo:1,songs:SONG_TITLES}));
assert.ok(!shareText(result).includes(result.quiz));
assert.equal(titleFor({score:0}).goal,'あと1曲で研究生に合格！');
assert.equal(titleFor({score:699}).name,'アンダーガールズ');assert.equal(titleFor({score:699}).goal,'あと1点で選抜入り！');
assert.equal(titleFor({score:700}).name,'選抜メンバー');assert.equal(titleFor({score:1500}).goal,'あと1,000点で絶対的センター誕生！');
assert.equal(titleFor({score:2499}).top,false);assert.equal(titleFor({score:2500}).top,true);assert.equal(titleFor({score:2500}).goal,'');
assert.equal(promotion(0,100),'研究生に合格！');assert.equal(promotion(610,690),'');assert.equal(promotion(690,1010),'神7入り！');
assert.equal(siteLabel('https://example.github.io/kyokumei-rush/play.html?a=1#b'),'example.github.io/kyokumei-rush');
assert.ok(shareText(result).startsWith('曲名ラッシュ、今回のポジションは「'+titleFor(result).name+'」！'));
const post=new URL(xPostURL(result,'https://example.github.io/kyokumei-rush/?a=1#b'));
assert.equal(post.origin+post.pathname,'https://x.com/intent/post');
assert.equal(post.searchParams.get('text'),shareText(result)+'\n同じ盤面に挑戦：https://example.github.io/kyokumei-rush/play.html#r='+result.replay);
// Worst case stays inside X's 280 limit (Japanese counts 2, any URL counts 23).
for(const {min} of TITLES)assert.ok([...shareText({score:min||0,found:min?68:0,maxCombo:min?68:0})].length*2+18+24<=280);
assert.ok(!rendered.some(text=>text.includes('自己ベスト')));
delete globalThis.document;
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB9sAAAAASUVORK5CYII=';
const media=getResultFile({toDataURL(){return png}});
assert.throws(()=>getResultFile({toDataURL(){return 'data:,'}}));assert.ok(media.downloadURL.startsWith('blob:')||media.downloadURL===png);assert.equal(media.dataURL,png);assert.equal(media.file.name,RESULT_FILENAME);assert.equal(media.file.type,'image/png');assert.equal(media.file.size,68);
assert.equal(canShareImage(media.file,{share(){},canShare(){return true}}),true);assert.equal(canShareImage(media.file,{share(){},canShare(){throw Error('test')}}),false);
assert.equal(canShareImage(null,{}),false);
const scheduled=[],revoked=[];
retireResultFile(media,(fn,delay)=>scheduled.push({fn,delay}),u=>revoked.push(u));
if(media.downloadURL.startsWith('blob:')){assert.equal(scheduled[0].delay,60000);assert.equal(revoked.length,0);scheduled[0].fn();assert.deepEqual(revoked,[media.downloadURL]);URL.revokeObjectURL(media.downloadURL)}
retireResultFile({downloadURL:png},()=>{throw Error('data URL cannot be revoked')});
console.log('Result tests passed: replay verification, tampering, query isolation, share file, URL restoration, blocked local storage, capability checks.');
