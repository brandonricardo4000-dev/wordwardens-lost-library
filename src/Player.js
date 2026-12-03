import * as THREE from 'three';
import CameraControls from 'camera-controls';
import RAPIER from '@dimforge/rapier3d-compat';

CameraControls.install({THREE});
const keys=new Set();
const SPAWN={x:0,y:1.02,z:12};

const SKIP_NAMES=/(leaf|leaves|foliage|grass|flower|fern|bush|canopy|plant|ivy|vine|table|chair|bench|barrel|crate|basket|lantern|lamp|flag|cloth|fabric|tree crown)/i;
const WALL_NAMES=/(wall|building|house|tower|gate|stone|brick|column|pillar|arch|foundation|stairs|stair|fence|barrier|rampart|fortification)/i;

function labelFor(mesh){
 const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
 return [mesh.name,...mats.map(m=>m?.name||'')].join(' ').toLowerCase();
}
function worldBounds(mesh){
 mesh.updateWorldMatrix(true,false);
 return new THREE.Box3().setFromObject(mesh);
}
function selectSolidMesh(mesh){
 if(!mesh?.isMesh||!mesh.geometry||mesh.isSkinnedMesh||mesh.visible===false)return false;
 const label=labelFor(mesh);
 if(SKIP_NAMES.test(label))return false;
 const b=worldBounds(mesh);
 const s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
 if(!Number.isFinite(s.x+s.y+s.z)||b.isEmpty())return false;
 if(c.y<-0.8||c.y>14)return false;
 if(s.x>45||s.y>22||s.z>45)return false;
 // Keep walls, towers, columns and building shells. Ignore short market clutter.
 const namedWall=WALL_NAMES.test(label);
 const broadWall=s.y>1.35&&(Math.max(s.x,s.z)>1.35);
 const narrowTallWall=s.y>2.2&&(Math.max(s.x,s.z)>.65);
 return namedWall||broadWall||narrowTallWall;
}
function addTrimeshCollider(physics,body,mesh){
 const g=mesh.geometry,pos=g.attributes.position;
 if(!pos||pos.count<3)return false;
 const index=g.index?.array;
 const triCount=index?Math.floor(index.length/3):Math.floor(pos.count/3);
 if(triCount<1||triCount>60000||pos.count>90000)return false;
 mesh.updateWorldMatrix(true,false);
 const e=mesh.matrixWorld.elements;
 const vertices=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),k=i*3;
  vertices[k]=e[0]*x+e[4]*y+e[8]*z+e[12];
  vertices[k+1]=e[1]*x+e[5]*y+e[9]*z+e[13];
  vertices[k+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
 }
 const indices=index?Uint32Array.from(index.slice(0,triCount*3)):Uint32Array.from({length:triCount*3},(_,i)=>i);
 try{
  const desc=RAPIER.ColliderDesc.trimesh(vertices,indices).setFriction(.85);
  physics.createCollider(desc,body);
  return true;
 }catch(error){
  console.warn('[Wordwardens] skipped collider mesh',mesh.name||'unnamed',error);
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

  // Build precise triangle colliders only for the actual architectural shell.
  // Decorative market props are excluded so they cannot seal off the streets.
  const staticBody=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const cameraMeshes=[];
  let solids=0,skipped=0;
  for(const gltf of Object.values(world?.gltf||{})){
   const root=gltf?.scene;
   if(!root)continue;
   root.updateMatrixWorld(true);
   root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry||mesh.visible===false)return;
    if(selectSolidMesh(mesh)){
     cameraMeshes.push(mesh);
     if(addTrimeshCollider(physics,staticBody,mesh))solids++;else skipped++;
    }
   });
  }
  console.info('[Wordwardens] architecture colliders:',solids,'skipped:',skipped);
  
  const body=physics.createRigidBody(
   RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(SPAWN.x,SPAWN.y,SPAWN.z)
  );
  const collider=physics.createCollider(RAPIER.ColliderDesc.capsule(.52,.34).setFriction(.1),body);
  const controller=physics.createCharacterController(.035);
  controller.setSlideEnabled(true);
  controller.enableAutostep(.32,.22,true);
  controller.setMaxSlopeClimbAngle(Math.PI/4);
  controller.setMinSlopeSlideAngle(Math.PI/2.8);
  controller.enableSnapToGround(.35);
  controller.setApplyImpulsesToDynamicBodies(false);

  const controls=new CameraControls(camera,renderer.domElement);
  controls.minDistance=6.5;controls.maxDistance=12;
  controls.minPolarAngle=.3;controls.maxPolarAngle=1.2;
  controls.smoothTime=.13;controls.draggingSmoothTime=.07;
  controls.azimuthRotateSpeed=.68;controls.polarRotateSpeed=.58;
  controls.colliderMeshes=cameraMeshes;
  controls.mouseButtons.left=CameraControls.ACTION.ROTATE;
  controls.mouseButtons.middle=CameraControls.ACTION.DOLLY;
  controls.mouseButtons.right=CameraControls.ACTION.TRUCK;
  controls.touches.one=CameraControls.ACTION.TOUCH_ROTATE;
  controls.touches.two=CameraControls.ACTION.TOUCH_DOLLY_TRUCK;

  // Keep the camera inside the southern town gate and closer to the hero.
  controls.setLookAt(SPAWN.x+1.2,SPAWN.y+5.1,SPAWN.z+6.2,SPAWN.x,SPAWN.y+1.0,SPAWN.z,false);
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
 setActor(actor){this.actor=actor;actor.group.position.set(this.spawn.x,this.spawn.y-1,this.spawn.z);}
 resetPosition(){
  this.pos.set(this.spawn.x,this.spawn.y,this.spawn.z);
  this.velocity.set(0,0,0);this.ySpeed=0;this.grounded=false;
  this.body.setTranslation({x:this.pos.x,y:this.pos.y,z:this.pos.z},true);
  this.body.setNextKinematicTranslation({x:this.pos.x,y:this.pos.y,z:this.pos.z});
  this.controls.setLookAt(
   this.pos.x+1.2,this.pos.y+5.1,this.pos.z+6.2,
   this.pos.x,this.pos.y+1.0,this.pos.z,false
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
  const speed=this.sprinting?6.2:3.8;
  const target=input.clone().multiplyScalar(speed);
  const blend=1-Math.exp(-((this.grounded?13:4)*dt));
  this.velocity.x=THREE.MathUtils.lerp(this.velocity.x,target.x,blend);
  this.velocity.z=THREE.MathUtils.lerp(this.velocity.z,target.z,blend);
  if(this.grounded&&keys.has('Space')&&!this.jumpQueued){this.ySpeed=7.8;this.grounded=false;this.jumpQueued=true;}
  if(!keys.has('Space'))this.jumpQueued=false;
  this.ySpeed=Math.max(this.ySpeed-25*dt,-18);
  this.controller.computeColliderMovement(this.collider,{x:this.velocity.x*dt,y:this.ySpeed*dt,z:this.velocity.z*dt});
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
   if(this.moving){this.actor.group.rotation.y=Math.atan2(this.velocity.x,this.velocity.z);this.actor.play(this.sprinting?'run':'walk');}
   else this.actor.play('idle');
  }
  this.controls.setTarget(this.pos.x,this.pos.y+.8,this.pos.z,true);
  this.controls.update(dt);
 }
 get position(){return this.pos;}
 dispose(){this.controls.dispose();this.physics.free();}
}