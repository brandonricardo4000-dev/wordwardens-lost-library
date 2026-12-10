import assert from 'node:assert/strict';
import { Client } from '@colyseus/sdk';

const endpoint = process.env.WORDWARDENS_TEST_URL || 'http://127.0.0.1:2567';
const timeoutMs = 10000;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function waitUntil(predicate, label) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      try {
        const result = predicate();
        if (result) {
          clearInterval(timer);
          resolve(result);
        } else if (Date.now() - started > timeoutMs) {
          clearInterval(timer);
          reject(new Error('Timed out waiting for ' + label));
        }
      } catch (error) {
        clearInterval(timer);
        reject(error);
      }
    }, 40);
  });
}

async function moveTo(room, x, z) {
  for (let attempt = 0; attempt < 70; attempt += 1) {
    const player = room.state.players.get(room.sessionId);
    if (!player) throw new Error('Player disappeared from the room.');
    if (Math.hypot(player.x - x, player.z - z) <= 5.5) return;
    room.send('move', { x, z, rotationY: 0 });
    await delay(90);
  }
  const player = room.state.players.get(room.sessionId);
  assert.ok(
    player && Math.hypot(player.x - x, player.z - z) <= 5.5,
    'server should move each client toward the shared Hall of Voices trial',
  );
}

const hostClient = new Client(endpoint);
const guestClient = new Client(endpoint);
let hostRoom;
let guestRoom;

try {
  hostRoom = await hostClient.create('wordwardens_coop', { displayName: 'Host Warden' });
  guestRoom = await guestClient.joinById(hostRoom.roomId, { displayName: 'Guest Warden' });

  for (const room of [hostRoom, guestRoom]) {
    room.onMessage('coop:status', () => {});
    room.onMessage('coop:station', () => {});
    room.onMessage('coop:error', () => {});
    room.onMessage('combat:error', () => {});
    room.onMessage('combat:result', () => {});
    room.onMessage('combat:damage', () => {});
  }

  await waitUntil(() => hostRoom.state?.players?.size === 2, 'two-player room state');
  hostRoom.send('ready', { ready: true });
  guestRoom.send('ready', { ready: true });

  await waitUntil(() => {
    if (hostRoom.state.players.size !== 2) return false;
    let readyCount = 0;
    hostRoom.state.players.forEach((player) => {
      if (player.ready && player.connected) readyCount += 1;
    });
    return readyCount === 2;
  }, 'both players ready');

  hostRoom.send('start');
  await waitUntil(() => hostRoom.state.started === true && guestRoom.state.started === true, 'host launch replicated to both clients');

  assert.equal(hostRoom.state.hostSessionId, hostRoom.sessionId);
  assert.equal(hostRoom.state.players.size, 2);

  await Promise.all([
    moveTo(hostRoom, 0, -13),
    moveTo(guestRoom, 0, -13),
  ]);
  await waitUntil(() => {
    const host = hostRoom.state.players.get(hostRoom.sessionId);
    const guest = hostRoom.state.players.get(guestRoom.sessionId);
    return host && guest &&
      Math.hypot(host.x, host.z + 13) <= 5.5 &&
      Math.hypot(guest.x, guest.z + 13) <= 5.5;
  }, 'both wardens reaching the Hall of Voices');

  hostRoom.send('activateStation', { stationId: 'town_chorus' });
  await delay(150);
  assert.equal(hostRoom.state.townChorusComplete, false, 'one player must not complete a shared trial alone');

  guestRoom.send('activateStation', { stationId: 'town_chorus' });
  await waitUntil(() => hostRoom.state.townChorusComplete === true, 'second witness completing the shared trial');
  await waitUntil(() => guestRoom.state.townChorusComplete === true, 'shared trial result replicating to guest');

  assert.ok(hostRoom.state.enemies?.get('fear'), 'co-op room should expose shared enemy health');
  await moveTo(hostRoom, 28, -23);
  await delay(80);
  hostRoom.send('move', { x: 28, z: -23, rotationY: 0, armorMask: 63 });
  await waitUntil(() => guestRoom.state.players.get(hostRoom.sessionId)?.armorMask === 63, 'equipped armour replicating to teammate');
  hostRoom.send('combat:enemyPositions', { enemies: [{ id: 'fear', x: 29, z: -23, rotationY: 0.2, state: 'pursuit' }] });
  await waitUntil(() => guestRoom.state.enemies.get('fear').x === 29, 'host-authoritative enemy position replication');
  guestRoom.send('combat:enemyPositions', { enemies: [{ id: 'fear', x: 50, z: -23, rotationY: 0, state: 'pursuit' }] });
  await delay(120);
  assert.equal(hostRoom.state.enemies.get('fear').x, 29, 'non-host clients must not control shared enemy positions');
  const fear = hostRoom.state.enemies.get('fear');
  const initialFearHp = fear.hp;
  guestRoom.send('combat:attack', { enemyId: 'fear', kind: 'strike' });
  await delay(180);
  assert.equal(hostRoom.state.enemies.get('fear').hp, initialFearHp, 'server should reject attacks from outside the enemy engagement area');
  hostRoom.send('combat:attack', { enemyId: 'fear', kind: 'strike' });
  await waitUntil(() => hostRoom.state.enemies.get('fear').hp < initialFearHp, 'server-validated enemy damage');
  hostRoom.send('combat:enemyStrike', { enemyId: 'fear', targetSessionId: hostRoom.sessionId });
  await waitUntil(() => hostRoom.state.players.get(hostRoom.sessionId).hp < 100, 'server-validated enemy damage to player');
  await moveTo(guestRoom, 28, -23);
  hostRoom.send('combat:enemyStrike', { enemyId: 'fear', targetSessionId: guestRoom.sessionId });
  await waitUntil(() => guestRoom.state.players.get(guestRoom.sessionId).hp < 100, 'enemy damage to second teammate');
  hostRoom.send('combat:support');
  await waitUntil(() => hostRoom.state.players.get(hostRoom.sessionId).hp === 100 && guestRoom.state.players.get(guestRoom.sessionId).hp === 100, 'Unity of the Brethren restoring nearby teammates');

  console.log('PASS: private invite room, two-player state sync, readiness, host launch, movement, shared trials, server-validated attacks and shared enemy health.');
} finally {
  if (guestRoom) await guestRoom.leave().catch(() => {});
  if (hostRoom) await hostRoom.leave().catch(() => {});
}
