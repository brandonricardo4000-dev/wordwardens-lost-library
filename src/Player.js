import * as THREE from 'three';
import CameraControls from 'camera-controls';
import RAPIER from '@dimforge/rapier3d-compat';

CameraControls.install({THREE});
const keys=new Set();
const SPAWN={x:-9,y:1.02,z:8};

// Only genuinely non-solid visual effects are excluded. Furniture, containers,
// stalls, trunks, rocks, props and buildings must all stop the player.
const NON_SOLID=/leaf|leaves|foliage|canopy|grass blade|flower petal|particle|dust|smoke|water|waterfall|ribbon|banner cloth|flag cloth|window glass|glass pane|light flare/i;
const HOUSE_GROUPS=new Set(['WESTERN_TAVERN','EASTERN_BAKERY','NORTHWEST_HALL','NORTHEAST_LIBRARY']);

function meshLabel(mesh){
 const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
 return [mesh.name,...materials.map(m=>m?.name||'')].join(' ').toLowerCase();
}
function solidCandidate(mesh){
 if(!mesh?.isMesh||!mesh.geometry||mesh.isSkinnedMesh||mesh.visible===false)return false;
 if(mesh.userData?.nonSolid)return false;
 const label=meshLabel(mesh);
 if(NON_SOLID.test(label))return false;
 const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
 if(materials.length&&materials.every(m=>m?.transparent&&m.opacity<.92))return false;
 mesh.updateWorldMatrix(true,false);
 const box=new THREE.Box3().setFromObject(mesh);
 if(box.isEmpty())return false;
 const size=box.getSize(new THREE.Vector3());
 const center=box.getCenter(new THREE.Vector3());
 if(!Number.isFinite(size.x+size.y+size.z))return false;
 // Do not turn terrain sheets, road decals, or massive world shells into walls.
 if(center.y<-.65||center.y>30)return false;
 if(size.y<.12)return false;
 if(size.x>45||size.y>30||size.z>45)return false;
 if(size.x<.08&&size.y<.08&&size.z<.08)return false;
 return true;
}
function belongsToHouse(mesh,root){
 let node=mesh;
 while(node&&node!==root){
  if(HOUSE_GROUPS.has(node.name))return true;
  node=node.parent;
 }
 return false;
}
function addTriangleCollider(physics,staticBody,mesh){
 const geometry=mesh.geometry,position=geometry.attributes.position;
 if(!position||position.count<3)return false;
 const sourceIndex=geometry.index?.array;
 const triangleCount=sourceIndex?Math.floor(sourceIndex.length/3):Math.floor(position.count/3);
 if(triangleCount<1||triangleCount>85000||position.count>120000)return false;

 mesh.updateWorldMatrix(true,false);
 const e=mesh.matrixWorld.elements;
 const vertices=new Float32Array(position.count*3);
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i),k=i*3;
  vertices[k]=e[0]*x+e[4]*y+e[8]*z+e[12];
  vertices[k+1]=e[1]*x+e[5]*y+e[9]*z+e[13];
  vertices[k+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
 }
 const indices=sourceIndex
  ?Uint32Array.from(sourceIndex.slice(0,triangleCount*3))
  :Uint32Array.from({length:triangleCount*3},(_,i)=>i);
 try{
  const desc=RAPIER.ColliderDesc.trimesh(vertices,indices).setFriction(.85);
  physics.createCollider(desc,staticBody);
  return true;
 }catch(error){
  return false;
 }
}
function addBoundedFallback(physics,staticBody,mesh){
 const geometry=mesh.geometry;
 if(!geometry.boundingBox)geometry.computeBoundingBox();
 const local=geometry.boundingBox;
 if(!local||local.isEmpty())return false;
 mesh.updateWorldMatrix(true,false);
 const localCenter=local.getCenter(new THREE.Vector3());
 const localSize=local.getSize(new THREE.Vector3());
 const position=new THREE.Vector3(),quaternion=new THREE.Quaternion(),scale=new THREE.Vector3();
 mesh.getWorldPosition(position);mesh.getWorldQuaternion(quaternion);mesh.getWorldScale(scale);
 const center=localCenter.multiply(scale).applyQuaternion(quaternion).add(position);
 const half=new THREE.Vector3(
  Math.max(.06,Math.abs(localSize.x*scale.x)*.5),
  Math.max(.06,Math.abs(localSize.y*scale.y)*.5),
  Math.max(.06,Math.abs(localSize.z*scale.z)*.5)
 );
 // Only use a box for modest-sized props; never replace a whole façade with a wall-sized box.
 if(half.x>7||half.y>7||half.z>7)return false;
 try{
  const desc=RAPIER.ColliderDesc.cuboid(half.x,half.y,half.z)
   .setTranslation(center.x,center.y,center.z)
   .setRotation({x:quaternion.x,y:quaternion.y,z:quaternion.z,w:quaternion.w})
   .setFriction(.8);
  physics.createCollider(desc,staticBody);
  return true;
 }catch(error){
  console.warn('[Wordwardens] skipped a prop collider',mesh.name||'unnamed',error);
  return false;
 }
}
function cameraOccluder(mesh){
 if(!solidCandidate(mesh))return false;
 mesh.updateWorldMatrix(true,false);
 const box=new THREE.Box3().setFromObject(mesh),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 if(center.y<.2||center.y>18)return false;
 if(size.x<.55&&size.y<1.25&&size.z<.55)return false;
 if(size.x>42||size.y>22||size.z>42)return false;
 return true;
}
function addSolidMesh(physics,staticBody,mesh,stats){
 if(!solidCandidate(mesh))return;
 if(addTriangleCollider(physics,staticBody,mesh)){stats.trimeshes++;return;}
 if(addBoundedFallback(physics,staticBody,mesh)){stats.boxes++;return;}
 stats.skipped++;
}

const touchState={x:0,y:0,jump:false,sprint:false};
let stickPointer=null;
function installTouchControls(){
 const root=document.getElementById('touchControls');
 const pad=document.getElementById('moveStick');
 const knob=document.getElementById('moveStickKnob');
 if(!root||!pad||!knob)return;
 const updateStick=e=>{
  const rect=pad.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  const radius=rect.width*.34,dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy),scale=len>radius?radius/len:1;
  const x=dx*scale,y=dy*scale;
  touchState.x=x/radius;touchState.y=-y/radius;
  knob.style.transform='translate('+x+'px,'+y+'px)';
 };
 const release=()=>{
  stickPointer=null;touchState.x=0;touchState.y=0;knob.style.transform='translate(0px,0px)';
 };
 pad.addEventListener('pointerdown',e=>{stickPointer=e.pointerId;pad.setPointerCapture(e.pointerId);updateStick(e);});
 pad.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)updateStick(e);});
 pad.addEventListener('pointerup',release);pad.addEventListener('pointercancel',release);pad.addEventListener('lostpointercapture',release);
 const hold=(id,key)=>{const button=document.getElementById(id);if(!button)return;
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);touchState[key]=true;button.classList.add('pressed');});
  const end=()=>{touchState[key]=false;button.classList.remove('pressed');};
  button.addEventListener('pointerup',end);button.addEventListener('pointercancel',end);button.addEventListener('lostpointercapture',end);
 };
 hold('touchJump','jump');hold('touchSprint','sprint');
 const interact=document.getElementById('touchInteract');
 interact?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('wordwardens:interact')));
}
function readGamepad(){
 const pads=navigator.getGamepads?.();
 if(!pads)return {x:0,y:0,jump:false,sprint:false};
 const pad=Array.from(pads).find(Boolean);
 if(!pad)return {x:0,y:0,jump:false,sprint:false};
 const dz=v=>Math.abs(v)>.16?v:0;
 return {x:dz(pad.axes?.[0]||0),y:-dz(pad.axes?.[1]||0),jump:!!pad.buttons?.[0]?.pressed,sprint:!!(pad.buttons?.[10]?.pressed||pad.buttons?.[4]?.pressed)};
}

export class Player{
 static async create(scene,camera,renderer,world){
  await RAPIER.init();
  const physics=new RAPIER.World({x:0,y:-25,z:0});
  physics.timestep=1/60;

  const staticBody=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  // Match Rapier's ground to the deformed Three.js terrain. A single flat floor
  // lets the player float above hillside geometry or move through raised ground.
  let terrainColliderReady=false;
  if(world?.terrainMesh){
   world.terrainMesh.updateWorldMatrix(true,false);
   terrainColliderReady=addTriangleCollider(physics,staticBody,world.terrainMesh);
  }
  // Keep a broad fallback floor only if the authored terrain mesh cannot be collided.
  if(!terrainColliderReady){
   const floor=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,-.52,0));
   physics.createCollider(RAPIER.ColliderDesc.cuboid(110,.52,100).setFriction(.9),floor);
   console.warn('[Wordwardens] Terrain mesh collider unavailable; using the fallback floor.');
  }

  // Authored building footprints handle the four main houses and the gate.
  for(const volume of world?.collisionVolumes||[]){
   const rotation=new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0,1,0),volume.rotationY||0
   );
   physics.createCollider(
    RAPIER.ColliderDesc.cuboid(volume.hx,volume.hy,volume.hz)
     .setTranslation(volume.x,volume.y,volume.z)
     .setRotation({x:rotation.x,y:rotation.y,z:rotation.z,w:rotation.w})
     .setFriction(.85),
    staticBody
   );
  }

  const stats={trimeshes:0,boxes:0,skipped:0};
  const cameraMeshes=[...(world?.cameraMeshes||[])];

  // Imported environment areas: make every solid static mesh physical, not only
  // meshes whose asset names happen to contain "wall" or "building".
  for(const id of ['grove','scriptorium','castle']){
   const root=world?.gltf?.[id]?.scene;
   if(!root)continue;
   root.updateMatrixWorld(true);
   root.traverse(mesh=>{addSolidMesh(physics,staticBody,mesh,stats);if(cameraOccluder(mesh))cameraMeshes.push(mesh);});
  }

  // Old Town props (benches, planters, pillars and the gate details) receive their
  // own colliders. The four houses are already represented by clean footprints.
  if(world?.oldTown){
   const root=world.oldTown;
   root.updateMatrixWorld(true);
   root.traverse(mesh=>{
    if(belongsToHouse(mesh,root))return;
    addSolidMesh(physics,staticBody,mesh,stats);
   });
  }

  // The Waystone is a real landmark, not a ghost object the player can pass through.
  if(world?.waystone?.group){
   const root=world.waystone.group;
   root.updateMatrixWorld(true);
   root.traverse(mesh=>addSolidMesh(physics,staticBody,mesh,stats));
  }
  // Lantern posts and solid bases block movement; bulbs and light effects are harmless.
  for(const root of world?.lanterns||[]){
   root.updateMatrixWorld(true);
   root.traverse(mesh=>addSolidMesh(physics,staticBody,mesh,stats));
  }

  console.info('[Wordwardens collision audit]',{...stats,terrainColliderReady});

  const body=physics.createRigidBody(
   RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(SPAWN.x,SPAWN.y,SPAWN.z)
  );
  const collider=physics.createCollider(RAPIER.ColliderDesc.capsule(.52,.34).setFriction(.1),body);
  const controller=physics.createCharacterController(.035);
  controller.setSlideEnabled(true);
  controller.enableAutostep(.3,.2,true);
  controller.setMaxSlopeClimbAngle(Math.PI/4);
  controller.setMinSlopeSlideAngle(Math.PI/2.8);
  controller.enableSnapToGround(.35);
  controller.setApplyImpulsesToDynamicBodies(false);

  const controls=new CameraControls(camera,renderer.domElement);
  controls.minDistance=2.8;controls.maxDistance=8.2;
  controls.minPolarAngle=.3;controls.maxPolarAngle=1.22;
  controls.smoothTime=.11;controls.draggingSmoothTime=.075;controls.dollySpeed=.72;controls.truckSpeed=1.25;
  controls.azimuthRotateSpeed=.78;controls.polarRotateSpeed=.68;
  controls.colliderMeshes=cameraMeshes;
  controls.mouseButtons.left=CameraControls.ACTION.ROTATE;
  controls.mouseButtons.middle=CameraControls.ACTION.DOLLY;
  controls.mouseButtons.right=CameraControls.ACTION.TRUCK;
  controls.touches.one=CameraControls.ACTION.TOUCH_ROTATE;
  controls.touches.two=CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
  controls.setLookAt(SPAWN.x+1.0,SPAWN.y+2.75,SPAWN.z+4.55,
   SPAWN.x,SPAWN.y+1.12,SPAWN.z,false);
  physics.step();

  window.addEventListener('keydown',e=>{
   keys.add(e.code);
   if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>keys.clear());
  installTouchControls();
  return new Player({scene,camera,renderer,physics,body,collider,controller,controls,spawn:{...SPAWN}});
 }
 constructor(o){
  Object.assign(this,o);
  this.actor=null;this.pos=new THREE.Vector3(this.spawn.x,this.spawn.y,this.spawn.z);
  this.velocity=new THREE.Vector3();this.ySpeed=0;this.jumpQueued=false;
  this.grounded=false;this.moving=false;this.sprinting=false;this.resetQueued=false;
 }
 setActor(actor){
  this.actor=actor;
  actor.group.position.set(this.spawn.x,this.spawn.y-1,this.spawn.z);
 }
 resetPosition(){
  this.pos.set(this.spawn.x,this.spawn.y,this.spawn.z);
  this.velocity.set(0,0,0);this.ySpeed=0;this.grounded=false;
  this.body.setTranslation({x:this.pos.x,y:this.pos.y,z:this.pos.z},true);
  this.body.setNextKinematicTranslation({x:this.pos.x,y:this.pos.y,z:this.pos.z});
  this.controls.setLookAt(
   this.pos.x+1.0,this.pos.y+2.75,this.pos.z+4.55,
   this.pos.x,this.pos.y+1.12,this.pos.z,false
  );
  if(this.actor)this.actor.group.position.set(this.pos.x,this.pos.y-1,this.pos.z);
 }
 update(dt){
  if(keys.has('KeyR')&&!this.resetQueued){this.resetQueued=true;this.resetPosition();}
  if(!keys.has('KeyR'))this.resetQueued=false;
  const f=new THREE.Vector3(0,0,-1).applyAxisAngle(new THREE.Vector3(0,1,0),this.controls.azimuthAngle);
  const r=new THREE.Vector3(-f.z,0,f.x);
  const pad=readGamepad();
  const keyX=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  const keyY=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  const ix=THREE.MathUtils.clamp(keyX+touchState.x+pad.x,-1,1);
  const iz=THREE.MathUtils.clamp(keyY+touchState.y+pad.y,-1,1);
  const input=new THREE.Vector3().addScaledVector(r,ix).addScaledVector(f,iz);
  if(input.lengthSq()>1)input.normalize();
  this.sprinting=keys.has('ShiftLeft')||keys.has('ShiftRight')||touchState.sprint||pad.sprint;
  const speed=this.sprinting?8.4:5.1;
  const target=input.clone().multiplyScalar(speed);
  const accelerating=input.lengthSq()>.001;
  const response=this.grounded?(accelerating?25:30):(accelerating?7:2.5);
  const blend=1-Math.exp(-response*dt);
  this.velocity.x=THREE.MathUtils.lerp(this.velocity.x,target.x,blend);
  this.velocity.z=THREE.MathUtils.lerp(this.velocity.z,target.z,blend);
  if(this.grounded&&(keys.has('Space')||touchState.jump||pad.jump)&&!this.jumpQueued){
   this.ySpeed=7.8;this.grounded=false;this.jumpQueued=true;
  }
  if(!keys.has('Space')&&!touchState.jump&&!pad.jump)this.jumpQueued=false;
  this.ySpeed=Math.max(this.ySpeed-25*dt,-18);
  this.controller.computeColliderMovement(this.collider,{
   x:this.velocity.x*dt,y:this.ySpeed*dt,z:this.velocity.z*dt
  });
  const actual=this.controller.computedMovement();
  this.pos.x+=actual.x;this.pos.y+=actual.y;this.pos.z+=actual.z;
  this.grounded=this.controller.computedGrounded();
  if(this.grounded&&this.ySpeed<0)this.ySpeed=-1.2;
  this.pos.x=THREE.MathUtils.clamp(this.pos.x,-86,86);
  this.pos.z=THREE.MathUtils.clamp(this.pos.z,-76,76);
  this.body.setNextKinematicTranslation({x:this.pos.x,y:this.pos.y,z:this.pos.z});
  this.physics.step();

  this.moving=input.lengthSq()>.01;
  if(this.actor){
   this.actor.group.position.set(this.pos.x,this.pos.y-1,this.pos.z);
   if(this.moving){
    const wantedYaw=Math.atan2(this.velocity.x,this.velocity.z);
    const yawDelta=THREE.MathUtils.euclideanModulo(
     wantedYaw-this.actor.group.rotation.y+Math.PI,Math.PI*2
    )-Math.PI;
    this.actor.group.rotation.y+=yawDelta*(1-Math.exp(-18*dt));
    this.actor.play(this.sprinting?'run':'walk');
   }else this.actor.play('idle');
  }
  this.controls.setTarget(this.pos.x,this.pos.y+.92,this.pos.z,false);
  this.controls.update(dt);
 }
 get position(){return this.pos;}
 dispose(){this.controls.dispose();this.physics.free();}
}