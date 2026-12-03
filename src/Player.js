import * as THREE from 'three';
import CameraControls from 'camera-controls';
import RAPIER from '@dimforge/rapier3d-compat';

CameraControls.install({THREE});
const keys=new Set();
const SPAWN={x:0,y:1.02,z:12};

export class Player{
 static async create(scene,camera,renderer,world){
  await RAPIER.init();
  const physics=new RAPIER.World({x:0,y:-25,z:0});
  physics.timestep=1/60;

  // Stable valley floor.
  const floor=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,-.52,0));
  physics.createCollider(RAPIER.ColliderDesc.cuboid(110,.52,100).setFriction(.8),floor);

  // Use a small, deliberate set of collision proxies. Never turn every decorative
  // mesh, roof beam, leaf or furnishing into a blocking volume.
  const staticBody=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const box=(x,y,z,hx,hy,hz)=>{
   physics.createCollider(
    RAPIER.ColliderDesc.cuboid(hx,hy,hz).setTranslation(x,y,z).setFriction(.8),
    staticBody
   );
  };

  // Valley boundary and the south entrance opening into Old Town.
  box(-20,1.7,0,.55,2,20);
  box(20,1.7,0,.55,2,20);
  box(0,1.7,-20,20,2,.55);
  box(-11,1.7,20,9,2,.55);
  box(11,1.7,20,9,2,.55);

  // Main building footprints and fixed landmarks in Old Town.
  [
   [9,1.6,11,4.8,1.6,3.6],
   [10,1.5,-3,3.5,1.5,3.3],
   [-5,1.2,-5,2,1.2,2],
   [2,1,2,1.1,1,1.1]
  ].forEach(args=>box(...args));

  // Keep camera obstruction disabled until real object-level collision proxies
  // can be authored safely. This prevents the camera being pushed into a wall.
  const body=physics.createRigidBody(
   RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(SPAWN.x,SPAWN.y,SPAWN.z)
  );
  const collider=physics.createCollider(RAPIER.ColliderDesc.capsule(.56,.34).setFriction(.1),body);
  const controller=physics.createCharacterController(.045);
  controller.setSlideEnabled(true);
  controller.enableAutostep(.32,.2,true);
  controller.setMaxSlopeClimbAngle(Math.PI/4);
  controller.setMinSlopeSlideAngle(Math.PI/2.8);
  controller.enableSnapToGround(.35);
  controller.setApplyImpulsesToDynamicBodies(false);

  const controls=new CameraControls(camera,renderer.domElement);
  controls.minDistance=7;controls.maxDistance=16;
  controls.minPolarAngle=.28;controls.maxPolarAngle=1.3;
  controls.smoothTime=.14;controls.draggingSmoothTime=.08;
  controls.azimuthRotateSpeed=.68;controls.polarRotateSpeed=.58;
  controls.mouseButtons.left=CameraControls.ACTION.ROTATE;
  controls.mouseButtons.middle=CameraControls.ACTION.DOLLY;
  controls.mouseButtons.right=CameraControls.ACTION.TRUCK;
  controls.touches.one=CameraControls.ACTION.TOUCH_ROTATE;
  controls.touches.two=CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
  controls.setLookAt(SPAWN.x,SPAWN.y+6.2,SPAWN.z+10,SPAWN.x,SPAWN.y+1.05,SPAWN.z,false);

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
  this.actor=null;
  this.pos=new THREE.Vector3(this.spawn.x,this.spawn.y,this.spawn.z);
  this.velocity=new THREE.Vector3();
  this.ySpeed=0;this.jumpQueued=false;this.grounded=false;
  this.moving=false;this.sprinting=false;
  this.resetQueued=false;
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
   this.pos.x,this.pos.y+6.2,this.pos.z+10,
   this.pos.x,this.pos.y+1.05,this.pos.z,false
  );
  if(this.actor)this.actor.group.position.set(this.pos.x,this.pos.y-1,this.pos.z);
 }
 update(dt){
  // R is an immediate recovery shortcut if the player ever gets wedged.
  if(keys.has('KeyR')&&!this.resetQueued){
   this.resetQueued=true;this.resetPosition();
  }
  if(!keys.has('KeyR'))this.resetQueued=false;

  const f=new THREE.Vector3(0,0,-1).applyAxisAngle(
   new THREE.Vector3(0,1,0),this.controls.azimuthAngle
  );
  const r=new THREE.Vector3(-f.z,0,f.x);
  const ix=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  const iz=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  const input=new THREE.Vector3().addScaledVector(r,ix).addScaledVector(f,iz);
  if(input.lengthSq()>1)input.normalize();

  this.sprinting=keys.has('ShiftLeft')||keys.has('ShiftRight');
  const speed=this.sprinting?6.2:3.8;
  const target=input.clone().multiplyScalar(speed);
  const blend=1-Math.exp(-((this.grounded?13:4)*dt));
  this.velocity.x=THREE.MathUtils.lerp(this.velocity.x,target.x,blend);
  this.velocity.z=THREE.MathUtils.lerp(this.velocity.z,target.z,blend);

  if(this.grounded&&keys.has('Space')&&!this.jumpQueued){
   this.ySpeed=7.8;this.grounded=false;this.jumpQueued=true;
  }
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