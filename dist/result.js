// Original artwork, drawn locally. 4:5 for social feeds, no external images/fonts.
import {TITLES,titleFor} from './titles.js';
const font='"KR Rounded","Noto Sans JP","Hiragino Sans","Yu Gothic","Meiryo",system-ui,sans-serif';
const numfont='"KR Rounded",Arial,Helvetica,system-ui,sans-serif';
const format=n=>Number(n).toLocaleString('ja-JP');
// Canvas text does not wait for web fonts by itself. Give up after a few seconds and draw with a device font.
export const fontsReady=globalThis.document?.fonts?Promise.race([
 Promise.all([500,700,900].map(w=>document.fonts.load(w+' 20px "KR Rounded"','曲A1'))).catch(()=>{}),
 new Promise(done=>setTimeout(done,4000))
]):Promise.resolve();
export function createResultImage(result,{site=''}={}) {
 const c=document.createElement('canvas');c.width=1080;c.height=1350;
 const ctx=c.getContext('2d'),W=c.width,H=c.height;
 const palette={ink:'#10142e',paper:'#f9f7ff',cyan:'#85f5e8',violet:'#aeb4ff',pink:'#ffb9dc',dim:'#b4b9df',gold:'#ffe6a5'};
 const tracks=Array.isArray(result.songs)?result.songs.slice(0,3):[];
 const score=Math.max(0,Math.floor(Number(result.score)||0)),found=Math.max(0,Math.floor(Number(result.found)||0)),combo=Math.max(0,Math.floor(Number(result.maxCombo)||0));
 function round(x,y,w,h,r,fill,stroke){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else{r=Math.min(r,w/2,h/2);ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}}
 function txt(value,x,y,size,color,weight=700,align='left',max=Infinity,f=font){let text=String(value);ctx.font=weight+' '+size+'px '+f;while(ctx.measureText(text).width>max&&size>20){size--;ctx.font=weight+' '+size+'px '+f}ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(text,x,y)}
 function line(x1,y1,x2,y2,color,width=1){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 function star(x,y,r,color){ctx.beginPath();for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4,rr=i%2?r*.29:r;const xx=x+Math.cos(a)*rr,yy=y+Math.sin(a)*rr;i===0?ctx.moveTo(xx,yy):ctx.lineTo(xx,yy)}ctx.closePath();ctx.fillStyle=color;ctx.fill()}
 function beam(x,tip,color){ctx.save();const g=ctx.createLinearGradient(x,0,tip,1000);g.addColorStop(0,color);g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-12,0);ctx.lineTo(x+12,0);ctx.lineTo(tip+300,1080);ctx.lineTo(tip-300,1080);ctx.closePath();ctx.fill();ctx.restore()}
 const bg=ctx.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#172341');bg.addColorStop(.52,'#141530');bg.addColorStop(1,'#272142');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 beam(180,690,'#72eee52a');beam(900,380,'#b09aff30');
 // Subtle stage grid and the large ticket frame.
 for(let y=0;y<H;y+=43)line(0,y,W,y,'#a9c3ff0a');
 for(let x=0;x<W;x+=43)line(x,0,x,H,'#a9c3ff0a');
 round(42,42,996,1266,42,'#10162ab8','#8ef5e65c');
 round(61,61,958,1228,27,null,'#b5b8e02a');
 const edge=ctx.createLinearGradient(68,0,1012,0);edge.addColorStop(0,palette.cyan);edge.addColorStop(.47,palette.violet);edge.addColorStop(1,palette.pink);
 round(70,75,940,7,3,edge);
 // Branding: concert-lit letter cube, with a crisp editorial wordmark.
 // Same shape as logo.svg, drawn directly so the image never waits for a file.
 ctx.save();ctx.translate(86,101);ctx.scale(1.66,1.66);
 const logoBeam=ctx.createLinearGradient(22,30,56,22);logoBeam.addColorStop(0,palette.cyan);logoBeam.addColorStop(.5,palette.violet);logoBeam.addColorStop(1,palette.pink);
 ctx.fillStyle=logoBeam;ctx.fill(new Path2D('M22 15.6a3 3 0 0 1 2.4-2.9l28-5.6A3 3 0 0 1 56 10v31h-7V18.2L29 22.2V47h-7z'));
 round(7,37,22,20,6.5,palette.cyan);round(34,30,22,20,6.5,palette.pink);
 ctx.restore();
 txt('推し曲パズル',208,137,53,palette.paper,950,'left',760);
 txt('AKB48のシングル曲で遊ぶ非公式パズル',210,190,26,palette.dim,700,'left',740);
 line(93,231,987,231,'#bdc5ff40',2);
 // Main score reads first at any thumbnail size.
 const {name:title,comment,level,top:isTop}=titleFor(result),badgeColor=isTop?palette.gold:palette.cyan;
 ctx.font='950 46px '+font;
 round(93,246,Math.min(890,ctx.measureText(title).width+104),74,37,badgeColor);
 star(133,283,16,palette.ink);
 txt(title,163,285,46,palette.ink,950,'left',785);
 txt('今回のポジション',984,285,26,palette.dim,750,'right',300);
 txt(comment,96,356,33,palette.paper,850,'left',885);
 const scoreText=format(score);
 const sg=ctx.createLinearGradient(100,386,970,547);sg.addColorStop(0,'#fff');sg.addColorStop(.45,'#fff0b8');sg.addColorStop(1,'#77f4e7');
 ctx.shadowColor='#6fe9de44';ctx.shadowBlur=22;txt(scoreText,91,477,scoreText.length>7?141:189,sg,950,'left',800,numfont);
 const scoreEnd=91+ctx.measureText(scoreText).width;ctx.shadowBlur=0;
 txt('点',scoreEnd+14,518,58,palette.gold,900);
 // Seven steps from the audition to the top position, filled up to this round's position.
 const steps=TITLES.length-1,gap=10,stepW=(888-gap*(steps-1))/steps;
 for(let i=0;i<steps;i++)round(96+i*(stepW+gap),566,stepW,14,7,i<level?edge:'#5f638953');
 // Side-by-side data blocks; no extra decorative badges.
 const statY=610,statH=171;
 for(const [x,label,val,suffix,color] of [[96,'最大コンボ',combo,'連',palette.pink],[552,'見つけた曲',found,'曲',palette.cyan]]){
  round(x,statY,432,statH,25,'#f4f4ff0a','#b2b5e552');
  round(x+17,statY+21,6,31,3,color);
  txt(label,x+36,statY+38,28,palette.dim,800);
  txt(format(val)+suffix,x+28,statY+111,70,palette.paper,900,'left',374);
 }
 // Personalized mini setlist: the first three found, plus actual remaining count.
 const top=820;
 txt('曲名リスト',96,top,32,palette.paper,850);
 if(found>tracks.length)txt('ほか '+(found-tracks.length)+'曲',984,top,26,palette.cyan,800,'right',310);
 if(!tracks.length){round(96,864,888,116,18,'#f4f4ff08','#aeb4ff36');txt('次の90秒で、まずは1曲。',128,922,30,palette.dim,700,'left',815)}
 else tracks.forEach((name,i)=>{
  const y=862+i*72;
  round(96,y,888,62,16,'#f4f4ff08','#aeb4ff30');
  const color=[palette.cyan,palette.pink,palette.violet][i];
  round(111,y+10,42,42,10,color);
  txt(String(i+1).padStart(2,'0'),132,y+31,22,palette.ink,900,'center',42,numfont);
  txt(name,171,y+31,34,palette.paper,850,'left',785);
 });
 // Perforation-style ticket edge, tied to the challenge and hashtag.
 ctx.setLineDash([10,11]);line(68,1101,1012,1101,'#aeb4ff60',2);ctx.setLineDash([]);
 for(const x of [65,1015]){ctx.beginPath();ctx.arc(x,1101,14,0,Math.PI*2);ctx.fillStyle='#1d2440';ctx.fill();ctx.strokeStyle='#9badce4a';ctx.stroke()}
 txt('90秒で、何曲わかる？',96,1152,43,palette.paper,950,'left',880);
 txt('#推し曲パズル',96,1213,35,palette.cyan,850,'left',880);
 if(site)txt(site,96,1261,27,palette.paper,700,'left',620,numfont);
 txt('非公式ファンゲーム',984,1261,23,palette.dim,650,'right',430);
 star(965,1155,18,palette.gold);star(932,1184,9,palette.pink);
 return c;
}
