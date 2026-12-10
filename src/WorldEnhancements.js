import * as THREE from 'three';

const TAU = Math.PI * 2;
const V3 = (x,y,z) => new THREE.Vector3(x,y,z);
const clamp01 = x => Math.max(0,Math.min(1,x));
const smooth = (a,b,x) => { const t=clamp01((x-a)/(b-a)); return t*t*(3-2*t); };

function seeded(seed=1){
  let s=seed>>>0;
  return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
}
function segmentDistance(px,pz,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,den=dx*dx+dz*dz;
  const t=den?clamp01(((px-ax)*dx+(pz-az)*dz)/den):0;
  return Math.hypot(px-(ax+t*dx),pz-(az+t*dz));
}
const TRAILS=[
  [[-9,8],[-15,8],[-21,3],[-25,-7],[-34,-17],[-42,-24],[-53,-30]],
  [[-7,14],[-16,22],[-26,28],[-39,33],[-51,36]],
  [[14,8],[22,3],[29,-2],[39,-6],[48,-8]],
  [[7,-5],[15,-10],[21,-18],[28,-23]],
  [[-5,-4],[-17,-5],[-28,-5],[-35,-5],[-43,-2]]
];
function nearTrail(x,z,clearance=5){
  let distance=Infinity;
  for(const path of TRAILS)for(let i=0;i<path.length-1;i++){
    distance=Math.min(distance,segmentDistance(x,z,path[i][0],path[i][1],path[i+1][0],path[i+1][1]));
  }
  return distance<clearance;
}
function insideTown(x,z){return Math.hypot(x,z-3)<24;}
function addMesh(parent,geometry,material,x,y,z,cast=true){
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z);mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function setTransform(mesh,x,y,z,sx,sy,sz,yaw=0){
  const p=V3(x,y,z),q=new THREE.Quaternion().setFromAxisAngle(V3(0,1,0),yaw),s=V3(sx,sy,sz);
  mesh.setMatrixAt(mesh.count===undefined?0:mesh.userData.nextIndex||0,new THREE.Matrix4().compose(p,q,s));
}
function boxCollider(world,x,y,z,hx,hy,hz,rotationY=0){
  world.collisionVolumes.push({x,y,z,hx,hy,hz,rotationY});
}
function addDiscovery(world,{id,name,x,z,title,text,challenge,rewardXP=35}){
  const marker=world.marker(x,z,id==='archive'?0xd8b66e:0x86c8b5);
  world.markers.push({id,name,x,z,title,text,marker,visited:false,challenge,rewardXP});
}

function improveTerrain(world){
  const terrain=world.terrainMesh;
  if(!terrain)return;
  const geometry=terrain.geometry,positions=geometry.attributes.position;
  const colors=new Float32Array(positions.count*3);
  const base=new THREE.Color('#71865d');
  const forest=new THREE.Color('#3d644c');
  const field=new THREE.Color('#a39a58');
  const mine=new THREE.Color('#786b59');
  const town=new THREE.Color('#8e856a');
  const groveAt=[-53,-30],fieldAt=[-34,-5],mineAt=[28,-23],townAt=[0,4],archiveAt=[-53,36];
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=-positions.getY(i);
    const dForest=Math.hypot(x-groveAt[0],z-groveAt[1]);
    const dField=Math.hypot(x-fieldAt[0],z-fieldAt[1]);
    const dMine=Math.hypot(x-mineAt[0],z-mineAt[1]);
    const dTown=Math.hypot(x-townAt[0],z-townAt[1]);
    const dArchive=Math.hypot(x-archiveAt[0],z-archiveAt[1]);
    const c=base.clone();
    c.lerp(forest,1-smooth(12,43,dForest));
    c.lerp(field,.68*(1-smooth(8,30,dField)));
    c.lerp(mine,.55*(1-smooth(7,24,dMine)));
    c.lerp(town,.38*(1-smooth(12,29,dTown)));
    c.lerp(new THREE.Color('#687c58'),.25*(1-smooth(8,23,dArchive)));
    const ridge=clamp01((positions.getZ(i)+.5)/8);
    c.lerp(new THREE.Color('#777d67'),ridge*.22);
    const n=Math.sin(x*1.37+z*.71)*.018+Math.cos(x*.39-z*.83)*.012;
    c.offsetHSL(0,n*.15,n);
    colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;
  }
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createLinearGradient(0,0,1024,1024);
  gradient.addColorStop(0,'#aab091');gradient.addColorStop(.48,'#899876');gradient.addColorStop(1,'#6b795e');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,1024);
  const rand=seeded(7421);
  for(let i=0;i<34000;i++){
    const x=rand()*1024,y=rand()*1024,r=.4+rand()*2.4;
    ctx.globalAlpha=.035+rand()*.11;
    ctx.fillStyle=rand()>.5?'#e1d8ac':'#263d2c';ctx.fillRect(x,y,r,r);
  }
  for(let i=0;i<165;i++){
    const x=rand()*1024,y=rand()*1024;
    ctx.globalAlpha=.025;ctx.fillStyle='#e6dfbf';ctx.beginPath();ctx.ellipse(x,y,4+rand()*22,2+rand()*10,rand()*TAU,0,TAU);ctx.fill();
  }
  ctx.globalAlpha=1;
  const map=new THREE.CanvasTexture(canvas);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(9,8);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({map,color:0xffffff,vertexColors:true,roughness:1,metalness:0});
  terrain.material.dispose();terrain.material=material;terrain.receiveShadow=true;
  terrain.name='VALLEY_TERRAIN_BIOMES';
}

function addInstancedVegetation(world){
  const rand=seeded(20927);
  const trees=[];
  const zones=[
    {x:-53,z:-30,rx:25,rz:24,count:76,minScale:.8,maxScale:1.35},
    {x:-53,z:36,rx:23,rz:17,count:28,minScale:.75,maxScale:1.2},
    {x:-34,z:-5,rx:25,rz:17,count:27,minScale:.65,maxScale:1.0},
    {x:29,z:5,rx:20,rz:18,count:17,minScale:.8,maxScale:1.25},
    {x:3,z:44,rx:25,rz:13,count:18,minScale:.7,maxScale:1.1}
  ];
  for(const zone of zones){
    const targetCount=Math.round(zone.count*(world.lowPower ? .72 : 1));
    let added=0,attempts=0;
    while(added<targetCount&&attempts<targetCount*15){
      attempts++;
      const x=zone.x+(rand()-.5)*zone.rx*2,z=zone.z+(rand()-.5)*zone.rz*2;
      if(insideTown(x,z)||nearTrail(x,z,5.2))continue;
      if(Math.hypot(x-zone.x,z-zone.z)<4.2)continue;
      const scale=zone.minScale+rand()*(zone.maxScale-zone.minScale);
      trees.push({x,z,scale,yaw:rand()*TAU,tone:rand()});
      added++;
    }
  }
  const trunks=new THREE.InstancedMesh(
    new THREE.CylinderGeometry(.16,.31,2.9,7),
    new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),trees.length
  );
  const crowns=new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.18,1),
    new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),trees.length*3
  );
  const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),scaleV=V3(1,1,1),position=V3(0,0,0);
  const trunkColors=['#76523a','#855c3b','#604b37'].map(c=>new THREE.Color(c));
  const leafColors=['#315b43','#416b49','#55784a','#6b8151','#3c654f'].map(c=>new THREE.Color(c));
  let crownIndex=0;
  trees.forEach((t,i)=>{
    position.set(t.x,1.42*t.scale,t.z);q.setFromAxisAngle(V3(0,1,0),t.yaw);scaleV.set(t.scale,t.scale,t.scale);
    matrix.compose(position,q,scaleV);trunks.setMatrixAt(i,matrix);trunks.setColorAt(i,trunkColors[Math.floor(t.tone*trunkColors.length)]);
    for(let b=0;b<3;b++){
      const angle=t.yaw+b*TAU/3;
      const y=(2.55+(b===2?.53:0))*t.scale;
      position.set(t.x+Math.cos(angle)*.39*t.scale,y,t.z+Math.sin(angle)*.39*t.scale);
      q.setFromEuler(new THREE.Euler((rand()-.5)*.18,angle,(rand()-.5)*.16));
      scaleV.set((.86+rand()*.22)*t.scale,(.9+rand()*.35)*t.scale,(.86+rand()*.22)*t.scale);
      matrix.compose(position,q,scaleV);crowns.setMatrixAt(crownIndex,matrix);
      crowns.setColorAt(crownIndex,leafColors[Math.floor(rand()*leafColors.length)]);crownIndex++;
    }
    boxCollider(world,t.x,1.48*t.scale,t.z,.29*t.scale,1.5*t.scale,.29*t.scale,0);
  });
  trunks.instanceMatrix.needsUpdate=true;crowns.instanceMatrix.needsUpdate=true;
  trunks.castShadow=true;crowns.castShadow=true;trunks.receiveShadow=true;crowns.receiveShadow=true;
  world.scene.add(trunks,crowns);
  world.foliageMeshes=[trunks,crowns];

  // A single instanced grass batch makes the Windmill Fields visibly different
  // without adding hundreds of individual draw calls.
  const grassCount=world.lowPower?420:840,grass=new THREE.InstancedMesh(
    new THREE.ConeGeometry(.075,.62,4),
    new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),grassCount
  );
  const grassColors=['#89965b','#a2a05b','#6f8752','#b1a76a'].map(c=>new THREE.Color(c));
  let n=0;
  while(n<grassCount){
    const x=-34+(rand()-.5)*37,z=-5+(rand()-.5)*27;
    if(insideTown(x,z)||nearTrail(x,z,4.1))continue;
    position.set(x,.29,z);q.setFromAxisAngle(V3(0,1,0),rand()*TAU);scaleV.set(.65+rand()*.8,.65+rand()*1.2,.65+rand()*.8);
    matrix.compose(position,q,scaleV);grass.setMatrixAt(n,matrix);grass.setColorAt(n,grassColors[Math.floor(rand()*grassColors.length)]);n++;
  }
  grass.instanceMatrix.needsUpdate=true;grass.castShadow=false;grass.receiveShadow=false;world.scene.add(grass);
}

function addMarketStall(world,parent,x,z,canopyColor,sign){
  const group=new THREE.Group();group.position.set(x,0,z);parent.add(group);
  const wood=new THREE.MeshStandardMaterial({color:0x65462f,roughness:.86});
  const lightWood=new THREE.MeshStandardMaterial({color:0x987048,roughness:.82});
  const cloth=new THREE.MeshStandardMaterial({color:canopyColor,roughness:.96});
  const cream=new THREE.MeshStandardMaterial({color:0xe6d5ad,roughness:1});
  const dark=new THREE.MeshStandardMaterial({color:0x2e3a36,roughness:.9});
  for(const px of [-1.65,1.65])for(const pz of [-1.05,1.05]){
    const post=addMesh(group,new THREE.CylinderGeometry(.075,.11,2.9,7),wood,px,1.45,pz);
    if(px===1.65&&pz===1.05)boxCollider(world,x+px,1.45,z+pz,.13,1.48,.13,0);
  }
  addMesh(group,new THREE.BoxGeometry(3.65,.2,2.45),cloth,0,2.95,0);
  for(let i=0;i<5;i++){
    const stripe=addMesh(group,new THREE.BoxGeometry(.68,.22,2.5),i%2?cream:cloth,-1.36+i*.68,2.82,0,false);
    stripe.material= i%2?cream:cloth;
  }
  const counter=addMesh(group,new THREE.BoxGeometry(3.3,.82,.76),lightWood,0,.42,1.0);
  addMesh(group,new THREE.BoxGeometry(3.45,.14,.85),wood,0,.9,1.0);
  boxCollider(world,x,.48,z+1,1.68,.5,.43,0);
  for(let i=0;i<3;i++){
    const crate=addMesh(group,new THREE.BoxGeometry(.72,.56,.66),wood,-1.03+i*1.03,1.22,1.03);
    crate.rotation.y=(i-1)*.08;
    addMesh(group,new THREE.BoxGeometry(.75,.06,.69),lightWood,-1.03+i*1.03,1.5,1.03,false);
  }
  for(let i=0;i<4;i++){
    const produce=new THREE.Mesh(new THREE.SphereGeometry(.19,10,8),new THREE.MeshStandardMaterial({color:[0xb95d42,0x8c9b4d,0xd6b66a,0x6d8f9c][i],roughness:.8}));
    produce.position.set(-1.05+i*.7,1.64,1.03);group.add(produce);
  }
  const signMesh=addMesh(group,new THREE.BoxGeometry(1.7,.48,.12),dark,0,2.13,1.45);
  signMesh.rotation.x=-.08;
  const label=addMesh(group,new THREE.BoxGeometry(1.28,.035,.03),cream,0,2.15,1.52,false);
  group.userData.sign=sign;
  return group;
}

function addTownDistrict(world){
  const group=new THREE.Group();group.name='OLD_TOWN_MARKET_DISTRICT';world.scene.add(group);
  const rand=seeded(1717);
  const colors=[0x8e4f42,0x3d6e68,0x82734f,0x6a5a85];
  const stalls=[
    [-8.5,13.5,colors[0],'THE BREAD MARKET'],
    [8.5,13.5,colors[1],'THE FISHERMAN'],
    [-9,-9.5,colors[2],'THE POTTER'],
    [9,-9.5,colors[3],'THE SCRIBE']
  ];
  stalls.forEach(s=>addMarketStall(world,group,s[0],s[1],s[2],s[3]));
  const materials={
    stone:new THREE.MeshStandardMaterial({color:0xaaa087,roughness:1}),
    water:new THREE.MeshPhysicalMaterial({color:0x5797a0,roughness:.18,metalness:.12,clearcoat:.9}),
    wood:new THREE.MeshStandardMaterial({color:0x63452f,roughness:.88}),
    leaf:new THREE.MeshStandardMaterial({color:0x5f7546,roughness:1}),
    gold:new THREE.MeshStandardMaterial({color:0xd6b46e,metalness:.35,roughness:.45}),
    cloth:new THREE.MeshStandardMaterial({color:0x9a5544,roughness:1})
  };
  // A communal well makes the square read as a real settlement.
  const wellX=0,wellZ=-2.4;
  addMesh(group,new THREE.CylinderGeometry(1.2,1.35,.95,12),materials.stone,wellX,.48,wellZ);
  addMesh(group,new THREE.CylinderGeometry(.88,.88,.06,32),materials.water,wellX,.98,wellZ,false);
  addMesh(group,new THREE.TorusGeometry(1.05,.12,8,32),materials.gold,wellX,1.04,wellZ);
  for(const x of [-1.05,1.05])addMesh(group,new THREE.BoxGeometry(.18,2.6,.2),materials.wood,x,2.15,wellZ);
  addMesh(group,new THREE.BoxGeometry(2.35,.18,.2),materials.wood,0,3.48,wellZ);
  addMesh(group,new THREE.CylinderGeometry(.035,.035,1.7,6),materials.wood,0,2.6,wellZ+.15).rotation.z=.25;
  boxCollider(world,wellX,.52,wellZ,1.35,.6,1.35,0);
  // Market awnings, stacked crates and barrels give the streets usable scale.
  const barrelMat=new THREE.MeshStandardMaterial({color:0x765137,roughness:.92});
  const hoopMat=new THREE.MeshStandardMaterial({color:0x4b4a40,metalness:.28,roughness:.7});
  const crateMat=new THREE.MeshStandardMaterial({color:0x9b764a,roughness:.9});
  for(const [x,z] of [[-12,11],[12,11],[-12,-8],[12,-8],[-5,18],[5,18]]){
    addMesh(group,new THREE.CylinderGeometry(.42,.5,1.05,10),barrelMat,x,.53,z);
    for(const y of [.25,.75]){const hoop=addMesh(group,new THREE.TorusGeometry(.45,.035,6,16),hoopMat,x,y,z);hoop.rotation.x=Math.PI/2;}
    boxCollider(world,x,.55,z,.46,.58,.46,0);
  }
  for(const [x,z] of [[-13,16],[13,16],[-13,-13],[13,-13]]){
    addMesh(group,new THREE.BoxGeometry(.9,.8,.85),crateMat,x,.4,z);
    addMesh(group,new THREE.BoxGeometry(.96,.07,.9),materials.wood,x,.81,z);
    boxCollider(world,x,.4,z,.48,.42,.45,0);
  }
  // An open public reading stand signals that the town is also a place of study.
  const desk=addMesh(group,new THREE.BoxGeometry(2.5,.18,1.25),materials.wood,0,.95,8.9);
  addMesh(group,new THREE.BoxGeometry(.16,.95,.16),materials.wood,-1.05,.47,8.9);
  addMesh(group,new THREE.BoxGeometry(.16,.95,.16),materials.wood,1.05,.47,8.9);
  const book=addMesh(group,new THREE.BoxGeometry(.82,.1,.62),new THREE.MeshStandardMaterial({color:0x7c3e34,roughness:.86}),-.4,1.1,8.9);
  book.rotation.z=-.12;
  world.cameraMeshes.push(desk);
  world.townProps=group;
}

function addWindmill(world){
  const group=new THREE.Group();group.name='WINDMILL_FIELDS_LANDMARK';group.position.set(-27,0,-4);world.scene.add(group);
  const plaster=new THREE.MeshStandardMaterial({color:0xc0ae89,roughness:1});
  const timber=new THREE.MeshStandardMaterial({color:0x5b402d,roughness:.88});
  const roof=new THREE.MeshStandardMaterial({color:0x813f34,roughness:.92});
  const tower=addMesh(group,new THREE.CylinderGeometry(1.25,2.25,8.6,10),plaster,0,4.3,0);
  const roofMesh=addMesh(group,new THREE.ConeGeometry(2.05,2.05,10),roof,0,9.5,0);
  const door=addMesh(group,new THREE.BoxGeometry(1.25,2.3,.15),timber,0,1.22,2.12);
  door.position.z=2.13;
  const rotor=new THREE.Group();rotor.position.set(0,7.1,2.22);group.add(rotor);
  addMesh(rotor,new THREE.SphereGeometry(.36,12,10),new THREE.MeshStandardMaterial({color:0xd6b76d,metalness:.4}),0,0,0);
  for(let i=0;i<4;i++){
    const blade=new THREE.Group();blade.rotation.z=i*Math.PI/2;rotor.add(blade);
    const sail=addMesh(blade,new THREE.BoxGeometry(.38,4.45,.12),new THREE.MeshStandardMaterial({color:0xe1d4b4,roughness:1}),0,2.3,0);
    addMesh(blade,new THREE.BoxGeometry(.58,.18,.16),timber,0,4.38,0);
  }
  boxCollider(world,-27,4.25,-4,2.05,4.4,2.05,0);
  world.cameraMeshes.push(tower,roofMesh);
  world.windmillRotor=rotor;
  addDiscovery(world,{
    id:'windmill-journal',name:'Windmill ledger',title:'THE MILLER’S LEDGER',
    x:-23,z:-1.5,rewardXP:35,
    text:'The miller keeps a record of the harvest and writes beside it: “I have planted, Apollos watered; but God gave the increase.” The work mattered, but the growth was a gift.',
    challenge:{
      id:'field-work-order',name:'The Miller’s Lesson',kicker:'FIELD INVESTIGATION',
      story:'The miller asks you to restore Paul’s sequence from 1 Corinthians 3:6. Put the three parts in their proper order.',
      type:'sequence',prompt:'Arrange Paul’s words in the order he wrote them.',
      words:['God gave the increase','I have planted','Apollos watered'],
      answer:['I have planted','Apollos watered','God gave the increase'],
      hint:'Paul describes planting first, watering second, and God giving the increase.',
      verse:'I have planted, Apollos watered; but God gave the increase.',
      ref:'1 CORINTHIANS 3:6 · KJV',
      lesson:'Paul recognizes human labour while giving God the credit for growth.'
    }
  });
}

function addGroveShrine(world){
  const group=new THREE.Group();group.name='WHISPERING_GROVE_SHRINE';group.position.set(-65,0,-31);world.scene.add(group);
  const moss=new THREE.MeshStandardMaterial({color:0x667d5c,roughness:1});
  const stone=new THREE.MeshStandardMaterial({color:0x858b77,roughness:1});
  const glow=new THREE.MeshStandardMaterial({color:0x86bba0,emissive:0x285c48,emissiveIntensity:.55,roughness:.35});
  addMesh(group,new THREE.CylinderGeometry(2.3,2.6,.48,9),stone,0,.24,0);
  addMesh(group,new THREE.CylinderGeometry(1.5,1.65,.18,9),moss,0,.54,0);
  for(const [x,z] of [[-2,-2],[2,-2],[-2,2],[2,2]]){
    addMesh(group,new THREE.BoxGeometry(.55,4.7,.65),stone,x,2.85,z);
    addMesh(group,new THREE.BoxGeometry(.75,.32,.85),moss,x,5.2,z);
    boxCollider(world,-65+x,2.85,-31+z,.31,2.4,.37,0);
  }
  addMesh(group,new THREE.BoxGeometry(4.9,.42,.75),stone,0,5.25,-2);
  addMesh(group,new THREE.OctahedronGeometry(.55,1),glow,0,1.38,0);
  const beam=addMesh(group,new THREE.CylinderGeometry(.05,.55,3.7,8,1,true),new THREE.MeshBasicMaterial({color:0x9dd3b2,transparent:true,opacity:.08,depthWrite:false}),0,3,0,false);
  world.cameraMeshes.push(group.children[0]);
  addDiscovery(world,{
    id:'grove-scroll',name:'A sealed scroll',title:'THE SCROLL BENEATH THE ROOTS',
    x:-63,z:-27,rewardXP:45,
    text:'A sealed scroll lies beneath a stone. Its inscription says: “Test all things; hold fast what is good.” The grove teaches that discernment requires careful examination.',
    challenge:{
      id:'discernment-check',name:'The Whispering Grove',kicker:'TRIAL OF DISCERNMENT',
      story:'A confident voice claims that every spiritual message should be believed. Test the claim using the instruction in 1 John 4:1.',
      type:'review',prompt:'Test the claim with Scripture.',
      questions:[
        {q:'What does 1 John 4:1 tell believers to do?',choices:['Test the spirits','Believe every voice','Avoid Scripture','Follow the loudest speaker'],answer:'Test the spirits',explanation:'John tells believers not to believe every spirit, but to test whether they are from God.'},
        {q:'Which approach best reflects biblical discernment?',choices:['Compare the claim with Scripture and its context','Accept a claim because it feels powerful','Judge only by popularity','Reject every unfamiliar idea without examination'],answer:'Compare the claim with Scripture and its context',explanation:'Discernment examines claims by the biblical witness rather than by confidence or popularity.'}
      ],
      verse:'Beloved, believe not every spirit, but try the spirits whether they are of God.',
      ref:'1 JOHN 4:1 · KJV',
      lesson:'Discernment is careful testing, not blind acceptance or reflexive suspicion.'
    }
  });
}

function addMineEntrance(world){
  const group=new THREE.Group();group.name='OLD_MINE_ENTRANCE';group.position.set(28,0,-23);world.scene.add(group);
  const rock=new THREE.MeshStandardMaterial({color:0x625c50,roughness:1});
  const timber=new THREE.MeshStandardMaterial({color:0x4f392b,roughness:.92});
  const dark=new THREE.MeshStandardMaterial({color:0x161d1c,roughness:1});
  const arch=addMesh(group,new THREE.TorusGeometry(3.15,.48,8,16),rock,0,3.2,0);
  arch.rotation.x=Math.PI/2;
  addMesh(group,new THREE.BoxGeometry(6.8,1.2,1.05),rock,0,6.2,0);
  addMesh(group,new THREE.PlaneGeometry(5.7,5.1),dark,0,2.7,-.2,false).rotation.y=0;
  for(const x of [-2.45,2.45]){
    addMesh(group,new THREE.CylinderGeometry(.2,.26,5.8,7),timber,x,2.9,.45);
    addMesh(group,new THREE.BoxGeometry(5.2,.28,.35),timber,0,5.6,.45);
    boxCollider(world,28+x,2.9,-22.55,.27,2.95,.27,0);
  }
  const trackMat=new THREE.MeshStandardMaterial({color:0x4b4f48,metalness:.38,roughness:.7});
  for(const x of [-.7,.7])addMesh(group,new THREE.BoxGeometry(.12,.13,13),trackMat,x,.1,4);
  for(let i=0;i<13;i++)addMesh(group,new THREE.BoxGeometry(1.8,.12,.18),timber,0,.1,-1+i*.85);
  const cart=new THREE.Group();cart.position.set(0,.55,4.2);group.add(cart);
  addMesh(cart,new THREE.BoxGeometry(1.9,1.1,1.3),timber,0,.2,0);
  for(const x of [-1,1])for(const z of [-.55,.55]){
    const wheel=addMesh(cart,new THREE.TorusGeometry(.32,.09,6,12),trackMat,x,-.28,z);wheel.rotation.y=Math.PI/2;
  }
  boxCollider(world,28,.7,-18.8,1.1,.8,.9,0);
  world.cameraMeshes.push(arch);
  addDiscovery(world,{
    id:'mine-inscription',name:'Miner’s inscription',title:'THE MINER’S INSCRIPTION',
    x:31,z:-17,rewardXP:50,
    text:'A miner scratched a question into the support beam: “What hope does Scripture give to those who have died in Christ?” The journal nearby points to 1 Thessalonians 4.',
    challenge:{
      id:'mine-resurrection',name:'The Miner’s Question',kicker:'TRIAL OF HOPE',
      story:'The miner asks you to identify the promise Paul gives concerning believers who have died.',
      type:'review',prompt:'Investigate the resurrection promise.',
      questions:[
        {q:'According to 1 Thessalonians 4:16, what happens to the dead in Christ?',choices:['They will rise','They are forgotten','They return as angels','They remain in the grave forever'],answer:'They will rise',explanation:'Paul says the dead in Christ will rise when the Lord descends.'},
        {q:'What is the wider purpose of Paul’s teaching in 1 Thessalonians 4:13–18?',choices:['To comfort believers with the hope of Christ’s return and resurrection','To encourage date-setting','To teach that death is the end of all hope','To discourage grief by denying loss'],answer:'To comfort believers with the hope of Christ’s return and resurrection',explanation:'Paul tells the church to comfort one another with this hope.'}
      ],
      verse:'And the dead in Christ shall rise first.',
      ref:'1 THESSALONIANS 4:16 · KJV',
      lesson:'Christian hope rests on Christ’s return and the resurrection, not speculation.'
    }
  });
}

function addScribeCourtyard(world){
  const group=new THREE.Group();group.name='SCRIPTORIUM_COURTYARD';group.position.set(-52,0,36);world.scene.add(group);
  const stone=new THREE.MeshStandardMaterial({color:0xa59b80,roughness:1});
  const wood=new THREE.MeshStandardMaterial({color:0x60452f,roughness:.9});
  const blue=new THREE.MeshStandardMaterial({color:0x547b83,roughness:.7,metalness:.08});
  for(let i=0;i<5;i++){
    const px=-8+i*4;
    addMesh(group,new THREE.CylinderGeometry(.33,.43,3.3,8),stone,px,1.65,8);
    addMesh(group,new THREE.BoxGeometry(.8,.26,1),wood,px,3.35,8);
    boxCollider(world,-52+px,1.65,44,.43,1.72,.5,0);
  }
  const lectern=addMesh(group,new THREE.BoxGeometry(1.8,1.4,1.1),wood,0,.7,3.7);
  const openBook=addMesh(group,new THREE.BoxGeometry(1.15,.12,.85),new THREE.MeshStandardMaterial({color:0xe6d8b9,roughness:1}),0,1.5,3.65);
  openBook.rotation.x=-.12;
  addMesh(group,new THREE.BoxGeometry(8,.18,1.4),blue,0,.12,10);
  boxCollider(world,-52,.7,39.7,.95,.75,.65,0);
  addDiscovery(world,{
    id:'scriptorium-archive',name:'Scribe’s archive',title:'THE SCRIBE’S ARCHIVE',
    x:-52,z:40,rewardXP:45,
    text:'The scribe has left a question beside an open manuscript: “What makes Scripture useful for teaching, correction and training in righteousness?” The reference is 2 Timothy 3:16–17.',
    challenge:{
      id:'archive-scripture',name:'The Scribe’s Archive',kicker:'SCRIPTURE INVESTIGATION',
      story:'Read 2 Timothy 3:16–17 and distinguish the purpose of Scripture from claims that go beyond the passage.',
      type:'review',prompt:'Investigate Paul’s teaching about Scripture.',
      questions:[
        {q:'According to 2 Timothy 3:16, Scripture is useful for…',choices:['Doctrine, reproof, correction and instruction in righteousness','Predicting every personal event','Making a person famous','Replacing careful thought'],answer:'Doctrine, reproof, correction and instruction in righteousness',explanation:'Paul names four uses of Scripture in the passage.'},
        {q:'What is the goal described in 2 Timothy 3:17?',choices:['That the person of God may be complete and equipped for every good work','That believers never need correction','That Scripture is used only for debate','That learning ends after conversion'],answer:'That the person of God may be complete and equipped for every good work',explanation:'Verse 17 describes the purpose of Scripture’s instruction and correction.'}
      ],
      verse:'All scripture is given by inspiration of God, and is profitable for doctrine, for reproof, for correction, for instruction in righteousness.',
      ref:'2 TIMOTHY 3:16 · KJV',
      lesson:'The passage connects the inspiration of Scripture with teaching, correction and preparation for good works.'
    }
  });
}


function addConnectionsMarker(world){
  addDiscovery(world,{
    id:'connections-stones',name:'Weathered waymarker',title:'THE CONNECTED WITNESSES',
    x:-44,z:22,rewardXP:40,
    text:'A weathered marker lists four names half-worn by rain. Beneath them, a line remains legible: “These all, having obtained a good report through faith…” Match each witness to what Scripture records about them.',
    challenge:{
      id:'connections-witnesses',name:'The Connected Witnesses',kicker:'CHARACTER CONNECTIONS',
      story:'Four names are carved into the stone. Match each one to the event that identifies them in Scripture.',
      type:'match',prompt:'Match each figure to what Scripture records about them.',
      pairs:[
        {left:'Moses',right:'Led Israel out of Egypt and received the Law at Sinai'},
        {left:'David',right:'A shepherd anointed king who defeated Goliath'},
        {left:'Esther',right:'A queen who risked her life to save her people'},
        {left:'Paul',right:'A former persecutor who became an apostle to the Gentiles'}
      ],
      verse:'These all, having obtained a good report through faith, received not the promise.',
      ref:'HEBREWS 11:39 · KJV',
      lesson:'Scripture tells one continuing story. Recognizing its people and what God did through them is part of reading it carefully.'
    }
  });
}

function addEvidenceMarker(world){
  addDiscovery(world,{
    id:'evidence-claim',name:'A traveller’s claim',title:'THE TESTED CLAIM',
    x:-10,z:-20,rewardXP:45,
    text:'A traveller’s note is pinned beneath a stone: “If someone sounds completely certain, that confidence is proof enough that they are right.” Three passages are listed beneath the claim. Only one directly tests it.',
    challenge:{
      id:'evidence-confidence',name:'The Tested Claim',kicker:'EVIDENCE HUNT',
      story:'Decide which passage most directly tests the traveller’s claim, then explain why one of the others is a weaker fit for this specific question.',
      type:'evidence',
      claim:'“If someone sounds completely certain, that confidence is proof enough that they are right.” Which passage best tests this claim?',
      options:[
        {id:'a',text:'“Beloved, believe not every spirit, but try the spirits whether they are of God.” (1 John 4:1)'},
        {id:'b',text:'“These…searched the scriptures daily, whether those things were so.” (Acts 17:11)'},
        {id:'c',text:'“Pride goeth before destruction, and an haughty spirit before a fall.” (Proverbs 16:18)'}
      ],
      bestId:'a',
      bestWhy:'1 John 4:1 directly instructs believers to test spiritual claims rather than accepting a voice because it sounds certain.',
      weakId:'c',
      weakPrompt:'Why is Proverbs 16:18 weaker evidence for this specific claim?',
      weakReasons:[
        {id:'r1',text:'It warns about pride, but it does not directly explain how to test whether a teaching is true.'},
        {id:'r2',text:'It is too short to be useful Scripture.'},
        {id:'r3',text:'It is from the Old Testament, so it does not apply to this question.'}
      ],
      correctWeakReasonId:'r1',
      weakWhy:'Proverbs 16:18 warns about pride. That is true and relevant to arrogance, but it does not answer the question of how to test a spiritual claim.',
      verse:'Beloved, believe not every spirit, but try the spirits whether they are of God.',
      ref:'1 JOHN 4:1 · KJV',
      lesson:'Confidence is not proof. Scripture asks believers to test claims rather than judging truth by how certain someone sounds.'
    }
  });
}

export function enhanceWorld(world){
  improveTerrain(world);
  addInstancedVegetation(world);
  addTownDistrict(world);
  addWindmill(world);
  addGroveShrine(world);
  addMineEntrance(world);
  addScribeCourtyard(world);
  addConnectionsMarker(world);
  addEvidenceMarker(world);
  world.enhancedUpdate=(dt,time)=>{
    if(world.windmillRotor)world.windmillRotor.rotation.z+=dt*.32;
  };
  world.enhancementReady=true;
}
