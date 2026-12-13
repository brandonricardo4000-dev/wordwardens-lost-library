import assert from 'node:assert/strict';
import { rearCameraYaw, dampCameraYaw, cameraBoomDistance, cameraFollowDistance } from '../src/CameraRigMath.js';

const near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon, `Expected ${a} to be within ${epsilon} of ${b}`);

near(Math.abs(rearCameraYaw(0)),Math.PI);
near(rearCameraYaw(Math.PI/2),-Math.PI/2);
near(rearCameraYaw(-Math.PI/2),Math.PI/2);

const current=Math.PI-.08;
const target=-Math.PI+.08;
const step=dampCameraYaw(current,target,1/60,10);
assert.ok(Math.abs(step)>3.0,'camera yaw interpolation takes the short path across the angle wrap');
assert.ok(Math.abs(step)>Math.abs(current),'camera yaw advances toward the target');
assert.ok(Math.abs(dampCameraYaw(0,1,.0)-0)<1e-9,'zero time does not move the camera');
assert.ok(dampCameraYaw(0,1,1/60)>0,'positive time advances the camera');
near(dampCameraYaw(0,.04,1/60,7.5,.085),0);
assert.ok(dampCameraYaw(0,.2,1/60,7.5,.085)>0,'camera follows meaningful turns outside its dead zone');
near(cameraFollowDistance(9.6),15);
near(cameraFollowDistance(10),15.625);

near(cameraBoomDistance(Infinity),9.6);
near(cameraBoomDistance(Infinity,cameraFollowDistance(9.6),3.8,.72),15);
near(cameraBoomDistance(8),7.18);
near(cameraBoomDistance(2),5.6);
near(cameraBoomDistance(2,9.6,3.8,.72),3.8);
near(cameraBoomDistance(5,9.6,3.8,.72),4.28);
near(cameraBoomDistance(30,9.6,3.8,.72),9.6);
near(cameraBoomDistance(30,cameraFollowDistance(9.6),3.8,.72),15);

console.log('Camera rig tests passed: rear orientation, wrap-safe yaw damping, obstruction distance and recovery.');
