import { Room } from '@colyseus/core';
import { schema, t } from '@colyseus/schema';

const PlayerState = schema({
  displayName: t.string(),
  x: t.number(),
  z: t.number(),
  rotationY: t.number(),
  ready: t.boolean(),
  connected: t.boolean(),
  colorIndex: t.number(),
  hp: t.number(),
  armorMask: t.number(),
}, 'WardenPlayer');

const EnemyState = schema({ hp: t.number(), maxHp: t.number(), defeated: t.boolean(), x: t.number(), z: t.number(), rotationY: t.number(), state: t.string(), phase: t.number() }, 'CoopEnemy');

const ENEMY_DEFS = {
  fear: { x: 28, z: -23, hp: 148, damage: 9, speed: 3.1, range: 2.5 },
  deceit: { x: -39, z: -28, hp: 112, damage: 7, speed: 2.6, range: 6.5 },
  pride: { x: -34, z: -5, hp: 95, damage: 6, speed: 2.3, range: 2.5 },
  despair: { x: -49, z: 36, hp: 132, damage: 8, speed: 2.8, range: 2.5 },
  hollow: { x: 54, z: -8, hp: 494, damage: 13, speed: 3.9, range: 5 },
};

const CoopState = schema({
  players: t.map(PlayerState),
  enemies: t.map(EnemyState),
  roomCode: t.string(),
  hostSessionId: t.string(),
  started: t.boolean(),
  scriptoriumComplete: t.boolean(),
  echoPlatesComplete: t.boolean(),
  townChorusComplete: t.boolean(),
  completedStations: t.number(),
}, 'WordwardensCoopState');

const SPAWNS = [
  { x: -9, z: 8 },
  { x: -7.2, z: 8 },
  { x: -9, z: 10 },
  { x: -7.2, z: 10 },
];

const STATIONS = {
  scriptorium_witness: { x: -49, z: 31, radius: 8 },
  town_chorus: { x: 0, z: -13, radius: 7 },
  grove_echo: {
    west: { x: -57, z: -30, radius: 3.8 },
    east: { x: -49, z: -30, radius: 3.8 },
  },
};

function cleanDisplayName(value) {
  return String(value || 'Warden')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18) || 'Warden';
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

export class CoopRoom extends Room {
  maxClients = 4;
  state = new CoopState();

  onCreate() {
    this.setPrivate(true);
    this.state.roomCode = this.roomId;
    this.state.started = false;
    this.state.scriptoriumComplete = false;
    this.state.echoPlatesComplete = false;
    this.state.townChorusComplete = false;
    this.state.completedStations = 0;
    for (const [id, definition] of Object.entries(ENEMY_DEFS)) {
      const enemy = new EnemyState();
      enemy.hp = definition.hp; enemy.maxHp = definition.hp; enemy.defeated = false;
      enemy.x = definition.x; enemy.z = definition.z; enemy.rotationY = 0; enemy.state = 'idle'; enemy.phase = 1;
      this.state.enemies.set(id, enemy);
    }

    this.movementMeta = new Map();
    this.combatMeta = new Map();
    this.enemyMovementMeta = new Map();
    this.stationParticipants = {
      scriptorium_witness: new Set(),
      town_chorus: new Set(),
      grove_west: null,
      grove_east: null,
    };

    this.onMessage('ready', (client, payload) => {
      if (this.state.started) return;
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.ready = payload?.ready === true;
      this.broadcast('coop:status', {
        message: player.displayName + (player.ready ? ' is ready.' : ' is not ready yet.'),
      });
    });

    this.onMessage('start', (client) => {
      if (client.sessionId !== this.state.hostSessionId || this.state.started) return;
      if (this.state.players.size < 2) {
        client.send('coop:error', { message: 'At least two players are required to start co-op.' });
        return;
      }
      let everyoneReady = true;
      this.state.players.forEach((player) => {
        if (!player.ready || !player.connected) everyoneReady = false;
      });
      if (!everyoneReady) {
        client.send('coop:error', { message: 'Every player must be connected and marked ready before launch.' });
        return;
      }
      this.state.started = true;
      this.lock();
      this.broadcast('coop:status', { message: 'The team has entered the Valley of Echoes.' });
    });

    this.onMessage('move', (client, payload) => this.handleMove(client, payload));
    this.onMessage('combat:attack', (client, payload) => this.handleCombatAttack(client, payload));
    this.onMessage('combat:enemyStrike', (client, payload) => this.handleEnemyStrike(client, payload));
    this.onMessage('combat:support', client => this.handleTeamSupport(client));
    this.onMessage('combat:enemyPositions', (client, payload) => this.handleEnemyPositions(client, payload));
    this.onMessage('activateStation', (client, payload) => this.handleStation(client, payload));
  }

  onJoin(client, options = {}) {
    const index = this.state.players.size;
    const spawn = SPAWNS[index] || SPAWNS[0];
    const player = new PlayerState();
    player.displayName = cleanDisplayName(options.displayName);
    player.x = spawn.x;
    player.z = spawn.z;
    player.rotationY = 0;
    player.ready = false;
    player.connected = true;
    player.colorIndex = index;
    player.hp = 100;
    player.armorMask = 0;
    this.state.players.set(client.sessionId, player);

    if (!this.state.hostSessionId) this.state.hostSessionId = client.sessionId;
    this.movementMeta.set(client.sessionId, { at: Date.now() });
  }

  handleMove(client, payload) {
    if (!this.state.started) return;
    const player = this.state.players.get(client.sessionId);
    if (!player || !finite(payload?.x) || !finite(payload?.z)) return;

    const now = Date.now();
    const previous = this.movementMeta.get(client.sessionId) || { at: now };
    const elapsedMs = now - previous.at;
    if (elapsedMs < 35) return;

    const elapsed = Math.min(0.2, Math.max(0.035, elapsedMs / 1000));
    previous.at = now;
    this.movementMeta.set(client.sessionId, previous);

    const target = {
      x: Math.max(-86, Math.min(86, payload.x)),
      z: Math.max(-76, Math.min(76, payload.z)),
    };
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    const distanceToTarget = Math.hypot(dx, dz);
    const maxStep = 10.2 * elapsed + 0.16;
    if (distanceToTarget > maxStep && distanceToTarget > 0) {
      player.x += (dx / distanceToTarget) * maxStep;
      player.z += (dz / distanceToTarget) * maxStep;
    } else {
      player.x = target.x;
      player.z = target.z;
    }

    if (finite(payload.rotationY)) {
      player.rotationY = Math.atan2(Math.sin(payload.rotationY), Math.cos(payload.rotationY));
    }
    if (Number.isInteger(payload.armorMask)) player.armorMask = Math.max(0, Math.min(63, payload.armorMask));

    // Participation at the shared reading stands lasts only while both
    // wardens remain inside the trial area.
    if (distance(player, STATIONS.scriptorium_witness) > STATIONS.scriptorium_witness.radius) {
      this.stationParticipants.scriptorium_witness.delete(client.sessionId);
    }
    if (distance(player, STATIONS.town_chorus) > STATIONS.town_chorus.radius) {
      this.stationParticipants.town_chorus.delete(client.sessionId);
    }

    // A player releases a held Grove plate by walking out of its activation area.
    if (this.stationParticipants.grove_west === client.sessionId &&
        distance(player, STATIONS.grove_echo.west) > STATIONS.grove_echo.west.radius) {
      this.stationParticipants.grove_west = null;
    }
    if (this.stationParticipants.grove_east === client.sessionId &&
        distance(player, STATIONS.grove_echo.east) > STATIONS.grove_echo.east.radius) {
      this.stationParticipants.grove_east = null;
    }
  }


  handleCombatAttack(client, payload) {
    if (!this.state.started) return;
    const player = this.state.players.get(client.sessionId);
    const enemyId = String(payload?.enemyId || '');
    const kind = payload?.kind;
    const definition = ENEMY_DEFS[enemyId];
    const enemy = this.state.enemies.get(enemyId);
    if (!player || !definition || !enemy || enemy.defeated) return;
    if (kind !== 'strike' && kind !== 'word') return;

    const now = Date.now();
    const meta = this.combatMeta.get(client.sessionId) || { strikeAt: 0, wordAt: 0, enemyAt: 0, supportAt: 0 };
    const last = kind === 'strike' ? meta.strikeAt : meta.wordAt;
    const cooldown = kind === 'strike' ? 420 : 4200;
    if (now - last < cooldown) return;

    const range = kind === 'strike' ? 5.5 : 13;
    if (distance(player, enemy) > range) {
      client.send('combat:error', { message: 'Move closer to the enemy before attacking.' });
      return;
    }

    const damage = kind === 'strike' ? 22 : 38;
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.defeated = enemy.hp <= 0;
    if (kind === 'strike') meta.strikeAt = now; else meta.wordAt = now;
    this.combatMeta.set(client.sessionId, meta);
    this.broadcast('combat:result', { enemyId, hp: enemy.hp, maxHp: enemy.maxHp, damage, defeated: enemy.defeated });
  }

  handleEnemyStrike(client, payload) {
    if (!this.state.started || client.sessionId !== this.state.hostSessionId) return;
    const enemyId = String(payload?.enemyId || '');
    const targetId = String(payload?.targetSessionId || '');
    const definition = ENEMY_DEFS[enemyId];
    const enemy = this.state.enemies.get(enemyId);
    const target = this.state.players.get(targetId);
    if (!target || !definition || !enemy || enemy.defeated) return;

    const now = Date.now();
    const meta = this.combatMeta.get(targetId) || { strikeAt: 0, wordAt: 0, enemyAt: 0, supportAt: 0 };
    if (now - meta.enemyAt < 1150 || distance(target, enemy) > definition.range + 1.6) return;
    meta.enemyAt = now;
    this.combatMeta.set(targetId, meta);

    const damage = definition.damage;
    target.hp = Math.max(0, target.hp - damage);
    const knockedOut = target.hp <= 0;
    if (knockedOut) target.hp = 100;
    const recipient = this.clients.find(item => item.sessionId === targetId);
    recipient?.send('combat:damage', { enemyId, damage, hp: target.hp, knockedOut });
    if (knockedOut) recipient?.send('combat:status', { message: 'You were overcome. Your strength has been restored; regroup and try again.' });
  }

  handleEnemyPositions(client, payload) {
    if (!this.state.started || client.sessionId !== this.state.hostSessionId || !Array.isArray(payload?.enemies)) return;
    const now = Date.now();
    for (const record of payload.enemies.slice(0, 5)) {
      const id = String(record?.id || '');
      const definition = ENEMY_DEFS[id];
      const enemy = this.state.enemies.get(id);
      if (!definition || !enemy || enemy.defeated || !finite(record.x) || !finite(record.z) || !finite(record.rotationY)) continue;
      const previous = this.enemyMovementMeta.get(id) || { at: now };
      const elapsed = Math.min(0.35, Math.max(0.06, (now - previous.at) / 1000));
      const step = distance(enemy, record);
      if (step > definition.speed * elapsed + 1.25) continue;
      enemy.x = Math.max(-86, Math.min(86, record.x));
      enemy.z = Math.max(-76, Math.min(76, record.z));
      enemy.rotationY = Math.atan2(Math.sin(record.rotationY), Math.cos(record.rotationY));
      const states = ['idle', 'alert', 'pursuit', 'engagement', 'defence', 'search', 'return', 'defeated'];
      if (states.includes(record.state)) enemy.state = record.state;
      if (Number.isInteger(record.phase)) enemy.phase = Math.max(1, Math.min(3, record.phase));
      previous.at = now;
      this.enemyMovementMeta.set(id, previous);
    }
  }

  handleTeamSupport(client) {
    if (!this.state.started) return;
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    const now = Date.now();
    const meta = this.combatMeta.get(client.sessionId) || { strikeAt: 0, wordAt: 0, enemyAt: 0, supportAt: 0 };
    if (now - meta.supportAt < 25000) {
      client.send('combat:status', { message: 'Unity of the Brethren is still recovering.' });
      return;
    }
    meta.supportAt = now;
    this.combatMeta.set(client.sessionId, meta);
    let supported = 0;
    this.state.players.forEach((teammate) => {
      if (distance(player, teammate) <= 14 && teammate.hp < 100) {
        teammate.hp = Math.min(100, teammate.hp + 22);
        supported += 1;
      }
    });
    client.send('combat:status', { message: supported ? 'Unity of the Brethren restored strength to ' + supported + ' nearby teammate(s).' : 'Your nearby team is already at full vitality.' });
  }

  handleStation(client, payload) {
    if (!this.state.started) return;
    const player = this.state.players.get(client.sessionId);
    const stationId = payload?.stationId;
    if (!player) return;

    if (stationId === 'grove_echo') {
      const plate = payload?.plate;
      if (plate !== 'west' && plate !== 'east') {
        client.send('coop:error', { message: 'Choose one of the two Echo Plates.' });
        return;
      }
      const plateDef = STATIONS.grove_echo[plate];
      if (distance(player, plateDef) > plateDef.radius) {
        client.send('coop:error', { message: 'Move onto the ' + plate + ' Echo Plate before activating it.' });
        return;
      }

      const key = plate === 'west' ? 'grove_west' : 'grove_east';
      const existing = this.stationParticipants[key];
      if (existing && existing !== client.sessionId) {
        client.send('coop:error', { message: 'The ' + plate + ' Echo Plate is already held by another teammate.' });
        return;
      }
      this.stationParticipants[key] = client.sessionId;
      const west = this.stationParticipants.grove_west;
      const east = this.stationParticipants.grove_east;
      const complete = !!west && !!east && west !== east;
      if (complete && !this.state.echoPlatesComplete) {
        this.state.echoPlatesComplete = true;
        this.finishStation('grove_echo', 'The two Echo Plates answered together. The Grove trial is complete.');
      } else {
        client.send('coop:station', {
          stationId: 'grove_echo',
          complete: false,
          message: 'The ' + plate + ' plate is held. A different teammate must activate the other plate.',
        });
      }
      return;
    }

    const definition = STATIONS[stationId];
    if (!definition) {
      client.send('coop:error', { message: 'That is not a recognised team trial.' });
      return;
    }
    if (distance(player, definition) > definition.radius) {
      client.send('coop:error', { message: 'Move closer to the marked team trial before activating it.' });
      return;
    }

    const participants = this.stationParticipants[stationId];
    participants.add(client.sessionId);
    if (participants.size >= 2) {
      const stateKey = stationId === 'scriptorium_witness' ? 'scriptoriumComplete' : 'townChorusComplete';
      if (!this.state[stateKey]) {
        this.state[stateKey] = true;
        const label = stationId === 'scriptorium_witness' ? 'Scriptorium Accord' : 'Hall of Voices';
        this.finishStation(stationId, label + ': two witnesses have completed the shared reading trial.');
      }
    } else {
      const label = stationId === 'scriptorium_witness' ? 'Scriptorium Accord' : 'Hall of Voices';
      client.send('coop:station', {
        stationId,
        complete: false,
        message: label + ': your response is recorded. A second teammate must activate the trial from nearby.',
      });
    }
  }

  finishStation(stationId, message) {
    this.state.completedStations = [
      this.state.scriptoriumComplete,
      this.state.echoPlatesComplete,
      this.state.townChorusComplete,
    ].filter(Boolean).length;
    this.broadcast('coop:station', {
      stationId,
      complete: true,
      completedStations: this.state.completedStations,
      message,
    });
  }

  removePlayer(sessionId) {
    this.state.players.delete(sessionId);
    this.movementMeta.delete(sessionId);
    this.combatMeta.delete(sessionId);
    for (const set of [this.stationParticipants.scriptorium_witness, this.stationParticipants.town_chorus]) {
      set.delete(sessionId);
    }
    if (this.stationParticipants.grove_west === sessionId) this.stationParticipants.grove_west = null;
    if (this.stationParticipants.grove_east === sessionId) this.stationParticipants.grove_east = null;

    if (this.state.hostSessionId === sessionId) {
      const next = this.state.players.keys().next();
      this.state.hostSessionId = next.done ? '' : next.value;
      const successor = this.state.players.get(this.state.hostSessionId);
      if (successor) successor.ready = false;
    }
  }

  onLeave(client, consented) {
    if (consented) this.removePlayer(client.sessionId);
  }

  async onDrop(client) {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = false;
    try {
      await this.allowReconnection(client, 25);
      const restored = this.state.players.get(client.sessionId);
      if (restored) restored.connected = true;
    } catch (error) {
      this.removePlayer(client.sessionId);
    }
  }
}
