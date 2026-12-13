import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {World,LOCATIONS} from './World.js';
import {Player} from './Player.js';
import {GUARDIANS,FINAL_TRIAL,buildGuardianEncounter,buildFinalEncounter} from './Quest.js';
import {getLevelInfo} from './Beliefs.js';
import {createBeliefAcademy} from './BeliefAcademy.js';
import {getRenderProfile,createComposer,addGuardianAura,spawnBurst} from './Effects.js';
import * as Audio from './Audio.js';
import * as UI from './UI.js';
import {Multiplayer} from './Multiplayer.js';
import {createGameplayV8} from './GameplayV8.js';
const $=UI.$;
const renderProfile=getRenderProfile();
let qualityPixelRatio=renderProfile.startingPixelRatio;
let qualitySampleTime=0,qualitySampleFrames=0;
const canvas=$('world');
const renderer=new THREE.WebGLRenderer({canvas,antialias:renderProfile.antialias,powerPreference:'high-performance'});
renderer.setPixelRatio(qualityPixelRatio);renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=renderProfile.shadows;renderer.shadowMap.type=THREE.PCFShadowMap;
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0xb9c8b2,78,185);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,500);
const hemi=new THREE.HemisphereLight(0xd8e9ef,0x52634a,1.75);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe4bb,2.15);sun.position.set(-55,85,35);sun.castShadow=renderProfile.shadows;if(renderProfile.shadows)sun.shadow.mapSize.set(renderProfile.shadowMapSize,renderProfile.shadowMapSize);sun.shadow.camera.left=-95;sun.shadow.camera.right=95;sun.shadow.camera.top=95;sun.shadow.camera.bottom=-95;sun.shadow.camera.near=1;sun.shadow.camera.far=220;sun.shadow.bias=-0.00018;sun.shadow.normalBias=0.025;scene.add(sun);
const fill=new THREE.DirectionalLight(0x91bdd0,.55);fill.position.set(70,30,-45);scene.add(fill);
const sky=new Sky();sky.scale.setScalar(450000);scene.add(sky);const su=sky.material.uniforms;su.turbidity.value=7;su.rayleigh.value=1.9;su.mieCoefficient.value=.004;su.mieDirectionalG.value=.82;const sunDir=new THREE.Vector3().setFromSphericalCoords(1,THREE.MathUtils.degToRad(82),THREE.MathUtils.degToRad(215));su.sunPosition.value.copy(sunDir);
let composer;
const particles=[];
const guardianAuras={};
({composer}=createComposer(renderer,scene,camera,renderProfile));
const world=new World(scene,(p,id)=>{$('loadFill').style.width=(6+p*55)+'%';$('loadText').textContent=`Building ${id||'the valley'}…`;});
world.lowPower=renderProfile.constrained;
const multiplayer=new Multiplayer({
 world,
 onState:renderCoop,
 onStatus:message=>{const el=$('coopStatus');if(el)el.textContent=message;if(started&&multiplayer.active)UI.toast(message);},
 onStarted:()=>{applyCoopSpawn();UI.hide('coopScreen');startGame(true);UI.toast('Your team has entered the valley. Find the three marked shared trials.');}
});
let player,actors={},enemyActors=[],townCitizens=[],miraActor,elderActor,bossActor,gameplay,started=false,paused=true,modalOpen=false,last=performance.now(),clock=0,currentTarget=null,waypoint=null;
const state={elderMet:false,recovered:{},restored:{},defeated:{},clues:[],codex:[],beliefsProgress:{},sideQuests:{},xp:0,hp:100,bossDefeated:false,rescued:false};
const saveKey='wordwardens-lost-library-v7';
try{const saved=JSON.parse(localStorage.getItem(saveKey)||'null');if(saved)Object.assign(state,saved);}catch{}
state.beliefsProgress ||= {};state.sideQuests ||= {};
function save(){localStorage.setItem(saveKey,JSON.stringify(state));}
function dist(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
function pos(x,z){return new THREE.Vector3(x,0,z);}
function setObjective(){
 const restored=Object.keys(state.restored).filter(k=>state.restored[k]).length;
 if(!state.elderMet)UI.updateQuest('Find Elder Asher','Speak with the elder beside the Waystone.',restored);
 else if(restored<4)UI.updateQuest(restored?`Return to the Waystone`:'Recover the four Echo Seals',restored?`You carry ${Object.keys(state.recovered).filter(k=>state.recovered[k]&&!state.restored[k]).length} seal fragment(s). Restore them at Old Town.`:'Explore in any order. Find the four guardians and uncover clues along the way.',restored);
 else if(!state.bossDefeated)UI.updateQuest('Enter the Shadow Fortress','The four seals are restored. Find the Hollow King.',restored);
 else UI.updateQuest('Find Mira','The Hollow King has fallen. Free Mira from the fortress.',restored);
 $('areaName').textContent=currentArea().name;$('areaTag').textContent=currentArea().name;
}
function currentArea(){const p=player?.position||pos(0,0);let best=LOCATIONS[0];for(const a of LOCATIONS){if(dist(p,a)<dist(p,best))best=a;}return best;}
function updateMap(){
 for(const id of ['miniMap','worldMap']){const c=$(id),ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#1b3435';ctx.fillRect(0,0,w,h);
  const sx=w/190,sz=h/160,px=x=>(x+95)*sx,pz=z=>(z+80)*sz;
  const areas=[['OLD TOWN',0,4,'#9a8159',20,20],['WHISPERING GROVE',-53,-30,'#34583e',16,16],['SCRIPTORIUM',-53,36,'#5b655b',10,10],['WINDMILL FIELDS',-34,-5,'#77704c',12,10],['OLD MINE',28,-23,'#62534a',8,8],['SHADOW FORTRESS',54,-8,'#4d4b56',11,11]];
  areas.forEach(([name,x,z,col,rx,rz])=>{ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(px(x),pz(z),rx*sx,rz*sz,0,0,Math.PI*2);ctx.fill();if(id==='worldMap'){ctx.fillStyle='#f2e7cf';ctx.font='bold 13px Arial';ctx.textAlign='center';ctx.fillText(name,px(x),pz(z));}});
  ctx.strokeStyle='#c4a678';ctx.lineWidth=id==='miniMap'?5:9;ctx.lineCap='round';ctx.beginPath();[[-9,8],[-15,8],[-21,3],[-25,-7],[-34,-17],[-42,-24],[-53,-30]].forEach((p,i)=>i?ctx.lineTo(px(p[0]),pz(p[1])):ctx.moveTo(px(p[0]),pz(p[1])));ctx.moveTo(px(0),pz(4));[[-7,14],[-16,22],[-26,28],[-39,33],[-51,36]].forEach(p=>ctx.lineTo(px(p[0]),pz(p[1])));ctx.moveTo(px(0),pz(4));[[14,8],[22,3],[29,-2],[39,-6],[48,-8]].forEach(p=>ctx.lineTo(px(p[0]),pz(p[1])));ctx.moveTo(px(0),pz(4));[[7,-5],[15,-10],[21,-18],[28,-23]].forEach(p=>ctx.lineTo(px(p[0]),pz(p[1])));ctx.stroke();
  GUARDIANS.forEach(g=>{ctx.fillStyle=state.restored[g.id]?'#84c79a':'#d77c73';ctx.beginPath();ctx.arc(px(g.x),pz(g.z),id==='miniMap'?5:8,0,Math.PI*2);ctx.fill();});
  world.markers.forEach(m=>{if(!state.clues.includes(m.id)){ctx.fillStyle='#73c8c1';ctx.beginPath();ctx.arc(px(m.x),pz(m.z),id==='miniMap'?3:6,0,Math.PI*2);ctx.fill();}});
  if(player){ctx.fillStyle='#f1ce80';ctx.strokeStyle='#1c292a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px(player.position.x),pz(player.position.z),id==='miniMap'?6:9,0,Math.PI*2);ctx.fill();ctx.stroke();}
  if(waypoint){ctx.strokeStyle='#f5df9c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px(waypoint.x),pz(waypoint.z),id==='miniMap'?8:13,0,Math.PI*2);ctx.stroke();}
 }
}
function showInteraction(target){
 $('interactionText').textContent=target.label;
 $('interaction').classList.remove('hidden');
 const button=$('touchInteract');
 if(button){
  const guardian=GUARDIANS.some(g=>g.id===target.id);
  button.textContent=guardian?'START TRIAL':'TALK / USE';
  button.setAttribute('aria-label',guardian?'Start Scripture challenge':'Talk or use');
  button.classList.toggle('challenge-ready',guardian);
 }
}
function hideInteraction(){
 $('interaction').classList.add('hidden');
 const button=$('touchInteract');
 if(button){button.textContent='TALK / USE';button.setAttribute('aria-label','Talk or use');button.classList.remove('challenge-ready');}
}
function nearestTarget(){
 const p=player.position,candidates=[];
 if(!state.elderMet)candidates.push({id:'elder',label:'Speak with Elder Asher',x:-1,z:9,d:dist(p,{x:-1,z:9})});
 const pending=Object.keys(state.recovered).filter(k=>state.recovered[k]&&!state.restored[k]);
 if(pending.length)candidates.push({id:'waystone',label:'Restore the Echo Seals',x:-4.5,z:3.5,d:dist(p,{x:-4.5,z:3.5})});
 for(const g of GUARDIANS){if(!state.recovered[g.id]){const ep=actors[g.id]?.group.position||g;candidates.push({id:g.id,label:`Challenge ${g.name} with Scripture`,x:ep.x,z:ep.z,d:dist(p,ep)});}}
 for(const q of world.markers){
  if(q.coopStation){
   if(multiplayer.active&&!multiplayer.isStationComplete(q.coopStation)){
    const label=q.plate?`Activate the ${q.plate} Echo Plate`:`Join the ${q.title}`;
    candidates.push({id:q.id,label,x:q.x,z:q.z,d:dist(p,q)});
   }
   continue;
  }
  if(!state.clues.includes(q.id))candidates.push({id:q.id,label:q.challenge?`Investigate ${q.name}`:`Examine ${q.name}`,x:q.x,z:q.z,d:dist(p,q)});
 }
 for(const n of townCitizens){const np=n.actor.group.position;candidates.push({id:n.id,label:`Speak with ${n.name}`,x:np.x,z:np.z,d:dist(p,np)});}
 if(Object.keys(state.restored).filter(k=>state.restored[k]).length===4&&!state.bossDefeated)candidates.push({id:'boss',label:'Face the Hollow King’s final Scripture trial',x:53,z:-8,d:dist(p,{x:53,z:-8})});
 if(state.bossDefeated&&!state.rescued)candidates.push({id:'mira',label:'Free Mira',x:63,z:-8,d:dist(p,{x:63,z:-8})});
 // Give a nearby guardian encounter priority so a clue or town NPC cannot steal the interaction.
 const guardianTarget=candidates.filter(c=>GUARDIANS.some(g=>g.id===c.id)).sort((a,b)=>a.d-b.d)[0];
 if(guardianTarget&&guardianTarget.d<=5.8)return guardianTarget;
 candidates.sort((a,b)=>a.d-b.d);return candidates[0]?.d<4.2?candidates[0]:null;
}
function dialogueOpen(name,text,role){UI.dialogue(name,text,role);paused=true;modalOpen=true;}
function openPuzzle(data,onSolved){
 paused=true;modalOpen=true;
 UI.renderPuzzle(gameplay?.preparePuzzle(data)||data,{onSolved:()=>{UI.hide('puzzleScreen');UI.revelation(data.name||'TRUTH RESTORED',data.verse,data.ref,data.lesson);pendingSolved=onSolved;},onHint:()=>{state.xp=Math.max(0,state.xp);}});
}
let pendingSolved=null;
function restoreSeals(){
 let count=0;GUARDIANS.forEach((g,i)=>{if(state.recovered[g.id]&&!state.restored[g.id]){state.restored[g.id]=true;count++;const s=world.waystone.shards[i];s.material.opacity=.96;s.material.emissiveIntensity=1.2;s.scale.setScalar(1.35);}});
 if(count){state.xp+=count*30;save();UI.toast(`${count} Echo Seal${count>1?'s':''} restored. Old Town remembers its light.`);world.waystone.core.material.emissiveIntensity=.85;hemi.intensity=2.1;sun.intensity=2.35;Audio.sfx.sealRestored();particles.push(spawnBurst(scene,new THREE.Vector3(-4.5,1.35,3.5),0xf0d18a,{count:56,speed:3.1,life:1.05}));setObjective();updateMap();updateVitals();}
 else UI.toast('The Waystone is waiting for the four fragments. Explore the valley.');
}
function interact(id){
 if(id==='elder'){state.elderMet=true;save();dialogueOpen('ELDER ASHER','The Hollow King has taken Mira and scattered four Echo Seals. Each guardian protects a lie: fear, deceit, pride and despair. You may face them in any order. Search the valley for clues, test every answer against Scripture, then bring each seal back here. The Waystone will open the fortress when all four truths are restored.','KEEPER OF OLD TOWN');setObjective();return;}
 if(id==='waystone'){restoreSeals();return;}
 const citizen=townCitizens.find(n=>n.id===id);
 if(citizen){
  citizen.talks++;
  const text=citizen.talks===1?citizen.intro:citizen.followup;
  citizen.actor.play('idle');
  dialogueOpen(citizen.name,text,citizen.role);
  return;
 }
 const g=GUARDIANS.find(x=>x.id===id);
 if(g){
  if(state.recovered[id]){UI.toast('This seal fragment is already in your satchel. Return it to the Waystone.');return;}
  const history=state.encounterHistory?.[id]||[];
  const level=getLevelInfo(state.xp).level;
  const challenge=buildGuardianEncounter(id,level,history)||g;
  if(challenge.questions?.length){
   state.encounterHistory||={};state.encounterHistory[id]=[...history,...challenge.questions.map(q=>q.id)].slice(-12);save();
  }
  openPuzzle(challenge,()=>{
   state.recovered[id]=true;state.defeated[id]=true;
   state.codex.push({verse:g.verse,ref:g.ref,lesson:g.lesson});
   state.xp+=60;gameplay?.grantReward('guardian',id);save();
   const enemy=actors[id];
   // The guardian is overcome through understanding; no physical attack or death animation.
   enemy?.play('idle',true);if(player.actor)player.actor.play('idle');
   guardianAuras[id]?.fadeOut();delete guardianAuras[id];
   particles.push(spawnBurst(scene,new THREE.Vector3(g.x,1.25,g.z),g.color,{count:48,speed:2.0,life:1.15}));
   setTimeout(()=>{if(enemy)enemy.group.visible=false;},1800);
   pendingSolved=null;setObjective();updateVitals();
  });return;
 }
 const clue=world.markers.find(x=>x.id===id);
 if(clue?.coopStation){multiplayer.activateStation(clue.coopStation,clue.plate);return;}
 if(clue){
  if(clue.challenge){
   if(state.sideQuests[id]){UI.toast('This discovery has already been completed.');return;}
   openPuzzle(clue.challenge,()=>{
    state.clues.push(id);state.sideQuests[id]=true;
    const reward=clue.rewardXP||35;state.xp+=reward;gameplay?.grantReward('discovery',id);
    state.codex.push({verse:clue.challenge.verse,ref:clue.challenge.ref,lesson:clue.challenge.lesson});
    save();updateVitals();updateMap();
    UI.toast(`Discovery completed · +${reward} learning XP`);
   });
   return;
  }
  state.clues.push(id);save();dialogueOpen(clue.title,clue.text,'FIELD DISCOVERY');updateMap();return;
 }
 if(id==='boss'){
  if(Object.keys(state.restored).filter(k=>state.restored[k]).length<4){UI.toast('The fortress seal is still closed. Restore all four Echo Seals.');return;}
  const history=state.encounterHistory?.hollow||[];
  const finalChallenge=buildFinalEncounter(getLevelInfo(state.xp).level,history);
  state.encounterHistory||={};state.encounterHistory.hollow=[...history,...finalChallenge.questions.map(q=>q.id)].slice(-32);save();
  openPuzzle(finalChallenge,()=>{
   state.bossDefeated=true;gameplay?.grantReward('boss','hollow');state.xp+=120;
   state.codex.push({verse:FINAL_TRIAL.verse,ref:FINAL_TRIAL.ref,lesson:FINAL_TRIAL.lesson});
   // The Hollow King's deception is dissolved by the learner's demonstrated understanding.
   if(bossActor)bossActor.play('idle',true);
   Audio.sfx.bossDefeated();
   particles.push(spawnBurst(scene,new THREE.Vector3(54,2,-8),0x9b8bc8,{count:75,speed:3.6,life:1.3}));
   setTimeout(()=>{if(bossActor)bossActor.group.visible=false;if(miraActor){miraActor.group.visible=true;miraActor.group.position.set(63,0,-8);miraActor.play('idle');}},1500);
   save();setObjective();
  });return;
 }
 if(id==='mira'){state.rescued=true;save();Audio.sfx.rescue();particles.push(spawnBurst(scene,new THREE.Vector3(63,1.5,-8),0xf0d18a,{count:64,speed:3.1,life:1.15}));UI.hide('dialogueScreen');UI.show('endingScreen');paused=true;modalOpen=true;return;}
}

let lastKnownLevel=null;
function updateVitals(){
 const maxHealth=100+(gameplay?.getStats?.().health||0);
 UI.updateVitals(Math.min(100,state.hp/Math.max(1,maxHealth)*100),state.xp);
 $('healthText').textContent=Math.ceil(state.hp);
 const level=getLevelInfo(state.xp);
 $('xpText').textContent=level.title.toUpperCase()+' · '+state.xp+' XP';
 $('xpBar').style.width=level.progress+'%';
 $('xpBar').title=level.next?(level.xpToNext+' XP to '+level.next.title):'Maximum knowledge level';
 if(lastKnownLevel!==null&&level.level>lastKnownLevel){
  Audio.sfx.levelUp();UI.toast('Knowledge level up! You are now a '+level.title+'.');
  if(player)particles.push(spawnBurst(scene,player.position.clone().add(new THREE.Vector3(0,2.1,0)),0xf1d48b,{count:44,speed:2.5,life:1.1,gravity:1.4}));
  const bar=$('xpBar');bar.classList.remove('xp-levelup');void bar.offsetWidth;bar.classList.add('xp-levelup');
 }
 lastKnownLevel=level.level;
}
function updateArea(){const a=currentArea();if(a.id!==lastArea&&started){lastArea=a.id;UI.toast(a.name);} $('areaName').textContent=a.name;$('areaTag').textContent=a.name;}
let lastArea='town',targetTimer=0,mapTimer=0;
const guardianAutoEngaged=new Set();

function updateCitizens(dt){
 for(const n of townCitizens){
  const target=n.path[n.pathIndex];
  const p=n.actor.group.position;
  const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
  if(d<.22){n.pathIndex=(n.pathIndex+1)%n.path.length;n.actor.setLocomotion(0,{grounded:true,dt});continue;}
  const step=Math.min(d,.72*dt);
  p.x+=dx/d*step;p.z+=dz/d*step;
  const wantedYaw=Math.atan2(dx,dz);
  const yawDelta=THREE.MathUtils.euclideanModulo(
   wantedYaw-n.actor.group.rotation.y+Math.PI,Math.PI*2
  )-Math.PI;
  const turnStep=THREE.MathUtils.clamp(yawDelta,-3.8*dt,3.8*dt);
  n.actor.group.rotation.y+=turnStep;
  n.actor.setLocomotion(step/Math.max(dt,.001),{
   grounded:true,sprinting:false,turn:THREE.MathUtils.clamp(turnStep/(3.8*dt),-1,1),dt
  });
 }
}

function adaptRenderResolution(frameTime){
 qualitySampleTime+=frameTime;qualitySampleFrames++;
 if(qualitySampleTime<1.8)return;
 const average=qualitySampleTime/Math.max(1,qualitySampleFrames);
 const previous=qualityPixelRatio;
 if(average>.028)qualityPixelRatio=Math.max(renderProfile.minPixelRatio,qualityPixelRatio-.08);
 else if(average<.018)qualityPixelRatio=Math.min(renderProfile.maxPixelRatio,qualityPixelRatio+.035);
 qualitySampleTime=0;qualitySampleFrames=0;
 if(Math.abs(previous-qualityPixelRatio)>.005){
  renderer.setPixelRatio(qualityPixelRatio);
  composer.setPixelRatio?.(qualityPixelRatio);
  renderer.setSize(innerWidth,innerHeight);
  composer.setSize(innerWidth,innerHeight);
 }
}
function frame(now){
 requestAnimationFrame(frame);
 const frameTime=Math.max(.001,(now-last)/1000||.016);
 const dt=Math.min(.04,frameTime);last=now;clock+=dt;
 adaptRenderResolution(frameTime);
 if(!paused&&player){
  player.update(dt);gameplay?.update(dt,clock);multiplayer.update(dt,player.position,player.actor?.group.rotation.y||0);updateCitizens(dt);updateArea();
  targetTimer-=dt;
  if(targetTimer<=0){
   targetTimer=.12;
   // Re-arm a guardian only after the player deliberately leaves its encounter area.
   for(const g of GUARDIANS){const actor=actors[g.id];if(!actor||state.recovered[g.id])continue;if(dist(player.position,actor.group.position)>10)guardianAutoEngaged.delete(g.id);}
   if(bossActor&&dist(player.position,bossActor.group.position)>10)guardianAutoEngaged.delete('hollow');
   currentTarget=nearestTarget();
   const approaching=GUARDIANS
    .filter(g=>!state.recovered[g.id]&&actors[g.id]?.group.visible)
    .map(g=>({guardian:g,actor:actors[g.id],distance:dist(player.position,actors[g.id].group.position)}))
    .filter(item=>item.distance<=10)
    .sort((a,b)=>a.distance-b.distance)[0];
   if(approaching){
    const label=approaching.distance>7.5
     ? approaching.guardian.name+' is closing in — prepare for a Scripture challenge'
     : approaching.distance>4.6
      ? approaching.guardian.name+' is pressing closer — begin the trial when ready'
      : 'Begin the Scripture trial with '+approaching.guardian.name;
    const target={id:approaching.guardian.id,label,x:approaching.actor.group.position.x,z:approaching.actor.group.position.z,d:approaching.distance};
    currentTarget=target;showInteraction(target);
    // Do not interrupt the player at the edge of detection. Let the guardian
    // visibly close the gap first; the touch/keyboard interaction remains available.
    if(approaching.distance<=4.6&&!guardianAutoEngaged.has(approaching.guardian.id)&&!modalOpen){
     guardianAutoEngaged.add(approaching.guardian.id);
     UI.toast(approaching.guardian.name+' is upon you. Your Scripture trial begins.');
     interact(approaching.guardian.id);
    }
   }else{
    const sealsRestored=Object.keys(state.restored).filter(k=>state.restored[k]).length===4;
    const bossDistance=bossActor?dist(player.position,bossActor.group.position):Infinity;
    if(sealsRestored&&!state.bossDefeated&&bossActor?.group.visible&&bossDistance<=10){
     const bossLabel=bossDistance>7.5
      ? 'The Hollow King is advancing — prepare for the final Scripture trial'
      : bossDistance>4.6
       ? 'The Hollow King is pressing closer — face the final trial when ready'
       : 'Begin the Hollow King’s final Scripture trial';
     currentTarget={id:'boss',label:bossLabel,x:bossActor.group.position.x,z:bossActor.group.position.z,d:bossDistance};
     showInteraction(currentTarget);
     if(bossDistance<=4.6&&!guardianAutoEngaged.has('hollow')&&!modalOpen){guardianAutoEngaged.add('hollow');UI.toast('The Hollow King is upon you. Test his final claim with Scripture.');interact('boss');}
    }else if(currentTarget){showInteraction(currentTarget);}else hideInteraction();
   }
  }
 }
 world.update(dt,clock,player?.position);
 for(const id in guardianAuras)guardianAuras[id]?.update(dt,clock);
 for(let i=particles.length-1;i>=0;i--){if(!particles[i](dt))particles.splice(i,1);}
 if(started){mapTimer-=dt;if(mapTimer<=0){mapTimer=.35;updateMap();}}
 composer.render();
}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(qualityPixelRatio);composer.setPixelRatio?.(qualityPixelRatio);renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);}
window.addEventListener('resize',resize);
async function init(){
 try{
  $('loadText').textContent='Opening the valley…';await world.load();
  $('loadFill').style.width='60%';
  $('loadText').textContent='Calling the guardians…';
  const [heroG,elderG,miraG,fearG,deceitG,prideG,despairG]=await Promise.all(['hero','elder','mira','fear','deceit','pride','despair'].map(k=>world.loadCharacter(k)));
  $('loadFill').style.width='82%';
  elderActor=world.spawnCharacter(elderG);elderActor.group.position.set(-1,0,9);elderActor.group.rotation.y=Math.PI;
  miraActor=world.spawnCharacter(miraG);miraActor.group.position.set(63,0,-8);miraActor.group.visible=state.bossDefeated&&!state.rescued;
  const dressCitizen=(actor,tint)=>{
   actor.model.traverse(o=>{if(!o.isMesh||!o.material)return;
    const tintOne=m=>{const copy=m.clone();if(copy.color)copy.color.multiply(new THREE.Color(tint));return copy;};
    o.material=Array.isArray(o.material)?o.material.map(tintOne):tintOne(o.material);
   });
  };
  const merchant=world.spawnCharacter(heroG);merchant.group.position.set(8.4,0,15.5);merchant.group.rotation.y=Math.PI;dressCitizen(merchant,'#c18a58');
  const scribe=world.spawnCharacter(elderG);scribe.group.position.set(2.2,0,7.6);scribe.group.rotation.y=Math.PI/2;dressCitizen(scribe,'#879eaf');
  townCitizens=[
   {id:'town-merchant',name:'Leah the Merchant',role:'MARKET KEEPER',actor:merchant,talks:0,
    path:[{x:8.4,z:15.5},{x:10.2,z:15.1},{x:9.5,z:12.7},{x:8.4,z:15.5}],pathIndex:0,intro:'Welcome to Old Town. Trade is more than exchanging goods. A fair merchant tells the truth, uses honest measures and remembers that every neighbour has dignity. Explore the market and the fields; the miller has left a record near the windmill.',followup:'The market is busy, but a good name is worth more than a quick bargain. Remember Proverbs 11:1 when you make choices.'},
   {id:'town-scribe',name:'Eliab the Archivist',role:'KEEPER OF THE READING STAND',actor:scribe,talks:0,
    path:[{x:2.2,z:7.6},{x:3.6,z:8.8},{x:2.7,z:10.1},{x:2.2,z:7.6}],pathIndex:0,intro:'The archive is open to any traveller willing to study carefully. Begin with the passage itself. Ask who is speaking, what problem is being addressed and how the words fit the larger story. The Scriptorium holds a record for those who investigate.',followup:'A verse removed from its context can be made to say almost anything. Read the surrounding passage before drawing a conclusion.'}
  ];
  player=await Player.create(scene,camera,renderer,world);const hero=world.spawnCharacter(heroG);player.setActor(hero);multiplayer.setAvatarTemplate(heroG);
  player.onJump=()=>Audio.sfx.jump();
  player.onLand=()=>{Audio.sfx.land();particles.push(spawnBurst(scene,player.position.clone().add(new THREE.Vector3(0,.04,0)),0xd8c9a2,{count:14,speed:1.05,life:.42,size:.065,gravity:.55}));};
  const models={fear:fearG,deceit:deceitG,pride:prideG,despair:despairG};
  for(const g of GUARDIANS){const actor=world.spawnCharacter(models[g.id]);actor.group.position.set(g.x,0,g.z);actor.group.rotation.y=Math.atan2(player.position.x-g.x,player.position.z-g.z);if(state.recovered[g.id])actor.group.visible=false;else guardianAuras[g.id]=addGuardianAura(scene,g.x,g.z,g.color);actors[g.id]=actor;enemyActors.push(actor);}
  bossActor=world.spawnCharacter(despairG);bossActor.group.position.set(54,0,-8);bossActor.group.scale.multiplyScalar(1.25);bossActor.group.visible=Object.keys(state.restored).filter(k=>state.restored[k]).length===4&&!state.bossDefeated;
  gameplay=createGameplayV8({scene,player,state,enemies:[...GUARDIANS.map(definition=>({definition,actor:actors[definition.id]})),{definition:{id:'hollow',name:'THE HOLLOW KING',x:54,z:-8},actor:bossActor}],world,save,updateVitals,toast:UI.toast,multiplayer,isPlaying:()=>started&&!paused,setPaused:value=>{paused=value;modalOpen=value;},lowPower:renderProfile.constrained});
  if(state.bossDefeated&&!state.rescued)miraActor.group.visible=true;
  GUARDIANS.forEach((g,i)=>{if(state.restored[g.id]){world.waystone.shards[i].material.opacity=.96;world.waystone.shards[i].material.emissiveIntensity=1.2;}});
  if(Object.keys(state.restored).filter(k=>state.restored[k]).length){hemi.intensity=2.05;sun.intensity=2.3;}
  updateVitals();setObjective();updateMap();
  $('loadFill').style.width='100%';$('loadText').textContent='The valley is ready.';setTimeout(()=>{$('loading').classList.add('done');},500);
 }catch(e){console.error(e);$('loadText').textContent='The world could not load. Refresh to try again.';$('assetStatus').textContent='Asset loading failed: '+e.message;}
}

function setCoopStatus(message){$('coopStatus').textContent=message;}
function renderCoop(snapshot=multiplayer.snapshot){
 const connected=!!snapshot.connected;
 $('coopInviteCode').value=connected?snapshot.roomCode:'Create a room to generate a code';
 $('coopCopy').disabled=!connected;
 $('coopLeave').disabled=!connected;
 $('coopReady').disabled=!connected||snapshot.started;
 $('coopLaunch').disabled=!connected||snapshot.started||!snapshot.isHost||!snapshot.allReady;
 $('coopCreate').disabled=connected;
 $('coopJoin').disabled=connected;
 $('coopReady').textContent=snapshot.youReady?'READY ✓':'MARK READY';
 $('coopLaunch').textContent=snapshot.isHost?'START TEAM JOURNEY →':'WAITING FOR HOST';
 $('coopPlayerCount').textContent=(snapshot.players?.length||0)+' / 4 PLAYERS';
 const roster=$('coopRoster');
 roster.replaceChildren();
 if(!snapshot.players?.length){
  const empty=document.createElement('p');empty.className='coop-empty';
  empty.textContent='Create a room or join a teammate to see the roster.';
  roster.append(empty);
 }else{
  for(const member of snapshot.players){
   const card=document.createElement('div');card.className='coop-player';
   const details=document.createElement('span');details.textContent=member.displayName;
   const role=document.createElement('small');role.textContent=member.host?'HOST':'TEAMMATE';details.append(role);
   const tag=document.createElement('span');
   tag.className='coop-ready-tag'+(member.ready?'':' coop-not-ready');
   tag.textContent=!member.connected?'RECONNECTING':member.ready?'READY':'NOT READY';
   card.append(details,tag);roster.append(card);
  }
 }
 $('coopTrialScriptorium').classList.toggle('complete',!!snapshot.stations?.scriptorium);
 $('coopTrialGrove').classList.toggle('complete',!!snapshot.stations?.grove);
 $('coopTrialTown').classList.toggle('complete',!!snapshot.stations?.town);
 $('coopHud').classList.toggle('hidden',!connected||!snapshot.started);
 $('coopHudRoster').textContent=(snapshot.players||[]).map(p=>p.displayName).join(' · ');
 $('coopHudProgress').textContent=(snapshot.completedStations||0)+' / 3 shared trials';
 if(snapshot.connected){gameplay?.syncEnemyState(snapshot.enemies||[]);if(snapshot.started)multiplayer.setArmorMask(gameplay?.getArmorMask?.()||0);if(Number.isFinite(snapshot.localHp)){state.hp=snapshot.localHp;updateVitals();}}
}
function applyCoopSpawn(){
 const local=multiplayer.getLocalPlayer();
 if(!player||!local)return;
 const next={x:Number(local.x)||-9,y:player.pos.y,z:Number(local.z)||8};
 player.pos.set(next.x,next.y,next.z);
 player.body.setTranslation(next,true);
 player.body.setNextKinematicTranslation(next);
 player.velocity.set(0,0,0);player.ySpeed=0;
 player.syncActorToPlayer();
 player.controls.setLookAt(next.x+1.15,next.y+4.0,next.z+7.0,next.x,next.y+1.15,next.z,false);
}
function startGame(cooperative=false){
 if(!cooperative&&multiplayer.connected){void multiplayer.leave();}
 Audio.unlock();started=true;paused=false;modalOpen=false;
 UI.hide('start');UI.hide('coopScreen');UI.show('hud');
 if(cooperative)UI.toast('Your team is together. Look for the three teal team-trial markers.');
 else if(!state.elderMet)UI.toast('Find Elder Asher beside the glowing Waystone.');
 else UI.toast('Your journey continues. Follow the paths and restore the Echo Seals.');
}
let lobbyPreviousPaused=true;
function openCoopPanel(){
 lobbyPreviousPaused=paused;
 paused=true;modalOpen=true;UI.show('coopScreen');renderCoop();
 void multiplayer.reconnectSavedSession().then(()=>renderCoop()).catch(error=>setCoopStatus(error.message));
}
function closeCoopPanel(){
 UI.hide('coopScreen');
 paused=lobbyPreviousPaused;
 modalOpen=paused;
}

const hasSavedProgress=!!(state.elderMet||Object.values(state.recovered||{}).some(Boolean)||Object.values(state.restored||{}).some(Boolean)||Object.values(state.defeated||{}).some(Boolean)||state.bossDefeated||state.rescued||(state.clues||[]).length||(state.codex||[]).length||state.xp>0||Object.keys(state.beliefsProgress||{}).length||Object.keys(state.sideQuests||{}).length);
if(hasSavedProgress){$('play').innerHTML='CONTINUE YOUR JOURNEY <b>↗</b>';UI.show('newGame');}
$('newGame').onclick=()=>{localStorage.removeItem(saveKey);location.reload();};
$('play').onclick=()=>startGame(false);
$('multiplayerStart').onclick=openCoopPanel;
$('coopBtn').onclick=openCoopPanel;
$('coopClose').onclick=closeCoopPanel;
$('coopCreate').onclick=async()=>{
 $('coopCreate').disabled=true;
 try{await multiplayer.createRoom($('coopDisplayName').value);renderCoop();}
 catch(error){setCoopStatus(error.message);}
 finally{renderCoop();}
};
$('coopJoin').onclick=async()=>{
 $('coopJoin').disabled=true;
 try{await multiplayer.joinRoom($('coopCode').value,$('coopDisplayName').value);renderCoop();}
 catch(error){setCoopStatus(error.message);}
 finally{renderCoop();}
};
$('coopCopy').onclick=async()=>{
 const code=multiplayer.snapshot.roomCode;if(!code)return;
 try{await navigator.clipboard.writeText(code);setCoopStatus('Invite code copied. Send it privately to your teammates.');}
 catch(error){$('coopInviteCode').select();document.execCommand('copy');setCoopStatus('Invite code selected. Copy it and send it privately to your teammates.');}
};
$('coopReady').onclick=()=>multiplayer.setReady(!multiplayer.snapshot.youReady);
$('coopLaunch').onclick=()=>multiplayer.startSession();
$('coopLeave').onclick=async()=>{await multiplayer.leave();setCoopStatus('You have left the team room.');renderCoop();};
$('pauseBtn').onclick=()=>{paused=true;modalOpen=true;UI.show('pauseScreen');};
$('resume').onclick=()=>{UI.hide('pauseScreen');paused=false;modalOpen=false;};
$('mapBtn').onclick=()=>{paused=true;modalOpen=true;UI.show('mapScreen');updateMap();};
function openCodex(){const text=state.codex.length?state.codex.map((v,i)=>`${i+1}. ${v.ref}\n“${v.verse}”\n${v.lesson}`).join('\n\n'):'Your Scripture Codex is empty. Recover an Echo Seal to add the verse and its meaning.';UI.dialogue('SCRIPTURE CODEX',text,'VERSES YOU HAVE RESTORED');paused=true;modalOpen=true;}
function openJournal(){
 const clues=world.markers.filter(m=>state.clues.includes(m.id)).map(m=>'• '+m.title).join('\n');
 const recovered=GUARDIANS.filter(g=>state.recovered[g.id]).map(g=>'• '+g.lie+' — '+g.name).join('\n');
 const quests=world.markers.filter(m=>m.challenge).map(m=>(state.sideQuests[m.id]?'✓ ':'○ ')+m.title).join('\n');
 const masteredBeliefs=Object.values(state.beliefsProgress||{}).reduce((total,p)=>total+(p.completedStages?.length||0),0);
 const beliefCount=Object.keys(state.beliefsProgress||{}).length;
 UI.dialogue('FIELD JOURNAL',
  `THE MISSION\nRescue Mira and restore the four Echo Seals.\n\nSEALS RECOVERED\n${recovered||'None yet'}\n\nDISCOVERY QUESTS\n${quests||'Explore the valley to find your first investigation.'}\n\nFIELD NOTES\n${clues||'No clues discovered yet'}\n\nSCRIPTURE ACADEMY\n${masteredBeliefs} mastery stages completed across ${beliefCount} belief path(s).\n\nReturn recovered fragments to the Waystone, investigate the landmarks and study the Scripture passages.`,
  'YOUR JOURNEY RECORD');
 paused=true;modalOpen=true;
}
const academy=createBeliefAcademy({state,save,onProgress:updateVitals,setPaused:value=>{paused=value;modalOpen=value;}});

const settingsKey='wordwardens-accessibility-v1';
const defaultSettings={textScale:1,highContrast:false,reducedMotion:false,cameraSensitivity:1,volume:.6,muted:false};
let accessibility={...defaultSettings};
try{const savedSettings=JSON.parse(localStorage.getItem(settingsKey)||'null');if(savedSettings)accessibility={...accessibility,...savedSettings};}catch{}
function applyAccessibility(){
 document.documentElement.style.setProperty('--ui-scale',String(accessibility.textScale));
 document.body.classList.toggle('high-contrast-ui',!!accessibility.highContrast);
 document.body.classList.toggle('reduced-ui-motion',!!accessibility.reducedMotion);
 if(player?.controls){
  const sensitivity=accessibility.cameraSensitivity;
  player.controls.azimuthRotateSpeed=.78*sensitivity;
  player.controls.polarRotateSpeed=.68*sensitivity;
  player.controls.smoothTime=accessibility.reducedMotion ? 0.16 : 0.11;
  player.controls.draggingSmoothTime=accessibility.reducedMotion ? 0.12 : 0.075;
 }
 $('settingTextScale').value=accessibility.textScale;
 $('settingTextScaleValue').textContent=Math.round(accessibility.textScale*100)+'%';
 $('settingHighContrast').checked=!!accessibility.highContrast;
 $('settingReducedMotion').checked=!!accessibility.reducedMotion;
 $('settingCameraSensitivity').value=accessibility.cameraSensitivity;
 $('settingCameraSensitivityValue').textContent=Math.round(accessibility.cameraSensitivity*100)+'%';
 Audio.setVolume(accessibility.volume);Audio.setMuted(accessibility.muted);
 $('settingVolume').value=accessibility.volume;$('settingVolumeValue').textContent=Math.round(accessibility.volume*100)+'%';
 $('settingMuted').checked=!!accessibility.muted;
}
function openSettings(){applyAccessibility();paused=true;modalOpen=true;UI.show('settingsScreen');}
function closeSettings(){UI.hide('settingsScreen');paused=false;modalOpen=false;}
function saveAccessibility(){localStorage.setItem(settingsKey,JSON.stringify(accessibility));applyAccessibility();closeSettings();}
$('settingsBtn').onclick=openSettings;
$('pauseOptions').onclick=()=>{UI.hide('pauseScreen');openSettings();};
$('settingsClose').onclick=closeSettings;
$('settingsDone').onclick=saveAccessibility;
$('settingsReset').onclick=()=>{accessibility={...defaultSettings};saveAccessibility();};
$('settingTextScale').oninput=e=>{accessibility.textScale=Number(e.target.value);applyAccessibility();};
$('settingHighContrast').onchange=e=>{accessibility.highContrast=e.target.checked;applyAccessibility();};
$('settingReducedMotion').onchange=e=>{accessibility.reducedMotion=e.target.checked;applyAccessibility();};
$('settingCameraSensitivity').oninput=e=>{accessibility.cameraSensitivity=Number(e.target.value);applyAccessibility();};
$('settingVolume').oninput=e=>{Audio.unlock();accessibility.volume=Number(e.target.value);applyAccessibility();};
$('settingMuted').onchange=e=>{Audio.unlock();accessibility.muted=e.target.checked;applyAccessibility();};
applyAccessibility();

$('beliefBtn').onclick=()=>academy.open();
$('beliefClose').onclick=()=>academy.close();
$('codexBtn').onclick=openCodex;
$('journalBtn').onclick=openJournal;
$('dialogueContinue').onclick=()=>{UI.hide('dialogueScreen');if(academy.continueAfterDialogue())return;paused=false;modalOpen=false;};
$('revealContinue').onclick=()=>{UI.hide('revelationScreen');if(pendingSolved){const fn=pendingSolved;pendingSolved=null;fn();}paused=false;modalOpen=false;updateVitals();setObjective();};
$('puzzleClose').onclick=()=>{UI.hide('puzzleScreen');if(academy.closePuzzle())return;paused=false;modalOpen=false;};
$('resume').onclick=()=>{UI.hide('pauseScreen');paused=false;modalOpen=false;};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{UI.hide(b.dataset.close);paused=false;modalOpen=false;});
$('replay').onclick=()=>{localStorage.removeItem(saveKey);location.reload();};
$('pauseBtn').onclick=()=>{paused=true;modalOpen=true;UI.show('pauseScreen');};
$('worldMap').addEventListener('click',e=>{const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,z=(e.clientY-r.top)/r.height;waypoint={x:x*190-95,z:z*160-80};if(world.waypoint)scene.remove(world.waypoint);world.waypoint=world.marker(waypoint.x,waypoint.z,0xf0d18a);UI.toast('Waypoint set. Follow the golden marker.');updateMap();});
window.addEventListener('wordwardens:interact',()=>{if(!paused&&started&&currentTarget)interact(currentTarget.id);});
window.addEventListener('keydown',e=>{
 if(e.code==='KeyE'&&!paused&&started&&currentTarget){interact(currentTarget.id);}
 if(e.code==='KeyC'&&started&&!e.repeat&&modalOpen===false)openCodex();
 if(e.code==='KeyB'&&started&&!e.repeat&&modalOpen===false)academy.open();
 if(e.code==='KeyJ'&&started&&!e.repeat&&modalOpen===false)openJournal();
 if(e.code==='KeyM'&&started&&!e.repeat){if($('mapScreen').classList.contains('hidden'))$('mapBtn').click();else{UI.hide('mapScreen');paused=false;modalOpen=false;}}
 if(e.code==='Escape'&&started&&!modalOpen){$('pauseBtn').click();}
});
function syncRestoreGate(){const count=GUARDIANS.filter(g=>state.restored[g.id]).length;if(count===4&&!state.bossDefeated&&bossActor)bossActor.group.visible=true;}
const oldRestore=restoreSeals;
// wrap restore so the final guardian appears once every truth has returned
restoreSeals=function(){oldRestore();syncRestoreGate();};
window.addEventListener('pagehide',()=>{void multiplayer.leave();composer.dispose();Audio.dispose();});
frame(performance.now());init();
