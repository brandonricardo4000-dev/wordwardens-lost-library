import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

// Phones have a direct render path: no multisampled drawing, full-resolution
// bloom targets or extra full-screen post-processing passes.
export function getRenderProfile(){
 const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  ||window.matchMedia('(max-width: 800px)').matches;
 const memory=Number(navigator.deviceMemory)||8;
 const cores=Number(navigator.hardwareConcurrency)||8;
 const constrained=mobile||memory<=4||cores<=4;
 return {
  mobile,constrained,
  antialias:!constrained,
  shadows:!mobile,
  shadowMapSize:constrained?1024:1536,
  bloom:!constrained,
  startingPixelRatio:mobile?(memory<=4?.78:.9):constrained?1.05:1.35,
  minPixelRatio:mobile?.62:constrained?.78:.9,
  maxPixelRatio:mobile?1:constrained?1.25:1.55
 };
}

export function createComposer(renderer,scene,camera,profile=getRenderProfile()){
 if(!profile.bloom){
  return {composer:{
   render(){renderer.render(scene,camera);},
   setSize(){},
   setPixelRatio(){},
   dispose(){}
  },bloom:null};
 }
 const composer=new EffectComposer(renderer);
 composer.addPass(new RenderPass(scene,camera));
 const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.32,.45,.92);
 composer.addPass(bloom);
 composer.addPass(new OutputPass());
 return {composer,bloom};
}

export function addGuardianAura(scene,x,z,colorHex){
 const color=new THREE.Color(colorHex),group=new THREE.Group();
 group.position.set(x,0,z);scene.add(group);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(1.75,.045,6,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5,depthWrite:false}));
 ring.rotation.x=Math.PI/2;ring.position.y=.05;group.add(ring);
 const count=16,positions=new Float32Array(count*3);
 for(let i=0;i<count;i++){
  const angle=i/count*Math.PI*2;
  positions[i*3]=Math.cos(angle)*1.75;
  positions[i*3+1]=.15+Math.random()*2.1;
  positions[i*3+2]=Math.sin(angle)*1.75;
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 const points=new THREE.Points(geometry,new THREE.PointsMaterial({color,size:.065,transparent:true,opacity:.68,depthWrite:false}));
 group.add(points);
 const aura={
  group,disposed:false,
  update(dt){if(this.disposed)return;ring.rotation.z+=dt*.22;points.rotation.y+=dt*.13;},
  fadeOut(duration=1){
   if(this.disposed)return;this.disposed=true;
   const start=performance.now();
   const step=()=>{
    const t=Math.min(1,(performance.now()-start)/(duration*1000));
    ring.material.opacity=.5*(1-t);points.material.opacity=.68*(1-t);
    if(t<1)requestAnimationFrame(step);
    else{scene.remove(group);ring.geometry.dispose();ring.material.dispose();geometry.dispose();points.material.dispose();}
   };
   requestAnimationFrame(step);
  }
 };
 return aura;
}

export function spawnBurst(scene,position,colorHex,{count=40,speed=2.6,life=.85,size=.1,gravity=2.2}={}){
 const positions=new Float32Array(count*3),velocities=new Float32Array(count*3);
 for(let i=0;i<count;i++){
  const dx=Math.random()-.5,dy=Math.random()*1.2+.2,dz=Math.random()-.5;
  const length=Math.hypot(dx,dy,dz)||1,scale=speed*(.4+Math.random()*.8)/length;
  positions[i*3]=position.x;positions[i*3+1]=position.y;positions[i*3+2]=position.z;
  velocities[i*3]=dx*scale;velocities[i*3+1]=dy*scale;velocities[i*3+2]=dz*scale;
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 const material=new THREE.PointsMaterial({color:new THREE.Color(colorHex),size,transparent:true,opacity:1,depthWrite:false});
 const points=new THREE.Points(geometry,material);points.frustumCulled=false;scene.add(points);
 let age=0;
 return dt=>{
  age+=dt;
  for(let i=0;i<count;i++){
   const k=i*3;
   positions[k]+=velocities[k]*dt;
   positions[k+1]+=(velocities[k+1]-gravity*age)*dt;
   positions[k+2]+=velocities[k+2]*dt;
  }
  geometry.attributes.position.needsUpdate=true;
  material.opacity=Math.max(0,1-age/life);
  if(age<life)return true;
  scene.remove(points);geometry.dispose();material.dispose();return false;
 };
}
