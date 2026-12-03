import * as THREE from 'three';
import CameraControls from 'camera-controls';
import RAPIER from '@dimforge/rapier3d-compat';

CameraControls.install({THREE});
const keys=new Set();
const SPAWN={x:-9,y:1.02,z:14};
const FOLIAGE=/leaf|leaves|foliage|grass|flower|fern|bush|canopy|plant|ivy|vine/i;

function meshLabel(mesh){
 const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
 return [mesh.name,...materials.map(m=>m?.name||'')].join(' ').toLowerCase();
}
function isFoliage(mesh){return FOLIAGE.test(meshLabel(mesh));}

function addEnvironmentCollider(physics,staticBody,mesh,{force=false}={}){
 if(!mesh?.isMesh||!mesh.geometry||isFoliage(mesh)||mesh.visible===false)return false;
 const geometry=mesh.geometry,position=geometry.attributes.position;
 if(!position||position.count<3)return false;
 mesh.updateWorldMatrix(true,false);
 const bounds=new THREE.Box3().setFromObject(mesh),size=new THREE.Vector3(),center=new THREE.Vector3();
 bounds.getSize(size);bounds.getCenter(center);
 if(!force){
  if(size.y<.28)return false;
  if(size.y>22)return false;
  if(size.x>55&&size.z>55)return false;
  if((size.x>34||size.z>34)&&size.y<.8)return false;
 }
 const index=geometry.index?.array;
 const vertexCount=position.count;
 const triangleCount=index?Math.floor(index.length/3):Math.floor(vertexCount/3);
 if(triangleCount<1)return false;

 try{
  // Bake each mesh's complete world transform into the static Rapier mesh.
  const vertices=new Float32Array(vertexCount*3);
  const e=mesh.matrixWorld.elements;
  for(let i=0;i<vertexCount;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i),o=i*3;
   vertices[o]=e[0]*x+e[4]*y+e[8]*z+e[12];
   vertices[o+1]=e[1]*x+e[5]*y+e[9]*z+e[13];
   vertices[o+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
  }

  // Very dense meshes use a conservative box rather than an expensive triangle collider.
  if(vertexCount>52000||triangleCount>42000){
   if(!force&&(size.x>25||size.z>25))return false;
   const desc=RAPIER.ColliderDesc.cuboid(
    Math.max(.08,size.x/2),Math.max(.08,size.y/2),Math.max(.08,size.z/2)
   ).setTranslation(center.x,center.y,center.z).setFriction(.9);
   physics.createCollider(desc,staticBody);
   return true;
  }

  let indices;
  if(index)indices=Uint32Array.from(index.slice(0,triangleCount*3));
  else{
   indices=new Uint32Array(triangleCount*3);
   for(let i=0;i<indices.length;i++)indices[i]=i;
  }
  const desc=RAPIER.ColliderDesc.trimesh(vertices,indices).setFriction(.9);
  physics.createCollider(desc,staticBody);
  return true;
 }catch(error){
  // Degenerate or unusually authored meshes still get a simple blocking volume.
  if(!force&&(size.x>25||size.z>25||size.y<.28))return false;
  try{
   const desc=RAPIER.ColliderDesc.cuboid(
    Math.max(.08,size.x/2),Math.max(.08,size.y/2),Math.max(.08,size.z/2)
   ).setTranslation(center.x,center.y,center.z).setFriction(.9);
   physics.createCollider(desc,staticBody);
   return true;
  }catch(fallbackError){
   console.warn('Skipped an invalid world collider:',mesh.name||'unnamed mesh',error);
   return false;
  }
 }
}

export class Player{
 static async create(scene,camera,renderer,world){
  await RAPIER.init();
  const physics=new RAPIER.World({x:0,y:-25,z:0});
  physics.timestep=1/60;

  // A base floor prevents falling through gaps; the authored terrain mesh supplies the real slopes.
  const floor=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,-.52,0));
  physics.createCollider(RAPIER.ColliderDesc.cuboid(110,.52,100).setFriction(.9),floor);
  const staticBody=physics.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  let colliderCount=0;
  if(world?.terrainMesh&&addEnvironmentCollider(physics,staticBody,world.terrainMesh,{force:true}))colliderCount++;

  const cameraMeshes=[];
  for(const gltf of Object.values(world?.gltf||{})){
   const root=gltf?.scene;
   if(!root)continue;
   root.updateMatrixWorld(true);
   root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry||isFoliage(mesh)||mesh.visible===false)return;
    const b=new THREE.Box3().setFromObject(mesh),s=b.getSize(new THREE.Vector3());
    if(s.y<.35||s.y>24||(s.x>65&&s.z>65))return;
    cameraMeshes.push(mesh);
    if(addEnvironmentCollider(physics,staticBody,mesh))colliderCount++;
   });
  }
  console.info('Wordwardens world collision meshes:',colliderCount);
 
  const body=physics.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(SPAWN.x,SPAWN.y,SPAWN.z));
  const collider=physics.createCollider(RAPIER.ColliderDesc.capsule(.57,.34).setFriction(.15),body);
  const controller=physics.createCharacterController(.045);
  controller.setSlideEnabled(true);
  controller.enableAutostep(.32,.24,true);
  controller.setMaxSlopeClimbAngle(Math.PI/4);
  controller.setMinSlopeSlideAngle(Math.PI/2.8);
  controller.enableSnapToGround(.42);
  controller.setApplyImpulsesToDynamicBodies(false);

  const controls=new CameraControls(camera,renderer.domElement);
  controls.minDistance=5.2;controls.maxDistance=13.5;
  controls.minPolarAngle=.28;controls.maxPolarAngle=1.28;
  controls.smoothTime=.14;controls.draggingSmoothTime=.07;
  controls.azimuthRotateSpeed=.72;controls.polarRotateSpeed=.62;
  controls.colliderMeshes=cameraMeshes;
  controls.mouseButtons.left=CameraControls.ACTION.ROTATE;
  controls.mouseButtons.middle=CameraControls.ACTION.DOLLY;
  controls.mouseButtons.right=CameraControls.ACTION.TRUCK;
  controls.touches.one=CameraControls.ACTION.TOUCH_ROTATE;
  controls.touches.two=CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
  controls.setLookAt(SPAWN.x,5.25,SPAWN.z-7,SPAWN.x,SPAWN.y+.65,SPAWN.z,false);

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
  const speed=this.sprinting?6.4:3.8;
  const target=input.clone().multiplyScalar(speed);
  const blend=1-Math.exp(-((this.grounded?13:4)*dt));
  this.velocity.x=THREE.MathUtils.lerp(this.velocity.x,target.x,blend);
  this.velocity.z=THREE.MathUtils.lerp(this.velocity.z,target.z,blend);
  if(this.grounded&&keys.has('Space')&&!this.jumpQueued){this.ySpeed=7.8;this.grounded=false;this.jumpQueued=true;}
  if(!keys.has('Space'))this.jumpQueued=false;
  this.ySpeed-=25*dt;
  const move={x:this.velocity.x*dt,y:this.ySpeed*dt,z:this.velocity.z*dt};
  this.controller.computeColliderMovement(this.collider,move);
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