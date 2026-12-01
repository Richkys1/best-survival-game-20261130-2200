// The screenshot scenes behind ?shot=start|gather|night|win. Each one plays the real
// rules forward from a fresh world with a scripted autopilot, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN, KIND_TREE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Walk toward (tx, ty) one step; returns the movement vector. */
function seek(state, tx, ty) {
  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 8) return { x: 0, y: 0 };
  return { x: dx / d, y: dy / d };
}

/** The nearest active tree to the player. */
function nearestTree(state) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (!n.active || n.kind !== KIND_TREE) continue;
    const dx = n.x - state.player.x;
    const dy = n.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/**
 * Set `world` to the named scene (start, gather, night or win; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name !== 'gather' && name !== 'night' && name !== 'win') {
    // Title over a quiet morning: let the world idle so nodes and the pond show.
    for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, 0);
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'gather') {
    // Day 1, mid-morning: walk to the nearest tree and chop it down, then the next,
    // so the HUD shows real inventory and a fresh "+2 wood" label.
    let tree = nearestTree(state);
    let steps = 0;
    while (steps < 40 / STEP) {
      steps += 1;
      if (!tree) {
        if (state.inv.wood >= 6) break;
        tree = nearestTree(state);
        if (!tree) break;
      }
      let move = { x: 0, y: 0 };
      let actions = 0;
      move = seek(state, tree.x, tree.y);
      const dx = tree.x - state.player.x;
      const dy = tree.y - state.player.y;
      if (dx * dx + dy * dy < 62 * 62) actions = 1; // gather
      world.step(STEP, move, actions);
      if (!tree.active) tree = null;
    }
    // Step a few frames so the "+2 wood" label is mid-float.
    for (let i = 0; i < 12; i += 1) world.step(STEP, { x: 0, y: 0 }, 0);
    return { screen: SCREEN_PLAY, best: state.score };
  }

  if (name === 'night') {
    // Fast-forward to the first night with a campfire lit and a torch in hand,
    // then let two wolves close in while the fire glows.
    world.state.inv.wood = 10;
    world.state.inv.stone = 6;
    world.step(STEP, { x: 0, y: 0 }, 16); // craft campfire (action 16)
    world.state.inv.wood = 4;
    world.state.inv.fiber = 2;
    world.step(STEP, { x: 0, y: 0 }, 32); // craft torch (action 32)
    state.timeOfDay = 0.66; // just after dusk
    let steps = 0;
    while (steps < 14 / STEP) {
      steps += 1;
      const ev = world.step(STEP, { x: 0, y: 0 }, 0);
      if (ev & EVENT_OVER) break;
      const active = state.wolves.filter((w) => w.active).length;
      if (active >= 2) break;
    }
    // Let the wolves close in until one is circling the fire's edge, so the
    // threat reads in the frame.
    let close = 0;
    for (let i = 0; i < 600 && close === 0; i += 1) {
      world.step(STEP, { x: 0, y: 0 }, 0);
      for (const w of state.wolves) {
        if (!w.active) continue;
        const dx = w.x - state.player.x;
        const dy = w.y - state.player.y;
        if (dx * dx + dy * dy < 250 * 250) close += 1;
      }
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }

  // win: day 5 at dawn, the beacon lit, rescue on its way.
  state.day = 5;
  state.timeOfDay = 0.02;
  state.beaconBuilt = true;
  state.beaconLit = true;
  state.won = true;
  state.inv.wood = 8;
  state.inv.stone = 4;
  state.inv.meals = 2;
  state.score = 640;
  world.state.player.x = 760;
  world.state.player.y = 140;
  world.state.player.facing = Math.atan2(92 - 140, 640 - 760);
  for (let i = 0; i < 30; i += 1) world.step(STEP, { x: 0, y: 0 }, 0);
  return { screen: SCREEN_WIN, best: 640 };
}
