import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {enhanceWorld} from './WorldEnhancements.js';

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
 constructor(scene,onProgress=()=>{}){this.scene=scene;this.lowPower=false;this.loader=new GLTFLoader();this.onProgress=onProgress;this.gltf={};this.mixers=[];this.actors={};this.markers=[];this.landmarks=[];this.time=0;this.collisionVolumes=[];this.cameraMeshes=[];this.lanterns=[];this.foliageMeshes=[];}
 loadGLTF(url,timeoutMs=18000){
  return new Promise((resolve,reject)=>{
   let settled=false;
   const timer=setTimeout(()=>{
    if(settled)return;
    settled=true;
    reject(new Error('Asset request timed out after '+timeoutMs+'ms: '+url));
   },timeoutMs);
   this.loader.load(url,
    gltf=>{if(settled)return;settled=true;clearTimeout(timer);resolve(gltf);},
    undefined,
    error=>{if(settled)return;settled=true;clearTimeout(timer);reject(error instanceof Error?error:new Error('Unable to load asset: '+url));}
   );
  });
 }
 async load(){
  const env=[['grove',[-53,-.04,-30],1.04,0],['scriptorium',[-53,-.04,36],.72,0],['castle',[53,-.04,-8],1,Math.PI/2]];
  let done=0;
  await Promise.all(env.map(async([id,p,s,r])=>{try{const g=await this.loadGLTF(ASSETS[id],22000);const root=g.scene;root.name='WORLD_'+id;root.position.set(...p);root.scale.setScalar(s);root.rotation.y=r;root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=true;}});this.scene.add(root);this.gltf[id]=g;}catch(e){console.warn('[Wordwardens] Environment model unavailable; continuing with authored valley:',id,ASSETS[id],e);}done++;this.onProgress(.45*done/env.length,id);}));
  this.addTerrain();this.addOldTown();this.addTrails();this.addWaystone();this.addPOIs();this.addLanterns();this.addDust();enhanceWorld(this);
  return this;
 }

 addOldTown(){
  const town=new THREE.Group();town.name='AUTHORED_OLD_TOWN';this.scene.add(town);this.oldTown=town;
  const makeTexture=(kind)=>{
   const c=document.createElement('canvas');c.width=512;c.height=512;
   const ctx=c.getContext('2d');
   if(kind==='stone'){
    ctx.fillStyle='#b9b09b';ctx.fillRect(0,0,512,512);
    for(let row=0;row<12;row++){
     const y=row*43;
     const offset=row%2?0:38;
     for(let col=-1;col<7;col++){
      const x=col*82+offset;
      ctx.fillStyle=['#c9c0aa','#b6ad99','#d1c7b1','#aaa18f'][(row*7+col+20)%4];
      ctx.fillRect(x+2,y+2,77,38);
      ctx.strokeStyle='#928a7b';ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,77,38);
      ctx.strokeStyle='#e4dac4';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+5,y+5);ctx.lineTo(x+73,y+5);ctx.stroke();
     }
    }
   }else if(kind==='roof'){
    ctx.fillStyle='#713f32';ctx.fillRect(0,0,512,512);
    for(let row=0;row<16;row++){
     const y=row*32,off=row%2?0:32;
     for(let col=-1;col<9;col++){
      const x=col*64+off;
      ctx.fillStyle=['#8f4d3a','#a65c43','#824533','#96513c'][(row*3+col+20)%4];
      ctx.beginPath();ctx.roundRect(x+2,y+2,60,29,5);ctx.fill();
      ctx.strokeStyle='#60392f';ctx.lineWidth=2;ctx.stroke();
      ctx.strokeStyle='#c27a58';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+7,y+5);ctx.lineTo(x+53,y+5);ctx.stroke();
     }
    }
   }else{
    ctx.fillStyle='#d8c7a4';ctx.fillRect(0,0,512,512);
    for(let i=0;i<1800;i++){
     const x=Math.random()*512,y=Math.random()*512,r=1+Math.random()*2;
     ctx.fillStyle=Math.random()>.5?'#ead9b8':'#bda982';ctx.globalAlpha=.28;
     ctx.fillRect(x,y,r,r);
    }
    ctx.globalAlpha=1;
   }
   const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;
   t.colorSpace=THREE.SRGBColorSpace;return t;
  };
  const stoneMap=makeTexture('stone'),roofMap=makeTexture('roof'),plasterMap=makeTexture('plaster');
  stoneMap.repeat.set(2.5,2.5);roofMap.repeat.set(1.8,2.2);plasterMap.repeat.set(1,1);
  const mats={
   paving:new THREE.MeshStandardMaterial({map:stoneMap,color:0xffffff,roughness:.96}),
   wall:new THREE.MeshStandardMaterial({map:plasterMap,color:0xf0dfbd,roughness:.92}),
   roof:new THREE.MeshStandardMaterial({map:roofMap,color:0xffffff,roughness:.9}),
   wood:new THREE.MeshStandardMaterial({color:0x493025,roughness:.82}),
   woodLight:new THREE.MeshStandardMaterial({color:0x775039,roughness:.82}),
   stone:new THREE.MeshStandardMaterial({color:0x9c927e,roughness:1}),
   glass:new THREE.MeshStandardMaterial({color:0x85afbd,roughness:.3,metalness:.12,emissive:0x1b333a,emissiveIntensity:.12}),
   dark:new THREE.MeshStandardMaterial({color:0x29383b,roughness:.8}),
   door:new THREE.MeshStandardMaterial({color:0x674330,roughness:.78}),
   gold:new THREE.MeshStandardMaterial({color:0xd5ae61,metalness:.42,roughness:.38}),
   cream:new THREE.MeshStandardMaterial({color:0xe8d9bd,roughness:.92})
  };
  const add=(parent,geometry,material,x,y,z,cast=true)=>{
   const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);
   mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  // Wide, continuous paving: a clear arrival route and a roomy square around the Waystone.
  const paving=add(town,new THREE.PlaneGeometry(36,38),mats.paving,0,-.095,1,false);
  paving.rotation.x=-Math.PI/2;
  const path=add(town,new THREE.PlaneGeometry(7.5,31),mats.paving,0,-.075,6,false);
  path.rotation.x=-Math.PI/2;
  const square=add(town,new THREE.CircleGeometry(8.8,64),new THREE.MeshStandardMaterial({color:0xc8bea7,roughness:.95}),-2,-.06,3.5,false);
  square.rotation.x=-Math.PI/2;
  const ring=add(town,new THREE.TorusGeometry(8.2,.13,8,64),mats.gold,-2,.02,3.5,false);
  ring.rotation.x=Math.PI/2;
  ring.userData.nonSolid=true;

  // Consistent half-timbered houses frame the square but leave the central street open.
  const house=(name,x,z,rotation)=>{
   const g=new THREE.Group();g.name=name;g.position.set(x,0,z);g.rotation.y=rotation;town.add(g);
   // The building is now a walk-in room. Separate wall segments leave a real
   // doorway instead of surrounding the player with one solid collision box.
   const wallMat=mats.wall;
   const back=add(g,new THREE.BoxGeometry(8.2,5.35,.34),wallMat,0,2.68,-4.04);
   const left=add(g,new THREE.BoxGeometry(.34,5.35,8.2),wallMat,-4.04,2.68,0);
   const right=add(g,new THREE.BoxGeometry(.34,5.35,8.2),wallMat,4.04,2.68,0);
   const frontLeft=add(g,new THREE.BoxGeometry(3.0,5.35,.34),wallMat,-2.6,2.68,4.04);
   const frontRight=add(g,new THREE.BoxGeometry(3.0,5.35,.34),wallMat,2.6,2.68,4.04);
   const lintel=add(g,new THREE.BoxGeometry(2.2,2.55,.34),wallMat,0,4.08,4.04);
   const shell=[back,left,right,frontLeft,frontRight,lintel];
   shell.forEach(mesh=>{mesh.castShadow=true;mesh.receiveShadow=true;this.cameraMeshes.push(mesh);});
   // Raised stone sill and a walkable interior floor.
   add(g,new THREE.BoxGeometry(8.65,.38,8.65),mats.stone,0,.19,0);
   add(g,new THREE.BoxGeometry(7.85,.16,7.85),mats.paving,0,.42,0,false);
   const toWorld=(lx,lz)=>({x:x+Math.cos(rotation)*lx+Math.sin(rotation)*lz,z:z-Math.sin(rotation)*lx+Math.cos(rotation)*lz});
   const wallVolume=(lx,lz,hx,hy,hz,cy=2.68)=>{
    const p=toWorld(lx,lz);
    this.collisionVolumes.push({x:p.x,y:cy,z:p.z,hx,hy,hz,rotationY:rotation});
   };
   wallVolume(0,-4.04,4.12,2.68,.2);
   wallVolume(-4.04,0,.2,2.68,4.1);
   wallVolume(4.04,0,.2,2.68,4.1);
   wallVolume(-2.6,4.04,1.5,2.68,.2);
   wallVolume(2.6,4.04,1.5,2.68,.2);
   wallVolume(0,4.04,1.12,1.275,.2,4.08);
   // Gables on both ends.
   for(const front of [-1,1]){
    const zz=front*4.13;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([
     -4.08,5.23,zz, 4.08,5.23,zz, 0,7.25,zz
    ],3));
    geo.setIndex([0,1,2]);geo.computeVertexNormals();
    const gable=add(g,geo,mats.wall,0,0,0);gable.material.side=THREE.DoubleSide;this.cameraMeshes.push(gable);
   }
   // Tiled roof planes and ridge beam.
   const leftRoof=add(g,new THREE.BoxGeometry(4.9,.42,9.15),mats.roof,-2.25,6.27,0);
   leftRoof.rotation.z=.42;this.cameraMeshes.push(leftRoof);
   const rightRoof=add(g,new THREE.BoxGeometry(4.9,.42,9.15),mats.roof,2.25,6.27,0);
   rightRoof.rotation.z=-.42;this.cameraMeshes.push(rightRoof);
   add(g,new THREE.BoxGeometry(.25,.28,9.25),mats.wood,0,7.34,0);
   // Timber frame and open doorway with proper posts and lintel.
   for(const bx of [-3.85,3.85])add(g,new THREE.BoxGeometry(.24,5.2,.25),mats.wood,bx,2.65,4.18);
   for(const by of [.38,2.55,5.05])add(g,new THREE.BoxGeometry(8.2,.24,.25),mats.wood,0,by,4.18);
   add(g,new THREE.BoxGeometry(.18,2.7,.3),mats.woodLight,-1.12,1.35,4.23);
   add(g,new THREE.BoxGeometry(.18,2.7,.3),mats.woodLight,1.12,1.35,4.23);
   add(g,new THREE.BoxGeometry(2.42,.18,.3),mats.woodLight,0,2.72,4.23);
   // A hinged door stands open inside the room, leaving the entrance unobstructed.
   const openDoor=new THREE.Group();openDoor.position.set(-1.02,.12,3.91);openDoor.rotation.y=-.95;g.add(openDoor);
   add(openDoor,new THREE.BoxGeometry(1.9,2.55,.14),mats.door,.95,1.28,0);
   add(openDoor,new THREE.BoxGeometry(.12,2.42,.08),mats.woodLight,1.5,1.28,.09);
   add(g,new THREE.SphereGeometry(.07,10,8),mats.gold,-.63,1.4,2.95);
   for(const wx of [-2.55,2.55]){
    add(g,new THREE.BoxGeometry(1.35,1.55,.2),mats.wood,wx,3.35,4.2);
    add(g,new THREE.BoxGeometry(1.05,1.2,.07),mats.glass,wx,3.35,4.32);
    add(g,new THREE.BoxGeometry(.12,1.34,.08),mats.woodLight,wx,3.35,4.38);
    add(g,new THREE.BoxGeometry(1.2,.12,.08),mats.woodLight,wx,3.35,4.38);
    add(g,new THREE.BoxGeometry(1.55,.14,.3),mats.stone,wx,2.5,4.25);
   }
   // A furnished interior gives the player a reason to enter.
   const shelf=add(g,new THREE.BoxGeometry(2.35,2.65,.48),mats.wood,0,1.82,-3.72);
   for(let level=0;level<4;level++){
    add(g,new THREE.BoxGeometry(2.12,.12,.52),mats.woodLight,0,.75+level*.62,-3.42);
    for(let book=0;book<5;book++){
     const tome=add(g,new THREE.BoxGeometry(.24,.36,.25),new THREE.MeshStandardMaterial({color:[0x8c4d3e,0x657c74,0xc4a35f,0x435b73,0x8b7654][(book+level)%5],roughness:.9}),-.82+book*.41,.99+level*.62,-3.42);
     tome.rotation.z=(book%2?1:-1)*.05;
    }
   }
   add(g,new THREE.BoxGeometry(2.5,.16,1.25),mats.woodLight,0,.92,-.3);
   for(const lx of [-1,1])add(g,new THREE.BoxGeometry(.16,.86,.16),mats.wood,lx,.45,-.3);
   add(g,new THREE.BoxGeometry(.95,.1,.72),mats.gold,-.35,1.06,-.3,false);
   add(g,new THREE.BoxGeometry(.9,.1,.7),mats.cream,.35,1.06,-.3,false);
   // Chimney remains on the rear roof slope.
   add(g,new THREE.BoxGeometry(.9,1.8,.9),mats.stone,2.7,7.0,-2.3);
   add(g,new THREE.BoxGeometry(1.05,.18,1.05),mats.woodLight,2.7,7.95,-2.3);
  };
  house('WESTERN_TAVERN',-16,1,Math.PI/2);
  house('EASTERN_BAKERY',16,1,-Math.PI/2);
  house('NORTHWEST_HALL',-14,-15,0);
  house('NORTHEAST_LIBRARY',14,-15,0);

  // A generous southern gate frames the arrival route without narrowing it.
  const pillar=(x)=>{
   add(town,new THREE.BoxGeometry(.95,5.2,1.0),mats.stone,x,2.6,21);
   add(town,new THREE.BoxGeometry(1.2,.32,1.25),mats.gold,x,5.12,21);
   this.collisionVolumes.push({x,y:2.6,z:21,hx:.5,hy:2.6,hz:.55,rotationY:0});
  };
  pillar(-5);pillar(5);
  add(town,new THREE.BoxGeometry(11,1,1.1),mats.wood,0,5.25,21);
  add(town,new THREE.BoxGeometry(11.4,.25,1.35),mats.gold,0,5.8,21);
  this.collisionVolumes.push({x:0,y:5.25,z:21,hx:5.5,hy:.5,hz:.6,rotationY:0});

  // Low planters and seating stay at the edges of the plaza, not in the player route.
  const planter=(x,z)=>{
   add(town,new THREE.BoxGeometry(2.5,.62,1.4),mats.stone,x,.31,z);
   const shrub=add(town,new THREE.DodecahedronGeometry(.75,1),new THREE.MeshStandardMaterial({color:0x587a4b,roughness:1}),x,.95,z);
   shrub.scale.set(1.25,.8,.75);
  };
  planter(-10,-3);planter(10,-3);
  const bench=(x,z,rotation=0)=>{
   const b=new THREE.Group();b.position.set(x,0,z);b.rotation.y=rotation;town.add(b);
   add(b,new THREE.BoxGeometry(2.5,.22,.72),mats.woodLight,0,.72,0);
   add(b,new THREE.BoxGeometry(2.5,.2,.2),mats.wood,0,1.16,-.24);
   for(const sx of [-1,1]){
    add(b,new THREE.BoxGeometry(.18,.7,.18),mats.wood,sx*1.0,.35,0);
   }
  };
  bench(-14,12,Math.PI/2);bench(14,12,-Math.PI/2);

  // Camera sees only substantial architecture, never paving or the little props.
  town.updateMatrixWorld(true);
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
   ['journal','The miner’s journal',26,-18,'A miner’s journal','“When the tunnel darkened, I remembered that neither death, nor life, nor any creature can separate us from God’s love.”'],
   ['coop-scriptorium','The Scriptorium Accord',-49,31,'Scriptorium Accord','A shared Scripture trial. Two wardens must compare the evidence and activate the reading stand together.','scriptorium_witness',null],
   ['coop-grove-west','The western Echo Plate',-57,-30,'Western Echo Plate','Stand on this plate and activate it. A different teammate must answer from the eastern plate.','grove_echo','west'],
   ['coop-grove-east','The eastern Echo Plate',-49,-30,'Eastern Echo Plate','Stand on this plate and activate it. A different teammate must answer from the western plate.','grove_echo','east'],
   ['coop-town','The Hall of Voices',0,-13,'Hall of Voices','A shared reading trial. Two wardens must bring their witness to the hall.','town_chorus',null]
  ];
  defs.forEach((d,i)=>{const marker=this.marker(d[2],d[3],i===0?0xe6c27b:0x75bfb0);this.markers.push({id:d[0],name:d[1],x:d[2],z:d[3],title:d[4],text:d[5],coopStation:d[6]||null,plate:d[7]||null,marker,visited:false});});
 }
 marker(x,z,color=0xd8b873){
  // Discoveries are physical ground-level waypoints, not floating UFO-like icons.
  const g=new THREE.Group();g.position.set(x,0,z);g.name='DISCOVERY_BEACON';this.scene.add(g);
  const stone=new THREE.Mesh(new THREE.CylinderGeometry(.24,.34,.22,8),new THREE.MeshStandardMaterial({color:0x777d6c,roughness:1}));
  stone.position.y=.11;stone.castShadow=true;stone.receiveShadow=true;g.add(stone);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.025,6,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.62}));
  ring.rotation.x=Math.PI/2;ring.position.y=.035;g.add(ring);
  const glyph=new THREE.Mesh(new THREE.OctahedronGeometry(.17,1),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.42,metalness:.25,roughness:.28}));
  glyph.position.y=.62;g.add(glyph);
  // Emissive glyph and ring provide a readable beacon without another point light.
  g.userData.glyph=glyph;g.userData.ring=ring;return g;
 }
 addLanterns(){
  const positions=[[-11,0,15],[-20,0,1],[-20,0,-14],[-11,0,-17],[11,0,15],[20,0,1],[20,0,-14],[11,0,-17],[-39,0,31],[29,0,-9]];
  for(const [x,,z] of positions){const group=new THREE.Group();group.position.set(x,0,z);this.scene.add(group);this.lanterns.push(group);const post=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,2.6,7),new THREE.MeshStandardMaterial({color:0x59452e}));post.position.y=1.3;group.add(post);const lamp=new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),new THREE.MeshStandardMaterial({color:0xffd58a,emissive:0xffa34a,emissiveIntensity:1.4}));lamp.position.y=2.72;group.add(lamp);
   // The lantern bulb remains emissive; avoid extra per-pixel point-light work.
  }
 }
 addDust(){
  const count=this.lowPower?110:220,p=new Float32Array(count*3),c=new Float32Array(count*3);
  for(let i=0;i<count;i++){p[i*3]=(Math.random()-.5)*150;p[i*3+1]=.5+Math.random()*7;p[i*3+2]=(Math.random()-.5)*130;const q=new THREE.Color(Math.random()>.5?0xe6c77b:0x9bc9b8);c[i*3]=q.r;c[i*3+1]=q.g;c[i*3+2]=q.b;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(p,3));geo.setAttribute('color',new THREE.BufferAttribute(c,3));this.dust=new THREE.Points(geo,new THREE.PointsMaterial({size:.055,vertexColors:true,transparent:true,opacity:.62,depthWrite:false}));this.scene.add(this.dust);
 }
 createFallbackCharacter(id){
  const palette={
   hero:[0x344b61,0xc8a878],elder:[0x8d785b,0xd8c5a3],mira:[0x456b70,0xd5b98b],
   fear:[0x6b5148,0x9d765f],deceit:[0x536b5b,0x9b765a],pride:[0x765247,0xb28b65],despair:[0x484451,0x786b73]
  };
  const [cloth,skin]=palette[id]||palette.hero;
  const root=new THREE.Group();
  const bodyMat=new THREE.MeshStandardMaterial({color:cloth,roughness:.82});
  const skinMat=new THREE.MeshStandardMaterial({color:skin,roughness:.9});
  const darkMat=new THREE.MeshStandardMaterial({color:0x302a28,roughness:.9});
  const add=(geometry,material,x,y,z)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);return mesh;};
  add(new THREE.CylinderGeometry(.31,.39,.78,10),bodyMat,0,1.03,0);
  add(new THREE.SphereGeometry(.245,12,10),skinMat,0,1.61,0);
  add(new THREE.CylinderGeometry(.075,.105,.66,8),skinMat,-.39,1.04,0);
  add(new THREE.CylinderGeometry(.075,.105,.66,8),skinMat,.39,1.04,0);
  add(new THREE.CylinderGeometry(.115,.14,.72,8),darkMat,-.17,.36,0);
  add(new THREE.CylinderGeometry(.115,.14,.72,8),darkMat,.17,.36,0);
  if(id==='elder'||id==='mira'){
   add(new THREE.ConeGeometry(.29,.38,10),bodyMat,0,1.78,0);
  }
  return {scene:root,animations:[],userData:{fallback:true,assetId:id}};
 }
 async loadCharacter(id){
  if(this.gltf[id])return this.gltf[id];
  try{
   const model=await this.loadGLTF(ASSETS[id],16000);
   this.gltf[id]=model;
   return model;
  }catch(error){
   console.error('[Wordwardens] Character asset failed; using local fallback:',id,ASSETS[id],error);
   const fallback=this.createFallbackCharacter(id);
   this.gltf[id]=fallback;
   return fallback;
  }
 }
 spawnCharacter(gltf){
  const model=SkeletonUtils.clone(gltf.scene);
  const box=new THREE.Box3().setFromObject(model);
  const height=Math.max(.1,box.max.y-box.min.y),scale=1.78/height;
  model.scale.setScalar(scale);model.position.y=-box.min.y*scale;

  const group=new THREE.Group();
  const visualRoot=new THREE.Group();
  visualRoot.add(model);group.add(visualRoot);this.scene.add(group);

  const mixer=new THREE.AnimationMixer(model),actions={};
  for(const clip of gltf.animations||[])actions[clip.name.toLowerCase()]=mixer.clipAction(clip);

  const locomotion={
   idle:actions.idle||null,
   walk:actions.walk||null,
   run:actions.run||null
  };
  const locomotionWeights={idle:1,walk:0,run:0};
  for(const [name,action] of Object.entries(locomotion)){
   if(!action)continue;
   action.reset();
   action.enabled=true;
   action.setLoop(THREE.LoopRepeat,Infinity);
   action.clampWhenFinished=false;
   action.setEffectiveTimeScale(1);
   action.setEffectiveWeight(name==='idle'?1:0);
   action.play();
  }

  const bones=[];
  model.traverse(object=>{if(object.isBone)bones.push(object);});
  const namedBones=bones.map(bone=>({
   bone,
   name:String(bone.name||'').toLowerCase().replace(/[^a-z0-9]/g,'')
  }));
  const pickBone=(patterns)=>namedBones.find(item=>patterns.some(pattern=>pattern.test(item.name)))?.bone||null;
  const jumpJoints={
   leftThigh:pickBone([/leftupleg/,/leftupperleg/,/leftthigh/,/thighleft$/,/thighl$/]),
   rightThigh:pickBone([/rightupleg/,/rightupperleg/,/rightthigh/,/thighright$/,/thighr$/]),
   leftCalf:pickBone([/leftlowerleg/,/leftcalf/,/leftleg$/, /calfleft$/,/calfl$/]),
   rightCalf:pickBone([/rightlowerleg/,/rightcalf/,/rightleg$/, /calfright$/,/calfr$/]),
   leftUpperArm:pickBone([/leftupperarm/,/leftarm$/, /upperarmleft$/,/upperarml$/]),
   rightUpperArm:pickBone([/rightupperarm/,/rightarm$/, /upperarmright$/,/upperarmr$/]),
   leftForearm:pickBone([/leftforearm/,/leftlowerarm/,/forearmleft$/]),
   rightForearm:pickBone([/rightforearm/,/rightlowerarm/,/forearmright$/])
  };

  const actor={
   group,visualRoot,model,mixer,actions,locomotion,locomotionWeights,
   active:null,proceduralApplied:[],jumpJoints,
   motion:{speed:0,grounded:true,verticalVelocity:0,turn:0,landing:0,phase:0,airborne:false,sprintBlend:0}
  };

  actor.setLocomotion=(speed,options={})=>{
   const dt=Math.max(.001,Number(options.dt)||.016);
   const grounded=options.grounded!==false;
   const verticalVelocity=Number(options.verticalVelocity)||0;
   const sprinting=!!options.sprinting;
   const turn=THREE.MathUtils.clamp(Number(options.turn)||0,-1,1);
   if(actor.active&&!Object.values(locomotion).includes(actor.active)){
    actor.active.fadeOut(.2);actor.active=null;
   }

   const safeSpeed=Math.max(0,Number(speed)||0);
   const moving=THREE.MathUtils.smoothstep(safeSpeed,.22,1.65);
   const sprintTarget=sprinting?1:0;
   actor.motion.sprintBlend=THREE.MathUtils.damp(actor.motion.sprintBlend,sprintTarget,7.5,dt);
   const speedRun=THREE.MathUtils.smoothstep(safeSpeed,5.7,7.8);
   const runBlend=Math.max(actor.motion.sprintBlend,speedRun);
   const airWeight=grounded?1:.18;
   const walkWeight=moving*(1-runBlend)*airWeight;
   const runWeight=moving*runBlend*airWeight;
   const targets={
    idle:1-walkWeight-runWeight,
    walk:walkWeight,
    run:runWeight
   };

   const weightRate=grounded?10.5:7;
   for(const name of ['idle','walk','run']){
    const action=locomotion[name];
    if(!action)continue;
    if(!action.isRunning())action.play();
    const current=locomotionWeights[name]??0;
    const next=THREE.MathUtils.damp(current,targets[name],weightRate,dt);
    locomotionWeights[name]=next;
    action.enabled=true;
    action.setEffectiveWeight(next);
   }

   if(locomotion.walk){
    locomotion.walk.setEffectiveTimeScale(THREE.MathUtils.clamp(safeSpeed/4.65,.68,1.28));
   }
   if(locomotion.run){
    locomotion.run.setEffectiveTimeScale(THREE.MathUtils.clamp(safeSpeed/7.45,.78,1.25));
   }

   actor.motion.speed=safeSpeed;
   actor.motion.grounded=grounded;
   actor.motion.verticalVelocity=verticalVelocity;
   actor.motion.turn=turn;
   actor.motion.landing=Math.max(actor.motion.landing,Number(options.landing)||0);
   actor.motion.airborne=!grounded;
   actor.motion.phase+=dt*Math.min(12,safeSpeed*1.8);

   const forwardLean=grounded
    ?-Math.min(.065,safeSpeed*.008)
    :(verticalVelocity>1.25?-.12:verticalVelocity<-.75?.075:-.025);
   const turnLean=-turn*.085;
   const impact=actor.motion.landing;
   const targetY=grounded?1-impact*.095:(verticalVelocity>1.25?1.035:.99);
   const targetXZ=grounded?1+impact*.045:(verticalVelocity>1.25?.985:1.005);
   const poseBlend=1-Math.exp(-12*dt);
   visualRoot.rotation.x=THREE.MathUtils.lerp(visualRoot.rotation.x,forwardLean,poseBlend);
   visualRoot.rotation.z=THREE.MathUtils.lerp(visualRoot.rotation.z,turnLean,poseBlend);
   visualRoot.scale.y=THREE.MathUtils.lerp(visualRoot.scale.y,targetY,1-Math.exp(-18*dt));
   visualRoot.scale.x=THREE.MathUtils.lerp(visualRoot.scale.x,targetXZ,1-Math.exp(-18*dt));
   visualRoot.scale.z=THREE.MathUtils.lerp(visualRoot.scale.z,targetXZ,1-Math.exp(-18*dt));
   visualRoot.position.y=THREE.MathUtils.lerp(
    visualRoot.position.y,
    grounded?Math.sin(actor.motion.phase)*moving*.018:0,
    poseBlend
   );
   actor.motion.landing=Math.max(0,impact-dt*5.5);
  };

  actor.clearProceduralPose=()=>{
   for(const item of actor.proceduralApplied){
    item.bone.quaternion.multiply(item.inverse).normalize();
   }
   actor.proceduralApplied.length=0;
  };
  actor.applyProceduralPose=()=>{
   if(!actor.motion.airborne)return;
   const rise=THREE.MathUtils.clamp((actor.motion.verticalVelocity+1.8)/8,0,1);
   const fall=THREE.MathUtils.clamp((-actor.motion.verticalVelocity)/8,0,1);
   const tuck=.22+rise*.18+fall*.14;
   const jointOffsets=[
    [jumpJoints.leftThigh,.25+tuck*.45],
    [jumpJoints.rightThigh,.25+tuck*.45],
    [jumpJoints.leftCalf,-.42-tuck*.55],
    [jumpJoints.rightCalf,-.42-tuck*.55],
    [jumpJoints.leftUpperArm,-.16-rise*.22],
    [jumpJoints.rightUpperArm,-.16-rise*.22],
    [jumpJoints.leftForearm,-.18],
    [jumpJoints.rightForearm,-.18]
   ];
   const axis=new THREE.Vector3(1,0,0);
   for(const [bone,angle] of jointOffsets){
    if(!bone||Math.abs(angle)<.001)continue;
    const offset=new THREE.Quaternion().setFromAxisAngle(axis,angle);
    bone.quaternion.multiply(offset).normalize();
    actor.proceduralApplied.push({bone,inverse:offset.clone().invert()});
   }
  };

  actor.play=(name,once=false)=>{
   const requested=String(name||'idle').toLowerCase();
   if(requested==='idle'||requested==='walk'||requested==='run'){
    actor.setLocomotion(requested==='idle'?0:requested==='walk'?3.5:7.8,{
     grounded:true,sprinting:requested==='run',dt:.18
    });
    return;
   }
   const key=Object.keys(actions).find(k=>k===requested)
    ||Object.keys(actions).find(k=>k.startsWith(requested));
   const next=key?actions[key]:null;
   if(!next)return;
   if(actor.active===next&&next.isRunning())return;
   for(const [locName,action] of Object.entries(locomotion)){
    if(action){
     action.fadeOut(.2);
     locomotionWeights[locName]=0;
    }
   }
   next.reset();next.enabled=true;
   next.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);
   next.clampWhenFinished=once;
   next.setEffectiveTimeScale(1);
   if(actor.active&&actor.active!==next)actor.active.crossFadeTo(next,.24,false);
   else next.fadeIn(.24);
   next.play();
   actor.active=next;
  };

  actor.setLocomotion(0,{grounded:true,dt:.016});
  this.mixers.push({mixer,group,actor});
  return actor;
 }
 update(dt,time,focusPosition=null){
  this.time=time;
  for(const item of this.mixers){
   if(!item.group.visible)continue;
   if(focusPosition&&item.group.position.distanceToSquared(focusPosition)>52*52)continue;
   item.actor?.clearProceduralPose?.();
   item.mixer.update(dt);
   item.actor?.applyProceduralPose?.();
  }
  if(this.waystone){this.waystone.core.rotation.y+=dt*.38;this.waystone.core.position.y=1.2+Math.sin(time*1.6)*.06;}
  if(this.dust)this.dust.rotation.y=time*.006;
  for(const marker of this.markers){
   if(focusPosition&&marker.marker.position.distanceToSquared(focusPosition)>58*58)continue;
   const glyph=marker.marker?.userData?.glyph;
   if(glyph){glyph.position.y=.62+Math.sin(time*1.8+marker.x)*.07;glyph.rotation.y+=dt*.45;}
   const ring=marker.marker?.userData?.ring;if(ring)ring.rotation.z+=dt*.12;
  }
  if(this.water)this.water.material.opacity=.88;
  this.enhancedUpdate?.(dt,time);
 }
}