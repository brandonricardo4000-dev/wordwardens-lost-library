// Small synthesized feedback system: no external sound files or additional package.
let context=null,master=null,volume=.6,muted=false;
function ensureContext(){
 if(!context){
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass)return null;
  context=new AudioContextClass();
  master=context.createGain();master.gain.value=muted?0:volume;master.connect(context.destination);
 }
 if(context.state==='suspended')context.resume().catch(()=>{});
 return context;
}
export function unlock(){ensureContext();}
export function setVolume(value){
 volume=Math.max(0,Math.min(1,Number(value)||0));
 if(master&&context)master.gain.setTargetAtTime(muted?0:volume,context.currentTime,.05);
}
export function setMuted(value){
 muted=!!value;
 if(master&&context)master.gain.setTargetAtTime(muted?0:volume,context.currentTime,.05);
}
export function getAudioSettings(){return {volume,muted};}
function tone({frequency=440,duration=.18,type='sine',gain=.15,delay=0,slideTo=null}={}){
 const c=ensureContext();if(!c||!master)return;
 const start=c.currentTime+delay,osc=c.createOscillator(),envelope=c.createGain();
 osc.type=type;osc.frequency.setValueAtTime(frequency,start);
 if(slideTo)osc.frequency.exponentialRampToValueAtTime(Math.max(1,slideTo),start+duration);
 envelope.gain.setValueAtTime(.0001,start);
 envelope.gain.linearRampToValueAtTime(gain,start+.012);
 envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
 osc.connect(envelope);envelope.connect(master);osc.start(start);osc.stop(start+duration+.025);
}
function chord(notes,options={}){
 notes.forEach((frequency,index)=>tone({...options,frequency,delay:(options.delay||0)+index*(options.stagger??.06)}));
}
export const sfx={
 uiClick:()=>tone({frequency:720,duration:.05,type:'triangle',gain:.08}),
 correct:()=>chord([659.25,880],{duration:.22,gain:.14,stagger:.06}),
 wrong:()=>tone({frequency:230,duration:.22,slideTo:150,gain:.11}),
 hint:()=>tone({frequency:520,duration:.14,type:'triangle',gain:.08}),
 sealRestored:()=>chord([392,523.25,659.25,783.99],{duration:.65,gain:.14,stagger:.09}),
 levelUp:()=>chord([523.25,659.25,783.99,1046.5],{duration:.75,type:'triangle',gain:.14,stagger:.07}),
 bossDefeated:()=>chord([196,246.94,293.66,392],{duration:.9,type:'sawtooth',gain:.075,stagger:.13}),
 rescue:()=>chord([523.25,659.25,783.99,1046.5,1318.5],{duration:1,gain:.12,stagger:.08}),
 jump:()=>tone({frequency:300,duration:.12,gain:.065,slideTo:540}),
 land:()=>tone({frequency:150,duration:.08,gain:.075,slideTo:80})
};
export function dispose(){
 if(context){context.close().catch(()=>{});context=null;master=null;}
}
