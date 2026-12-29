// Scheduling policy only; never drives game rules or the server clock.
export function pollDelay({hasRoom, visible, connected=true, finished, myTurn, failures=0}) {
  if(!hasRoom||!visible||!connected||finished)return null;
  if(failures>0)return Math.min(30000,2000*2**Math.min(failures-1,4));
  return myTurn?6000:1200;
}
export function secondsRemaining(deadlinePerf,nowPerf) {
  return Math.max(0,Math.ceil((deadlinePerf-nowPerf)/1000));
}

export function elapsedSeconds(baseMilliseconds,receivedPerf,nowPerf,finished=false) {
  return Math.max(0,Math.floor((baseMilliseconds+(finished?0:Math.max(0,nowPerf-receivedPerf)))/1000));
}
export function formatDuration(seconds) {
  const hours=Math.floor(seconds/3600), mins=Math.floor(seconds%3600/60), secs=seconds%60;
  return (hours?hours+":"+String(mins).padStart(2,"0"):String(mins))+":"+String(secs).padStart(2,"0");
}
