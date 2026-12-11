import {readVolume} from './volume.js';
export let effectsVolume=readVolume('effects',1);
export function setEffectsVolume(v){
  effectsVolume=v;
  if(master)master.gain.setTargetAtTime(muted?0:v,context.currentTime,.012);
}
export function musicOutput(audio){
  const ctx=audioContext();
  if(!ctx)return null;
  const volume=ctx.createGain();ctx.createMediaElementSource(audio).connect(volume).connect(ctx.destination);
  return {ctx,volume};
}
const AudioEngine=window.AudioContext || window.webkitAudioContext;
let context;
function audioContext(){
  if(!context && AudioEngine){
    try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}
    context=new AudioEngine();
    context.addEventListener('statechange',refreshSoundButton);
  }
  return context;
}
function refreshSoundButton(){
  const button=document.getElementById('sound');
  if(!button)return;
  const playing=!muted && context?.state==='running';
  button.setAttribute('aria-pressed',String(playing));
  button.lastElementChild.textContent=muted?'音效关':playing?'音效开':'开启声音';
}

let muted = false;
let master;
function audioOutput(){
  if(!master){
    master=context.createGain();
    master.gain.value=muted?0:effectsVolume;
    master.connect(context.destination);
  }
  return master;
}
export function toggleAudio() {
  muted = !muted && context?.state==='running';
  if(!muted)unlockSteps();

  if(master)master.gain.setTargetAtTime(muted?0:effectsVolume,context.currentTime,.012);
  if (!muted) sound('heart');
  refreshSoundButton();
}
const phrases = {
  heart: [392, 587.33, 783.99], wing: [587.33, 880], success: [261.63, 392, 523.25, 659.25, 783.99, 1046.5],
  shockwave:[196,392,784,1174.66],iceTap:[1879,2637],catBell: [1318.51, 1760], warning: [196, 233.08, 174.61], jump: [294, 440],
};
export function sound(name) {
  if (muted || !AudioEngine) return;
  audioContext();
  if (context.state !== 'running') context.resume().catch(() => {});
  const start = context.currentTime + .01;
  phrases[name].forEach((pitch, index) => {
    const at = start + index * (name === 'jump' ? .035 : .09);
    for (const ratio of [1, 2.01, 3.02]) {
      const voice = context.createOscillator();
      const envelope = context.createGain();
      voice.frequency.value = pitch * ratio;
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(.1 / ratio ** 2, at + .018);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + 1.05 / Math.sqrt(ratio));
      voice.connect(envelope).connect(audioOutput());
      voice.start(at);
      voice.stop(at + 1.12);
    }
  });
  if (name === 'jump') {
    const buffer = context.createBuffer(1, context.sampleRate * .35, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / samples.length) ** 2;
    const wind = context.createBufferSource();
    wind.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.frequency.value = 580;
    const gain = context.createGain();
    gain.gain.value = .065;
    wind.connect(filter).connect(gain).connect(audioOutput());
    wind.start(start);
  }
}
// Each outward crossing on the forest rail sounds exactly one scale degree.
const forestPitches=[523.25,587.33,659.25,698.46,783.99];
export function forestNote(step,side){
  if(muted||effectsVolume<=0||context?.state!=='running')return;
  const at=context.currentTime,space=context.createStereoPanner();
  space.pan.value=side*step*.12;space.connect(audioOutput());
  const tone=context.createOscillator(),gain=context.createGain();
  tone.type='triangle';tone.frequency.value=forestPitches[step-1];
  gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(.105,at+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,at+.49);
  tone.connect(gain).connect(space);tone.start(at);tone.stop(at+.50);
  tone.onended=()=>{tone.disconnect();gain.disconnect();space.disconnect();};
}

// Short reusable mono samples. Pan each launch and its report to the same side of the castle.
export function makeFireworkAudio(){
  const samples=new Map(),active=new Set();
  function sample(ctx,burst,variant){
    const key=(burst?'burst':'lift')+variant;
    if(samples.has(key))return samples.get(key);
    const duration=burst?1.25:.85,rate=ctx.sampleRate;
    const buffer=ctx.createBuffer(1,Math.ceil(duration*rate),rate);
    const out=buffer.getChannelData(0);
    let low=0,mid=0,phase=0;
    for(let i=0;i<out.length;i++){
      const t=i/rate,u=t/duration,noise=Math.random()*2-1;
      low+=.035*(noise-low);mid+=.29*(noise-mid);
      if(burst){
        phase+=2*Math.PI*(46+variant*3+69*Math.exp(-t*15))/rate;
        const crack=(noise-mid)*Math.exp(-t*33)*.40;
        const boom=(Math.sin(phase)*.22+low*1.8)*Math.exp(-t*5.8);
        const shimmer=(noise-mid)*.105*Math.pow(Math.max(0,Math.sin(117*t+1.9*Math.sin(41*t+variant))),12)
          *(1-Math.exp(-16*t))*Math.exp(-3.9*t);
        out[i]=(crack+boom+shimmer)*Math.min(1,t/.003)*Math.min(1,(duration-t)/.06);
      }else{
        phase+=2*Math.PI*((470+variant*62)*Math.pow(2,1.42*u)+16*Math.sin(38*t))/rate;
        const envelope=Math.min(1,t/.045)*Math.min(1,(duration-t)/.12);
        out[i]=envelope*((.046+.026*u)*Math.sin(phase)+.16*(mid-low))*(.80+.20*Math.sin(t*88));
      }
    }
    samples.set(key,buffer);return buffer;
  }
  return {
    play(burst,shell,pan){
      if(muted||effectsVolume<=0||context?.state!=='running'||document.hidden)return;
      const voice=context.createBufferSource(),space=context.createStereoPanner();
      voice.buffer=sample(context,burst,shell%3);space.pan.value=pan;
      voice.connect(space).connect(audioOutput());active.add(voice);
      voice.onended=()=>{active.delete(voice);voice.disconnect();space.disconnect();};
      voice.start();
    },
    stop(){for(const voice of active)voice.stop();active.clear();}
  };
}

export function playRevelation(thunderDelay=0){
  if(!AudioEngine)return;
  audioContext();
  context.resume().catch(()=>{});
  const ctx=context,start=ctx.currentTime+.008;
  const mix=ctx.createGain();
  mix.gain.value=.65;
  mix.connect(audioOutput());
  const echo=ctx.createDelay(1);
  echo.delayTime.value=.235;
  const feedback=ctx.createGain();
  feedback.gain.value=.29;
  echo.connect(feedback).connect(echo);
  feedback.connect(mix);
  function layer(source,offset,duration,peak,attack,pan,filter){
    const at=start+offset, envelope=ctx.createGain(),space=ctx.createStereoPanner();
    space.pan.value=pan;
    envelope.gain.setValueAtTime(.0001,at);
    envelope.gain.exponentialRampToValueAtTime(peak,at+attack);
    envelope.gain.exponentialRampToValueAtTime(.0001,at+duration);
    (filter?source.connect(filter):source).connect(envelope).connect(space);
    space.connect(mix);space.connect(echo);
    source.start(at);source.stop(at+duration+.01);
  }
  function noise(pink,duration){
    const buffer=ctx.createBuffer(1,Math.ceil(duration*ctx.sampleRate),ctx.sampleRate);
    const samples=buffer.getChannelData(0);
    let a=0,b=0,c=0;
    for(let i=0;i<samples.length;i++){
      const white=Math.random()*2-1;
      a=.99765*a+white*.099046;b=.963*b+white*.2965164;c=.57*c+white*1.0526913;
      samples[i]=pink?(a+b+c+white*.1848)*.18:white;
    }
    const source=ctx.createBufferSource();source.buffer=buffer;return source;
  }
  const low=ctx.createBiquadFilter();low.type='lowpass';
  low.frequency.setValueAtTime(1600,start+thunderDelay);low.frequency.exponentialRampToValueAtTime(160,start+thunderDelay+1.5);
  layer(noise(true,1.9),thunderDelay,1.8,.85,.05,-.24,low);
  const sub=ctx.createOscillator();
  sub.frequency.setValueAtTime(60,start+thunderDelay);sub.frequency.exponentialRampToValueAtTime(30,start+thunderDelay+1.2);
  layer(sub,thunderDelay,1.35,.34,.035,0);
  const wind=ctx.createBiquadFilter();wind.type='bandpass';wind.Q.value=.83;
  wind.frequency.setValueAtTime(420,start+.6);wind.frequency.exponentialRampToValueAtTime(2400,start+2.15);
  layer(noise(false,2.1),.6,2,.28,.51,.36,wind);
  [523.25,783.99,987.77,1174.66,1318.51].forEach((pitch,i)=>{
    for(const ratio of [1,2,4.01]){
      const voice=ctx.createOscillator();voice.frequency.value=pitch*ratio;
      layer(voice,2+i*.11,1.9/Math.sqrt(ratio),.16/ratio**1.8,.014,(i-2)*.22);
    }
  });
  setTimeout(()=>{echo.disconnect();feedback.disconnect();mix.disconnect();},7000);
}

// Ambient footsteps share the master mute and start after a browser user gesture.
function unlockSteps(){
  if(muted || !AudioEngine)return;
  const ctx=audioContext();
  if(ctx.state==='running')return;
  ctx.resume().then(refreshSoundButton).catch(refreshSoundButton);
  const prime=ctx.createBufferSource();
  prime.buffer=ctx.createBuffer(1,1,ctx.sampleRate);
  prime.connect(ctx.destination);prime.onended=()=>prime.disconnect();prime.start();
}
function unlockOnGesture(event){
  if(event.target?.closest?.('#sound') || document.activeElement?.id==='sound' && event.type==='keydown')return;
  unlockSteps();
}
for(const event of ['touchend','pointerup','click','keydown']){
  window.addEventListener(event,unlockOnGesture,{capture:true,passive:true});
}
refreshSoundButton();
let rustle;
export function stepSound(cat,pan,distance){
  if(muted||context?.state!=='running'||document.hidden)return;
  const ctx=context,t=ctx.currentTime;
  const space=ctx.createStereoPanner();
  space.pan.value=Math.max(-.85,Math.min(.85,pan));
  const gain=ctx.createGain();
  gain.gain.value=(cat?1:.15)/(1+.08*distance);
  space.connect(gain).connect(audioOutput());
  function tone(hz,end,volume,length){
    const osc=ctx.createOscillator(),env=ctx.createGain();
    osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+length);
    env.gain.setValueAtTime(.0001,t);
    env.gain.exponentialRampToValueAtTime(volume,t+.006);
    env.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(env).connect(space);osc.start(t);osc.stop(t+length);
  }
  if(cat){
    tone(240,125,.042,.075);
    tone(2400,2395,.019,.19);
    tone(3600,3594,.009,.13);
  }else{
    if(!rustle){
      rustle=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.12),ctx.sampleRate);
      const samples=rustle.getChannelData(0);
      let low=0,mid=0;
      for(let i=0;i<samples.length;i++){
        const white=Math.random()*2-1;
        low=.99*low+.055*white;mid=.86*mid+.16*white;
        samples[i]=(low+mid+.11*white)*Math.sin(Math.PI*i/samples.length)**2;
      }
    }
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    source.buffer=rustle;source.playbackRate.value=.9+Math.random()*.18;
    filter.type='bandpass';filter.frequency.setValueAtTime(900+Math.random()*140,t);filter.frequency.exponentialRampToValueAtTime(510,t+.12);filter.Q.value=.58;
    source.connect(filter).connect(space);source.start(t);
    tone(94,76,.024,.065);
  }
}

export const oracleText='光之子，你要完成你的修炼才能进入光域。';
const rewards={
  coin: [988,1319],
  item: [523,659,880],
  gem: [659,988,1319],
  wing: [784,1047],
  charge: [392,523,659,784],
  badge: [523,659,784,1047],
  finale: [392,523,659,784,1047,1319]
};
const notes=new Map();
let synth;
let nextReward=0;

// Call after granting the reward. Unknown item classes use the standard item chime.
export async function rewardSound(kind='item'){
  if(muted || !AudioEngine)return;
  const ctx=audioContext();
  if(ctx.state!=='running'){
    try{await ctx.resume();}catch{return;}
  }
  if(!synth){
    synth=import('zzfx').then(({ZZFX})=>{
      // Only the synthesizer is needed. Route all playback through the game's unlocked context.
      ZZFX.audioContext.close().catch(()=>{});
      return ZZFX;
    });
  }
  let engine;
  try{engine=await synth;}catch{sound('wing');return;}
  if(muted || ctx.state!=='running')return;
  const pitches=rewards[kind]??rewards.item;
  const at=Math.max(ctx.currentTime+.01,nextReward);
  nextReward=at+.14;
  pitches.forEach((hz,i)=>{
    if(!notes.has(hz)){
      const samples=engine.buildSamples(.076,0,hz,.009,.018,.36);
      const buffer=ctx.createBuffer(1,samples.length,engine.sampleRate);
      buffer.getChannelData(0).set(samples);
      notes.set(hz,buffer);
    }
    const voice=ctx.createBufferSource();
    voice.buffer=notes.get(hz);voice.connect(audioOutput());
    voice.start(at+i*.085);
  });
}

export function pierRumble(duration){
  if(muted||!AudioEngine)return;
  const ctx=audioContext(),t=ctx.currentTime;
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*(duration+.18)),ctx.sampleRate);
  const samples=noise.getChannelData(0);
  let slow=0,mid=0;
  for(let i=0;i<samples.length;i++){
    const white=Math.random()*2-1;
    slow=.992*slow+.055*white;mid=.87*mid+.14*white;
    samples[i]=(slow+mid+.09*white)*(.7+.3*Math.sin(i/ctx.sampleRate*33));
  }
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  source.buffer=noise;filter.type='lowpass';filter.frequency.setValueAtTime(40,t);
  filter.frequency.exponentialRampToValueAtTime(140,t+duration-.05);
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.52,t+duration-.07);
  gain.gain.exponentialRampToValueAtTime(.001,t+duration+.18);
  source.connect(filter).connect(gain).connect(audioOutput());source.start(t);
  for(const [hz,end,level,span] of [[82,38,.16,.4],[660,660,.044,.52],[990,990,.026,.48]]){
    const osc=ctx.createOscillator(),env=ctx.createGain(),at=t+duration;
    osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(end,at+span);
    env.gain.setValueAtTime(.0001,at);env.gain.exponentialRampToValueAtTime(level,at+.014);env.gain.exponentialRampToValueAtTime(.0001,at+span);
    osc.connect(env).connect(audioOutput());osc.start(at);osc.stop(at+span);
  }
}

export function doorCreak(){
  if(muted||!AudioEngine)return;
  const ctx=audioContext();
  if(ctx.state!=='running')return;
  const at=ctx.currentTime;
  const hinge=ctx.createOscillator(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  hinge.type='triangle';
  hinge.frequency.setValueAtTime(146,at);
  hinge.frequency.exponentialRampToValueAtTime(218,at+.14);
  hinge.frequency.exponentialRampToValueAtTime(82,at+.28);
  filter.type='bandpass';filter.frequency.value=325;filter.Q.value=1.2;
  gain.gain.setValueAtTime(.0001,at);
  gain.gain.exponentialRampToValueAtTime(.038,at+.05);
  gain.gain.setValueAtTime(.023,at+.14);
  gain.gain.exponentialRampToValueAtTime(.0001,at+.3);
  hinge.connect(filter).connect(gain).connect(audioOutput());
  hinge.start(at);hinge.stop(at+.31);
}
