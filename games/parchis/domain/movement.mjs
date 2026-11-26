// The server owns the full timeline, including TV approach and return to the board.
export function movementAnimation({id,tracks,beforePieces,startedAt}){
  const first=tracks[0],base={id,pieceId:first.pieceId,from:first.from,to:first.to,fromCell:first.fromCell,path:first.path,startedAt};
  const leadIn=280,stepDuration=260,returnDuration=420,captureDuration=600;let offset=0;
  const timed=tracks.map(track=>{offset+=leadIn;const duration=track.motion==='direct'?captureDuration:track.path.length*stepDuration,result={...track,offset,duration};offset+=duration+(track.captures.length?captureDuration:0);return result;});
  const last=timed.at(-1),arrivalAt=last.offset+last.duration;
  return {...base,style:'step',leadIn,stepDuration,returnDuration,captureDuration,arrivalAt,returnAt:offset,duration:offset+returnDuration,tracks:timed,beforePieces};
}
