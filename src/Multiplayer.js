import * as THREE from 'three';
import { Client } from '@colyseus/sdk';

const RECONNECT_KEY = 'wordwardens-coop-reconnect-v1';

function serverUrl() {
  const configured = import.meta.env.VITE_MULTIPLAYER_URL?.trim();
  const value = configured || (import.meta.env.DEV ? 'http://localhost:2567' : '');
  if (!value) return '';
  return value.replace(/^wss:\/\//i, 'https://').replace(/^ws:\/\//i, 'http://').replace(/\/+$/, '');
}

function safeName(value) {
  return String(value || 'Warden')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18) || 'Warden';
}

function makeNameplate(label) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(11, 24, 28, 0.84)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 96, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 194, 126, 0.9)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#f3ead7';
  ctx.font = '700 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 58, 455);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  }));
  sprite.scale.set(2.9, 0.64, 1);
  sprite.position.set(0, 2.2, 0);
  sprite.renderOrder = 4;
  return sprite;
}

export class Multiplayer {
  constructor({ world, onState = () => {}, onStatus = () => {}, onStarted = () => {} }) {
    this.world = world;
    this.onState = onState;
    this.onStatus = onStatus;
    this.onStarted = onStarted;
    this.client = null;
    this.room = null;
    this.avatarTemplate = null;
    this.remotes = new Map();
    this.sendTimer = 0;
    this.intentionalLeave = false;
    this.startedNotified = false;
    this.uiSignature = '';
    this.armorMask = 0;
    this.lastSentArmorMask = -1;
    this.snapshot = this.emptySnapshot();
  }

  emptySnapshot() {
    return {
      connected: false,
      started: false,
      roomCode: '',
      isHost: false,
      youReady: false,
      allReady: false,
      players: [],
      stations: { scriptorium: false, grove: false, town: false },
      completedStations: 0,
      enemies: [],
      localHp: 100,
    };
  }

  get connected() {
    return !!this.room;
  }

  get active() {
    return !!this.room && !!this.snapshot.started;
  }

  getLocalPlayer() {
    return this.room?.state?.players?.get(this.room.sessionId) || null;
  }

  isStationComplete(stationId) {
    const s = this.snapshot.stations;
    if (stationId === 'scriptorium_witness') return !!s.scriptorium;
    if (stationId === 'grove_echo') return !!s.grove;
    if (stationId === 'town_chorus') return !!s.town;
    return false;
  }

  setAvatarTemplate(gltf) {
    this.avatarTemplate = gltf;
    if (this.room?.state) this.consumeState(this.room.state);
  }

  getClient() {
    const url = serverUrl();
    if (!url) {
      throw new Error('The multiplayer server has not been connected to this website yet. Host the multiplayer service and set VITE_MULTIPLAYER_URL in the website environment.');
    }
    if (!this.client) this.client = new Client(url);
    return this.client;
  }

  async createRoom(displayName) {
    await this.leave();
    this.intentionalLeave = false;
    this.onStatus('Creating a private room…');
    const room = await this.getClient().create('wordwardens_coop', {
      displayName: safeName(displayName),
    });
    this.attachRoom(room);
    this.onStatus('Private room created. Share the invite code with your teammates.');
    return this.getLocalPlayer();
  }

  async joinRoom(roomCode, displayName) {
    await this.leave();
    this.intentionalLeave = false;
    const code = String(roomCode || '').trim();
    if (code.length < 5 || code.length > 40) {
      throw new Error('Enter the complete room invite code.');
    }
    this.onStatus('Joining the private room…');
    const room = await this.getClient().joinById(code, {
      displayName: safeName(displayName),
    });
    this.attachRoom(room);
    this.onStatus('You joined the team. Review the roster and mark yourself ready.');
    return this.getLocalPlayer();
  }

  async reconnectSavedSession() {
    if (this.room) return true;
    const token = sessionStorage.getItem(RECONNECT_KEY);
    if (!token) return false;
    try {
      this.onStatus('Restoring your previous co-op session…');
      const room = await this.getClient().reconnect(token);
      this.attachRoom(room);
      this.onStatus('Your co-op connection has been restored.');
      return true;
    } catch (error) {
      sessionStorage.removeItem(RECONNECT_KEY);
      this.onStatus('The previous room has expired. Create a new room or join with a fresh invite code.');
      return false;
    }
  }

  attachRoom(room) {
    this.room = room;
    this.startedNotified = false;
    this.intentionalLeave = false;
    if (room.reconnectionToken) sessionStorage.setItem(RECONNECT_KEY, room.reconnectionToken);

    room.onStateChange((state) => this.consumeState(state));
    room.onMessage('coop:status', (payload) => {
      if (payload?.message) this.onStatus(payload.message);
    });
    room.onMessage('coop:error', (payload) => {
      if (payload?.message) this.onStatus(payload.message);
    });
    room.onMessage('coop:station', (payload) => {
      if (payload?.message) this.onStatus(payload.message);
    });
    room.onMessage('combat:error', payload => { if (payload?.message) this.onStatus(payload.message); });
    room.onMessage('combat:status', payload => { if (payload?.message) this.onStatus(payload.message); });
    room.onMessage('combat:damage', payload => { if (payload?.message) this.onStatus(payload.message); });
    room.onReconnect(() => {
      if (room.reconnectionToken) sessionStorage.setItem(RECONNECT_KEY, room.reconnectionToken);
      this.onStatus('Connection restored. Your team is still together.');
    });
    room.onLeave((code) => {
      if (this.room !== room) return;
      if (!this.intentionalLeave) {
        this.onStatus('The co-op room disconnected (' + code + '). Reopen the co-op panel to reconnect or join again.');
      }
      sessionStorage.removeItem(RECONNECT_KEY);
      this.detachRoom(room);
    });

    this.consumeState(room.state);
  }

  detachRoom(room = this.room) {
    if (room && this.room && room !== this.room) return;
    for (const [sessionId, remote] of this.remotes) {
      if (remote.actor?.group?.parent) remote.actor.group.parent.remove(remote.actor.group);
      const texture = remote.nameplate?.material?.map;
      texture?.dispose?.();
      remote.nameplate?.material?.dispose?.();
      this.remotes.delete(sessionId);
    }
    this.room = null;
    this.lastSentArmorMask = -1;
    this.startedNotified = false;
    this.snapshot = this.emptySnapshot();
    this.uiSignature = '';
    this.onState(this.snapshot);
  }

  consumeState(state) {
    if (!state || !this.room) return;
    const seen = new Set();
    const roster = [];
    let localPlayer = null;

    state.players?.forEach((player, sessionId) => {
      seen.add(sessionId);
      const item = {
        id: sessionId,
        displayName: player.displayName || 'Warden',
        ready: !!player.ready,
        connected: player.connected !== false,
        host: sessionId === state.hostSessionId,
        x: Number(player.x) || 0,
        z: Number(player.z) || 0,
        rotationY: Number(player.rotationY) || 0,
        armorMask: Number(player.armorMask) || 0,
      };
      roster.push(item);

      if (sessionId === this.room.sessionId) {
        localPlayer = player;
      } else {
        this.ensureRemote(item);
        const remote = this.remotes.get(sessionId);
        if (remote) {
          remote.targetX = item.x;
          remote.targetZ = item.z;
          remote.targetRotation = item.rotationY;
          remote.connected = item.connected;
          if (remote.armorMask !== item.armorMask) this.applyRemoteArmor(remote, item.armorMask);
        }
      }
    });

    for (const [sessionId, remote] of this.remotes) {
      if (!seen.has(sessionId)) {
        if (remote.actor?.group?.parent) remote.actor.group.parent.remove(remote.actor.group);
        remote.nameplate?.material?.map?.dispose?.();
        remote.nameplate?.material?.dispose?.();
        this.remotes.delete(sessionId);
      }
    }

    const enemies = [];
    state.enemies?.forEach((enemy, id) => enemies.push({ id, hp: Number(enemy.hp) || 0, maxHp: Number(enemy.maxHp) || 1, defeated: !!enemy.defeated, x: Number(enemy.x) || 0, z: Number(enemy.z) || 0, rotationY: Number(enemy.rotationY) || 0, state: enemy.state || 'idle', phase: Number(enemy.phase) || 1 }));
    const stations = {
      scriptorium: !!state.scriptoriumComplete,
      grove: !!state.echoPlatesComplete,
      town: !!state.townChorusComplete,
    };
    const completedStations = Object.values(stations).filter(Boolean).length;
    const allReady = roster.length >= 2 && roster.every((player) => player.ready && player.connected);
    const snapshot = {
      connected: true,
      started: !!state.started,
      roomCode: state.roomCode || this.room.roomId,
      isHost: this.room.sessionId === state.hostSessionId,
      youReady: !!localPlayer?.ready,
      allReady,
      players: roster,
      stations,
      completedStations,
      enemies,
      localHp: Number(localPlayer?.hp) || 100,
    };

    const wasStarted = this.snapshot.started;
    this.snapshot = snapshot;
    const signature = JSON.stringify({
      connected: snapshot.connected,
      started: snapshot.started,
      roomCode: snapshot.roomCode,
      isHost: snapshot.isHost,
      youReady: snapshot.youReady,
      allReady: snapshot.allReady,
      players: roster.map(({ id, displayName, ready, connected, host, armorMask }) => ({ id, displayName, ready, connected, host, armorMask })),
      stations,
      enemies,
      localHp: snapshot.localHp,
    });
    if (signature !== this.uiSignature) {
      this.uiSignature = signature;
      this.onState(snapshot);
    }

    if (!wasStarted && snapshot.started && !this.startedNotified) {
      this.startedNotified = true;
      this.onStarted();
    }
  }

  ensureRemote(player) {
    if (this.remotes.has(player.id) || !this.avatarTemplate || !this.world) return;
    const actor = this.world.spawnCharacter(this.avatarTemplate);
    actor.group.position.set(player.x, 0, player.z);
    actor.group.rotation.y = player.rotationY;
    actor.setLocomotion(0, { grounded: true, dt: 0.016 });
    const nameplate = makeNameplate(player.displayName);
    actor.group.add(nameplate);
    const armorGroup = new THREE.Group();
    armorGroup.name = 'REMOTE_WARDEN_ARMOUR';
    actor.visualRoot.add(armorGroup);
    this.remotes.set(player.id, {
      actor,
      nameplate,
      targetX: player.x,
      targetZ: player.z,
      targetRotation: player.rotationY,
      connected: player.connected,
      armorMask: -1,
      armorGroup,
      speed: 0,
    });
    this.applyRemoteArmor(this.remotes.get(player.id), player.armorMask || 0);
  }

  applyRemoteArmor(remote, mask = 0) {
    if (!remote?.armorGroup) return;
    for (const child of remote.armorGroup.children) { child.geometry?.dispose?.(); if (Array.isArray(child.material)) child.material.forEach(material => material.dispose()); else child.material?.dispose?.(); }
    remote.armorGroup.clear();
    remote.armorMask = mask;
    const material = color => new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.4 });
    const add = (geometry, color, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(geometry, material(color));
      mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = true;
      remote.armorGroup.add(mesh);
    };
    if (mask & 1) add(new THREE.SphereGeometry(0.25, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.58), 0xc9ad73, 0, 1.66, 0, 1, 0.9, 1);
    if (mask & 2) add(new THREE.BoxGeometry(0.72, 0.62, 0.32), 0x9aa7a0, 0, 1.05, 0);
    if (mask & 4) add(new THREE.TorusGeometry(0.27, 0.045, 6, 16), 0xd6b86e, 0, 0.83, 0, 1.25, 1, 0.75);
    if (mask & 8) { add(new THREE.BoxGeometry(0.28, 0.22, 0.38), 0x8a9a83, -0.16, 0.13, 0.02); add(new THREE.BoxGeometry(0.28, 0.22, 0.38), 0x8a9a83, 0.16, 0.13, 0.02); }
    if (mask & 16) add(new THREE.CylinderGeometry(0.34, 0.42, 0.1, 6), 0x668d88, -0.54, 0.98, 0.08, 1, 1, 1);
    if (mask & 32) add(new THREE.BoxGeometry(0.075, 0.76, 0.045), 0xb98d4e, 0.48, 0.9, -0.08);
  }

  setArmorMask(mask = 0) {
    const nextMask = Math.max(0, Math.min(63, Number(mask) || 0));
    this.armorMask = nextMask;
    if (this.room && this.snapshot.started && this.lastSentArmorMask !== nextMask) {
      this.lastSentArmorMask = nextMask;
      const local = this.getLocalPlayer();
      if (local) this.room.send('move', { x: Number(local.x) || 0, z: Number(local.z) || 0, rotationY: Number(local.rotationY) || 0, armorMask: this.armorMask });
    }
  }

  update(dt, localPosition, localRotation = 0) {
    if (!this.room || !this.snapshot.started || !localPosition) return;
    this.sendTimer += dt;
    if (this.sendTimer >= 0.09) {
      this.sendTimer = 0;
      this.room.send('move', {
        x: localPosition.x,
        z: localPosition.z,
        rotationY: Number(localRotation) || 0,
        armorMask: this.armorMask,
      });
    }

    const alpha = 1 - Math.exp(-10.5 * dt);
    for (const remote of this.remotes.values()) {
      const p = remote.actor.group.position;
      const previousX = p.x, previousZ = p.z;
      const dx = remote.targetX - p.x;
      const dz = remote.targetZ - p.z;
      p.x += dx * alpha;
      p.z += dz * alpha;

      const measuredSpeed = Math.hypot(p.x - previousX, p.z - previousZ) / Math.max(dt, 0.001);
      const targetSpeed = remote.connected ? Math.min(8.8, measuredSpeed) : 0;
      remote.speed += (targetSpeed - remote.speed) * (1 - Math.exp(-8 * dt));

      const angle = Math.atan2(
        Math.sin(remote.targetRotation - remote.actor.group.rotation.y),
        Math.cos(remote.targetRotation - remote.actor.group.rotation.y),
      );
      const turnStep = THREE.MathUtils.clamp(angle, -7.5 * dt, 7.5 * dt);
      remote.actor.group.rotation.y += turnStep;
      remote.actor.setLocomotion(remote.speed, {
        grounded: true,
        sprinting: remote.speed > 6.1,
        turn: THREE.MathUtils.clamp(turnStep / Math.max(0.001, 7.5 * dt), -1, 1),
        dt,
      });
    }
  }

  attackEnemy(enemyId, kind) {
    if (!this.room || !this.snapshot.started) return false;
    this.room.send('combat:attack', { enemyId, kind });
    return true;
  }

  enemyStrike(enemyId, targetSessionId = this.room?.sessionId) {
    if (!this.room || !this.snapshot.started || !this.snapshot.isHost) return false;
    this.room.send('combat:enemyStrike', { enemyId, targetSessionId });
    return true;
  }

  syncEnemyPositions(enemies = []) {
    if (!this.room || !this.snapshot.started || !this.snapshot.isHost) return false;
    this.room.send('combat:enemyPositions', { enemies: enemies.slice(0, 5).map(enemy => ({ id: enemy.id, x: enemy.x, z: enemy.z, rotationY: enemy.rotationY, state: enemy.state, phase: enemy.phase || 1 })) });
    return true;
  }

  supportTeam() {
    if (!this.room || !this.snapshot.started) return false;
    this.room.send('combat:support');
    return true;
  }

  setReady(ready) {
    if (!this.room || this.snapshot.started) return;
    this.room.send('ready', { ready: !!ready });
  }

  startSession() {
    if (!this.room || !this.snapshot.isHost || !this.snapshot.allReady || this.snapshot.started) return;
    this.room.send('start');
  }

  activateStation(stationId, plate = null) {
    if (!this.room || !this.snapshot.started) {
      this.onStatus('Start a co-op session before attempting the team trials.');
      return;
    }
    this.room.send('activateStation', { stationId, plate });
  }

  async leave() {
    const room = this.room;
    if (!room) return;
    this.intentionalLeave = true;
    try {
      await room.leave();
    } catch (error) {
      // The room may already have closed; local state is still safe to clear.
    }
    sessionStorage.removeItem(RECONNECT_KEY);
    this.detachRoom(room);
  }
}
