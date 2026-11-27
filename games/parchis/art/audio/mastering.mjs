// Offline processing of recorded samples. Production plays the resulting WAVs.
export function audioLevels(samples){
  let peak=0,power=0;for(const sample of samples){peak=Math.max(peak,Math.abs(sample));power+=sample*sample;}
  return {peak,rms:Math.sqrt(power/Math.max(1,samples.length))};
}
export function softenRecording(input,sampleRate,{highPassHz=65,cutoffHz=1800,peakCeiling=.28,rmsCeiling=.06,attackMs=12,releaseMs=50,gain=.8,normalize=false,targetRms=.12,maxGain=12,drive=1}={}){
  const samples=Float32Array.from(input),highPass=Math.exp(-2*Math.PI*highPassHz/sampleRate);let previousInput=0,previousOutput=0;
  for(let i=0;i<samples.length;i++){const value=samples[i],filtered=highPass*(previousOutput+value-previousInput);previousInput=value;previousOutput=filtered;samples[i]=filtered;}
  if(drive>1){const normalizer=Math.tanh(drive);for(let i=0;i<samples.length;i++)samples[i]=Math.tanh(samples[i]*drive)/normalizer;}
  // Fourth-order Butterworth: remove bright upper harmonics without a resonant peak.
  for(const q of [.5411961001,1.3065629649]){
    const angle=2*Math.PI*cutoffHz/sampleRate,cos=Math.cos(angle),alpha=Math.sin(angle)/(2*q),norm=1/(1+alpha),b0=(1-cos)*.5*norm,b1=(1-cos)*norm,b2=b0,a1=-2*cos*norm,a2=(1-alpha)*norm;
    let x1=0,x2=0,y1=0,y2=0;
    for(let i=0;i<samples.length;i++){const x=samples[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;samples[i]=y;}
  }
  const attack=Math.max(1,sampleRate*attackMs/1000),release=Math.max(1,sampleRate*releaseMs/1000);
  for(let i=0;i<samples.length;i++)samples[i]*=Math.min(1,i/attack,(samples.length-1-i)/release);
  const levels=audioLevels(samples),requested=normalize?Math.min(maxGain,targetRms/(levels.rms||1)):gain,attenuation=Math.min(requested,peakCeiling/(levels.peak||1),rmsCeiling/(levels.rms||1));
  for(let i=0;i<samples.length;i++)samples[i]*=attenuation;
  return samples;
}
