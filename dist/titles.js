// Playful in-game positions derived from this round's score. Not stored, not verified, not a ranking.
// Tuned to what a person can do in 90 seconds. Simulated rounds: 4 songs score about 440, 5 songs 620,
// 7 songs 860, 9 songs 1,400. The top position needs roughly 11 songs with the combo kept alive.
// Never use real member names. Always present these as the result of this game.
export const TITLES=Object.freeze([
 [0,'オーディション挑戦中','','合格まで、あと1曲！'],
 [1,'研究生','研究生に合格','レッスン開始。めざせ昇格！'],
 [200,'正規メンバー','正規メンバーに昇格','昇格おめでとう！'],
 [400,'アンダーガールズ','アンダーガールズ入り','選抜の背中が見えてきた！'],
 [700,'選抜メンバー','選抜入り','ついに名前を呼ばれた！'],
 [1000,'神7','神7入り','ここからは、別格の世界。'],
 [1500,'センター','センター獲得','立ち位置は、ゼロ番。'],
 [2500,'絶対的センター','絶対的センター誕生','この景色は、誰にも譲れない。']
].map(([min,name,up,comment])=>Object.freeze({min,name,up,comment})));
const levelOf=score=>{let i=0;while(i+1<TITLES.length&&score>=TITLES[i+1].min)i++;return i};
export function titleFor(result){
 const score=Math.max(0,Number(result?.score)||0),level=levelOf(score),now=TITLES[level],next=TITLES[level+1];
 // From zero, one song is the goal; after that, show the point gap.
 return {name:now.name,comment:now.comment,level,top:!next,goal:!next?'':(level?'あと'+(next.min-score).toLocaleString('ja-JP')+'点で':'あと1曲で')+next.up+'！'};
}
// What to announce when a correct answer moves the player up during a round.
export function promotion(before,after){const a=levelOf(before),b=levelOf(after);return b>a?TITLES[b].up+'！':''}
