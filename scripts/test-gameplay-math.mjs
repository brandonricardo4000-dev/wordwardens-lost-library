import assert from 'node:assert/strict';
import { resolveBlockedHorizontalVelocity } from '../src/MovementMath.js';

const unchanged = resolveBlockedHorizontalVelocity(3, 4, 0.03, 0.04, 0.03, 0.04);
assert.deepEqual(unchanged, { x: 3, z: 4 }, 'unblocked movement keeps its requested velocity');

const wallSlide = resolveBlockedHorizontalVelocity(3, 4, 0.03, 0.04, 0, 0.04);
assert.ok(Math.abs(wallSlide.x) < 1e-9, 'wall-normal velocity is removed');
assert.ok(Math.abs(wallSlide.z - 4) < 1e-9, 'tangential velocity is preserved');

const blocked = resolveBlockedHorizontalVelocity(3, 4, 0.03, 0.04, 0, 0);
assert.deepEqual(blocked, { x: 0, z: 0 }, 'fully blocked movement does not keep pushing into the wall');

const reversed = resolveBlockedHorizontalVelocity(3, 4, 0.03, 0.04, -0.01, 0);
assert.deepEqual(reversed, { x: 0, z: 0 }, 'a reversed correction does not create backwards velocity');

console.log('Gameplay movement tests passed: free movement, wall sliding, full blocking, and reversed correction.');
