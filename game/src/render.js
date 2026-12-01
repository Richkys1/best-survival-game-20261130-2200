// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Everything is drawn with flat
// canvas shapes — no image assets — so the game loads with zero network requests.
import { DAY_FRACTION, FIELD, FIRE, FONT, PALETTE, PLAYER } from './config.js';
import { KIND_BUSH, KIND_GRASS, KIND_MUSHROOM, KIND_ROCK, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };
const BAR = { w: 150, h: 14 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dayLabel = cachedLabel('Day ');
  const scoreLabel = cachedLabel('Score ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  // World-space point from a screen-space mouse position (for aiming).
  function toWorld(sx, sy) {
    const rect = canvas.getBoundingClientRect();
    const px = (sx - rect.left) * (canvas.width / rect.width);
    const py = (sy - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mown patches and dirt clearings.
    for (const d of state.decor) {
      context.fillStyle = d.shade < 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
      context.beginPath();
      context.ellipse(d.x, d.y, d.r * 3.2, d.r * 2.1, 0, 0, Math.PI * 2);
      context.fill();
    }
    // The pond, north-east.
    context.fillStyle = PALETTE.pondDeep;
    context.beginPath();
    context.ellipse(state.pond.x, state.pond.y, state.pond.rx, state.pond.ry, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.pond;
    context.beginPath();
    context.ellipse(state.pond.x, state.pond.y, state.pond.rx - 12, state.pond.ry - 9, 0, 0, Math.PI * 2);
    context.fill();
    // The spawn clearing: packed dirt where Asha washed up.
    context.fillStyle = PALETTE.dirt;
    context.beginPath();
    context.ellipse(640, 560, 86, 52, 0, 0, Math.PI * 2);
    context.fill();
    // The beacon site: a stone circle at the north edge.
    context.strokeStyle = PALETTE.rockDark;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(state.beaconSite.x, state.beaconSite.y, 34, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.dirt;
    context.beginPath();
    context.arc(state.beaconSite.x, state.beaconSite.y, 28, 0, Math.PI * 2);
    context.fill();
  }

  function drawNode(node, t) {
    if (!node.active) return;
    const sway = Math.sin(t * 1.4 + node.x * 0.05) * 2;
    if (node.kind === KIND_TREE) {
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(node.x - 5, node.y - 6, 10, 26);
      circle(node.x + sway, node.y - 22, 24, PALETTE.treeLeaf);
      circle(node.x - 14 + sway, node.y - 8, 17, PALETTE.treeLeaf2);
      circle(node.x + 15 + sway, node.y - 10, 16, PALETTE.treeLeaf2);
      if (node.hits < node.maxHits) {
        context.fillStyle = PALETTE.text;
        context.font = `bold 13px ${FONT}`;
        context.textAlign = 'center';
        context.fillText(`${node.hits}/${node.maxHits}`, node.x, node.y - 48);
      }
    } else if (node.kind === KIND_ROCK) {
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.moveTo(node.x - 20, node.y + 10);
      context.lineTo(node.x - 12, node.y - 14);
      context.lineTo(node.x + 10, node.y - 18);
      context.lineTo(node.x + 22, node.y + 8);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(node.x - 14, node.y + 8);
      context.lineTo(node.x - 8, node.y - 10);
      context.lineTo(node.x + 8, node.y - 12);
      context.lineTo(node.x + 16, node.y + 6);
      context.closePath();
      context.fill();
    } else if (node.kind === KIND_BUSH) {
      circle(node.x - 10, node.y, 13, PALETTE.treeLeaf2);
      circle(node.x + 10, node.y - 4, 13, PALETTE.treeLeaf);
      circle(node.x, node.y - 12, 12, PALETTE.treeLeaf2);
      circle(node.x - 8, node.y - 8, 4, PALETTE.berry);
      circle(node.x + 9, node.y - 2, 4, PALETTE.berry);
      circle(node.x + 2, node.y - 14, 4, PALETTE.berry);
    } else if (node.kind === KIND_MUSHROOM) {
      context.fillStyle = '#e8dcc0';
      context.fillRect(node.x - 2, node.y - 4, 4, 10);
      context.fillStyle = PALETTE.mushroomCap;
      context.beginPath();
      context.arc(node.x, node.y - 4, 9, Math.PI, 0);
      context.fill();
      context.fillStyle = '#fff';
      circle(node.x - 3, node.y - 8, 1.6, '#fff');
      circle(node.x + 4, node.y - 6, 1.4, '#fff');
    } else if (node.kind === KIND_GRASS) {
      context.strokeStyle = PALETTE.grassLight;
      context.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(node.x + i * 7, node.y + 6);
        context.quadraticCurveTo(node.x + i * 7 + sway, node.y - 8, node.x + i * 9, node.y - 14);
        context.stroke();
      }
    }
  }

  function drawFire(x, y, radius, t, big) {
    const flick = 1 + Math.sin(t * 9 + x) * 0.12 + Math.sin(t * 23 + y) * 0.06;
    const glow = context.createRadialGradient(x, y, 6, x, y, radius * flick);
    glow.addColorStop(0, 'rgba(255, 210, 63, 0.55)');
    glow.addColorStop(0.55, 'rgba(255, 123, 47, 0.22)');
    glow.addColorStop(1, 'rgba(255, 123, 47, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, radius * flick, 0, Math.PI * 2);
    context.fill();
    // Stone ring.
    context.fillStyle = PALETTE.rock;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      circle(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 5, PALETTE.rock);
    }
    // Flame: three stacked teardrops, animated.
    const h = (big ? 34 : 24) * flick;
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.moveTo(x - 11, y + 4);
    context.quadraticCurveTo(x - 8, y - h * 0.7, x, y - h);
    context.quadraticCurveTo(x + 8, y - h * 0.7, x + 11, y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(x - 7, y + 4);
    context.quadraticCurveTo(x - 5, y - h * 0.55, x, y - h * 0.75);
    context.quadraticCurveTo(x + 5, y - h * 0.55, x + 7, y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.ellipse(x, y - 2, 4, h * 0.32, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawBeacon(state, t) {
    const b = state.beaconSite;
    if (!state.beaconBuilt) {
      text('SIGNAL BEACON SITE', b.x, b.y + 54, 14, PALETTE.muted, 'center');
      return;
    }
    // A stacked-log pyre on the stone circle.
    context.fillStyle = PALETTE.treeTrunk;
    context.fillRect(b.x - 20, b.y - 8, 40, 7);
    context.fillRect(b.x - 16, b.y - 16, 32, 7);
    context.fillRect(b.x - 11, b.y - 24, 22, 7);
    if (state.beaconLit) {
      drawFire(b.x, b.y - 26, 150, t, true);
    } else {
      text('BEACON READY — press F nearby to light it', b.x, b.y - 44, 14, PALETTE.text, 'center');
    }
  }

  function drawPlayer(state, t) {
    const p = state.player;
    const blink = p.hurtFlash > 0 && Math.floor(p.hurtFlash * 12) % 2 === 0;
    if (!blink) {
      // Torch glow follows the player while it burns.
      if (p.torchTime > 0) {
        const glow = context.createRadialGradient(p.x, p.y, 8, p.x, p.y, FIRE.torchRadius);
        glow.addColorStop(0, 'rgba(255, 190, 80, 0.4)');
        glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
        context.fillStyle = glow;
        context.beginPath();
        context.arc(p.x, p.y, FIRE.torchRadius, 0, Math.PI * 2);
        context.fill();
      }
      // Shadow, cloak, head, spear.
      context.fillStyle = 'rgba(0,0,0,0.3)';
      context.beginPath();
      context.ellipse(p.x, p.y + 13, 15, 6, 0, 0, Math.PI * 2);
      context.fill();
      const bob = p.moving ? Math.sin(t * 12) * 2 : 0;
      context.fillStyle = PALETTE.playerCloak;
      context.beginPath();
      context.arc(p.x, p.y + bob, PLAYER.radius, 0, Math.PI * 2);
      context.fill();
      circle(p.x, p.y - 4 + bob, 9, '#e8c39a');
      context.fillStyle = '#5a3a22';
      context.beginPath();
      context.arc(p.x, p.y - 7 + bob, 9, Math.PI, 0);
      context.fill();
      // Spear points where the player faces; it sweeps when attacking.
      const swing = p.swing > 0 ? Math.sin((0.3 - p.swing) / 0.3 * Math.PI) * 1.1 : 0;
      const a = p.facing + swing;
      context.strokeStyle = '#c9a86a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10 + bob);
      context.lineTo(p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 30 + bob);
      context.stroke();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(p.x + Math.cos(a) * 36, p.y + Math.sin(a) * 36 + bob);
      context.lineTo(p.x + Math.cos(a + 0.5) * 28, p.y + Math.sin(a + 0.5) * 28 + bob);
      context.lineTo(p.x + Math.cos(a - 0.5) * 28, p.y + Math.sin(a - 0.5) * 28 + bob);
      context.closePath();
      context.fill();
    }
  }

  function drawWolf(wolf, t, night) {
    const bob = Math.sin(t * 10 + wolf.x) * 1.5;
    context.globalAlpha = wolf.fade < 1 ? Math.max(0, wolf.fade) : 1;
    // At night the wolf is a dark shape in the dark: a faint moonlit rim and a
    // soft glow keep its silhouette readable.
    if (night) {
      const rim = context.createRadialGradient(wolf.x, wolf.y, 4, wolf.x, wolf.y, 48);
      rim.addColorStop(0, 'rgba(170, 180, 235, 0.38)');
      rim.addColorStop(1, 'rgba(170, 180, 235, 0)');
      context.fillStyle = rim;
      context.beginPath();
      context.arc(wolf.x, wolf.y, 48, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(wolf.x, wolf.y + 11, 14, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = night ? '#7a7a92' : PALETTE.wolf;
    context.beginPath();
    context.ellipse(wolf.x, wolf.y + bob, 18, 11, 0, 0, Math.PI * 2);
    context.fill();
    circle(wolf.x + 16, wolf.y - 4 + bob, 9, PALETTE.wolf);
    // Ears and glowing eyes.
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(wolf.x + 10, wolf.y - 10 + bob);
    context.lineTo(wolf.x + 13, wolf.y - 18 + bob);
    context.lineTo(wolf.x + 17, wolf.y - 10 + bob);
    context.closePath();
    context.fill();
    circle(wolf.x + 19, wolf.y - 6 + bob, 3.2, '#ffd23f');
    circle(wolf.x + 22, wolf.y - 3 + bob, 2.8, '#ffd23f');
    context.fillStyle = 'rgba(255, 210, 63, 0.35)';
    context.beginPath();
    context.arc(wolf.x + 20, wolf.y - 4 + bob, 7, 0, Math.PI * 2);
    context.fill();
    // Health bar when hurt.
    if (wolf.hp < 50) {
      context.fillStyle = '#222';
      context.fillRect(wolf.x - 16, wolf.y - 26, 32, 5);
      context.fillStyle = PALETTE.health;
      context.fillRect(wolf.x - 16, wolf.y - 26, 32 * (wolf.hp / 50), 5);
    }
    context.globalAlpha = 1;
  }

  function nightFactor(state) {
    if (state.timeOfDay < DAY_FRACTION) return 0;
    const p = (state.timeOfDay - DAY_FRACTION) / (1 - DAY_FRACTION);
    return Math.min(1, Math.min(p, 1 - p) * 4 + 0.25);
  }

  function drawNight(state, t) {
    const dark = nightFactor(state);
    if (dark <= 0) return;
    // A dark overlay with radial holes cut where light falls.
    const off = document.createElement('canvas');
    off.width = FIELD.width;
    off.height = FIELD.height;
    const octx = off.getContext('2d');
    octx.fillStyle = `rgba(8, 12, 34, ${0.82 * dark})`;
    octx.fillRect(0, 0, FIELD.width, FIELD.height);
    octx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const p = state.player;
    if (p.torchTime > 0) holes.push([p.x, p.y, FIRE.torchRadius]);
    for (const f of state.fires) if (f.lit) holes.push([f.x, f.y, FIRE.campfireRadius]);
    if (state.beaconLit) holes.push([state.beaconSite.x, state.beaconSite.y - 26, 150]);
    for (const [x, y, r] of holes) {
      const g = octx.createRadialGradient(x, y, 6, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = g;
      octx.beginPath();
      octx.arc(x, y, r, 0, Math.PI * 2);
      octx.fill();
    }
    context.drawImage(off, 0, 0);
    // Moon and stars.
    if (dark > 0.4) {
      circle(1120, 215, 22, '#f2ead8');
      circle(1112, 211, 18, 'rgba(8,12,34,0.5)');
      context.fillStyle = '#fff';
      for (let i = 0; i < 24; i += 1) {
        const sx = (i * 173) % FIELD.width;
        const sy = (i * 97) % 260;
        context.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + i);
        context.fillRect(sx, sy, 2, 2);
      }
      context.globalAlpha = 1;
    }
  }

  function bar(x, y, w, h, frac, color, label) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x - 2, y - 2, w + 4, h + 4);
    context.fillStyle = '#333';
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, w * frac), h);
    text(label, x + w + 8, y + h - 2, 13, PALETTE.text, 'left');
  }

  function drawHud(state) {
    const p = state.player;
    // Top-left: the three needs.
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(12, 10, 250, 84);
    bar(24, 20, BAR.w, BAR.h, p.health / PLAYER.maxHealth, PALETTE.health, `♥ ${Math.ceil(p.health)}`);
    bar(24, 44, BAR.w, BAR.h, p.hunger / PLAYER.maxHunger, PALETTE.hunger, `🍖 ${Math.ceil(p.hunger)}`);
    bar(24, 68, BAR.w, BAR.h, p.warmth / PLAYER.maxWarmth, PALETTE.warmth, `🔥 ${Math.ceil(p.warmth)}`);
    // Top-right: day, time dial and score.
    const night = state.timeOfDay >= DAY_FRACTION;
    text(dayLabel(state.day), FIELD.width - 24, 34, 26, PALETTE.text, 'right');
    text(night ? '🌙 Night — stay near fire' : '☀️ Day — gather and build', FIELD.width - 24, 62, 16, night ? '#9db4e8' : PALETTE.day, 'right');
    text(scoreLabel(state.score), FIELD.width - 24, 88, 16, PALETTE.muted, 'right');
    // Time dial: a small arc showing the day's progress.
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(FIELD.width - 150, 130, 18, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = night ? '#9db4e8' : PALETTE.day;
    context.beginPath();
    context.arc(FIELD.width - 150 + Math.cos(state.timeOfDay * Math.PI * 2 - Math.PI / 2) * 18, 130 + Math.sin(state.timeOfDay * Math.PI * 2 - Math.PI / 2) * 18, 6, 0, Math.PI * 2);
    context.fill();
    // Bottom: inventory strip + craft hints.
    const inv = state.inv;
    const items = [
      ['🪵', inv.wood, 'wood'], ['🪨', inv.stone, 'stone'], ['🌾', inv.fiber, 'fiber'],
      ['🫐', inv.berries, 'berries'], ['🍄', inv.mushrooms, 'mush.'], ['🍖', inv.meat, 'meat'],
      ['🍲', inv.meals, 'meals'], ['🩹', inv.bandages, 'band.'], ['🔥', inv.torches, 'torch'],
    ];
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(12, FIELD.height - 58, 560, 46);
    let x = 28;
    for (const [icon, count, name] of items) {
      text(icon, x, FIELD.height - 24, 18, PALETTE.text, 'left');
      text(String(count), x + 24, FIELD.height - 24, 15, count > 0 ? PALETTE.text : PALETTE.muted, 'left');
      x += 60;
    }
    text('E gather · Space attack · Q eat · 1 campfire · 2 torch · 3 bandage · 4 cook · 5 beacon · F light beacon', FIELD.width - 24, FIELD.height - 24, 13, PALETTE.muted, 'right');
    // Toasts, above the inventory.
    context.textBaseline = 'alphabetic';
    let ty = FIELD.height - 72;
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      const toast = state.toasts[i];
      context.globalAlpha = Math.min(1, toast.life);
      text(toast.text, FIELD.width / 2, ty, 16, PALETTE.text, 'center');
      ty -= 24;
    }
    context.globalAlpha = 1;
    // Floating labels.
    for (const f of state.floats) {
      context.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y, 15, f.color, 'center');
    }
    context.globalAlpha = 1;
    // Objective line, top centre.
    const goal = state.beaconLit
      ? 'Beacon lit — rescue is coming!'
      : state.beaconBuilt
        ? 'Light the beacon (F) — you need a torch or a campfire'
        : `Survive to Day ${5} — build the signal beacon (5: 12 wood + 6 stone)`;
    text(goal, FIELD.width / 2, 30, 15, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.day, 'center');
  }

  const TITLE_LINES = [
    'Stranded on a wild island. Five days until rescue.',
    'Gather wood, stone and food by day. Build a campfire,',
    'craft a torch, and keep the wolves — and the cold — away.',
    'Raise the signal beacon on the north shore to go home.',
    '',
    'Move: WASD / arrows · Gather: E · Attack: Space / click',
    'Eat: Q · Craft: 1 campfire · 2 torch · 3 bandage · 4 cook · 5 beacon',
  ];
  const PAUSED_LINES = ['The island waits for you.'];
  const WIN_LINES = ['', '', ''];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the island, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, t) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGround(state);
    // Draw order: nodes, beacon, fires, player (sorted by y for depth).
    const drawables = [];
    for (const n of state.nodes) drawables.push({ y: n.y, fn: () => drawNode(n, t) });
    for (const f of state.fires) drawables.push({ y: f.y, fn: () => drawFire(f.x, f.y, FIRE.campfireRadius, t, false) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state, t) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawBeacon(state, t);
    drawNight(state, t);
    // Wolves hunt in the dark: drawn over the night overlay, moonlit, so the
    // threat on screen reads at a glance.
    for (const w of state.wolves) if (w.active) drawWolf(w, t, state.timeOfDay >= DAY_FRACTION);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERFALL', TITLE_LINES, 'Press Space or click to begin');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_WIN) {
      WIN_LINES[0] = `You survived ${state.day} day${state.day === 1 ? '' : 's'} on the island.`;
      WIN_LINES[1] = `Score ${state.score}  ·  Best ${best}`;
      WIN_LINES[2] = state.day < 5 ? 'The beacon called the rescue boat early — a fast escape!' : 'Five days, and the boat came at dawn.';
      drawPanel('RESCUED!', WIN_LINES, 'Press Space to play again');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = `Asha ${state.overReason}.`;
      OVER_LINES[1] = `Survived ${state.day} day${state.day === 1 ? '' : 's'}  ·  Score ${state.score}  ·  Best ${best}`;
      OVER_LINES[2] = 'The island keeps its secrets.';
      drawPanel('The island wins', OVER_LINES, 'Press Space to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toWorld };
}
