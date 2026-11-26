export function percentageOf(value,total){
  if(!total)return 0;
  const numerator=value*10000,denominator=total;
  const cents=Math.floor(numerator/denominator),remainder=numerator%denominator;
  // DecimalFormat("0.00") uses half-even rounding. Integer remainders avoid float ties.
  const rounded=cents+(remainder*2>denominator||remainder*2===denominator&&cents%2?1:0);
  return rounded/100;
}
export function progressOf(pieces,goal){
  const goals=pieces.filter(p=>p.step===goal).length;
  // Position zero is the exit square: it contributes one unit, while home contributes zero.
  const percent=pieces.length&&goals===pieces.length?100:Math.min(99.99,percentageOf(pieces.reduce((sum,p)=>sum+Math.max(0,p.step+1),0),pieces.length*(goal+1)));
  return {percent,goals};
}
