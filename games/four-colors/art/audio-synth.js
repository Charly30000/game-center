// Fuente de autoría para exportar WAV. No se importa ni sintetiza durante el juego.
const noiseBuffers=new WeakMap();

export function renderFourColorsCue(context,destination,kind,{at=context.currentTime,onEnded=()=>{}}={}){
  const voices=[];
  function connect(source,nodes,start,duration){
    const voice={source,nodes,close(){source.onended=null;for(const node of [source,...nodes])node.disconnect();}};
    let previous=source;for(const node of nodes){previous.connect(node);previous=node;}previous.connect(destination);
    source.onended=()=>{voice.close();onEnded(voice);};voices.push(voice);source.start(at+start);source.stop(at+start+duration+.015);
  }
  function tone(frequency,start=0,duration=.15,volume=.12,end=frequency,type='sine'){
    const source=context.createOscillator(),envelope=context.createGain(),time=at+start;
    source.type=type;source.frequency.setValueAtTime(frequency,time);source.frequency.exponentialRampToValueAtTime(end,time+duration);
    envelope.gain.setValueAtTime(.0001,time);envelope.gain.exponentialRampToValueAtTime(volume,time+.006);envelope.gain.exponentialRampToValueAtTime(.0001,time+duration);
    connect(source,[envelope],start,duration);
  }
  function paper(start=0,duration=.09,volume=.14,frequency=1800){
    if(!noiseBuffers.has(context)){
      const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*.24),context.sampleRate),samples=buffer.getChannelData(0);let seed=17441;
      for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;samples[i]=seed/2147483648-1;}
      noiseBuffers.set(context,buffer);
    }
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),envelope=context.createGain(),time=at+start;
    source.buffer=noiseBuffers.get(context);filter.type='bandpass';filter.frequency.setValueAtTime(frequency,time);filter.frequency.exponentialRampToValueAtTime(frequency*.45,time+duration);filter.Q.value=.7;
    envelope.gain.setValueAtTime(.0001,time);envelope.gain.exponentialRampToValueAtTime(volume,time+.009);envelope.gain.exponentialRampToValueAtTime(.0001,time+duration);
    connect(source,[filter,envelope],start,duration);
  }
  const notes=(frequencies,spacing=.095,duration=.2,volume=.1)=>frequencies.forEach((frequency,index)=>tone(frequency,index*spacing,duration,volume,frequency*.997,'triangle'));
  switch(kind){
    case 'play':paper();tone(195,.04,.1,.16,95);break;
    case 'draw':for(let i=0;i<3;i++)paper(i*.055,.075,.1,2400+i*250);tone(390,.08,.13,.07,520);break;
    case 'reverse':paper();tone(350,.025,.19,.11,860,'triangle');tone(860,.19,.19,.1,350,'triangle');break;
    case 'skip':paper();tone(620,.03,.09,.11,590);tone(310,.14,.12,.12,280);break;
    case 'color':notes([392,493.88,587.33,783.99],.065,.23,.09);break;
    case 'penalty':tone(146.83,0,.19,.15,130.81,'triangle');tone(196,.12,.2,.12,164.81,'triangle');tone(293.66,.24,.22,.09,261.63);break;
    case 'last':notes([783.99,1174.66,1567.98],.11,.26,.09);break;
    case 'shuffle':for(let i=0;i<5;i++)paper(i*.04,.09,.1,1200+i*260);break;
    case 'turn':tone(523.25,0,.17,.1);tone(783.99,.11,.27,.1);break;
    case 'pass':tone(349.23,0,.15,.08,261.63);break;
    case 'passRequired':notes([440,349.23],.15,.22,.07);break;
    case 'select':tone(660,0,.055,.055,740);break;
    case 'ready':notes([392,587.33],.08,.19,.08);break;
    case 'error':tone(220,0,.13,.08,185);tone(185,.13,.15,.06,164.81);break;
    case 'start':paper();notes([261.63,329.63,392,523.25],.1,.32,.09);break;
  }
  return voices;
}
