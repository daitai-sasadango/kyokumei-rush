// Original generated audio assets, played locally with independent gain controls.
// No remote audio streams, tracking or automatic autoplay.
const KEY='oshi-song-rush-audio-v1';
const DEFAULTS=Object.freeze({effects:70,bgm:12,muted:false,vibration:true});
const FILES={tap:'tap.wav',drop:'drop.wav',match:'match.wav',finish:'finish.wav',ambient:'ambient.mp3'};
const TAP_RATES=[1,1.04,1.08,1.13,1.18,1.24],WIN_RATES=[1,1.06,1.122,1.189,1.26];
const clamp=n=>Number.isFinite(Number(n))?Math.max(0,Math.min(100,Math.round(Number(n)))):0;
export function sanitizeAudioSettings(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 return {effects:raw.effects==null?DEFAULTS.effects:clamp(raw.effects),bgm:raw.bgm==null?DEFAULTS.bgm:clamp(raw.bgm),muted:raw.muted===true,vibration:raw.vibration!==false};
}
// Android browsers only. iPhone has no vibration API, so the setting is hidden there.
export const canVibrate=(nav=globalThis.navigator)=>typeof nav?.vibrate==='function'&&(nav.maxTouchPoints??0)>0;
export class GameAudio {
 constructor(){
  let raw;try{raw=JSON.parse(localStorage.getItem(KEY)||'{}')}catch{}
  this.settings=sanitizeAudioSettings(raw);this.ctx=null;this.ready=null;this.buffers={};this.active=[];this.ambient=null;this.playing=false;this.hidden=false;this.lastTap=0;
 }
 get available(){return Boolean(globalThis.AudioContext||globalThis.webkitAudioContext)}
 async unlock(){
  if(!this.available)return false;
  try{
   if(!this.ctx){
    const C=globalThis.AudioContext||globalThis.webkitAudioContext;
    this.ctx=new C({latencyHint:'interactive'});const c=this.ctx;
    this.effectsGain=c.createGain();this.musicGain=c.createGain();this.musicGain.gain.value=0;
    this.master=c.createGain();this.master.gain.value=.80;this.limiter=c.createDynamicsCompressor();
    this.limiter.threshold.value=-9;this.limiter.knee.value=9;this.limiter.ratio.value=8;this.limiter.attack.value=.003;this.limiter.release.value=.12;
    this.effectsGain.connect(this.limiter);this.musicGain.connect(this.limiter);this.limiter.connect(this.master);this.master.connect(c.destination);
    this.applyGains();
    this.ready=Promise.allSettled(Object.entries(FILES).map(async ([name,file])=>{
     const response=await fetch(new URL('./audio/'+file,import.meta.url));if(!response.ok)throw Error('Audio load failed');
     const data=await response.arrayBuffer();this.buffers[name]=await c.decodeAudioData(data);
    }));
   }
   if(this.ctx.state!=='running')await this.ctx.resume();
   await this.ready;this.syncAmbient();return Boolean(this.buffers.tap);
  }catch{return false}
 }
 update(patch){
  this.settings=sanitizeAudioSettings({...this.settings,...patch});
  try{localStorage.setItem(KEY,JSON.stringify(this.settings))}catch{}
  this.applyGains();this.syncAmbient();
  return {...this.settings};
 }
 applyGains(){
  if(!this.ctx)return;const now=this.ctx.currentTime;
  const on=!this.settings.muted&&!this.hidden;
  for(const [node,value] of [[this.effectsGain,on?this.settings.effects/100:0],[this.musicGain,on&&this.playing?this.settings.bgm/100:0]]){
   node.gain.cancelScheduledValues(now);node.gain.setTargetAtTime(value,now,.035);
  }
 }
 setPlaying(active){this.playing=active;this.applyGains();this.syncAmbient()}
 setHidden(hidden){this.hidden=hidden;if(hidden)this.cancelEffects();this.applyGains();this.syncAmbient()}
 syncAmbient(){
  const should=this.ctx?.state==='running'&&this.buffers.ambient&&this.playing&&!this.hidden&&!this.settings.muted&&this.settings.bgm>0;
  if(should&&!this.ambient){
   const node=this.ctx.createBufferSource();node.buffer=this.buffers.ambient;node.loop=true;node.connect(this.musicGain);this.ambient=node;node.start();
  }else if(!should&&this.ambient){
   const old=this.ambient;this.ambient=null;
   // Allow the gain ramp to settle before terminating this source.
   try{old.stop(this.ctx.currentTime+.15)}catch{} old.onended=()=>old.disconnect();
  }
 }
 // Separate from mute, so it also works with the sound off.
 vibrate(pattern){if(!this.settings.vibration||this.hidden||!canVibrate())return;try{globalThis.navigator.vibrate(pattern)}catch{}}
 cancelEffects(){for(const voice of this.active){try{voice.source.stop()}catch{}}this.active=[]}
 play(name,{rate=1,volume=1,delay=0}={}){
  if(!this.ctx||this.ctx.state!=='running'||this.settings.muted||this.hidden||this.settings.effects===0||!this.buffers[name])return;
  while(this.active.length>=9){const old=this.active.shift();try{old.source.stop()}catch{}}
  const c=this.ctx,source=c.createBufferSource(),gain=c.createGain();
  source.buffer=this.buffers[name];source.playbackRate.value=rate;gain.gain.value=volume;source.connect(gain);gain.connect(this.effectsGain);
  const voice={source,gain};this.active.push(voice);source.onended=()=>{this.active=this.active.filter(v=>v!==voice);source.disconnect();gain.disconnect()};
  source.start(c.currentTime+delay);
 }
 // Hand claps: each block in a row is a little higher, and taking one back is low and quiet.
 tap(step=0,off=false){
  const now=performance.now();if(now-this.lastTap<24)return;this.lastTap=now;
  this.play('tap',{rate:(off?.75:TAP_RATES[Math.min(step,TAP_RATES.length-1)])*(.97+Math.random()*.06),volume:off?.5:1});
  this.vibrate(off?6:11);
 }
 // The clap phrase already holds the whole celebration; longer combos raise its key.
 correct(combo){
  const rate=WIN_RATES[Math.min(Math.max(combo,1),WIN_RATES.length)-1];
  this.play('match',{rate,volume:1,delay:.09});
  // The four claps start 0, 130, 200 and 330 ms into match.wav. Pattern: off/on times in ms.
  const gap=ms=>Math.round(ms/rate-16);
  this.vibrate([0,90,16,gap(130),16,gap(70),16,gap(130),34]);
 }
 finish(){this.play('finish',{volume:.86});this.vibrate(70)}
}
