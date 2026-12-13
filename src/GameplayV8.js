import * as THREE from 'three';

export const REGION_TIERS = [
  { id: 'town', name: 'Old Town', tier: 1, label: 'NOVICE', health: 0.78, damage: 0.62, speed: 1.9, detection: 12, cooldown: 2.25 },
  { id: 'fields', name: 'Windmill Fields', tier: 2, label: 'INITIATE', health: 0.95, damage: 0.82, speed: 2.25, detection: 15, cooldown: 1.95 },
  { id: 'grove', name: 'Whispering Grove', tier: 3, label: 'DISCIPLE', health: 1.12, damage: 1, speed: 2.55, detection: 18, cooldown: 1.7 },
  { id: 'scriptorium', name: 'The Scriptorium', tier: 4, label: 'GUARDIAN', health: 1.32, damage: 1.16, speed: 2.75, detection: 20, cooldown: 1.55 },
  { id: 'mine', name: 'Old Mine', tier: 5, label: 'CHAMPION', health: 1.55, damage: 1.34, speed: 3.05, detection: 22, cooldown: 1.4 },
  { id: 'fortress', name: 'Shadow Fortress', tier: 6, label: 'LEGENDARY', health: 1.9, damage: 1.55, speed: 3.25, detection: 25, cooldown: 1.25 }
];

export const ARMOUR = [
  { id: 'helmet', name: 'Helmet of Salvation', slot: 'HELMET', verse: 'Ephesians 6:17', description: 'Guards vitality and steadies the mind against fear and confusion.', stats: { health: 18, defence: 2 }, ability: 'Salvation Ward', material: 0xc9ad73 },
  { id: 'breastplate', name: 'Breastplate of Righteousness', slot: 'BREASTPLATE', verse: 'Ephesians 6:14', description: 'A steadfast defence against physical harm and corruption.', stats: { defence: 8, health: 8 }, ability: 'Righteous Guard', material: 0x9aa7a0 },
  { id: 'belt', name: 'Belt of Truth', slot: 'BELT', verse: 'Ephesians 6:14', description: 'Strengthens discernment and improves the clarity of Scripture clues.', stats: { wisdom: 8, defence: 2 }, ability: 'Clear Witness', material: 0xd6b86e },
  { id: 'boots', name: 'Shoes of the Gospel of Peace', slot: 'BOOTS', verse: 'Ephesians 6:15', description: 'Supports swift, steady movement and measured evasion.', stats: { speed: 0.45, defence: 2 }, ability: 'Peaceful Stride', material: 0x8a9a83 },
  { id: 'shield', name: 'Shield of Faith', slot: 'SHIELD', verse: 'Ephesians 6:16', description: 'Absorbs a portion of incoming harm before the guard is depleted.', stats: { defence: 6, health: 4 }, ability: 'Faith Barrier', material: 0x668d88 },
  { id: 'sword', name: 'Sword of the Spirit', slot: 'WEAPON', verse: 'Ephesians 6:17', description: 'The Word of God; its strength grows through understanding and faithful practice.', stats: { power: 12, wisdom: 3 }, ability: 'Word of Power', material: 0xb98d4e }
];


export const ABILITIES = [
  { id: 'light', name: 'Light of Truth', verse: 'Psalm 119:105', description: 'Illuminates undiscovered landmarks and points toward a nearby field discovery.', cost: 1, energy: 18 },
  { id: 'faith', name: 'Shield of Faith', verse: 'Ephesians 6:16', description: 'Helps you stay composed when a Scripture challenge becomes difficult.', cost: 1, energy: 18 },
  { id: 'word', name: 'Word of Power', verse: 'Ephesians 6:17', description: 'A focused Scripture insight that helps reveal the truth behind a guardian’s challenge.', cost: 0, energy: 25 },
  { id: 'healing', name: 'Healing Prayer', verse: 'James 5:16', description: 'Restores a portion of the player’s vitality.', cost: 2, energy: 24 },
  { id: 'armour', name: 'Armour of God', verse: 'Ephesians 6:10–18', description: 'Strengthens your study focus and gives a brief advantage in difficult knowledge trials.', cost: 3, energy: 30 },
  { id: 'wisdom', name: 'Wisdom and Discernment', verse: 'James 1:5', description: 'Strengthens the next Scripture puzzle hint with an additional study prompt.', cost: 2, energy: 18 },
  { id: 'unity', name: 'Unity of the Brethren', verse: 'Psalm 133:1', description: 'Restores nearby co-operative teammates during a shared expedition.', cost: 4, energy: 22 },
  { id: 'prayer', name: 'Prayer and Watchfulness', verse: 'Ephesians 6:18', description: 'Restores spiritual energy. Prayer is a continuing spiritual practice, not a physical armour piece.', cost: 0, energy: 0 }
];

const RARITIES = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'];
const COSTS = [0, 2, 4, 7, 11];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function nearestRegion(point) {
  const regions = [
    { id: 'town', x: 0, z: 4 },
    { id: 'fields', x: -34, z: -5 },
    { id: 'grove', x: -34, z: -28 },
    { id: 'scriptorium', x: -51, z: 35 },
    { id: 'mine', x: 28, z: -23 },
    { id: 'fortress', x: 54, z: -8 }
  ];
  let best = regions[0];
  for (const region of regions) if (distance(point, region) < distance(point, best)) best = region;
  return REGION_TIERS.find(tier => tier.id === best.id) || REGION_TIERS[0];
}

function ensureProgress(state) {
  state.v8 ||= {};
  const v8 = state.v8;
  v8.resources ||= { fragments: 4, scrolls: 1, relics: 0, materials: 5, knowledge: 0 };
  v8.energy = Number.isFinite(Number(v8.energy)) ? clamp(Number(v8.energy), 0, 100) : 100;
  v8.levels ||= {};
  v8.equipped ||= { belt: 'belt', sword: 'sword' };
  v8.abilities ||= { prayer: true, light: false, faith: false, word: true, healing: false, armour: false, wisdom: false, unity: false };
  v8.enemyHealth ||= {};
  v8.unlocked ||= { helmet: false, breastplate: false, belt: true, boots: false, shield: false, sword: true };
  for (const item of ARMOUR) v8.levels[item.id] = clamp(Number(v8.levels[item.id]) || 1, 1, 5);
  const recoveredGear = { fear: 'breastplate', deceit: 'helmet', pride: 'boots', despair: 'shield' };
  for (const [guardianId, itemId] of Object.entries(recoveredGear)) if (state.recovered?.[guardianId]) v8.unlocked[itemId] = true;
  for (const item of ARMOUR) if (!v8.unlocked[item.id] && v8.equipped[item.slot.toLowerCase()] === item.id) delete v8.equipped[item.slot.toLowerCase()];
  return v8;
}

function makeButton(label, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

export function createGameplayV8(options) {
  const { scene, player, state, enemies, world, save, updateVitals, toast, multiplayer, lowPower = false } = options;
  const progress = ensureProgress(state);
  const enemyRuntime = enemies.map(entry => {
    const base = entry.definition;
    const tier = nearestRegion(base);
    const maxHp = Math.round((base.id === 'hollow' ? 260 : 100) * tier.health);
    const alreadyCompleted = base.id === 'hollow' ? !!state.bossDefeated : !!state.recovered?.[base.id];
    return {
      ...entry, tier: { ...tier }, maxHp, hp: maxHp,
      state: alreadyCompleted ? 'defeated' : 'idle', cooldown: 0.8 + Math.random() * 0.8, think: Math.random() * 0.12,
      range: 4.1,
      patrolTarget: { x: base.x, z: base.z }, patrolTimer: 0, steerTimer: 0, moveDirection: { x: 0, z: 0 }, networkTarget: { x: base.x, z: base.z, rotationY: 0 },
      lastSeen: null, attackWindup: 0, defenceTimer: 0, phase: 1, defeated: alreadyCompleted, alertShown: false,
      alertTimer: 0, surgeTime: 0, surgeCooldown: 2.4 + Math.random() * 2.2,
      orbitAngle: Math.random() * Math.PI * 2, orbitDirection: Math.random() < 0.5 ? -1 : 1,
      desired: new THREE.Vector3(), velocity: new THREE.Vector3(), lastDistance: Infinity
    };
  });

  let uiOpen = false;
  let strikeCooldown = 0;
  let shieldTime = 0;
  let prayerCooldown = 0;
  let armourTime = 0;
  let lightTime = 0;
  let wisdomReady = false;
  const abilityCooldowns = {};
  let overlay = null;
  let status = null;
  let enemySyncTimer = 0;
  const armourVisual = new THREE.Group();
  armourVisual.name = 'WORDWARDENS_HOLY_ARMOUR';
  player.actor?.visualRoot?.add(armourVisual);

  function totalStats() {
    const totals = { health: 0, defence: 0, wisdom: 0, speed: 0, power: 0 };
    for (const item of ARMOUR) {
      if (progress.equipped[item.slot.toLowerCase()] !== item.id) continue;
      const level = progress.levels[item.id] || 1;
      const rarityBonus = Math.max(0, RARITIES.indexOf(rarity(item.id))) * 0.08;
      for (const key of Object.keys(totals)) totals[key] += (item.stats[key] || 0) * (1 + (level - 1) * 0.18 + rarityBonus);
    }
    return totals;
  }
  function rarity(id) {
    const level = progress.levels[id] || 1;
    return RARITIES[Math.min(4, Math.floor((level - 1) * 1.25))];
  }
  function rebuildArmourVisual() {
    for (const child of armourVisual.children) { child.geometry?.dispose?.(); if (Array.isArray(child.material)) child.material.forEach(material => material.dispose()); else child.material?.dispose?.(); }
    armourVisual.clear();
    const mask = ARMOUR.reduce((value, item, index) => value | (progress.equipped[item.slot.toLowerCase()] === item.id ? (1 << index) : 0), 0);
    multiplayer?.setArmorMask?.(mask);
    const equipped = progress.equipped;
    const metallic = (colour, roughness = 0.38) => new THREE.MeshStandardMaterial({ color: colour, metalness: 0.58, roughness, emissive: colour, emissiveIntensity: 0.055 });
    const add = (geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      armourVisual.add(mesh);
    };
    if (equipped.helmet) {
      add(new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), metallic(0xc9ad73), 0, 1.66, 0, 1, 0.9, 1);
      add(new THREE.BoxGeometry(0.34, 0.075, 0.32), metallic(0xe0c78e), 0, 1.56, 0.12);
    }
    if (equipped.breastplate) {
      add(new THREE.BoxGeometry(0.72, 0.62, 0.32, 2, 2, 1), metallic(0x9aa7a0), 0, 1.05, 0, 1, 1, 1);
      add(new THREE.SphereGeometry(0.19, 10, 8), metallic(0xc9ad73), -0.39, 1.28, 0, 1.25, 0.8, 1);
      add(new THREE.SphereGeometry(0.19, 10, 8), metallic(0xc9ad73), 0.39, 1.28, 0, 1.25, 0.8, 1);
    }
    if (equipped.shield) {
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.1, 6), metallic(0x668d88));
      shield.position.set(-0.54, 0.98, 0.08);
      shield.rotation.z = Math.PI / 2.5;
      armourVisual.add(shield);
    }
    if (equipped.sword) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.76, 0.045), metallic(0xb98d4e, 0.26));
      blade.position.set(0.48, 0.9, -0.08);
      blade.rotation.z = -0.24;
      armourVisual.add(blade);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.12), metallic(0x61452e));
      grip.position.set(0.48, 0.48, -0.08);
      armourVisual.add(grip);
    }
    if (equipped.belt) add(new THREE.TorusGeometry(0.27, 0.045, 6, 16), metallic(0xd6b86e), 0, 0.83, 0, 1.25, 1, 0.75);
    if (equipped.boots) {
      add(new THREE.BoxGeometry(0.28, 0.22, 0.38), metallic(0x8a9a83), -0.16, 0.13, 0.02);
      add(new THREE.BoxGeometry(0.28, 0.22, 0.38), metallic(0x8a9a83), 0.16, 0.13, 0.02);
    }
  }
  rebuildArmourVisual();

  function addReward(kind, source) {
    const resources = progress.resources;
    if (kind === 'guardian') {
      resources.fragments += 2; resources.materials += 2; resources.knowledge += 1;
      if (source === 'deceit' || source === 'despair') resources.scrolls += 1;
      const unlockByGuardian = { fear: 'breastplate', deceit: 'helmet', pride: 'boots', despair: 'shield' };
      const unlockId = unlockByGuardian[source];
      if (unlockId && !progress.unlocked[unlockId]) {
        progress.unlocked[unlockId] = true;
        toast(ARMOUR.find(item => item.id === unlockId).name + ' discovered and added to your Armoury.');
      }
    } else if (kind === 'boss') {
      resources.fragments += 8; resources.materials += 8; resources.relics += 2; resources.scrolls += 3; resources.knowledge += 5;
    } else {
      resources.materials += 1; resources.knowledge += 1;
    }
    save();
    renderInventory();
  }

  function upgrade(itemId) {
    const item = ARMOUR.find(entry => entry.id === itemId);
    if (!item) return;
    if (!progress.unlocked[itemId]) { toast('Complete the guardian’s Scripture trial to discover this armour.'); return; }
    const level = progress.levels[itemId] || 1;
    if (level >= 5) { toast(item.name + ' has reached its highest level.'); return; }
    const cost = COSTS[level];
    const resources = progress.resources;
    if (resources.fragments < cost || resources.materials < cost) {
      toast('You need ' + cost + ' fragments and ' + cost + ' armour materials for this upgrade.');
      return;
    }
    resources.fragments -= cost; resources.materials -= cost;
    if (level >= 3 && resources.scrolls < 1) { toast('A Scripture scroll is also required from Level IV onward.'); resources.fragments += cost; resources.materials += cost; return; }
    if (level >= 3) resources.scrolls -= 1;
    progress.levels[itemId] = level + 1;
    rebuildArmourVisual(); save(); renderInventory(); updateVitals();
    toast(item.name + ' upgraded to Level ' + (level + 1) + '.');
  }

  function equip(itemId) {
    const item = ARMOUR.find(entry => entry.id === itemId);
    if (!item || !progress.unlocked[itemId]) { toast('This piece of armour has not been discovered yet.'); return; }
    progress.equipped[item.slot.toLowerCase()] = itemId;
    rebuildArmourVisual(); save(); renderInventory(); updateVitals();
    toast(item.name + ' equipped.');
  }

  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement('section');
    overlay.className = 'screen modal hidden v8-inventory-screen';
    overlay.id = 'v8Inventory';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = '<article class="v8-inventory"><header><div><small>EPHESIANS 6:10–18 · PROGRESSION</small><h2>THE ARMOURY OF THE WORD</h2></div><button type="button" data-v8-close aria-label="Close armoury">✕</button></header><div class="v8-resources" id="v8Resources"></div><div class="v8-grid" id="v8Grid"></div><h3 class="v8-ability-heading">SPIRITUAL ABILITIES</h3><div class="v8-abilities" id="v8Abilities"></div><div class="v8-prayer"><b>PRAYER & WATCHFULNESS</b><span>Ephesians 6:18 · A spiritual practice, not a physical armour piece. Prayer restores a small amount of spiritual energy and strengthens team support.</span></div><footer><small>Knowledge is the foundation of every upgrade. No equipment is sold for real money.</small></footer></article>';
    document.body.append(overlay);
    overlay.querySelector('[data-v8-close]').addEventListener('click', closeInventory);
    overlay.addEventListener('click', event => { if (event.target === overlay) closeInventory(); });
  }

  function renderInventory() {
    if (!overlay) return;
    const resources = progress.resources;
    overlay.querySelector('#v8Resources').textContent =
      'FRAGMENTS ' + resources.fragments + '  ·  SCROLLS ' + resources.scrolls + '  ·  RELICS ' + resources.relics + '  ·  MATERIALS ' + resources.materials + '  ·  KNOWLEDGE ' + resources.knowledge + '  ·  SPIRITUAL ENERGY ' + progress.energy + '/100';
    const grid = overlay.querySelector('#v8Grid');
    grid.replaceChildren();
    for (const item of ARMOUR) {
      const level = progress.levels[item.id] || 1;
      const card = document.createElement('div');
      card.className = 'v8-item rarity-' + rarity(item.id).toLowerCase();
      const heading = document.createElement('header');
      const title = document.createElement('b'); title.textContent = item.name;
      const tag = document.createElement('small'); tag.textContent = rarity(item.id) + ' · LEVEL ' + level;
      heading.append(title, tag);
      const desc = document.createElement('p'); desc.textContent = item.description;
      const ref = document.createElement('small'); ref.textContent = item.verse + ' · ' + item.ability;
      const actions = document.createElement('div'); actions.className = 'v8-actions';
      const unlocked = !!progress.unlocked[item.id];
      const equipButton = makeButton(!unlocked ? 'NOT DISCOVERED' : progress.equipped[item.slot.toLowerCase()] === item.id ? 'EQUIPPED' : 'EQUIP', 'v8-equip', () => equip(item.id));
      equipButton.disabled = !unlocked || progress.equipped[item.slot.toLowerCase()] === item.id;
      const upgradeButton = makeButton(!unlocked ? 'UNLOCK THROUGH QUEST' : level >= 5 ? 'MAX LEVEL' : 'UPGRADE · ' + COSTS[level] + ' EACH', 'v8-upgrade', () => upgrade(item.id));
      upgradeButton.disabled = !unlocked || level >= 5;
      actions.append(equipButton, upgradeButton);
      card.append(heading, desc, ref, actions);
      grid.append(card);
    }
    const abilityGrid = overlay.querySelector('#v8Abilities');
    abilityGrid.replaceChildren();
    for (const ability of ABILITIES) {
      const card = document.createElement('div'); card.className = 'v8-ability-card';
      const title = document.createElement('b'); title.textContent = ability.name;
      const ref = document.createElement('small'); ref.textContent = ability.verse + ' · ' + ability.energy + ' ENERGY';
      const desc = document.createElement('p'); desc.textContent = ability.description;
      const button = makeButton(progress.abilities[ability.id] ? 'USE ABILITY' : 'UNLOCK · ' + ability.cost + ' KNOWLEDGE', 'v8-ability-action', () => progress.abilities[ability.id] ? useAbility(ability.id) : unlockAbility(ability.id));
      card.append(title, ref, desc, button); abilityGrid.append(card);
    }
  }

  function openInventory() {
    ensureOverlay(); renderInventory(); overlay.classList.remove('hidden'); uiOpen = true;
    options.setPaused?.(true);
  }
  function closeInventory() {
    if (!overlay) return;
    overlay.classList.add('hidden'); uiOpen = false;
    options.setPaused?.(false);
  }

  function unlockAbility(id) {
    const ability = ABILITIES.find(item => item.id === id);
    if (!ability || progress.abilities[id]) return;
    if (progress.resources.knowledge < ability.cost) { toast('Complete more Scripture and doctrine challenges to earn Knowledge Tokens.'); return; }
    progress.resources.knowledge -= ability.cost;
    progress.abilities[id] = true;
    save(); renderInventory(); toast(ability.name + ' unlocked.');
  }

  function payEnergy(amount) {
    if (progress.energy < amount) { toast('Your spiritual energy is low. Use Prayer and Watchfulness to restore it.'); return false; }
    progress.energy -= amount; save(); return true;
  }

  function useAbility(id) {
    if (!progress.abilities[id]) { toast('Complete Scripture challenges to unlock this ability.'); return; }
    if ((abilityCooldowns[id] || 0) > 0) { toast('That ability is still recovering.'); return; }
    const ability = ABILITIES.find(item => item.id === id);
    if (!ability) return;
    if (id === 'word') { castWord(); return; }
    if (id === 'faith') { useShield(); return; }
    if (id === 'prayer') { usePrayer(); return; }
    if (!payEnergy(ability.energy)) return;
    if (id === 'healing') {
      state.hp = Math.min(100 + totalStats().health, state.hp + 28);
      abilityCooldowns.healing = 14; updateVitals(); toast('Healing Prayer restores your vitality.');
    } else if (id === 'armour') {
      armourTime = 8; abilityCooldowns.armour = 22; toast('Armour of God · your resolve is strengthened for the trials ahead.');
    } else if (id === 'wisdom') {
      wisdomReady = true; abilityCooldowns.wisdom = 24; toast('Wisdom and Discernment is ready for your next Scripture puzzle.');
    } else if (id === 'light') {
      lightTime = 8; abilityCooldowns.light = 16;
      const undiscovered = (world.markers || []).filter(marker => !state.clues.includes(marker.id));
      undiscovered.forEach(marker => { marker.marker.userData.ring.material.opacity = 1; marker.marker.userData.glyph.material.emissiveIntensity = 1.1; });
      const nearest = undiscovered.sort((a,b) => distance(player.position,a)-distance(player.position,b))[0];
      if (nearest) toast('Light of Truth reveals a nearby discovery: ' + nearest.name + '.');
      else toast('Light of Truth reveals no undiscovered landmarks nearby.');
    } else if (id === 'unity') {
      if (multiplayer?.active) multiplayer.supportTeam();
      else state.hp = Math.min(100 + totalStats().health, state.hp + 18);
      abilityCooldowns.unity = 28; updateVitals(); toast('Unity of the Brethren strengthens the team.');
    }
    renderInventory(); save();
  }

  function preparePuzzle(data) {
    if (!wisdomReady) return data;
    wisdomReady = false;
    return { ...data, hint: (data.hint || 'Read the passage carefully.') + ' Additional study: examine the surrounding verses and identify the author’s main point before choosing.' };
  }

  function createKnowledgeControls() {
    const nav = document.querySelector('.hud nav');
    if (nav && !document.getElementById('v8ArmourButton')) {
      const button = makeButton('ARMOUR', '', openInventory);
      button.id = 'v8ArmourButton'; nav.insertBefore(button, nav.querySelector('#pauseBtn'));
    }
    const touch = document.querySelector('.touch-buttons');
    touch?.querySelectorAll('[data-combat]').forEach(button => button.remove());
  }

  function findTarget(range = 30) {
    let target = null, best = range;
    for (const enemy of enemyRuntime) {
      if (!enemy.actor.group.visible || enemy.defeated || enemy.hp <= 0) continue;
      const d = distance(player.position, enemy.actor.group.position);
      if (d < best) { best = d; target = enemy; }
    }
    return target;
  }

  function strike() {
    toast('This is a Scripture journey, not a physical battle. Approach a guardian and interact to begin the challenge.');
  }

  function castWord() {
    if ((abilityCooldowns.word || 0) > 0 || uiOpen) return;
    if (!payEnergy(25)) return;
    wisdomReady = true;
    abilityCooldowns.word = 5.5;
    toast('Word of Power prepared: your next Scripture trial will include an additional study hint.');
    save();
  }

  function renderEnemyStatus(enemy) {
    if (!status) return;
    const labels = {
      surging: 'RUSHING IN',
      approaching: 'CLOSING THE DISTANCE',
      pressing: 'PRESSING YOUR POSITION',
      circling: 'CIRCLING · STAY ALERT',
      'challenge-ready': 'SCRIPTURE TRIAL WITHIN REACH',
      watchful: 'WATCHING'
    };
    status.dataset.state = enemy.state || 'watchful';
    status.textContent = enemy.definition.name + ' · ' + (labels[enemy.state] || 'SCRIPTURE TRIAL') + ' · ' + enemy.tier.label;
  }

  function hasLineOfSight(from, to) {
    const dx = to.x - from.x, dz = to.z - from.z;
    for (const obstacle of world.collisionVolumes || []) {
      if ((obstacle.hy || 0) < 0.75) continue;
      const steps = Math.max(3, Math.ceil(Math.hypot(dx, dz) / 2.2));
      for (let i = 1; i < steps; i++) {
        const t = i / steps, x = from.x + dx * t, z = from.z + dz * t;
        if (Math.abs(x - obstacle.x) < (obstacle.hx || 0.5) + 0.12 && Math.abs(z - obstacle.z) < (obstacle.hz || 0.5) + 0.12) return false;
      }
    }
    return true;
  }

  function steer(enemy, dt, target = player.position) {
    const actor = enemy.actor, p = actor.group.position;
    const dx = target.x - p.x, dz = target.z - p.z;
    const length = Math.max(0.001, Math.hypot(dx, dz));
    const desiredX = dx / length, desiredZ = dz / length;
    const obstacles = world.collisionVolumes || [];
    // Probe several nearby headings. Choose the clearest direction that still
    // makes progress toward the target; this is more stable than pushing
    // directly into a wall and hoping repulsion eventually frees the guardian.
    const offsets = [0, -0.42, 0.42, -0.82, 0.82, -1.2, 1.2, -1.72, 1.72, Math.PI];
    let bestX = desiredX, bestZ = desiredZ, bestScore = -Infinity;
    for (const angle of offsets) {
      const c = Math.cos(angle), s = Math.sin(angle);
      const sx = desiredX * c - desiredZ * s;
      const sz = desiredX * s + desiredZ * c;
      let clearance = 1;
      for (const obstacle of obstacles) {
        if ((obstacle.hy || 0) < 0.25) continue;
        const rx = (obstacle.hx || 0.5) + 0.72;
        const rz = (obstacle.hz || 0.5) + 0.72;
        // Sample the proposed path at increasing distances to avoid selecting
        // a direction that is clear for one step but immediately blocked.
        for (const sample of [0.65, 1.25, 1.9]) {
          const x = p.x + sx * sample, z = p.z + sz * sample;
          const nx = Math.abs(x - obstacle.x) / rx;
          const nz = Math.abs(z - obstacle.z) / rz;
          if (nx < 1 && nz < 1) clearance -= (1 - Math.max(nx, nz)) * (sample < 1 ? 2.4 : 1.25);
        }
      }
      const progress = sx * desiredX + sz * desiredZ;
      const score = progress * 1.8 + clearance;
      if (score > bestScore) { bestScore = score; bestX = sx; bestZ = sz; }
    }
    const steerLength = Math.max(0.001, Math.hypot(bestX, bestZ));
    enemy.moveDirection.x = bestX / steerLength;
    enemy.moveDirection.z = bestZ / steerLength;
    const desiredYaw = Math.atan2(enemy.moveDirection.x, enemy.moveDirection.z);
    const yawDelta = Math.atan2(Math.sin(desiredYaw - actor.group.rotation.y), Math.cos(desiredYaw - actor.group.rotation.y));
    actor.group.rotation.y += clamp(yawDelta, -4.8 * dt, 4.8 * dt);
  }

  function getEnemyTarget(enemy) {
    if (multiplayer?.active) {
      const candidates = (multiplayer.snapshot.players || []).filter(item => item.connected);
      let best = null, bestDistance = Infinity;
      for (const candidate of candidates) {
        const d = distance(enemy.actor.group.position, candidate);
        if (d < bestDistance) { bestDistance = d; best = candidate; }
      }
      if (best) return { position: { x: best.x, z: best.z }, id: best.id };
    }
    return { position: player.position, id: multiplayer?.room?.sessionId || '' };
  }

  function updateEnemy(enemy, dt, now) {
    updateKnowledgeGuardian(enemy, dt); return;
    const actor = enemy.actor, p = actor.group.position, combatTarget = getEnemyTarget(enemy), playerPos = combatTarget.position;
    if (!actor.group.visible || enemy.defeated) return;
    enemy.cooldown = Math.max(0, enemy.cooldown - dt);
    enemy.defenceTimer = Math.max(0, enemy.defenceTimer - dt);
    enemy.steerTimer -= dt;
    enemy.think -= dt;
    const d = distance(p, playerPos);
    if (enemy.definition.id === 'hollow') {
      const phase = enemy.hp / Math.max(1, enemy.maxHp) <= 0.3 ? 3 : enemy.hp / Math.max(1, enemy.maxHp) <= 0.65 ? 2 : 1;
      if (phase !== enemy.phase) {
        enemy.phase = phase;
        enemy.tier.speed = REGION_TIERS[5].speed * (phase === 3 ? 1.2 : phase === 2 ? 1.08 : 1);
        enemy.tier.damage = REGION_TIERS[5].damage * (phase === 3 ? 1.22 : phase === 2 ? 1.1 : 1);
        enemy.tier.cooldown = REGION_TIERS[5].cooldown * (phase === 3 ? 0.78 : phase === 2 ? 0.9 : 1);
        enemy.range = phase === 3 ? 7 : phase === 2 ? 6 : 5;
        toast('The Hollow King enters phase ' + phase + '. Watch his movements.');
      }
    }
    if (enemy.think <= 0 && enemy.defenceTimer <= 0) {
      enemy.think = lowPower ? 0.22 : 0.14;
      const allyAlert = enemyRuntime.some(ally => ally !== enemy && !ally.defeated && ally.actor.group.visible && ['alert','pursuit','engagement'].includes(ally.state) && distance(p, ally.actor.group.position) < 22);
      if (d <= enemy.tier.detection && hasLineOfSight(p, playerPos)) {
        enemy.lastSeen = { x: playerPos.x, z: playerPos.z };
        if (enemy.state === 'idle') enemy.state = 'alert';
        else if (d > 2.5) enemy.state = 'pursuit';
        else enemy.state = 'engagement';
      } else if (enemy.lastSeen) enemy.state = 'search';
      else if (allyAlert && d <= enemy.tier.detection * 1.35) { enemy.state = 'alert'; enemy.lastSeen = { x: playerPos.x, z: playerPos.z }; }
      else enemy.state = 'idle';
      if (enemy.state === 'alert' && !enemy.alertShown) {
        enemy.alertShown = true;
        toast(enemy.definition.name + ' has noticed you.');
      }
    }
    if (enemy.defenceTimer > 0) {
      enemy.state = 'defence';
      const sideX = -(playerPos.z - p.z) / Math.max(0.01, d);
      const sideZ = (playerPos.x - p.x) / Math.max(0.01, d);
      p.x += sideX * enemy.tier.speed * 0.42 * dt;
      p.z += sideZ * enemy.tier.speed * 0.42 * dt;
      actor.setLocomotion(enemy.tier.speed * 0.42, { grounded: true, dt });
    } else if (enemy.state === 'pursuit' || enemy.state === 'alert' || enemy.state === 'search') {
      const goal = enemy.state === 'search' && enemy.lastSeen ? enemy.lastSeen : playerPos;
      if (enemy.state === 'search' && distance(p, goal) < 1.3) { enemy.lastSeen = null; enemy.state = 'return'; }
      else {
        if (enemy.steerTimer <= 0) { enemy.steerTimer = lowPower ? 0.24 : 0.14; steer(enemy, enemy.steerTimer, goal); }
        const speed = enemy.tier.speed * (enemy.definition.id === 'hollow' ? 0.88 : 1);
        const stopDistance = enemy.state === 'search' ? 1.1 : enemy.range;
        const remaining = distance(p, goal);
        const move = Math.min(Math.max(0, remaining - stopDistance), speed * dt);
        p.x += enemy.moveDirection.x * move; p.z += enemy.moveDirection.z * move;
        actor.setLocomotion(move / Math.max(dt, 0.001), { grounded: true, sprinting: speed > 2.6, dt });
      }
    } else if (enemy.state === 'return') {
      const home = enemy.definition;
      const dHome = distance(p, home);
      if (dHome > 0.8) {
        const away = { x: home.x, z: home.z };
        const dx = away.x - p.x, dz = away.z - p.z, len = Math.max(0.001, Math.hypot(dx, dz));
        const yaw = Math.atan2(dx, dz);
        actor.group.rotation.y += clamp(Math.atan2(Math.sin(yaw - actor.group.rotation.y), Math.cos(yaw - actor.group.rotation.y)), -3.6 * dt, 3.6 * dt);
        p.x += dx / len * Math.min(dHome, enemy.tier.speed * dt);
        p.z += dz / len * Math.min(dHome, enemy.tier.speed * dt);
        actor.setLocomotion(enemy.tier.speed * 0.7, { grounded: true, dt });
      } else { enemy.state = 'idle'; enemy.alertShown = false; actor.setLocomotion(0, { grounded: true, dt }); }
    } else if (enemy.state === 'idle') {
      enemy.patrolTimer -= dt;
      if (enemy.patrolTimer <= 0 || distance(p, enemy.patrolTarget) < 0.35) {
        const angle = Math.random() * Math.PI * 2, radius = 1.1 + Math.random() * 2.1;
        enemy.patrolTarget = { x: enemy.definition.x + Math.cos(angle) * radius, z: enemy.definition.z + Math.sin(angle) * radius };
        enemy.patrolTimer = 2.2 + Math.random() * 2.2;
      }
      const dx = enemy.patrolTarget.x - p.x, dz = enemy.patrolTarget.z - p.z, patrolDistance = Math.max(0.001, Math.hypot(dx, dz));
      if (patrolDistance > 0.35) {
        const yaw = Math.atan2(dx, dz);
        const delta = Math.atan2(Math.sin(yaw - actor.group.rotation.y), Math.cos(yaw - actor.group.rotation.y));
        actor.group.rotation.y += clamp(delta, -3.2 * dt, 3.2 * dt);
        const speed = 0.72;
        p.x += dx / patrolDistance * Math.min(patrolDistance, speed * dt);
        p.z += dz / patrolDistance * Math.min(patrolDistance, speed * dt);
        actor.setLocomotion(speed, { grounded: true, turn: clamp(delta / Math.max(0.01, 3.2 * dt), -1, 1), dt });
      } else actor.setLocomotion(0, { grounded: true, dt });
    }

    if (d <= enemy.range + 0.35 && enemy.cooldown <= 0 && !enemy.defeated && hasLineOfSight(p, playerPos)) {
      enemy.attackWindup += dt;
      if (enemy.attackWindup >= 0.38) {
        enemy.attackWindup = 0;
        enemy.cooldown = enemy.tier.cooldown;
        actor.play('attack', true);
        const damage = Math.max(2, Math.round((enemy.definition.id === 'hollow' ? 13 : 7) * enemy.tier.damage - totalStats().defence * 0.35));
        if (multiplayer?.active) {
          multiplayer.enemyStrike(enemy.definition.id, combatTarget.id);
          return;
        }
        const shielded = shieldTime > 0 ? damage * 0.55 : 0;
        const armoured = armourTime > 0 ? damage * 0.45 : 0;
        state.hp = Math.max(0, state.hp - Math.max(1, damage - shielded - armoured));
        updateVitals();
        if (state.hp <= 0) {
          state.hp = 100;
          player.resetPosition();
          toast('You were overcome. Regroup, review your equipment and try again.');
        } else toast(enemy.definition.name + ' strikes · ' + damage + ' damage.');
        save();
      }
    } else enemy.attackWindup = 0;
  }

  function createStatus() {
    status = document.createElement('div');
    status.className = 'v8-enemy-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');
    status.textContent = 'Guardians await your knowledge. Approach to begin a Scripture trial.';
    document.querySelector('.hud')?.append(status);
  }

  // Scripture guardians actively approach the learner, then stop at a respectful challenge distance. No physical damage or weapon combat.
  // Guardians pursue the learner through the authored collision field, then hold
  // a respectful distance for a non-violent Scripture encounter.
  function updateKnowledgeGuardian(enemy, dt) {
    const actor = enemy.actor;
    const p = actor.group.position;
    if (!actor.group.visible || enemy.defeated) return;

    // Guardians remain watchful until Elder Asher explains the mission.
    if (!state.elderMet && enemy.definition.id !== 'hollow') {
      enemy.state = 'watchful';
      actor.setLocomotion(0, { grounded: true, dt });
      return;
    }

    // In co-op, the host simulates shared guardian AI against the nearest
    // connected participant, not only the host's own avatar.
    const targetInfo = getEnemyTarget(enemy);
    const targetPosition = targetInfo.position;
    const dx = targetPosition.x - p.x;
    const dz = targetPosition.z - p.z;
    const d = Math.hypot(dx, dz);
    const detection = enemy.tier.detection;
    const isHollow = enemy.definition.id === 'hollow';
    const standOff = isHollow ? 3.25 : 2.55;
    enemy.lastDistance = d;
    enemy.surgeCooldown = Math.max(0, enemy.surgeCooldown - dt);
    enemy.surgeTime = Math.max(0, enemy.surgeTime - dt);
    enemy.alertTimer += dt;

    if (d > detection) {
      enemy.state = 'watchful';
      enemy.surgeTime = 0;
      if (d > detection + 7) enemy.alertShown = false;
      actor.setLocomotion(0, { grounded: true, dt });
      return;
    }

    if (!enemy.alertShown) {
      enemy.alertShown = true;
      toast(enemy.definition.name + ' has found you. The Scripture trial is closing in.');
    }

    // A guardian does not deal physical damage. It actively pursues, feints forward,
    // and pressures the player into a close-range knowledge encounter.
    const surgeWindow = Math.min(detection - 1, isHollow ? 19 : 16);
    if (d > 8 && d < surgeWindow && enemy.surgeCooldown <= 0 && enemy.surgeTime <= 0) {
      enemy.surgeTime = isHollow ? 0.82 : 0.68;
      enemy.surgeCooldown = isHollow ? 4.2 : 5.1;
    }

    if (d > standOff + 0.42) {
      const lead = enemy.surgeTime > 0 ? 0.2 : 0.12;
      const localTarget = targetInfo.id === (multiplayer?.room?.sessionId || '');
      const velocity = localTarget ? (player.velocity || { x: 0, z: 0 }) : { x: 0, z: 0 };
      const target = {
        x: targetPosition.x + (Number(velocity.x) || 0) * lead,
        z: targetPosition.z + (Number(velocity.z) || 0) * lead
      };
      steer(enemy, dt, target);

      const basePursuit = Math.max(4.05, enemy.tier.speed * (isHollow ? 1.62 : 1.48));
      const pursuitSpeed = enemy.surgeTime > 0
        ? Math.min(isHollow ? 6.8 : 6.25, basePursuit * 1.48)
        : d > 7.5 ? basePursuit : basePursuit * 0.88;
      const step = Math.min(Math.max(0, d - standOff), pursuitSpeed * dt);
      p.x += enemy.moveDirection.x * step;
      p.z += enemy.moveDirection.z * step;
      enemy.state = enemy.surgeTime > 0 ? 'surging' : d > 7.5 ? 'approaching' : 'pressing';
      actor.setLocomotion(step / Math.max(dt, 0.001), {
        grounded: true,
        sprinting: enemy.surgeTime > 0 || d > 8.5,
        dt
      });
    } else {
      // At close range the guardian keeps moving around the player instead of
      // freezing face-to-face or clipping into the player model.
      enemy.orbitAngle += dt * 0.58 * enemy.orbitDirection;
      const orbitRadius = standOff + 0.2;
      const orbitTarget = {
        x: targetPosition.x + Math.cos(enemy.orbitAngle) * orbitRadius,
        z: targetPosition.z + Math.sin(enemy.orbitAngle) * orbitRadius
      };
      steer(enemy, dt, orbitTarget);
      const orbitDistance = distance(p, orbitTarget);
      const orbitSpeed = isHollow ? 2.35 : 1.85;
      const step = Math.min(orbitDistance, orbitSpeed * dt);
      if (step > 0.015) {
        p.x += enemy.moveDirection.x * step;
        p.z += enemy.moveDirection.z * step;
      }
      enemy.state = d <= 4.9 ? 'challenge-ready' : 'circling';
      actor.setLocomotion(step / Math.max(dt, 0.001), { grounded: true, dt });
    }

    // Keep the guardian's attention visibly fixed on the player after steering
    // toward a predicted position or an orbit waypoint.
    const faceYaw = Math.atan2(targetPosition.x - p.x, targetPosition.z - p.z);
    const faceDelta = Math.atan2(
      Math.sin(faceYaw - actor.group.rotation.y),
      Math.cos(faceYaw - actor.group.rotation.y)
    );
    actor.group.rotation.y += clamp(faceDelta, -6.4 * dt, 6.4 * dt);
    enemy.attackWindup = 0;
  }

  function update(dt, now = 0) {
    if (uiOpen) return;
    strikeCooldown = Math.max(0, strikeCooldown - dt);
    shieldTime = Math.max(0, shieldTime - dt);
    armourTime = Math.max(0, armourTime - dt);
    const wasLightActive = lightTime > 0;
    lightTime = Math.max(0, lightTime - dt);
    if (wasLightActive && lightTime <= 0) {
      for (const marker of world.markers || []) {
        if (marker.marker?.userData?.ring) marker.marker.userData.ring.material.opacity = 0.62;
        if (marker.marker?.userData?.glyph) marker.marker.userData.glyph.material.emissiveIntensity = 0.42;
      }
    }
    prayerCooldown = Math.max(0, prayerCooldown - dt);
    for (const key of Object.keys(abilityCooldowns)) abilityCooldowns[key] = Math.max(0, abilityCooldowns[key] - dt);
    if (multiplayer?.active && !multiplayer.snapshot.isHost) {
      const alpha = 1 - Math.exp(-13 * dt);
      for (const enemy of enemyRuntime) {
        if (!enemy.actor.group.visible || !enemy.networkTarget) continue;
        const p = enemy.actor.group.position, previousX = p.x, previousZ = p.z;
        p.x += (enemy.networkTarget.x - p.x) * alpha;
        p.z += (enemy.networkTarget.z - p.z) * alpha;
        const yawDelta = Math.atan2(Math.sin(enemy.networkTarget.rotationY - enemy.actor.group.rotation.y), Math.cos(enemy.networkTarget.rotationY - enemy.actor.group.rotation.y));
        const turnStep = clamp(yawDelta, -6.8 * dt, 6.8 * dt);
        enemy.actor.group.rotation.y += turnStep;
        const speed = Math.hypot(p.x - previousX, p.z - previousZ) / Math.max(dt, 0.001);
        enemy.actor.setLocomotion(speed, { grounded: true, sprinting: speed > 2.6, turn: clamp(turnStep / Math.max(0.01, 6.8 * dt), -1, 1), dt });
      }
      const nearestRemote = findTarget(13);
      if (status && nearestRemote) renderEnemyStatus(nearestRemote);
      return;
    }
    for (const enemy of enemyRuntime) updateKnowledgeGuardian(enemy, dt);
    if (multiplayer?.active && multiplayer.snapshot.isHost) {
      enemySyncTimer -= dt;
      if (enemySyncTimer <= 0) {
        enemySyncTimer = 0.14;
        multiplayer.syncEnemyPositions(enemyRuntime.map(enemy => ({ id: enemy.definition.id, x: enemy.actor.group.position.x, z: enemy.actor.group.position.z, rotationY: enemy.actor.group.rotation.y, state: enemy.state, phase: enemy.phase || 1 })));
      }
    }
    const nearest = findTarget(13);
    if (status && nearest) renderEnemyStatus(nearest);
    else if (status) status.textContent = 'Scripture challenge nearby: ' + nearestRegion(player.position).name;
  }

  function usePrayer() {
    if (prayerCooldown > 0) return;
    prayerCooldown = 18;
    progress.energy = Math.min(100, progress.energy + 42);
    state.hp = Math.min(100 + totalStats().health, state.hp + 8);
    updateVitals(); save(); toast('Prayer and watchfulness restore your strength.');
  }

  function useShield() {
    if (!progress.abilities.faith) { toast('Unlock Shield of Faith in the Armoury first.'); return; }
    if ((abilityCooldowns.faith || 0) > 0 || !payEnergy(18)) return;
    shieldTime = 4.5; abilityCooldowns.faith = 9;
    toast('Shield of Faith · remain steady and confident in the truth.');
  }

  function grantReward(kind, source) { addReward(kind, source); }

  createKnowledgeControls();
  createStatus();
  document.addEventListener('keydown', event => {
    if (event.repeat || uiOpen || !options.isPlaying?.()) return;
    if (event.code === 'KeyH') usePrayer();
    if (event.code === 'KeyV') useShield();
    if (event.code === 'KeyI') openInventory();
    if (event.code === 'KeyL') useAbility('light');
    if (event.code === 'KeyU') useAbility('unity');
  });

  return {
    update, strike, castWord, usePrayer, useShield, openInventory, closeInventory,
    grantReward, getEnemies: () => enemyRuntime, preparePuzzle,
    getStats: totalStats,
    getArmorMask() { return ARMOUR.reduce((value, item, index) => value | (progress.equipped[item.slot.toLowerCase()] === item.id ? (1 << index) : 0), 0); },
    syncEnemyState(records = []) {
      for (const record of records) {
        const enemy = enemyRuntime.find(item => item.definition.id === record.id);
        if (!enemy) continue;
        enemy.hp = clamp(Number(record.hp) || 0, 0, Number(record.maxHp) || enemy.maxHp);
        enemy.maxHp = Number(record.maxHp) || enemy.maxHp;
        if (Number.isFinite(record.x) && Number.isFinite(record.z)) enemy.networkTarget.x = record.x, enemy.networkTarget.z = record.z;
        if (Number.isFinite(record.rotationY)) enemy.networkTarget.rotationY = record.rotationY;
        if (record.state) enemy.state = record.state;
        if (Number.isInteger(record.phase)) enemy.phase = record.phase;
        if ((record.defeated || enemy.hp <= 0) && !enemy.defeated) { enemy.defeated = true; enemy.state = 'defeated'; enemy.actor.play('death', true); }
        else if (record.defeated || enemy.defeated) { enemy.defeated = true; enemy.state = 'defeated'; }
      }
    },
    dispose() { armourVisual.parent?.remove(armourVisual); overlay?.remove(); status?.remove(); }
  };
}
