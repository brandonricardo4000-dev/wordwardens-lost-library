import * as THREE from 'three';
import CameraControls from 'camera-controls';
import RAPIER from '@dimforge/rapier3d-compat';
import { resolveBlockedHorizontalVelocity } from './MovementMath.js';
import { rearCameraYaw, dampCameraYaw, cameraBoomDistance, cameraFollowDistance } from './CameraRigMath.js';

CameraControls.install({THREE});
const keys=new Set();
const SPAWN={x:-9,y:1.02,z:8};
// Rapier's capsule is specified by its half-segment plus spherical radius.
// World.spawnCharacter normalizes each visual model so its feet sit at group y=0.
// Keep the visual feet on the capsule bottom rather than using a guessed offset.
const PLAYER_CAPSULE={halfHeight:.52,radius:.34};
const PLAYER_CAPSULE_HALF_EXTENT=PLAYER_CAPSULE.halfHeight+PLAYER_CAPSULE.radius;
const CHARACTER_CONTROLLER_OFFSET=.035;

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
 let stickPointer=null,stickOrigin=null;
 function installTouchControls(){
  const root=document.getElementById('touchControls');
  const pad=document.getElementById('moveStick');
  const knob=document.getElementById('moveStickKnob');
  const canvas=document.getElementById('world');
  if(!root||!pad||!knob||!canvas)return;
  const radius=58;
  const updateStick=e=>{
   const dx=e.clientX-stickOrigin.x,dy=e.clientY-stickOrigin.y,len=Math.hypot(dx,dy),scale=len>radius?radius/len:1;
   const x=dx*scale,y=dy*scale;
   touchState.x=x/radius;touchState.y=-y/radius;
   knob.style.transform='translate('+x+'px,'+y+'px)';
  };
  const release=e=>{
   if(e&&stickPointer!==e.pointerId)return;
   stickPointer=null;stickOrigin=null;touchState.x=0;touchState.y=0;
   pad.style.display='none';knob.style.transform='translate(0px,0px)';
  };
  // Floating virtual stick: the first finger can begin anywhere on the 3D play surface.
  canvas.addEventListener('pointerdown',e=>{
   if(e.pointerType!=='touch'||stickPointer!==null)return;
   stickPointer=e.pointerId;stickOrigin={x:e.clientX,y:e.clientY};
   pad.style.left=e.clientX+'px';pad.style.top=e.clientY+'px';pad.style.display='grid';
   try{canvas.setPointerCapture(e.pointerId);}catch{}
   updateStick(e);
  });
  canvas.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)updateStick(e);});
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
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
  const spawn={...SPAWN};

  const staticBody=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  // Match Rapier's ground to the deformed Three.js terrain. A single flat floor
  // lets the player float above hillside geometry or move through raised ground.
  let terrainColliderReady=false;
  if(world?.terrainMesh){
   world.terrainMesh.updateWorldMatrix(true,false);
   terrainColliderReady=addTriangleCollider(physics,staticBody,world.terrainMesh);
   const ray=new THREE.Raycaster(new THREE.Vector3(spawn.x,50,spawn.z),new THREE.Vector3(0,-1,0));
   const ground=ray.intersectObject(world.terrainMesh,false)[0];
   if(ground)spawn.y=ground.point.y+PLAYER_CAPSULE_HALF_EXTENT+CHARACTER_CONTROLLER_OFFSET;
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
    // House meshes are excluded from player physics because authored footprint
    // colliders represent their walls, but they must still block the camera.
    if(cameraOccluder(mesh))cameraMeshes.push(mesh);
    if(belongsToHouse(mesh,root))return;
    addSolidMesh(physics,staticBody,mesh,stats);
   });
  }

  // The Waystone is a real landmark, not a ghost object the player can pass through.
  if(world?.waystone?.group){
   const root=world.waystone.group;
   root.updateMatrixWorld(true);
   root.traverse(mesh=>{addSolidMesh(physics,staticBody,mesh,stats);if(cameraOccluder(mesh))cameraMeshes.push(mesh);});
  }
  // Lantern posts and solid bases block movement; bulbs and light effects are harmless.
  for(const root of world?.lanterns||[]){
   root.updateMatrixWorld(true);
   root.traverse(mesh=>addSolidMesh(physics,staticBody,mesh,stats));
  }

  console.info('[Wordwardens collision audit]',{...stats,terrainColliderReady});

  const body=physics.createRigidBody(
   RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x,spawn.y,spawn.z)
  );
  const collider=physics.createCollider(RAPIER.ColliderDesc.capsule(PLAYER_CAPSULE.halfHeight,PLAYER_CAPSULE.radius).setFriction(.1),body);
  const controller=physics.createCharacterController(CHARACTER_CONTROLLER_OFFSET);
  controller.setSlideEnabled(true);
  controller.enableAutostep(.3,.2,true);
  controller.setMaxSlopeClimbAngle(Math.PI/4);
  controller.setMinSlopeSlideAngle(Math.PI/2.8);
  controller.enableSnapToGround(.35);
  controller.setApplyImpulsesToDynamicBodies(false);

  const controls=new CameraControls(camera,renderer.domElement);
  controls.minDistance=3.8;controls.maxDistance=19.0;
  controls.minPolarAngle=.3;controls.maxPolarAngle=1.22;
  controls.smoothTime=.11;controls.draggingSmoothTime=.075;controls.dollySpeed=.72;controls.truckSpeed=1.25;
  controls.azimuthRotateSpeed=.78;controls.polarRotateSpeed=.68;
  // Do not use CameraControls' automatic collider dolly: it can push the camera into the avatar in narrow alleys.\n   // The player-owned raycast below performs a controlled camera boom adjustment instead.
  controls.colliderSmoothTime=.08;
  controls.mouseButtons.left=CameraControls.ACTION.ROTATE;
  controls.mouseButtons.middle=CameraControls.ACTION.DOLLY;
  controls.mouseButtons.right=CameraControls.ACTION.TRUCK;
  controls.touches.one=CameraControls.ACTION.NONE;
  controls.touches.two=CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
  const initialDistance=cameraFollowDistance(9.6);
  const initialCameraOffset=new THREE.Vector3().setFromSphericalCoords(initialDistance,1.08,Math.PI);
  controls.setLookAt(
   spawn.x+initialCameraOffset.x,spawn.y+1.02+initialCameraOffset.y,spawn.z+initialCameraOffset.z,
   spawn.x,spawn.y+1.02,spawn.z,false
  );
  physics.step();

  window.addEventListener('keydown',e=>{
   keys.add(e.code);
   if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>keys.clear());
  installTouchControls();
  return new Player({scene,camera,renderer,physics,body,collider,controller,controls,cameraMeshes,terrainMesh:world?.terrainMesh,spawn});
 }
 constructor(o){
  Object.assign(this,o);
  this.actor=null;this.pos=new THREE.Vector3(this.spawn.x,this.spawn.y,this.spawn.z);
  this.cameraMeshes=this.cameraMeshes||this.controls.colliderMeshes||[];
  this.cameraCheckTimer=0;
  this.cameraRaycaster=new THREE.Raycaster();
  this.cameraTarget=new THREE.Vector3();this.cameraSmoothedTarget=new THREE.Vector3();this.cameraDirection=new THREE.Vector3();
  this.cameraDesiredPosition=new THREE.Vector3();this.cameraSmoothedPosition=new THREE.Vector3();this.cameraHasDesiredPosition=false;
  this.cameraDistance=cameraFollowDistance(9.6);this.cameraDesiredDistance=this.cameraDistance;this.cameraFollowYaw=null;this.cameraFollowPolar=1.08;this.cameraFadeTimer=0;
  this.cameraLookAhead=new THREE.Vector3();this.cameraDesiredLookAhead=new THREE.Vector3();
  this.cameraOccluded=new Set();this.cameraMaterialCache=new WeakMap();
  this.debugOverlay=null;this.debugCapsule=null;this.debugGroundMarker=null;
  if(import.meta.env.DEV&&new URLSearchParams(window.location.search).get('debugPlayer')==='1')this.installDiagnostics();
  this.velocity=new THREE.Vector3();this.ySpeed=0;this.jumpQueued=false;
  this.grounded=false;this.moving=false;this.sprinting=false;this.resetQueued=false;
  this.coyoteTimer=0;this.jumpBufferTimer=0;this.hasLeftGround=false;
  this.wasAirborne=false;this.landingPulse=0;
  this.onJump=null;this.onLand=null;
 }
 installDiagnostics(){
  this.debugOverlay=document.createElement('pre');
  this.debugOverlay.id='ww-player-diagnostics';
  this.debugOverlay.style.cssText='position:fixed;left:12px;top:12px;z-index:10000;margin:0;padding:10px 12px;max-width:360px;background:rgba(8,18,20,.88);border:1px solid rgba(128,214,190,.55);border-radius:8px;color:#e5f4ec;font:12px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;white-space:pre-wrap;pointer-events:none;';
  this.debugOverlay.textContent='PLAYER DIAGNOSTICS\nWaiting for physics…';
  document.body.appendChild(this.debugOverlay);
  this.debugCapsule=new THREE.Mesh(new THREE.CapsuleGeometry(PLAYER_CAPSULE.radius,PLAYER_CAPSULE.halfHeight*2,8,12),new THREE.MeshBasicMaterial({color:0x70f0b0,wireframe:true,transparent:true,opacity:.55,depthWrite:false}));
  this.debugCapsule.name='WW_DEBUG_PLAYER_CAPSULE';this.scene.add(this.debugCapsule);
  this.debugGroundMarker=new THREE.Mesh(new THREE.SphereGeometry(.085,10,8),new THREE.MeshBasicMaterial({color:0xff5d57,depthWrite:false}));
  this.debugGroundMarker.name='WW_DEBUG_GROUND_CONTACT';this.scene.add(this.debugGroundMarker);
  this.debugRaycaster=new THREE.Raycaster();this.debugRayOrigin=new THREE.Vector3();this.debugRayDown=new THREE.Vector3(0,-1,0);
 }
 updateDiagnostics(){
  if(!this.debugOverlay)return;
  const actual=this.collider.translation();
  this.debugCapsule.position.set(actual.x,actual.y,actual.z);
  this.debugRayOrigin.set(this.pos.x,this.pos.y+12,this.pos.z);
  this.debugRaycaster.set(this.debugRayOrigin,this.debugRayDown);
  const hit=this.terrainMesh?this.debugRaycaster.intersectObject(this.terrainMesh,false)[0]:null;
  const groundY=hit?.point.y??NaN,feetY=this.actor?.group.position.y??this.pos.y-PLAYER_CAPSULE_HALF_EXTENT;
  if(hit)this.debugGroundMarker.position.set(this.pos.x,groundY+.015,this.pos.z);
  this.debugGroundMarker.visible=!!hit;
  const f=n=>Number.isFinite(n)?n.toFixed(3):'n/a';
  this.debugOverlay.textContent=['WORDWARDENS PLAYER DIAGNOSTICS','Grounded: '+this.grounded,'Collider centre: '+f(actual.x)+', '+f(actual.y)+', '+f(actual.z),'Capsule bottom: '+f(actual.y-PLAYER_CAPSULE_HALF_EXTENT),'Visual feet baseline: '+f(feetY),'Terrain height: '+f(groundY),'Feet above terrain: '+f(feetY-groundY),'Vertical speed: '+f(this.ySpeed)].join('\n');
 }
 syncActorToPlayer(){
  if(!this.actor)return;
  // The normalized visual model's feet are at its group origin.
  this.actor.group.position.set(this.pos.x,this.pos.y-PLAYER_CAPSULE_HALF_EXTENT,this.pos.z);
 }
 setActor(actor){
  this.actor=actor;
  this.syncActorToPlayer();
  this.cameraFollowYaw=rearCameraYaw(actor?.group?.rotation?.y??0);
  const followDistance=cameraFollowDistance(9.6);
  const offset=new THREE.Vector3().setFromSphericalCoords(followDistance,this.cameraFollowPolar,this.cameraFollowYaw);
  this.cameraTarget.set(this.pos.x,this.pos.y+1.12,this.pos.z);
  this.cameraLookAhead.set(0,0,0);
  this.cameraSmoothedTarget.copy(this.cameraTarget);
  this.cameraSmoothedPosition.copy(this.cameraTarget).add(offset);
  this.controls.setLookAt(
   this.cameraSmoothedPosition.x,this.cameraSmoothedPosition.y,this.cameraSmoothedPosition.z,
   this.cameraSmoothedTarget.x,this.cameraSmoothedTarget.y,this.cameraSmoothedTarget.z,false
  );
  this.cameraDesiredDistance=followDistance;this.cameraDistance=followDistance;this.cameraHasDesiredPosition=true;
 }
 resetPosition(){
  this.pos.set(this.spawn.x,this.spawn.y,this.spawn.z);
  this.velocity.set(0,0,0);this.ySpeed=0;this.grounded=false;
  this.coyoteTimer=0;this.jumpBufferTimer=0;this.jumpQueued=false;this.hasLeftGround=false;
  this.wasAirborne=false;this.landingPulse=0;
  this.body.setTranslation({x:this.pos.x,y:this.pos.y,z:this.pos.z},true);
  this.body.setNextKinematicTranslation({x:this.pos.x,y:this.pos.y,z:this.pos.z});
  this.cameraFollowYaw=rearCameraYaw(this.actor?.group?.rotation?.y??0);
  const followDistance=cameraFollowDistance(9.6);
  this.cameraTarget.set(this.pos.x,this.pos.y+1.12,this.pos.z);
  this.cameraLookAhead.set(0,0,0);
  this.cameraSmoothedTarget.copy(this.cameraTarget);
  const offset=new THREE.Vector3().setFromSphericalCoords(followDistance,this.cameraFollowPolar,this.cameraFollowYaw);
  this.cameraSmoothedPosition.copy(this.cameraTarget).add(offset);
  this.controls.setLookAt(
   this.cameraSmoothedPosition.x,this.cameraSmoothedPosition.y,this.cameraSmoothedPosition.z,
   this.cameraTarget.x,this.cameraTarget.y,this.cameraTarget.z,false
  );
  this.cameraDesiredDistance=followDistance;this.cameraDistance=followDistance;this.cameraHasDesiredPosition=true;
  this.syncActorToPlayer();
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
  const inputLength=input.length();
  if(inputLength<.12)input.set(0,0,0);
  else{
   const strength=THREE.MathUtils.clamp((inputLength-.12)/.88,0,1);
   input.normalize().multiplyScalar(strength);
  }
  this.sprinting=keys.has('ShiftLeft')||keys.has('ShiftRight')||touchState.sprint||pad.sprint;
  const maxSpeed=this.sprinting?10.0:6.2;
  const target=input.clone().multiplyScalar(maxSpeed);
  const accelerating=input.lengthSq()>.001;
  const acceleration=this.grounded
   ?(accelerating?(this.sprinting?20:16):16)
   :(accelerating?3.4:.75);
  const velocityChange=new THREE.Vector3(
   target.x-this.velocity.x,0,target.z-this.velocity.z
  );
  const maxChange=acceleration*dt;
  if(velocityChange.length()>maxChange)velocityChange.setLength(maxChange);
  this.velocity.add(velocityChange);
  const wasGrounded=this.grounded;
  const jumpHeld=keys.has('Space')||touchState.jump||pad.jump;
  if(wasGrounded)this.coyoteTimer=.12;else this.coyoteTimer=Math.max(0,this.coyoteTimer-dt);
  if(jumpHeld&&!this.jumpQueued)this.jumpBufferTimer=.12;else this.jumpBufferTimer=Math.max(0,this.jumpBufferTimer-dt);
  if(this.jumpBufferTimer>0&&this.coyoteTimer>0&&!this.jumpQueued){
   this.ySpeed=7.8;this.grounded=false;this.jumpQueued=true;this.coyoteTimer=0;this.jumpBufferTimer=0;
   this.hasLeftGround=true;this.onJump?.();
  }
  if(!jumpHeld)this.jumpQueued=false;
  this.ySpeed=Math.max(this.ySpeed-25*dt,-18);
  const requestedX=this.velocity.x*dt,requestedZ=this.velocity.z*dt;
  this.controller.computeColliderMovement(this.collider,{
   x:requestedX,y:this.ySpeed*dt,z:requestedZ
  });
  const actual=this.controller.computedMovement();
  // Rapier slides the capsule around corners, but velocity must also lose the
  // component directed into a wall or it will keep pushing on every frame.
  const resolvedVelocity=resolveBlockedHorizontalVelocity(
   this.velocity.x,this.velocity.z,requestedX,requestedZ,actual.x,actual.z
  );
  this.velocity.x=resolvedVelocity.x;this.velocity.z=resolvedVelocity.z;
  this.pos.x+=actual.x;this.pos.y+=actual.y;this.pos.z+=actual.z;
  this.grounded=this.controller.computedGrounded();
  if(wasGrounded&&!this.grounded)this.hasLeftGround=true;
  if(this.hasLeftGround&&this.grounded){
   if(this.ySpeed<-2)this.onLand?.();
   this.hasLeftGround=false;
  }
  if(this.grounded&&this.ySpeed<0)this.ySpeed=-1.2;
  this.pos.x=THREE.MathUtils.clamp(this.pos.x,-86,86);
  this.pos.z=THREE.MathUtils.clamp(this.pos.z,-76,76);
  this.body.setNextKinematicTranslation({x:this.pos.x,y:this.pos.y,z:this.pos.z});
  this.physics.step();

  const horizontalSpeed=Math.hypot(this.velocity.x,this.velocity.z);
  const moved=Math.hypot(actual.x,actual.z);
  this.moving=this.grounded&&horizontalSpeed>.14&&moved>.0001;
  let turnAmount=0;
  if(this.actor){
   this.syncActorToPlayer();
   if(horizontalSpeed>.12){
    const wantedYaw=Math.atan2(this.velocity.x,this.velocity.z);
    const yawDelta=THREE.MathUtils.euclideanModulo(
     wantedYaw-this.actor.group.rotation.y+Math.PI,Math.PI*2
    )-Math.PI;
    const turnRate=THREE.MathUtils.clamp(4.8+horizontalSpeed*.72,5.5,10.5);
    const turnStep=THREE.MathUtils.clamp(yawDelta,-turnRate*dt,turnRate*dt);
    this.actor.group.rotation.y+=turnStep;
    turnAmount=THREE.MathUtils.clamp(turnStep/Math.max(.001,turnRate*dt),-1,1);
   }
  }
  if(this.grounded&&this.wasAirborne){
   this.landingPulse=1;
   this.wasAirborne=false;
  }
  if(!this.grounded)this.wasAirborne=true;
  this.landingPulse=Math.max(0,(this.landingPulse||0)-dt*4.2);
  if(this.actor){
   this.actor.setLocomotion(horizontalSpeed,{
    grounded:this.grounded,
    sprinting:this.sprinting,
    verticalVelocity:this.ySpeed,
    turn:turnAmount,
    landing:this.landingPulse,
    dt
   });
  }
  // CameraControls processes user input first; the follow rig then owns the final
  // camera pose for this frame. There is only one automatic camera writer.
  this.controls.update(dt);
  this.resolveCameraObstruction(dt);
  this.updateDiagnostics();
 }
 resolveCameraObstruction(dt){
  const facingYaw=this.actor?.group?.rotation?.y??0;
  const targetYaw=rearCameraYaw(facingYaw);
  if(this.cameraFollowYaw===null)this.cameraFollowYaw=targetYaw;
  // Ignore tiny heading changes; rotate the camera only after a meaningful turn.
  this.cameraFollowYaw=dampCameraYaw(this.cameraFollowYaw,targetYaw,dt,5.5,.12);
  // Smooth a small velocity-based look-ahead independently from camera yaw.
  const speed=Math.hypot(this.velocity.x,this.velocity.z);
  const leadScale=THREE.MathUtils.clamp(speed*.11,0,.85);
  this.cameraDesiredLookAhead.set(this.velocity.x*leadScale*.12,0,this.velocity.z*leadScale*.12);
  const lookBlend=1-Math.exp(-5.5*Math.min(Math.max(dt,0),.05));
  this.cameraLookAhead.lerp(this.cameraDesiredLookAhead,lookBlend);
  this.cameraTarget.set(this.pos.x+this.cameraLookAhead.x,this.pos.y+1.12,this.pos.z+this.cameraLookAhead.z);
  // Smooth the look target as well as the camera position; otherwise the camera
  // translates smoothly but its aim snaps with every character movement frame.
  const targetBlend=1-Math.exp(-9*Math.min(Math.max(dt,0),.05));
  this.cameraSmoothedTarget.lerp(this.cameraTarget,targetBlend);

  // The camera direction always comes from the character's facing direction.
  // Obstacles can shorten the boom, but cannot turn it toward the front or overhead.
  this.cameraDirection.setFromSphericalCoords(1,this.cameraFollowPolar,this.cameraFollowYaw);

  this.cameraCheckTimer-=dt;
  if(this.cameraCheckTimer<=0){
   this.cameraCheckTimer=.033;
   this.cameraRaycaster.near=.3;
   this.cameraRaycaster.far=cameraFollowDistance(9.6);
   // Three parallel probes catch corners and broad walls that a single centre ray misses.
   const probeRight=new THREE.Vector3().crossVectors(this.cameraDirection,new THREE.Vector3(0,1,0)).normalize();
   let nearestHit=Infinity;
   for(const side of [-.32,0,.32]){
    const origin=this.cameraSmoothedTarget.clone().addScaledVector(probeRight,side);
    this.cameraRaycaster.set(origin,this.cameraDirection);
    const hit=this.cameraRaycaster.intersectObjects(this.cameraMeshes,true)
     .find(item=>item.object?.isMesh&&item.object.material&&item.distance>.45);
    if(hit)nearestHit=Math.min(nearestHit,hit.distance);
   }
   this.cameraDesiredDistance=cameraBoomDistance(nearestHit,cameraFollowDistance(9.6),3.8,.72);
  }

  this.cameraDesiredPosition.copy(this.cameraSmoothedTarget)
   .addScaledVector(this.cameraDirection,this.cameraDesiredDistance);
  const normalDistance=cameraFollowDistance(9.6);
  const obstructed=this.cameraDesiredDistance<normalDistance-.45;
  const response=obstructed?14:5.2;
  const blend=1-Math.exp(-response*Math.min(Math.max(dt,0),.05));
  if(!this.cameraHasDesiredPosition)this.cameraSmoothedPosition.copy(this.cameraDesiredPosition);
  else this.cameraSmoothedPosition.lerp(this.cameraDesiredPosition,blend);
  this.controls.setLookAt(
   this.cameraSmoothedPosition.x,this.cameraSmoothedPosition.y,this.cameraSmoothedPosition.z,
   this.cameraTarget.x,this.cameraTarget.y,this.cameraTarget.z,false
  );
  this.cameraDistance=this.cameraDesiredDistance;
  this.cameraHasDesiredPosition=true;

  // Visibility fading is separate from camera steering. Restore original materials
  // when they no longer intersect this stable rear sightline.
  this.cameraFadeTimer-=dt;
  if(this.cameraFadeTimer>0)return;
  this.cameraFadeTimer=.12;
  const sightOffset=this.camera.position.clone().sub(this.cameraSmoothedTarget);
  const sightDistance=sightOffset.length();
  if(sightDistance<.001)return;
  sightOffset.multiplyScalar(1/sightDistance);
  this.cameraRaycaster.set(this.cameraSmoothedTarget,sightOffset);
  this.cameraRaycaster.near=.2;
  this.cameraRaycaster.far=sightDistance;
  const blocked=new Set();
  for(const hit of this.cameraRaycaster.intersectObjects(this.cameraMeshes,true)){
   if(hit.object?.isMesh&&hit.object.material)blocked.add(hit.object);
  }

  for(const mesh of this.cameraOccluded){
   if(blocked.has(mesh))continue;
   const original=this.cameraMaterialCache.get(mesh);
   if(!original)continue;
   const faded=mesh.material;
   mesh.material=original;
   if(Array.isArray(faded))faded.forEach((mat,i)=>{if(mat!==original[i])mat?.dispose?.();});
   else if(faded!==original)faded?.dispose?.();
   this.cameraMaterialCache.delete(mesh);
  }
  for(const mesh of blocked){
   if(!this.cameraMaterialCache.has(mesh)){
    const original=mesh.material;
    this.cameraMaterialCache.set(mesh,original);
    mesh.material=Array.isArray(original)?original.map(mat=>mat.clone()):original.clone();
   }
   const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
   for(const material of materials){
    material.transparent=true;material.opacity=.14;material.depthWrite=false;
    material.side=THREE.DoubleSide;material.needsUpdate=true;
   }
  }
  this.cameraOccluded=blocked;
 }
 get position(){return this.pos;}
 dispose(){
  for(const mesh of this.cameraOccluded){
   const original=this.cameraMaterialCache.get(mesh);
   if(!original)continue;
   const faded=mesh.material;mesh.material=original;
   if(Array.isArray(faded))faded.forEach((mat,i)=>{if(mat!==original[i])mat?.dispose?.();});
   else if(faded!==original)faded?.dispose?.();
  }

  this.cameraOccluded.clear();this.controls.dispose();if(this.debugOverlay?.parentNode)this.debugOverlay.parentNode.removeChild(this.debugOverlay);if(this.debugCapsule){this.scene.remove(this.debugCapsule);this.debugCapsule.geometry.dispose();this.debugCapsule.material.dispose();}if(this.debugGroundMarker){this.scene.remove(this.debugGroundMarker);this.debugGroundMarker.geometry.dispose();this.debugGroundMarker.material.dispose();}this.physics.free();}
}