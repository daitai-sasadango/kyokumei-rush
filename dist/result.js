// Original artwork, drawn locally. 4:5 for social feeds, no external images.
// The position is the hero, the hall fills up as it rises, and one small quiz invites replies.
// Avoid ctx.filter (missing in older Safari) and per-light shadows (slow on phones).
import {titleFor} from './titles.js';
import {quizBlocks,random} from './quiz.js';
import {verifyReplay} from './replay.js';
const font='"KR Rounded","Noto Sans JP","Hiragino Sans","Yu Gothic","Meiryo",system-ui,sans-serif';
const format=n=>Number(n).toLocaleString('ja-JP');
const W=1080,H=1350,FLOOR=930,HUES=['#6ff2e4','#aeb0ff','#ffa6d3'],GOLD='#ffd76a',PAPER='#ffffff',DIM='#dfe3ff';
// One entry per level in titles.js: block rows, light colour, hall colour, number of penlights.
const SCENES=[
 [['オーディション','挑戦中'],'#7f9bd0','#24345c',14],
 [['研究生'],'#6ff2e4','#1c4a5e',60],
 [['正規','メンバー'],'#7fd0ff','#1d3f72',120],
 [['アンダー','ガールズ'],'#8fb0ff','#2a3680',200],
 [['選抜','メンバー'],'#b59bff','#43288a',300],
 [['神7'],'#ff9fd6','#6b2470',420],
 [['センター'],'#ffc27a','#7a2f55',560],
 [['絶対的','センター'],GOLD,'#8a4a1c',760]
];
// Canvas text does not wait for web fonts by itself. Give up after a few seconds and draw with a device font.
export const fontsReady=globalThis.document?.fonts?Promise.race([
 Promise.all([500,700,900].map(w=>document.fonts.load(w+' 20px "KR Rounded"','曲A1'))).catch(()=>{}),
 new Promise(done=>setTimeout(done,4000))
]):Promise.resolve();
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const byte=n=>Math.round(n).toString(16).padStart(2,'0');
const mix=(a,b,t)=>{const y=rgb(b);return '#'+rgb(a).map((x,i)=>byte(x*t+y[i]*(1-t))).join('')};
const alpha=(c,a)=>c+byte(a*255);
// Takes the record of a round, not numbers, so a picture can only be made for a round that adds up.
export function createResultImage(replay,{site=''}={}) {
 const result=verifyReplay(replay);if(!result)throw Error('Invalid result');
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d');
 const {score,found,maxCombo:combo}=result;
 const {name,comment,level}=titleFor(result),[rows,light,hall,lights]=SCENES[level]??SCENES[0];
 const next=random([score,found,combo,name].join('|'));
 const fade=(gradient,...stops)=>{for(const [at,color] of stops)gradient.addColorStop(at,color);return gradient};
 function path(x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else{ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}}
 function text(value,x,y,size,color,{weight=900,align='center',max=960}={}){
  const s=String(value);ctx.font=weight+' '+size+'px '+font;while(ctx.measureText(s).width>max&&size>16){size--;ctx.font=weight+' '+size+'px '+font}
  ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillText(s,x,y);return size;
 }
 function block(x,y,s,label,hue,lit){
  const r=s*.2,depth=s*.065;ctx.save();
  if(lit){ctx.shadowColor=hue;ctx.shadowBlur=s*.42;path(x,y,s,s+depth,r);ctx.fillStyle=hue;ctx.fill();ctx.shadowBlur=0}
  path(x,y+depth,s,s,r);ctx.fillStyle=mix(hue,'#0a0f26',lit?.62:.38);ctx.fill();
  path(x,y,s,s,r);
  ctx.fillStyle=lit?fade(ctx.createRadialGradient(x+s/2,y+s*.62,0,x+s/2,y+s*.55,s*.78),[0,PAPER],[.5,mix(hue,PAPER,.42)],[1,hue]):fade(ctx.createLinearGradient(x,y,x+s*.4,y+s),[0,mix(hue,'#1b2550',.46)],[.7,mix(hue,'#141b3f',.16)],[1,mix(hue,'#141b3f',.5)]);ctx.fill();
  path(x+s*.055,y+s*.045,s*.89,s*.42,s*.17);ctx.fillStyle=fade(ctx.createLinearGradient(0,y,0,y+s*.47),[0,lit?'#ffffffee':'#ffffff85'],[1,'#ffffff05']);ctx.fill();
  path(x+s*.011,y+s*.011,s*.978,s*.978,r);ctx.lineWidth=s*.022;ctx.strokeStyle=lit?PAPER:alpha(hue,.72);ctx.stroke();
  if(!lit){ctx.shadowColor='#050a20';ctx.shadowBlur=s*.07;ctx.shadowOffsetY=s*.02}
  const n=Array.from(label).length;ctx.font='900 '+s*(n===1?.6:n===2?.41:.29)+'px '+font;ctx.fillStyle=lit?'#0c1c38':PAPER;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x+s/2,y+s*.54);
  ctx.restore();
 }
 function blockRow(labels,y,s,gap,hueAt,lit){const w=labels.length*(s+gap)-gap;labels.forEach((label,i)=>block((W-w)/2+i*(s+gap),y,s,label,hueAt(i),lit))}

 // Hall
 ctx.fillStyle=fade(ctx.createLinearGradient(0,0,0,H),[0,'#090d24'],[.45,mix(hall,'#0d1230',.62)],[.72,mix(hall,'#0d1230',.4)],[1,'#070a1c']);ctx.fillRect(0,0,W,H);
 ctx.save();ctx.globalCompositeOperation='lighter';
 ctx.fillStyle=fade(ctx.createRadialGradient(W/2,430,0,W/2,430,640),[0,alpha(light,.32+level*.02)],[.5,alpha(light,.12)],[1,alpha(light,0)]);ctx.fillRect(0,0,W,H);
 const beams=2+level;
 for(let i=0;i<beams;i++){
  const u=i/(beams-1),from=60+u*(W-120),to=W/2+(u-.5)*-900,color=level>=5&&i%2?HUES[i%3]:light,end=FLOOR+60;
  // Stacked cones give a soft edge without a blur filter.
  for(let k=1;k<=10;k++){
   const spread=140*k/10;ctx.fillStyle=fade(ctx.createLinearGradient(from,-30,to,end),[0,alpha(color,.075)],[.4,alpha(color,.014)],[1,alpha(color,0)]);
   ctx.beginPath();ctx.moveTo(from-2*k,-30);ctx.lineTo(from+2*k,-30);ctx.lineTo(to+spread,end);ctx.lineTo(to-spread,end);ctx.fill();
  }
  ctx.fillStyle=fade(ctx.createRadialGradient(from,0,0,from,0,70),[0,'#ffffffcc'],[.25,alpha(color,.7)],[1,alpha(color,0)]);ctx.fillRect(from-70,0,140,80);
 }
 // Penlights: more people as the position rises.
 ctx.lineCap='round';
 for(let i=0;i<lights;i++){
  const near=next(),x=next()*W,y=FLOOR+20+near*near*430,long=9+near*34,wide=2.2+near*6,lean=(next()-.5)*.7,pick=next();
  const color=level>=5?[light,...HUES][Math.floor(pick*4)]:pick<.75?light:HUES[Math.floor(pick*3)],dx=Math.sin(lean)*long,dy=Math.cos(lean)*long;
  for(const [scale,opacity,tone] of [[3.2,.16,color],[1,.35+.5*next(),mix(color,PAPER,.6)]]){ctx.globalAlpha=opacity;ctx.lineWidth=wide*scale;ctx.strokeStyle=tone;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y-dy);ctx.stroke()}
 }
 ctx.restore();
 if(level>=6){
  const top=level===7,colors=top?[GOLD,'#fff3c4','#ffb48f',PAPER]:[GOLD,...HUES];
  for(let i=0;i<(top?150:80);i++){const s=6+next()*13,x=next()*W,y=next()*860,spin=next()*6.3,tone=next(),pick=next();
   if(y<200&&Math.abs(x-W/2)<240)continue; // Keep the brand line clean.
   ctx.save();ctx.translate(x,y);ctx.rotate(spin);ctx.globalAlpha=.45+tone*.55;ctx.fillStyle=colors[Math.floor(pick*colors.length)];ctx.fillRect(-s/2,-s/4,s,s/2);ctx.restore()}
 }
 ctx.fillStyle=fade(ctx.createLinearGradient(0,FLOOR-60,0,H),[0,'#070a1c00'],[.35,'#070a1c73'],[1,'#070a1ce0']);ctx.fillRect(0,FLOOR-60,W,H);

 // Brand. Same shape as logo.svg, drawn directly so the image never waits for a file.
 ctx.font='900 44px '+font;const left=(W-ctx.measureText('曲名ラッシュ').width-72)/2;
 ctx.save();ctx.translate(left,42);ctx.scale(.94,.94);
 ctx.fillStyle=fade(ctx.createLinearGradient(22,30,56,22),[0,'#85f5e8'],[.5,'#aeb4ff'],[1,'#ffb9dc']);ctx.fill(new Path2D('M22 15.6a3 3 0 0 1 2.4-2.9l28-5.6A3 3 0 0 1 56 10v31h-7V18.2L29 22.2V47h-7z'));
 path(7,37,22,20,6.5);ctx.fillStyle='#85f5e8';ctx.fill();path(34,30,22,20,6.5);ctx.fillStyle='#ffb9dc';ctx.fill();ctx.restore();
 text('曲名ラッシュ',left+72,90,44,PAPER,{align:'left'});

 // Position
 text('今回のポジション',W/2,174,34,DIM,{weight:700});
 const longest=Math.max(...rows.map(row=>Array.from(row).length)),size=Math.min(rows.length>1?178:262,(980-(longest-1)*14)/longest);
 rows.forEach((row,i)=>blockRow(Array.from(row),208+i*(size+26),size,14,()=>light,true));
 const bottom=208+rows.length*(size+26)-26;
 ctx.save();ctx.shadowColor='#000b';ctx.shadowBlur=16;ctx.shadowOffsetY=4;
 text(comment,W/2,Math.max(bottom+82,572),46,PAPER);
 const y=Math.max(bottom+262,772),digits=format(score);ctx.font='900 190px '+font;const width=Math.min(780,ctx.measureText(digits).width),start=(W-width-70)/2;
 text(digits,start,y,190,fade(ctx.createLinearGradient(0,y-150,0,y),[0,PAPER],[.5,'#fff3c4'],[1,GOLD]),{align:'left',max:780});text('点',start+width+12,y,58,GOLD,{align:'left'});
 text(!found?'次の90秒で、まずは1曲。':result.completed?'全曲コンプリート！':found+'曲正解・最大'+combo+'コンボ',W/2,Math.max(bottom+332,844),40,PAPER);
 ctx.restore();

 // Quiz for the people who see the post
 const blocks=quizBlocks(result.quiz),q=Math.min(136,(900-(blocks.length-1)*20)/blocks.length);
 path(60,962,960,268,40);ctx.fillStyle='#0a1030e0';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#ffffff45';ctx.stroke();
 text('並べかえると、何の曲？',W/2,1027,46,PAPER);blockRow(blocks,1058,q,20,i=>HUES[i%3],false);

 text('#曲名ラッシュ',62,1306,38,'#85f5e8',{align:'left'});
 text('AKB48のシングル曲で遊ぶ非公式ファンゲーム',1018,site?1279:1306,23,DIM,{weight:700,align:'right',max:640});
 if(site)text(site,1018,1313,25,PAPER,{weight:700,align:'right',max:640});
 return c;
}
