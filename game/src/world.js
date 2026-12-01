// The game's rules and state, with no drawing and no browser in it: the player, the
// island's gatherable nodes, wolves, campfires, crafting, the day/night cycle and the
// three needs (health, hunger, warmth). step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createWorld returns.
import {
  CRAFT, DAY_FRACTION, DAY_LENGTH, FIELD, FIRE, NEEDS, NODE, PLAYER, WIN_DAY, WOLF,
} from './config.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;
export const KIND_MUSHROOM = 3;
export const KIND_GRASS = 4;

export const EVENT_GATHER = 1;
export const EVENT_CRAFT = 2;
export const EVENT_HURT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_EAT = 16;
export const EVENT_OVER = 32;
export const EVENT_WIN = 64;
export const EVENT_DAY = 128;

const TWO_PI = Math.PI * 2;

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(random) {
  // Precomputed ground decoration: grass tufts and pebbles that never move.
  const decor = [];
  for (let i = 0; i < 90; i += 1) {
    decor.push({
      x: 20 + random() * (FIELD.width - 40),
      y: 20 + random() * (FIELD.height - 40),
      r: 2 + random() * 4,
      shade: random(),
    });
  }

  const nodes = [];
  function addNode(kind, x, y) {
    nodes.push({ kind, x, y, hits: NODE[['tree', 'rock', 'bush', 'mushroom', 'grass'][kind]].hits, maxHits: NODE[['tree', 'rock', 'bush', 'mushroom', 'grass'][kind]].hits, active: true, regrow: 0 });
  }
  // Scatter the island: trees in loose copses, rocks near the pond, bushes and
  // mushrooms under the trees, grass tufts everywhere.
  const pond = { x: 1020, y: 130, rx: 150, ry: 78 };
  function clearOfPond(x, y, pad) {
    const dx = (x - pond.x) / (pond.rx + pad);
    const dy = (y - pond.y) / (pond.ry + pad);
    return dx * dx + dy * dy > 1;
  }
  function scatter(kind, count, minX, maxX, minY, maxY) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 400) {
      guard += 1;
      const x = minX + random() * (maxX - minX);
      const y = minY + random() * (maxY - minY);
      if (!clearOfPond(x, y, 30)) continue;
      if (dist(x, y, 640, 560) < 70) continue; // keep the spawn clearing open
      addNode(kind, x, y);
      placed += 1;
    }
  }
  scatter(KIND_TREE, 16, 60, 1220, 60, 660);
  scatter(KIND_ROCK, 9, 700, 1240, 60, 420);
  scatter(KIND_BUSH, 10, 60, 1220, 60, 660);
  scatter(KIND_MUSHROOM, 8, 60, 700, 60, 660);
  scatter(KIND_GRASS, 14, 60, 1220, 60, 660);

  const beaconSite = { x: 640, y: 92 };
  const player = {
    x: 640, y: 560, facing: -Math.PI / 2, moving: false,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, warmth: PLAYER.maxWarmth,
    attackTimer: 0, gatherTimer: 0, swing: 0, hurtFlash: 0, torchTime: 0,
  };
  const inv = { wood: 0, stone: 0, fiber: 0, berries: 0, mushrooms: 0, meat: 0, meals: 0, bandages: 0, torches: 0 };
  const fires = []; // campfires: {x, y, lit}
  const wolves = [];
  for (let i = 0; i < 5; i += 1) wolves.push({ active: false, x: 0, y: 0, hp: WOLF.hp, biteTimer: 0, fade: 0 });
  const floats = []; // floating "+1 wood" labels: {x, y, text, life, color}
  const toasts = []; // short messages: {text, life}
  const state = {
    player, inv, nodes, fires, wolves, floats, toasts, decor, pond, beaconSite,
    day: 1, timeOfDay: 0.08, // morning of day 1
    score: 0, gathered: 0, wolvesDown: 0,
    beaconBuilt: false, beaconLit: false, won: false, over: false, overReason: '',
    wolfTimer: 6, elapsed: 0, dawnRegrew: false,
  };

  function reset() {
    player.x = 640; player.y = 560; player.facing = -Math.PI / 2;
    player.health = PLAYER.maxHealth; player.hunger = PLAYER.maxHunger; player.warmth = PLAYER.maxWarmth;
    player.attackTimer = 0; player.gatherTimer = 0; player.swing = 0; player.hurtFlash = 0; player.torchTime = 0;
    for (const k of Object.keys(inv)) inv[k] = 0;
    for (const n of nodes) { n.active = true; n.hits = n.maxHits; n.regrow = 0; }
    fires.length = 0;
    for (const w of wolves) { w.active = false; w.fade = 0; }
    floats.length = 0; toasts.length = 0;
    state.day = 1; state.timeOfDay = 0.08;
    state.score = 0; state.gathered = 0; state.wolvesDown = 0;
    state.beaconBuilt = false; state.beaconLit = false; state.won = false; state.over = false; state.overReason = '';
    state.wolfTimer = 6; state.elapsed = 0; state.dawnRegrew = false;
  }

  function addFloat(x, y, text, color) {
    if (floats.length > 24) floats.shift();
    floats.push({ x, y, text, life: 1.1, color });
  }

  function toast(text) {
    if (toasts.length > 3) toasts.shift();
    toasts.push({ text, life: 3.2 });
  }

  function isNight() {
    return state.timeOfDay >= DAY_FRACTION;
  }

  function nearestNode(range) {
    let best = null;
    let bestD = range;
    for (const n of nodes) {
      if (!n.active) continue;
      const d = dist(player.x, player.y, n.x, n.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  function nearestWolf(range) {
    let best = null;
    let bestD = range;
    for (const w of wolves) {
      if (!w.active) continue;
      const d = dist(player.x, player.y, w.x, w.y);
      if (d < bestD) { bestD = d; best = w; }
    }
    return best;
  }

  function gather() {
    if (player.gatherTimer > 0) return 0;
    const node = nearestNode(PLAYER.gatherRange);
    if (!node) return 0;
    player.gatherTimer = PLAYER.gatherCooldown;
    player.swing = 0.3;
    player.facing = Math.atan2(node.y - player.y, node.x - player.x);
    node.hits -= 1;
    const spec = NODE[['tree', 'rock', 'bush', 'mushroom', 'grass'][node.kind]];
    if (node.hits <= 0) {
      node.active = false;
      node.regrow = node.kind === KIND_BUSH || node.kind === KIND_MUSHROOM || node.kind === KIND_GRASS ? 9999 : 0;
      inv[spec.yield] += spec.amount;
      state.gathered += spec.amount;
      state.score += 2 * spec.amount;
      addFloat(node.x, node.y - 18, `+${spec.amount} ${spec.yield}`, '#f2ead8');
      return EVENT_GATHER;
    }
    addFloat(node.x, node.y - 18, '…', '#a8b39a');
    return EVENT_GATHER;
  }

  function canCraft(name) {
    const recipe = CRAFT[name];
    for (const k of Object.keys(recipe)) {
      if (k === 'label') continue;
      if (inv[k] < recipe[k]) return false;
    }
    return true;
  }

  function craft(name) {
    if (name === 'beacon' && state.beaconBuilt) { toast('Beacon already built — light it!'); return 0; }
    if (name === 'campfire' && fires.length >= 3) { toast('Three campfires is enough.'); return 0; }
    if (!canCraft(name)) { toast(`Need ${missingList(name)}`); return 0; }
    const recipe = CRAFT[name];
    for (const k of Object.keys(recipe)) {
      if (k === 'label') continue;
      inv[k] -= recipe[k];
    }
    if (name === 'campfire') {
      fires.push({ x: player.x + Math.cos(player.facing) * 34, y: player.y + Math.sin(player.facing) * 34, lit: true });
      toast('Campfire built — warmth and light.');
    } else if (name === 'torch') {
      inv.torches += 1;
      player.torchTime = FIRE.torchBurn;
      toast('Torch lit — 70 seconds of light.');
    } else if (name === 'bandage') {
      inv.bandages += 1;
      toast('Bandage crafted — press 3 to use it.');
    } else if (name === 'meal') {
      inv.meals += 1;
      toast('Meal cooked — press Q to eat.');
    } else if (name === 'beacon') {
      state.beaconBuilt = true;
      toast('Signal beacon built! Light it with a torch.');
    }
    state.score += 15;
    return EVENT_CRAFT;
  }

  function missingList(name) {
    const recipe = CRAFT[name];
    const parts = [];
    for (const k of Object.keys(recipe)) {
      if (k === 'label') continue;
      if (inv[k] < recipe[k]) parts.push(`${recipe[k] - inv[k]} more ${k}`);
    }
    return parts.join(', ');
  }

  function useBandage() {
    if (inv.bandages <= 0) { toast('No bandages — craft one (fiber x2).'); return 0; }
    if (player.health >= PLAYER.maxHealth) { toast('Already at full health.'); return 0; }
    inv.bandages -= 1;
    player.health = Math.min(PLAYER.maxHealth, player.health + NEEDS.bandageHeal);
    toast(`+${NEEDS.bandageHeal} health`);
    return EVENT_EAT;
  }

  function eat() {
    if (inv.meals > 0) {
      inv.meals -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + NEEDS.mealHunger);
      player.health = Math.min(PLAYER.maxHealth, player.health + NEEDS.mealHeal);
      toast('Ate a hot meal. Delicious.');
      return EVENT_EAT;
    }
    if (inv.berries > 0) {
      inv.berries -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + NEEDS.berryHunger);
      toast('Ate berries.');
      return EVENT_EAT;
    }
    if (inv.mushrooms > 0) {
      inv.mushrooms -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + NEEDS.mushroomHunger);
      toast('Ate mushrooms. Earthy.');
      return EVENT_EAT;
    }
    toast('Nothing to eat — gather berries or cook a meal.');
    return 0;
  }

  function attack() {
    if (player.attackTimer > 0) return 0;
    player.attackTimer = PLAYER.attackCooldown;
    player.swing = 0.3;
    const wolf = nearestWolf(PLAYER.attackRange);
    if (!wolf) return 0;
    const angle = Math.atan2(wolf.y - player.y, wolf.x - player.x);
    let diff = angle - player.facing;
    while (diff > Math.PI) diff -= TWO_PI;
    while (diff < -Math.PI) diff += TWO_PI;
    if (Math.abs(diff) > PLAYER.attackArc) return 0;
    wolf.hp -= WOLF.attackDamage;
    addFloat(wolf.x, wolf.y - 20, `-${WOLF.attackDamage}`, '#ff8c42');
    if (wolf.hp <= 0) {
      wolf.active = false;
      inv.meat += WOLF.meatDrop;
      state.wolvesDown += 1;
      state.score += 25;
      addFloat(wolf.x, wolf.y - 34, `+${WOLF.meatDrop} meat`, '#f2ead8');
      toast('Wolf driven off! It dropped meat.');
      return EVENT_WOLF_DOWN;
    }
    return EVENT_GATHER;
  }

  function lightBeacon() {
    if (!state.beaconBuilt || state.beaconLit) return 0;
    if (dist(player.x, player.y, beaconSite.x, beaconSite.y) > 90) return 0;
    if (player.torchTime <= 0 && fires.length === 0) { toast('You need a lit torch or a campfire to light the beacon.'); return 0; }
    state.beaconLit = true;
    state.won = true;
    state.score += 200 + (WIN_DAY - state.day) * 50;
    return EVENT_WIN;
  }

  function spawnWolf() {
    for (const w of wolves) {
      if (w.active) continue;
      const angle = random() * TWO_PI;
      const r = 420 + random() * 120;
      w.x = clamp(640 + Math.cos(angle) * r, 40, FIELD.width - 40);
      w.y = clamp(360 + Math.sin(angle) * r, 40, FIELD.height - 40);
      w.hp = WOLF.hp;
      w.biteTimer = 0;
      w.fade = 1;
      w.active = true;
      return;
    }
  }

  function nearFire() {
    for (const f of fires) {
      if (f.lit && dist(player.x, player.y, f.x, f.y) < FIRE.campfireRadius) return true;
    }
    return false;
  }

  /** One fixed step. `move` is {x, y} normalized, `actions` is a bit mask from input.js. */
  function step(dt, move, actions) {
    let events = 0;
    if (state.over || state.won) return events;
    state.elapsed += dt;

    // --- clock: day rolls over, bushes regrow at dawn ---
    const prevTime = state.timeOfDay;
    state.timeOfDay += dt / DAY_LENGTH;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      state.day += 1;
      events |= EVENT_DAY;
      for (const n of nodes) {
        if (!n.active && n.regrow > 0) { n.active = true; n.hits = n.maxHits; }
      }
      toast(`Day ${state.day} — the island wakes.`);
    }
    const night = isNight();
    if (!night && prevTime >= DAY_FRACTION) {
      // dawn: the wolves melt back into the treeline
      for (const w of wolves) if (w.active) w.fade = 0;
    }

    // --- movement ---
    const moving = move.x !== 0 || move.y !== 0;
    player.moving = moving;
    if (moving) {
      const len = Math.sqrt(move.x * move.x + move.y * move.y) || 1;
      player.x = clamp(player.x + (move.x / len) * PLAYER.speed * dt, 24, FIELD.width - 24);
      player.y = clamp(player.y + (move.y / len) * PLAYER.speed * dt, 24, FIELD.height - 24);
      player.facing = Math.atan2(move.y, move.x);
    }
    if (player.attackTimer > 0) player.attackTimer -= dt;
    if (player.gatherTimer > 0) player.gatherTimer -= dt;
    if (player.swing > 0) player.swing -= dt;
    if (player.hurtFlash > 0) player.hurtFlash -= dt;
    if (player.torchTime > 0) player.torchTime -= dt;

    // --- actions (bit mask from input) ---
    if (actions & 1) events |= gather();
    if (actions & 2) events |= attack();
    if (actions & 4) events |= eat();
    if (actions & 8) events |= useBandage();
    if (actions & 16) events |= craft('campfire');
    if (actions & 32) events |= craft('torch');
    if (actions & 64) events |= craft('meal');
    if (actions & 128) events |= craft('beacon');
    if (actions & 256) events |= lightBeacon();

    // --- wolves: spawn at night, hunt, bite, flee at dawn ---
    if (night) {
      state.wolfTimer -= dt;
      const want = Math.min(4, 1 + Math.floor(state.day / 2));
      let active = 0;
      for (const w of wolves) if (w.active) active += 1;
      if (state.wolfTimer <= 0 && active < want) {
        spawnWolf();
        state.wolfTimer = 7 + random() * 6;
        if (active === 0) toast('Something howls in the dark…');
      }
    }
    for (const w of wolves) {
      if (!w.active) continue;
      if (!night) {
        w.fade -= dt * 1.5;
        if (w.fade <= 0) { w.active = false; continue; }
      }
      const d = dist(w.x, w.y, player.x, player.y);
      const speed = night ? WOLF.speedNight : WOLF.speed;
      // Wolves fear fire: if the player stands inside a campfire's light, a wolf
      // will not cross into it — it circles the edge instead.
      let feared = null;
      for (const f of fires) {
        if (!f.lit) continue;
        const fd = dist(w.x, w.y, f.x, f.y);
        const pd = dist(player.x, player.y, f.x, f.y);
        if (pd < FIRE.campfireRadius && fd < FIRE.campfireRadius + 40) { feared = f; break; }
      }
      if (feared) {
        const fd = dist(w.x, w.y, feared.x, feared.y) || 1;
        const edge = FIRE.campfireRadius + 30;
        const tx = feared.x + ((w.x - feared.x) / fd) * edge;
        const ty = feared.y + ((w.y - feared.y) / fd) * edge;
        const tdx = tx - w.x;
        const tdy = ty - w.y;
        const td = Math.sqrt(tdx * tdx + tdy * tdy) || 1;
        w.x += (tdx / td) * speed * 0.6 * dt;
        w.y += (tdy / td) * speed * 0.6 * dt;
      } else if (d > 34) {
        w.x += ((player.x - w.x) / d) * speed * dt;
        w.y += ((player.y - w.y) / d) * speed * dt;
      }
      if (w.biteTimer > 0) w.biteTimer -= dt;
      if (d < 36 && w.biteTimer <= 0) {
        w.biteTimer = WOLF.biteCooldown;
        player.health -= WOLF.damage;
        player.hurtFlash = 0.5;
        events |= EVENT_HURT;
        addFloat(player.x, player.y - 26, `-${WOLF.damage}`, '#e5534b');
        if (player.health <= 0) {
          player.health = 0;
          state.over = true;
          state.overReason = 'torn apart by wolves';
        }
      }
    }

    // --- needs: hunger always drains; warmth drains at night outside light ---
    player.hunger = Math.max(0, player.hunger - NEEDS.hungerDrain * dt);
    if (player.hunger <= 0) {
      player.health -= NEEDS.hungerDamage * dt;
      if (player.health <= 0) {
        player.health = 0;
        state.over = true;
        state.overReason = 'starved on the island';
      }
    }
    if (night) {
      const warm = nearFire() || player.torchTime > 0;
      if (warm) player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + NEEDS.warmthRegenFire * dt);
      else player.warmth = Math.max(0, player.warmth - NEEDS.warmthDrainNight * dt);
      if (player.warmth <= 0) {
        player.health -= NEEDS.coldDamage * dt;
        if (player.health <= 0) {
          player.health = 0;
          state.over = true;
          state.overReason = 'froze in the dark';
        }
      }
    } else {
      player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + 3 * dt);
    }

    // --- floating labels and toasts age out ---
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      floats[i].life -= dt;
      floats[i].y -= 22 * dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }
    for (let i = toasts.length - 1; i >= 0; i -= 1) {
      toasts[i].life -= dt;
      if (toasts[i].life <= 0) toasts.splice(i, 1);
    }

    if (state.over) events |= EVENT_OVER;
    if (state.won) events |= EVENT_WIN;
    return events;
  }

  reset();
  return {
    state, reset, step, gather, craft, eat, useBandage, attack, lightBeacon,
    isNight, nearFire, canCraft, nearestNode, nearestWolf,
  };
}
