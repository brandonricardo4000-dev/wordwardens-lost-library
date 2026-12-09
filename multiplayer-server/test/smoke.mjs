import assert from 'node:assert/strict';
import { Client } from '@colyseus/sdk';

const endpoint = process.env.WORDWARDENS_TEST_URL || 'http://127.0.0.1:2567';
const timeoutMs = 10000;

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

const hostClient = new Client(endpoint);
const guestClient = new Client(endpoint);
let hostRoom;
let guestRoom;

try {
  hostRoom = await hostClient.create('wordwardens_coop', { displayName: 'Host Warden' });
  guestRoom = await guestClient.joinById(hostRoom.roomId, { displayName: 'Guest Warden' });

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
  console.log('PASS: private invite room, two-player state sync, readiness and host launch.');
} finally {
  if (guestRoom) await guestRoom.leave().catch(() => {});
  if (hostRoom) await hostRoom.leave().catch(() => {});
}
