import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const ASSETS={
 town:'https://cdn.3dassets.dev/assets/32797/v1/model.glb',
 grove:'https://cdn.3dassets.dev/assets/38765/v1/model.glb',
 scriptorium:'https://cdn.3dassets.dev/assets/37430/v1/model.glb',
 castle:'https://cdn.3dassets.dev/assets/23508/v1/model.glb',
 hero:'https://gobkit.com/freebies/human003/KnightCaptain.glb',
 elder:'https://gobkit.com/freebies/human003/King.glb',
 mira:'https://gobkit.com/freebies/human003/Priestess.glb',
 fear:'https://gobkit.com/freebies/human006/OrcIronGuard.glb',
 deceit:'https://gobkit.com/freebies/human006/OrcWarShaman.glb',
 pride:'https://gobkit.com/freebies/human006/OrcLegionary.glb',
 despair:'https://gobkit.com/freebies/human006/OrcWarbandChampion.glb'
};
export const LOCATIONS=[
 {id:'town',name:'OLD TOWN',x:0,z:4,kind:'hub'},
 {id:'wilds',name:'WHISPERING GROVE',x:-34,z:-28,kind:'region'},
 {id:'fields',name:'WINDMILL FIELDS',x:-34,z:-5,kind:'region'},
 {id:'scriptorium',name:'THE SCRIPTORIUM',x:-51,z:35,kind:'region'},
 {id:'mine',name:'OLD MINE',x:28,z:-23,kind:'region'},
 {id:'fortress',name:'SHADOW FORTRESS',x:54,z:-8,kind:'final'}
];
const v=(x,y,z)=>new THREE.Vector3(x,y,z);
export class World{
 constructor(scene,onProgress=()=>{}){this.scene=scene;this.loader=new GLTFLoader();this.onProgress=onProgress;this.gltf={};this.mixers=[];this.actors={};this.markers=[];this.landmarks=[];this.time=0;}
 loadGLTF(url){return new Promise((resolve,reject)=>this.loader.load(url,resolve,undefined,reject));}
 async load(){
  const env=[['town',[0,0,0],1,0],['grove',[-53,-.04,-30],1.04,0],['scriptorium',[-53,-.04,36],.72,0],['castle',[53,-.04,-8],1,Math.PI/2]];
  let done=0;
  await Promise.all(env.map(async([id,p,s,r])=>{try{const g=await this.loadGLTF(ASSETS[id]);const root=g.scene;root.name='WORLD_'+id;root.position.set(...p);root.scale.setScalar(s);root.rotation.y=r;root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.frustumCulled=true;}});this.scene.add(root);this.gltf[id]=g;}catch(e){console.warn('Environment model did not load:',id,e);}done++;this.onProgress(.45*done/env.length,id);}));
  this.addTerrain();this.addTrails();this.addWaystone();this.addPOIs();this.addLanterns();this.addDust();
  return this;
 }
 addTerrain(){
  const c=document.createElement('canvas');c.width=512;c.height=512;const x=c.getContext('2d'),im=x.createImageData(512,512);
  for(let i=0;i<im.data.length;i+=4){const n=118+Math.random()*25;im.data[i]=n*.76;im.data[i+1]=n;im.data[i+2]=n*.67;im.data[i+3]=255;}x.putImageData(im,0,0);
  const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(22,20);tex.colorSpace=THREE.SRGBColorSpace;
  const terrain=new THREE.PlaneGeometry(230,210,120,110),attr=terrain.attributes.position;
  const smooth=(a,b,x)=>{const t=THREE.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  const sites=[[0,4,29],[-53,-30,12],[-53,36,10],[53,-8,11],[28,-23,7],[-34,-5,9]];
  for(let i=0;i<attr.count;i++){
   const x=attr.getX(i),z=-attr.getY(i);
   const d=Math.min(...sites.map(([sx,sz,r])=>Math.max(0,Math.hypot(x-sx,z-sz)-r)));
   const rise=smooth(0,18,d);
   const edge=Math.max(Math.abs(x)/108,Math.abs(z)/98);
   const hills=(Math.sin(x*.045+Math.cos(z*.031))*Math.cos(z*.052-x*.018)*1.2+Math.sin(x*.11+z*.08)*.3)*rise;
   const rim=Math.pow(smooth(.68,1.02,edge),1.5)*7;
   attr.setZ(i,hills+rim);
  }
  terrain.computeVertexNormals();
  const ground=new THREE.Mesh(terrain,new THREE.MeshStandardMaterial({map:tex,color:0xb4bd9a,roughness:1}));ground.name='VALLEY_TERRAIN';ground.rotation.x=-Math.PI/2;ground.position.y=-.15;ground.receiveShadow=false;this.scene.add(ground);this.terrainMesh=ground;
  const waterMat=new THREE.MeshPhysicalMaterial({color:0x4e91a0,roughness:.22,metalness:.12,clearcoat:.8,clearcoatRoughness:.2});
  const curve=new THREE.CatmullRomCurve3([v(8,-.22,27),v(16,-.22,25),v(24,-.22,30),v(30,-.22,39),v(42,-.22,42),v(56,-.22,39)]);
  const points=curve.getPoints(80),verts=[],idx=[];
  points.forEach((p,i)=>{const t=curve.getTangent(i/80),side=new THREE.Vector3().crossVectors(t,new THREE.Vector3(0,1,0)).normalize();const a=p.clone().addScaledVector(side,2.1),b=p.clone().addScaledVector(side,-2.1);verts.push(a.x,p.y,a.z,b.x,p.y,b.z);if(i<80){const n=i*2;idx.push(n,n+2,n+1,n+1,n+2,n+3);}});
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();this.water=new THREE.Mesh(geo,waterMat);this.scene.add(this.water);
 }
 addTrails(){
  const paths=[
   [[-9,0,8],[-15,0,8],[-21,0,3],[-25,0,-7],[-34,0,-17],[-42,0,-24],[-53,0,-30]],
   [[-7,0,14],[-16,0,22],[-26,0,28],[-39,0,33],[-51,0,36]],
   [[14,0,8],[22,0,3],[29,0,-2],[39,0,-6],[48,0,-8]],
   [[7,0,-5],[15,0,-10],[21,0,-18],[28,0,-23]],
   [[-5,0,-4],[-17,0,-5],[-28,0,-5],[-35,0,-5],[-43,0,-2]]
  ];
  const mat=new THREE.MeshStandardMaterial({color:0x9b8060,roughness:1,side:THREE.DoubleSide});
  paths.forEach((path,i)=>{const curve=new THREE.CatmullRomCurve3(path.map(p=>v(p[0],.015,p[2])));const pts=curve.getPoints(70),positions=[],uv=[],indices=[];pts.forEach((p,k)=>{const tangent=curve.getTangent(k/70).normalize(),side=new THREE.Vector3().crossVectors(tangent,new THREE.Vector3(0,1,0)).normalize(),w=i===1?2.15:2.6;const a=p.clone().addScaledVector(side,w/2),b=p.clone().addScaledVector(side,-w/2);positions.push(a.x,a.y,a.z,b.x,b.y,b.z);uv.push(0,k/70*10,1,k/70*10);if(k<70){const n=k*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();this.scene.add(new THREE.Mesh(g,mat));});
 }
 addWaystone(){
  const g=new THREE.Group();g.position.set(-4.5,.02,3.5);this.scene.add(g);
  const stone=new THREE.Mesh(new THREE.CylinderGeometry(1.9,2.25,.6,8),new THREE.MeshStandardMaterial({color:0x69736e,roughness:.95}));stone.position.y=.3;g.add(stone);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(1.5,.11,8,36),new THREE.MeshStandardMaterial({color:0xd2ad6b,metalness:.35,roughness:.42}));rim.rotation.x=Math.PI/2;rim.position.y=.62;g.add(rim);
  const core=new THREE.Mesh(new THREE.OctahedronGeometry(.68,1),new THREE.MeshStandardMaterial({color:0x8bc5b0,emissive:0x286e5d,emissiveIntensity:.35,roughness:.18,metalness:.12}));core.position.y=1.2;g.add(core);
  const shards=[];for(let i=0;i<4;i++){const a=i*Math.PI/2,o=new THREE.Mesh(new THREE.OctahedronGeometry(.3,1),new THREE.MeshStandardMaterial({color:[0x87c6b0,0xd6ae65,0x91b8ce,0xd68b7b][i],emissive:0x171717,roughness:.2,metalness:.2,transparent:true,opacity:.2}));o.position.set(Math.cos(a)*1.65,1.35,Math.sin(a)*1.65);g.add(o);shards.push(o);}
  this.waystone={group:g,core,shards};
 }
 addPOIs(){
  const defs=[
   ['letter','Mira’s torn letter',-18,14,'Mira’s letter','A torn page is tucked beneath the roots. “The first seal is not found by rushing into darkness. Remember who walks with you.”'],
   ['miller','The miller’s note',-31,-2,'A miller’s warning','A note is pinned to the windmill door: “Test every whisper against the Word. A lie can sound like wisdom when fear is loud.”'],
   ['tablet','The scriptorium tablet',-48,28,'The scriptorium tablet','The stone reads: “All scripture is given by inspiration of God…” A question is carved beneath it: what is Scripture profitable for?'],
   ['journal','The miner’s journal',26,-18,'A miner’s journal','“When the tunnel darkened, I remembered that neither death, nor life, nor any creature can separate us from God’s love.”']
  ];
  defs.forEach((d,i)=>{const marker=this.marker(d[2],d[3],i===0?0xe6c27b:0x75bfb0);this.markers.push({id:d[0],name:d[1],x:d[2],z:d[3],title:d[4],text:d[5],marker,visited:false});});
 }
 marker(x,z,color=0xd8b873){
  const g=new THREE.Group();g.position.set(x,2.3,z);this.scene.add(g);
  const m=new THREE.Mesh(new THREE.OctahedronGeometry(.25,1),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.6,metalness:.25,roughness:.2}));g.add(m);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.025,6,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.75}));ring.rotation.x=Math.PI/2;g.add(ring);return g;
 }
 addLanterns(){
  const positions=[[-12,0,10],[-20,0,0],[-26,0,-12],[-19,0,24],[-39,0,31],[20,0,3],[29,0,-9],[17,0,-18]];
  for(const [x,,z] of positions){const group=new THREE.Group();group.position.set(x,0,z);this.scene.add(group);const post=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,2.6,7),new THREE.MeshStandardMaterial({color:0x59452e}));post.position.y=1.3;group.add(post);const lamp=new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),new THREE.MeshStandardMaterial({color:0xffd58a,emissive:0xffa34a,emissiveIntensity:1.4}));lamp.position.y=2.72;group.add(lamp);const light=new THREE.PointLight(0xffbd73,1.15,7,2);light.position.y=2.7;group.add(light);}
 }
 addDust(){
  const count=280,p=new Float32Array(count*3),c=new Float32Array(count*3);
  for(let i=0;i<count;i++){p[i*3]=(Math.random()-.5)*150;p[i*3+1]=.5+Math.random()*7;p[i*3+2]=(Math.random()-.5)*130;const q=new THREE.Color(Math.random()>.5?0xe6c77b:0x9bc9b8);c[i*3]=q.r;c[i*3+1]=q.g;c[i*3+2]=q.b;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(p,3));geo.setAttribute('color',new THREE.BufferAttribute(c,3));this.dust=new THREE.Points(geo,new THREE.PointsMaterial({size:.055,vertexColors:true,transparent:true,opacity:.62,depthWrite:false}));this.scene.add(this.dust);
 }
 async loadCharacter(id){
  if(!this.gltf[id])this.gltf[id]=await this.loadGLTF(ASSETS[id]);
  return this.gltf[id];
 }
 spawnCharacter(gltf){
  const model=SkeletonUtils.clone(gltf.scene),box=new THREE.Box3().setFromObject(model),h=Math.max(.1,box.max.y-box.min.y),scale=1.78/h;model.scale.setScalar(scale);model.position.y=-box.min.y*scale;
  const group=new THREE.Group();group.add(model);this.scene.add(group);
  const mixer=new THREE.AnimationMixer(model),actions={};for(const clip of gltf.animations||[])actions[clip.name.toLowerCase()]=mixer.clipAction(clip);
  const actor={group,model,mixer,actions,active:null};
  actor.play=(name,once=false)=>{const key=Object.keys(actions).find(k=>k===name.toLowerCase())||Object.keys(actions).find(k=>k.startsWith(name.toLowerCase()))||'idle';const next=actions[key];if(!next)return;if(actor.active===next&&next.isRunning())return;actor.active?.fadeOut(.16);next.reset();next.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);next.clampWhenFinished=once;next.fadeIn(.16).play();actor.active=next;};
  actor.play('idle');this.mixers.push(mixer);return actor;
 }
 update(dt,time){this.time=time;for(const m of this.mixers)m.update(dt);if(this.waystone){this.waystone.core.rotation.y+=dt*.38;this.waystone.core.position.y=1.2+Math.sin(time*1.6)*.06;}if(this.dust)this.dust.rotation.y=time*.006;for(const p of this.markers){p.marker.position.y=2.25+Math.sin(time*2+p.x)*.15;p.marker.rotation.y+=dt*.45;}if(this.water)this.water.material.opacity=.88;}
}