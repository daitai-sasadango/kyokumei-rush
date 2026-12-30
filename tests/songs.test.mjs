import assert from 'node:assert/strict';
import {GameEngine,seededRandom,canBuild,points,CAPACITY} from '../dist/engine.js';
import {SONGS,SONG_TITLES,songKey,songTokens} from '../dist/songs.js';
import {plausibleSharedResult} from '../dist/result-share.js';
assert.equal(SONGS.length,68);assert.equal(new Set(SONG_TITLES).size,68);
assert.equal(new Set(SONGS.map(s=>s.number)).size,67);
assert.ok(!SONGS.some(s=>s.number===34));
assert.ok(!SONG_TITLES.some(t=>t.includes("鈴懸")));
assert.equal(SONGS.filter(s=>s.number===45).length,2);
for(const song of SONGS){
 assert.equal(song.tokens.join(''),songKey(song.title));assert.ok(song.tokens.length>=3);
 assert.ok(song.tokens.every(t=>t.length>=1&&Array.from(t).length<=3));
}
assert.ok(canBuild('TeacherTeacher',['Tea','che','r','Tea','che','r']));
assert.ok(!canBuild('TeacherTeacher',['Tea','che','r','Tea','che']));
assert.ok(canBuild('好きish',['好き','ish']));
let rounds=0,turns=0,refills=0,forced=0,earlyForced=0,earlyRefills=0,earlyChoices=0,initialMin=99,minOptions=99,all=new Set();
function move(g,name){const pool=g.board.slice();return songTokens(name).map(c=>{const i=pool.findIndex(x=>x?.ch===c);assert.ok(i>=0);const id=pool[i].id;pool[i]=null;return id})}
for(let seed=1;seed<=80;seed++){
 const r=seededRandom(seed),g=new GameEngine(SONG_TITLES,r,{tokenize:songTokens,flexible:true});
 initialMin=Math.min(initialMin,g.possible().length);
 for(let i=0;i<SONGS.length;i++){
  assert.equal(g.board.length,CAPACITY);assert.ok(g.board.every(Boolean));assert.equal(new Set(g.board.map(t=>t.id)).size,CAPACITY);
  if(i===4||i===12)assert.equal(g.shuffle(),true);
  const options=g.possible();assert.ok(options.length>0);minOptions=Math.min(minOptions,options.length);
  const name=options[Math.floor(r()*options.length)].name,ids=move(g,name),old=g.board.slice(),oldIds=new Set(old.map(t=>t.id)),score=g.score;
  const result=g.submit(ids,i*8000);assert.equal(result.type,'correct');assert.equal(result.item.name,name);assert.equal(result.item.combo,i+1);assert.equal(g.score,score+points(name,i+1,ids.length));assert.ok(plausibleSharedResult({score:g.score,found:g.found.length,maxCombo:g.maxCombo}));all.add(name);
  if(!result.done){
   const newer=g.board.filter(t=>!oldIds.has(t.id));
   if(result.refreshed){forced++;if(i<14)earlyForced++}
   else{refills++;assert.equal(newer.length,ids.length);assert.equal(g.remaining.filter(x=>canBuild(songTokens(x).join(''),newer.map(t=>t.ch))).length,0,'new tiles cannot form a full song');for(const b of old.filter(x=>!ids.includes(x.id))){const before=old.indexOf(b),after=g.board.indexOf(b);assert.ok(after>=before);assert.equal(after%5,before%5)}
    if(i<14){earlyRefills++;earlyChoices+=g.possible().length}
   }
  }
  turns++;
 }
 assert.equal(g.allFound,true);rounds++;
}
console.log({rounds,turns,refills,forced,earlyForced,initialMin,minOptions,earlyAvgChoices:(earlyChoices/earlyRefills).toFixed(2),songsCovered:all.size});
const boundary=new GameEngine(SONG_TITLES,seededRandom(987),{tokenize:songTokens,flexible:true});
const next=()=>move(boundary,boundary.possible()[0].name);
const first=next();
assert.equal(boundary.submit([first[0],first[0]],0).type,'notmatch');
assert.equal(boundary.submit(first,0).item.combo,1);
assert.equal(boundary.comboRemaining(9999),1);
assert.equal(boundary.expireCombo(9999),false);
assert.equal(boundary.submit(next(),9999).item.combo,2);
assert.equal(boundary.expireCombo(19999),true);
assert.equal(boundary.combo,0);
assert.equal(boundary.submit(next(),20000).item.combo,1);
assert.equal(boundary.submit(next(),30000).item.combo,1);
assert.equal(boundary.shuffle(),true);assert.equal(boundary.shuffle(),true);assert.equal(boundary.shuffle(),false);
console.log('Song combo boundary checks passed.');
