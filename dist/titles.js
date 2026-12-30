// Playful titles derived from this round's score. Not stored, not verified, not a ranking.
// Thresholds come from simulated rounds: about 15s per song scores 600, 9s scores 1,400, 5s scores 4,600.
export const TITLES=Object.freeze([
 [0,'まずは1曲から'],
 [1,'曲名さがし見習い'],
 [400,'シングル好き'],
 [800,'シングル通'],
 [1500,'シングル博士'],
 [3000,'曲名の達人'],
 [4500,'曲名マスター'],
 [6500,'歩くディスコグラフィー']
].map(([min,name])=>Object.freeze({min,name})));
export const COMPLETE_TITLE='全曲制覇の伝説';
export function titleFor(result){
 if(result?.completed)return {name:COMPLETE_TITLE,next:null};
 const score=Math.max(0,Number(result?.score)||0);
 let i=0;while(i+1<TITLES.length&&score>=TITLES[i+1].min)i++;
 const next=TITLES[i+1];
 // The first step is "find a song", so a point gap is only shown after that.
 return {name:TITLES[i].name,next:i>0&&next?{name:next.name,points:next.min-score}:null};
}
