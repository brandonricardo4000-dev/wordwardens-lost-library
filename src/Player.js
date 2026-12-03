import * as THREE from 'three';
import CameraControls from 'camera-controls';
import RAPIER from '@dimforge/rapier3d-compat';

CameraControls.install({THREE});
const keys=new Set();

// This point is on the authored Old Town street, not inside the market buildings.
const SPAWN={x:-9,y:1.02,z:8};
const DECORATIVE=/leaf|leaves|foliage|grass|flower|fern|bush|canopy|plant|ivy|vine|table|chair|bench|barrel|crate|basket|lantern|lamp|flag|cloth|fabric|tree crown|market stall/i;
const ARCHITECTURE=/wall|building|house|tower|gate|stone|brick|column|pillar|arch|foundation|stair|fence|barrier|rampart|fortification/i;

function getLabel(mesh){
 const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
 return [mesh.name,...materials.map(m=>m?.name||'')].join(' ').toLowerCase();
}
function getWorldBox(mesh){
 mesh.updateWorldMatrix(true,false);
 return new THREE.Box3().setFromObject(mesh);
}
function isArchitectural(mesh){
 if(!mesh?.isMesh||!mesh.geometry||mesh.isSkinnedMesh||mesh.visible===false)return false;
 const label=getLabel(mesh);
 if(DECORATIVE.test(label))return false;
 const box=getWorldBox(mesh);
 if(box.isEmpty())return false;
 const size=box.getSize(new THREE.Vector3());
 const center=box.getCenter(new THREE.Vector3());
 if(!Number.isFinite(size.x+size.y+size.z))return false;
 if(center.y<-.8||center.y>15)return false;
 // Filter out whole-scene/ground meshes; keep individual walls, façades and towers.
 if(size.x>38||size.z>38||size.y>20)return false;
 return ARCHITECTURE.test(label)||(size.y>1.4&&Math.max(size.x,size.z)>1.2);
}
function addBoxFallback(physics,mesh){
 const g=mesh.geometry;
 if(!g.boundingBox)g.computeBoundingBox();
 const local=g.boundingBox;
 if(!local||local.isEmpty())return false;
 mesh.updateWorldMatrix(true,false);
 const center=local.getCenter(new THREE.Vector3());
 const size=local.getSize(new THREE.Vector3());
 const wp=new THREE.Vector3(),wq=new THREE.Quaternion(),ws=new THREE.Vector3();
 mesh.getWorldPosition(wp);mesh.getWorldQuaternion(wq);mesh.getWorldScale(ws);
 center.multiply(ws).applyQuaternion(wq).add(wp);
 const half=new THREE.Vector3(
  Math.max(.08,Math.abs(size.x*ws.x)*.5),
  Math.max(.08,Math.abs(size.y*ws.y)*.5),
  Math.max(.08,Math.abs(size.z*ws.z)*.5)
 );
 if(half.x>19||half.y>10||half.z>19)return false;
 try{
  physics.createCollider(
   RAPIER.ColliderDesc.cuboid(half.x,half.y,half.z)
    .setTranslation(center.x,center.y,center.z)
    .setRotation({x:wq.x,y:wq.y,z:wq.z,w:wq.w})
    .setFriction(.85)
  );
  return true;
 }catch(error){
  console.warn('[Wordwardens] architectural fallback collider failed:',mesh.name,error);
  return false;
 }
}
function addTriangleCollider(physics,mesh){
 const g=mesh.geometry,pos=g.attributes.position,index=g.index?.array;
 if(!pos||pos.count<3)return false;
 const triangleCount=index?Math.floor(index.length/3):Math.floor(pos.count/3);
 // Dense meshes are better represented by a bounded solid box.
 if(triangleCount<1||triangleCount>60000||pos.count>90000)return false;
 mesh.updateWorldMatrix(true,false);
 const e=mesh.matrixWorld.elements;
 const vertices=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),k=i*3;
  vertices[k]=e[0]*x+e[4]*y+e[8]*z+e[12];
  vertices[k+1]=e[1]*x+e[5]*y+e[9]*z+e[13];
  vertices[k+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
 }
 const indices=index
  ?Uint32Array.from(index.slice(0,triangleCount*3))
  :Uint32Array.from({length:triangleCount*3},(_,i)=>i);
 try{
  physics.createCollider(RAPIER.ColliderDesc.trimesh(vertices,indices).setFriction(.85));
  return true;
 }catch(error){
  return false;
 }
}

export class Player{
 static async create(scene,camera,renderer,world){
  await RAPIER.init();
  const physics=new RAPIER.World({x:0,y:-25,z:0});
  physics.timestep=1/60;

  const floor=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,-.52,0));
  physics.createCollider(RAPIER.ColliderDesc.cuboid(110,.52,100).setFriction(.9),floor);

  // Conservative collision: solid architectural surfaces only. Tables, stalls and
  // small props stay visual so they cannot turn narrow streets into sealed rooms.
  const staticBody=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const cameraMeshes=[...(world?.cameraMeshes||[])];
  // These hand-authored footprints are the authoritative collision for rebuilt Old Town.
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
  let triangleCount=0,boxCount=0;
  for(const gltf of Object.values(world?.gltf||{})){
   const root=gltf?.scene;
   if(!root)continue;
   root.updateMatrixWorld(true);
   root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry||mesh.visible===false)return;
    // Camera collision is limited to the hand-authored Old Town architecture.
    // Imported decorative meshes are not included: they pushed the follow camera
    // backwards even when the player stood in the open plaza.
    if(!isArchitectural(mesh))return;
    if(addTriangleCollider(physics,mesh))triangleCount++;
    else if(addBoxFallback(physics,mesh))boxCount++;
   });
  }
  console.info('[Wordwardens] collision meshes:',triangleCount,'box fallbacks:',boxCount,'camera meshes:',cameraMeshes.length);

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
  controls.minDistance=3.0;controls.maxDistance=7.2;
  controls.minPolarAngle=.3;controls.maxPolarAngle=1.22;
  controls.smoothTime=.075;controls.draggingSmoothTime=.055;
  controls.azimuthRotateSpeed=.78;controls.polarRotateSpeed=.68;
  controls.colliderMeshes=cameraMeshes;
  controls.mouseButtons.left=CameraControls.ACTION.ROTATE;
  controls.mouseButtons.middle=CameraControls.ACTION.DOLLY;
  controls.mouseButtons.right=CameraControls.ACTION.TRUCK;
  controls.touches.one=CameraControls.ACTION.TOUCH_ROTATE;
  controls.touches.two=CameraControls.ACTION.TOUCH_DOLLY_TRUCK;

  // Road-aligned third-person framing with the camera behind the character.
  controls.setLookAt(SPAWN.x+.55,SPAWN.y+3.05,SPAWN.z+4.15,
   SPAWN.x,SPAWN.y+1.05,SPAWN.z,false);
  physics.step();

  window.addEventListener('keydown',e=>{
   keys.add(e.code);
   if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>keys.clear());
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
   this.pos.x+.55,this.pos.y+3.05,this.pos.z+4.15,
   this.pos.x,this.pos.y+1.05,this.pos.z,false
  );
  if(this.actor)this.actor.group.position.set(this.pos.x,this.pos.y-1,this.pos.z);
 }
 update(dt){
  if(keys.has('KeyR')&&!this.resetQueued){this.resetQueued=true;this.resetPosition();}
  if(!keys.has('KeyR'))this.resetQueued=false;

  const f=new THREE.Vector3(0,0,-1).applyAxisAngle(new THREE.Vector3(0,1,0),this.controls.azimuthAngle);
  const r=new THREE.Vector3(-f.z,0,f.x);
  const ix=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  const iz=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  const input=new THREE.Vector3().addScaledVector(r,ix).addScaledVector(f,iz);
  if(input.lengthSq()>1)input.normalize();
  this.sprinting=keys.has('ShiftLeft')||keys.has('ShiftRight');
  // Responsive acceleration and braking: the hero reaches walking/running speed
  // quickly instead of slowly drifting into motion.
  const speed=this.sprinting?8.4:5.1;
  const target=input.clone().multiplyScalar(speed);
  const accelerating=input.lengthSq()>.001;
  const response=this.grounded?(accelerating?25:30):(accelerating?7:2.5);
  const blend=1-Math.exp(-response*dt);
  this.velocity.x=THREE.MathUtils.lerp(this.velocity.x,target.x,blend);
  this.velocity.z=THREE.MathUtils.lerp(this.velocity.z,target.z,blend);
  if(this.grounded&&keys.has('Space')&&!this.jumpQueued){
   this.ySpeed=7.8;this.grounded=false;this.jumpQueued=true;
  }
  if(!keys.has('Space'))this.jumpQueued=false;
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
  // Snap the camera's follow target to the hero each frame; orbit smoothing remains enabled.
  this.controls.setTarget(this.pos.x,this.pos.y+.92,this.pos.z,false);
  this.controls.update(dt);
 }
 get position(){return this.pos;}
 dispose(){this.controls.dispose();this.physics.free();}
}