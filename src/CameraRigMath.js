export function normalizeCameraAngle(angle){
  return Math.atan2(Math.sin(angle),Math.cos(angle));
}

export function rearCameraYaw(characterYaw){
  return normalizeCameraAngle(characterYaw+Math.PI);
}

export function dampCameraYaw(currentYaw,targetYaw,dt,response=10,deadZone=0){
  const delta=normalizeCameraAngle(targetYaw-currentYaw);
  if(Math.abs(delta)<Math.max(0,deadZone))return normalizeCameraAngle(currentYaw);
  const safeDt=Math.min(Math.max(Number(dt)||0,0),0.05);
  const alpha=1-Math.exp(-Math.max(0,response)*safeDt);
  return normalizeCameraAngle(currentYaw+delta*alpha);
}

export function cameraBoomDistance(hitDistance,baseDistance=9.6,minDistance=5.6,clearance=0.82){
  if(!Number.isFinite(hitDistance))return baseDistance;
  return Math.max(minDistance,Math.min(baseDistance,hitDistance-clearance));
}

export function cameraFollowDistance(baseDistance=9.6){
  return baseDistance*1.25*1.25;
}
