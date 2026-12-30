import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameAudio,sanitizeAudioSettings} from '../dist/audio.js';

assert.deepEqual(sanitizeAudioSettings(null),{effects:70,bgm:12,muted:false});
assert.deepEqual(sanitizeAudioSettings({effects:150,bgm:-20,muted:true}),{effects:100,bgm:0,muted:true});
const memory=new Map();
globalThis.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(v){this.value=v}});
const node=()=>({connect(){},disconnect(){},gain:param(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()});
class MockContext{
 constructor(){this.state='suspended';this.currentTime=1;this.destination={}}
 async resume(){this.state='running'}
 createGain(){return node()}
 createDynamicsCompressor(){return node()}
 createBufferSource(){return {...node(),playbackRate:param(),start(){this.started=true},stop(){this.stopped=true;this.onended?.()}}}
 async decodeAudioData(data){assert.ok(data.byteLength>50);return {duration:.2}}
}
globalThis.AudioContext=MockContext;
globalThis.fetch=async url=>({ok:true,arrayBuffer:async()=>{const b=readFileSync(url);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}});
const sound=new GameAudio();
assert.equal(sound.ctx,null);
assert.equal(await sound.unlock(),true);
assert.equal(Object.keys(sound.buffers).length,5);
assert.equal(sound.ambient,null);
sound.setPlaying(true);assert.ok(sound.ambient?.started);assert.equal(sound.musicGain.gain.value,.12);
const played=[],play=sound.play;sound.play=(name,o)=>played.push([name,o.rate]);
for(const combo of [1,2,5,9])sound.correct(combo);
assert.deepEqual(played,[['match',1],['match',1.06],['match',1.26],['match',1.26]]);sound.play=play;
for(let i=0;i<50;i++)sound.play('tap');
assert.equal(sound.active.length,9);
sound.update({muted:true});assert.equal(sound.effectsGain.gain.value,0);assert.equal(sound.musicGain.gain.value,0);assert.equal(sound.ambient,null);
sound.update({muted:false,effects:45,bgm:5});assert.equal(sound.effectsGain.gain.value,.45);assert.equal(sound.musicGain.gain.value,.05);assert.ok(sound.ambient);
assert.deepEqual(new GameAudio().settings,{effects:45,bgm:5,muted:false});
sound.setHidden(true);assert.equal(sound.ambient,null);assert.equal(sound.active.length,0);
sound.setHidden(false);assert.ok(sound.ambient);
sound.setPlaying(false);assert.equal(sound.ambient,null);
console.log('Audio tests passed: defaults, 5 assets, volume isolation, mute, capped concurrency, persistence, visibility and BGM lifecycle.');
