let offset,best;

export function observeSnapshot(serverTime){
  if(offset===undefined&&Number.isFinite(serverTime))offset=serverTime-performance.now();
}

export function syncClock(serverTime,sent,received){
  if(!Number.isFinite(serverTime))return;
  const latency=received-sent;
  if(!best||latency<=best.latency||received-best.received>30000){
    best={latency,received};
    offset=serverTime-(sent+received)/2;
  }
}

export function serverNow(){
  return offset===undefined?Date.now():performance.now()+offset;
}
