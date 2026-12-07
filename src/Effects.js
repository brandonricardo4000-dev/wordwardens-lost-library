import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

// Keep the bloom threshold high: magic and emissive landmarks glow, while
// ordinary stone, roofs and foliage retain their texture and local contrast.
export function createComposer(renderer,scene,camera){
 const composer=new EffectComposer(renderer);
 composer.addPass(new RenderPass(scene,camera));
 const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.48,.55,.9);
 composer.addPass(bloom);
 composer.addPass(new OutputPass());
 return {composer,bloom};
}

export function addGuardianAura(scene,x,z,colorHex){
 const color=new THREE.Color(colorHex),group=new THREE.Group();
 group.position.set(x,0,z);scene.add(group);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(1.75,.045,8,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5,depthWrite:false}));
 ring.rotation.x=Math.PI/2;ring.position.y=.05;group.add(ring);
 const glow=new THREE.PointLight(color,.9,7.5,2);glow.position.y=1.6;group.add(glow);
 const count=24,positions=new Float32Array(count*3);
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
  update(dt,time){if(this.disposed)return;ring.rotation.z+=dt*.22;points.rotation.y+=dt*.13;glow.intensity=.72+Math.sin(time*2)*.18;},
  fadeOut(duration=1){
   if(this.disposed)return;this.disposed=true;
   const start=performance.now();
   const step=()=>{
    const t=Math.min(1,(performance.now()-start)/(duration*1000));
    ring.material.opacity=.5*(1-t);points.material.opacity=.68*(1-t);glow.intensity=.9*(1-t);
    if(t<1)requestAnimationFrame(step);
    else{scene.remove(group);ring.geometry.dispose();ring.material.dispose();geometry.dispose();points.material.dispose();}
   };
   requestAnimationFrame(step);
  }
 };
 return aura;
}

// Event bursts are deliberately small and short-lived; they are used only for
// meaningful moments (restored seal, landing, level-up, defeat, rescue).
export function spawnBurst(scene,position,colorHex,{count=40,speed=2.6,life=.85,size=.1,gravity=2.2}={}){
 const positions=new Float32Array(count*3),velocities=new Float32Array(count*3);
 for(let i=0;i<count;i++){
  const dir=new THREE.Vector3(Math.random()-.5,Math.random()*1.2+.2,Math.random()-.5).normalize().multiplyScalar(speed*(.4+Math.random()*.8));
  positions[i*3]=position.x;positions[i*3+1]=position.y;positions[i*3+2]=position.z;
  velocities[i*3]=dir.x;velocities[i*3+1]=dir.y;velocities[i*3+2]=dir.z;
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
