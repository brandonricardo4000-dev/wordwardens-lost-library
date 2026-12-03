import * as THREE from 'three';
import CameraControls from 'camera-controls';
import RAPIER from '@dimforge/rapier3d-compat';

CameraControls.install({THREE});
const keys=new Set();
const SPAWN={x:0,y:1.02,z:14};
const FOLIAGE=/leaf|leaves|foliage|grass|flower|fern|bush|canopy|plant|ivy|vine/i;

function meshLabel(mesh){
 const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
 return [mesh.name,...materials.map(m=>m?.name||'')].join(' ').toLowerCase();
}
function addMeshCollider(physics,mesh){
 if(!mesh?.isMesh||!mesh.geometry||mesh.isSkinnedMesh||mesh.visible===false)return false;
 const label=meshLabel(mesh);
 if(FOLIAGE.test(label))return false;

 const geometry=mesh.geometry;
 if(!geometry.boundingBox)geometry.computeBoundingBox();
 const local=geometry.boundingBox;
 if(!local||local.isEmpty())return false;

 mesh.updateWorldMatrix(true,false);
 const localCenter=local.getCenter(new THREE.Vector3());
 const localSize=local.getSize(new THREE.Vector3());
 const worldPosition=new THREE.Vector3();
 const worldQuaternion=new THREE.Quaternion();
 const worldScale=new THREE.Vector3();
 mesh.getWorldPosition(worldPosition);
 mesh.getWorldQuaternion(worldQuaternion);
 mesh.getWorldScale(worldScale);

 const center=localCenter.multiply(worldScale).applyQuaternion(worldQuaternion).add(worldPosition);
 const half=new THREE.Vector3(
  Math.abs(localSize.x*worldScale.x)*.5,
  Math.abs(localSize.y*worldScale.y)*.5,
  Math.abs(localSize.z*worldScale.z)*.5
 );
 // Ignore terrain-like surfaces and enormous scene shells, not individual walls, props or trunks.
 if(half.y<.07)return false;
 if(half.x>35||half.y>24||half.z>35)return false;
 // A minimum thickness prevents paper-thin architectural meshes from being walk-through.
 half.set(Math.max(.09,half.x),Math.max(.09,half.y),Math.max(.09,half.z));

 try{
  const desc=RAPIER.ColliderDesc.cuboid(half.x,half.y,half.z)
   .setTranslation(center.x,center.y,center.z)
   .setRotation({x:worldQuaternion.x,y:worldQuaternion.y,z:worldQuaternion.z,w:worldQuaternion.w})
   .setFriction(.85);
  physics.createCollider(desc);
  return true;
 }catch(error){
  console.warn('Could not create solid collider for',mesh.name||label,error);
  return false;
 }
}

export class Player{
 static async create(scene,camera,renderer,world){
  await RAPIER.init();
  const physics=new RAPIER.World({x:0,y:-25,z:0});
  physics.timestep=1/60;

  // Stable floor beneath the authored valley.
  const floor=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,-.58,0));
  physics.createCollider(RAPIER.ColliderDesc.cuboid(112,.58,102).setFriction(.9),floor);

  const cameraMeshes=[];
  let colliderCount=0;
  for(const gltf of Object.values(world?.gltf||{})){
   const root=gltf?.scene;
   if(!root)continue;
   root.updateMatrixWorld(true);
   root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry||mesh.visible===false)return;
    const label=meshLabel(mesh);
    // Keep foliage in the camera obstruction list so the camera does not sit inside a tree.
    const box=new THREE.Box3().setFromObject(mesh);
    const size=box.getSize(new THREE.Vector3());
    if(size.y>.25&&size.x<75&&size.y<30&&size.z<75)cameraMeshes.push(mesh);
    if(addMeshCollider(physics,mesh))colliderCount++;
   });
  }
  console.info('[Wordwardens physics] solid environment colliders:',colliderCount);

  const body=physics.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(SPAWN.x,SPAWN.y,SPAWN.z));
  const collider=physics.createCollider(RAPIER.ColliderDesc.capsule(.62,.38).setFriction(.1),body);
  const controller=physics.createCharacterController(.035);
  controller.setSlideEnabled(true);
  controller.enableAutostep(.28,.2,true);
  controller.setMaxSlopeClimbAngle(Math.PI/4);
  controller.setMinSlopeSlideAngle(Math.PI/2.8);
  controller.enableSnapToGround(.45);
  controller.setApplyImpulsesToDynamicBodies(false);

  const controls=new CameraControls(camera,renderer.domElement);
  controls.minDistance=6;controls.maxDistance=14;
  controls.minPolarAngle=.3;controls.maxPolarAngle=1.24;
  controls.smoothTime=.14;controls.draggingSmoothTime=.07;
  controls.azimuthRotateSpeed=.72;controls.polarRotateSpeed=.62;
  controls.colliderMeshes=cameraMeshes;
  controls.mouseButtons.left=CameraControls.ACTION.ROTATE;
  controls.mouseButtons.middle=CameraControls.ACTION.DOLLY;
  controls.mouseButtons.right=CameraControls.ACTION.TRUCK;
  controls.touches.one=CameraControls.ACTION.TOUCH_ROTATE;
  controls.touches.two=CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
  controls.setLookAt(SPAWN.x,5.4,SPAWN.z-8,SPAWN.x,SPAWN.y+.72,SPAWN.z,false);

  // Prime Rapier's broad-phase/query structures before the first player movement.
  physics.step();

  window.addEventListener('keydown',e=>{keys.add(e.code);if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();});
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>keys.clear());
  return new Player({scene,camera,renderer,physics,body,collider,controller,controls,spawn:{...SPAWN}});
 }
 constructor(o){
  Object.assign(this,o);
  this.actor=null;this.pos=new THREE.Vector3(this.spawn.x,this.spawn.y,this.spawn.z);
  this.velocity=new THREE.Vector3();this.ySpeed=0;this.jumpQueued=false;
  this.grounded=false;this.moving=false;this.sprinting=false;this.onStep=null;
 }
 setActor(actor){this.actor=actor;actor.group.position.set(this.spawn.x,this.spawn.y-1,this.spawn.z);}
 update(dt){
  const f=new THREE.Vector3(0,0,-1).applyAxisAngle(new THREE.Vector3(0,1,0),this.controls.azimuthAngle);
  const r=new THREE.Vector3(-f.z,0,f.x);
  const ix=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  const iz=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  const input=new THREE.Vector3().addScaledVector(r,ix).addScaledVector(f,iz);
  if(input.lengthSq()>1)input.normalize();

  this.sprinting=keys.has('ShiftLeft')||keys.has('ShiftRight');
  const speed=this.sprinting?6.2:3.6;
  const target=input.clone().multiplyScalar(speed);
  const blend=1-Math.exp(-((this.grounded?13:4)*dt));
  this.velocity.x=THREE.MathUtils.lerp(this.velocity.x,target.x,blend);
  this.velocity.z=THREE.MathUtils.lerp(this.velocity.z,target.z,blend);

  if(this.grounded&&keys.has('Space')&&!this.jumpQueued){this.ySpeed=7.6;this.grounded=false;this.jumpQueued=true;}
  if(!keys.has('Space'))this.jumpQueued=false;
  this.ySpeed=Math.max(this.ySpeed-25*dt,-18);

  const desired={x:this.velocity.x*dt,y:this.ySpeed*dt,z:this.velocity.z*dt};
  this.controller.computeColliderMovement(this.collider,desired);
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
    this.actor.group.rotation.y=Math.atan2(this.velocity.x,this.velocity.z);
    this.actor.play(this.sprinting?'run':'walk');
   }else this.actor.play('idle');
  }
  this.controls.setTarget(this.pos.x,this.pos.y+.72,this.pos.z,true);
  this.controls.update(dt);
 }
 get position(){return this.pos;}
 dispose(){this.controls.dispose();this.physics.free();}
}