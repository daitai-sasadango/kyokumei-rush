import assert from 'node:assert/strict';
import {normalizeResult,resultPageURL,decodeResultHash,readLastResult,writeLastResult,getResultFile,canShareImage,RESULT_FILENAME,plausibleSharedResult,retireResultFile,shareText,xPostURL,siteLabel} from '../dist/result-share.js';
import {SONG_TITLES} from '../dist/songs.js';
import {createResultImage} from '../dist/result.js';
import {titleFor,promotion,TITLES} from '../dist/titles.js';
import {QUIZ_TITLES,quizFor,quizBlocks} from '../dist/quiz.js';
import {songTokens} from '../dist/songs.js';
const tracks=SONG_TITLES.slice(0,4);
const result={score:1430,maxCombo:4,found:4,record:true,songs:tracks.slice(0,3),entries:tracks.map((name,i)=>({name,combo:i+1,earned:200+i*10}))};
const normalized=normalizeResult(result);
assert.equal(normalized.found,4);assert.deepEqual(normalized.entries,result.entries);assert.deepEqual(normalized.songs,result.songs);
const url=new URL(resultPageURL(result,'https://example.test/?private=value'));
assert.equal(url.pathname,'/card.html');assert.equal(url.search,'');assert.ok(url.hash.length<4096);
const decoded=decodeResultHash(url.hash);
assert.equal(Object.hasOwn(normalized,'record'),false);assert.equal(Object.hasOwn(JSON.parse(decodeURIComponent(url.hash.slice(1))),'record'),false);
assert.equal(Object.hasOwn(decodeResultHash('#'+encodeURIComponent(JSON.stringify(result))),'record'),false);
assert.equal(plausibleSharedResult(result),true);
const hashOf=val=>'#'+encodeURIComponent(JSON.stringify(val));
for(const invalid of [{...result,score:9999999},{...result,found:69},{...result,score:-1},{...result,maxCombo:5},{...result,score:1},{...result,score:180,found:0,maxCombo:0},{...result,score:0,found:1,maxCombo:1},{...result,maxCombo:0}])assert.equal(decodeResultHash(hashOf(invalid)),null);
assert.equal(decodeResultHash(hashOf({score:0,found:0,maxCombo:0})).score,0);
assert.equal(decodeResultHash(hashOf({...result,entries:[{name:'<script>'}]})).entries.length,0);
assert.equal(normalizeResult({...result,entries:[result.entries[0],result.entries[0]]}).entries.length,1);
assert.equal(normalized.title,'曲名ラッシュ');assert.equal(SONG_TITLES.includes('桜の栞'),true);
assert.deepEqual(decoded.songs,normalized.songs);assert.equal(decoded.score,1430);assert.equal(decoded.entries.length,0);
assert.equal(decodeResultHash('#broken'),null);assert.equal(decodeResultHash('#'+ 'a'.repeat(5000)),null);assert.equal(normalizeResult(null),null);assert.equal(normalizeResult({score:null,found:0,maxCombo:0}),null);
assert.deepEqual(normalizeResult({...result,songs:['<script>',tracks[0],tracks[0],tracks[1]]}).songs,tracks.slice(0,2));
assert.equal(normalizeResult({...result,found:999,maxCombo:999,score:999999999}).found,68);
assert.deepEqual(normalizeResult({score:0,maxCombo:0,found:0,songs:tracks}).songs,[]);
const memory=new Map(),storage={getItem:key=>memory.get(key)??null,setItem:(key,item)=>memory.set(key,item)};
assert.equal(readLastResult(storage),null);writeLastResult(result,storage);assert.deepEqual(readLastResult(storage),normalized);
const broken={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
assert.equal(readLastResult(broken),null);assert.doesNotThrow(()=>writeLastResult(result,broken));
// Inspect the actual canvas text, including when old payloads contain record:true.
const rendered=[];
const drawing=new Proxy({}, {get:(obj,key)=>key==='fillText'?(text)=>rendered.push(text):key==='measureText'?(text)=>({width:text.length*20}):/Gradient$/.test(String(key))?()=>({addColorStop(){}}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>drawing})};
globalThis.Path2D=class{};
createResultImage(result,{site:'example.github.io/kyokumei-rush'});
assert.ok(rendered.includes('曲名ラッシュ'));
assert.ok(rendered.includes('今回のポジション'));
assert.ok(rendered.includes('#曲名ラッシュ'));
assert.ok(rendered.includes('example.github.io/kyokumei-rush'));
// The position is spelled one block per character, for every level.
for(const {min,name} of TITLES){rendered.length=0;createResultImage({score:min,found:min?4:0,maxCombo:min?1:0,songs:[]});assert.ok(rendered.join('').includes(name),name)}
// Quiz: a song the player did not find, stable, never already solved, the same on the save page.
assert.ok(QUIZ_TITLES.length>=20);assert.equal(new Set(QUIZ_TITLES.map(t=>[...songTokens(t)].sort().join('|'))).size,QUIZ_TITLES.length);
for(const t of QUIZ_TITLES){const mixed=quizBlocks(t),answer=songTokens(t);assert.deepEqual([...mixed].sort(),[...answer].sort());assert.notDeepEqual(mixed,[...answer]);assert.deepEqual(quizBlocks(t),mixed)}
for(let score=100;score<3000;score+=70)assert.ok(!tracks.includes(quizFor({...result,score})));
assert.ok(quizFor({score:9,found:68,maxCombo:1,songs:SONG_TITLES}));
assert.equal(decoded.quiz,normalized.quiz);assert.ok(QUIZ_TITLES.includes(normalizeResult({...result,quiz:'<script>'}).quiz));
assert.ok(!shareText(result).includes(normalized.quiz));
assert.equal(titleFor({score:0}).goal,'あと1曲で研究生に合格！');
assert.equal(titleFor({score:699}).name,'アンダーガールズ');assert.equal(titleFor({score:699}).goal,'あと1点で選抜入り！');
assert.equal(titleFor({score:700}).name,'選抜メンバー');assert.equal(titleFor({score:1500}).goal,'あと1,000点で絶対的センター誕生！');
assert.equal(titleFor({score:2499}).top,false);assert.equal(titleFor({score:2500}).top,true);assert.equal(titleFor({score:2500}).goal,'');
assert.equal(promotion(0,100),'研究生に合格！');assert.equal(promotion(610,690),'');assert.equal(promotion(690,1010),'神7入り！');
assert.equal(siteLabel('https://example.github.io/kyokumei-rush/play.html?a=1#b'),'example.github.io/kyokumei-rush');
assert.ok(shareText(result).startsWith('曲名ラッシュ、今回のポジションは「'+titleFor(result).name+'」！'));
const post=new URL(xPostURL(result,'https://example.github.io/kyokumei-rush/?a=1#b'));
assert.equal(post.origin+post.pathname,'https://x.com/intent/post');
assert.equal(post.searchParams.get('text'),shareText(result)+'\nhttps://example.github.io/kyokumei-rush/play.html');
// Worst case stays inside X's 280 limit (Japanese counts 2, any URL counts 23).
for(const {min} of TITLES)assert.ok([...shareText({score:min||0,found:min?68:0,maxCombo:min?68:0})].length*2+24<=280);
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
console.log('Result tests passed: data normalization, zero/malformed entries, query isolation, share file, URL restoration, blocked local storage, capability checks.');
