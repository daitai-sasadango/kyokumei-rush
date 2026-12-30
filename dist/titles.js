// Playful titles derived from this round's score. Not stored, not verified, not a ranking.
// Tuned to what a person can do in 90 seconds. Simulated rounds: 4 songs score about 440, 5 songs 620,
// 7 songs 860, 9 songs 1,400. The top title needs roughly 11 songs with the combo kept alive.
export const TITLES=Object.freeze([
 [0,'まずは1曲から'],
 [1,'曲名さがし見習い'],
 [200,'シングル好き'],
 [400,'シングル通'],
 [700,'シングル博士'],
 [1000,'曲名の達人'],
 [1500,'曲名マスター'],
 [2500,'歩くディスコグラフィー']
].map(([min,name])=>Object.freeze({min,name})));
export function titleFor(result){
 const score=Math.max(0,Number(result?.score)||0);
 let i=0;while(i+1<TITLES.length&&score>=TITLES[i+1].min)i++;
 const next=TITLES[i+1];
 // The first step is "find a song", so a point gap is only shown after that.
 return {name:TITLES[i].name,top:!next,next:i>0&&next?{name:next.name,points:next.min-score}:null};
}
