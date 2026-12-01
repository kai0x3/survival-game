// player.js — the survivor: a castaway of the Ashwood with three draining
// gauges (health, hunger, warmth), a swing of whatever tool is in hand, and
// the needs that drive the whole game: eat before hunger empties, stay warm
// through the night, and never be caught far from firelight after dark.

import { Inventory, ITEMS } from './items.js';

export const DAY_LENGTH = 260; // seconds for one full day-night cycle
export const DAY_START = 0.3;  // the run begins mid-morning

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 12;
    this.speed = 138;
    this.face = 0; // radians, toward the mouse
    this.health = 100;
    this.hunger = 100;
    this.warmth = 100;
    this.inventory = new Inventory(24);
    this.selected = 0; // hotbar selection
    this.swingAt = -9; // last swing time (game seconds)
    this.hurtAt = -9;
    this.stepPhase = 0;
    this.moving = false;
    this.dead = false;
    this.stats = { gathered: 0, crafted: 0, built: 0, kills: 0, eaten: 0 };
  }

  // Hunger drains steadily and faster while sprinting; warmth drains in the
  // cold (night, rain, deep water's edge) and returns near fire or shelter.
  // An empty hunger or a frozen body both eat into health.
  updateNeeds(dt, env) {
    const hungerRate = env.sprinting ? 0.62 : 0.38;
    this.hunger = Math.max(0, this.hunger - hungerRate * dt);

    let warmthRate = 0;
    if (env.nearFire) warmthRate = +14;
    else if (env.nearShelter) warmthRate = +7;
    else if (env.night) warmthRate = env.raining ? -1.5 : -0.9;
    else if (env.raining) warmthRate = -0.8;
    else warmthRate = +1.2; // daylight slowly warms
    this.warmth = clamp(this.warmth + warmthRate * dt, 0, 100);

    let healthRate = 0;
    if (this.hunger <= 0) healthRate -= 2.2;
    if (this.warmth <= 0) healthRate -= 2.6;
    if (this.hunger > 55 && this.warmth > 30 && this.health > 0) healthRate += 0.55; // slow recovery when fed and warm
    this.health = clamp(this.health + healthRate * dt, 0, 100);
    if (this.health <= 0) this.dead = true;
  }

  hurt(amount, now) {
    this.health = Math.max(0, this.health - amount);
    this.hurtAt = now;
    if (this.health <= 0) this.dead = true;
  }

  heal(amount) {
    this.health = clamp(this.health + amount, 0, 100);
  }

  eat(def) {
    this.hunger = clamp(this.hunger + (def.food ?? 0), 0, 100);
    this.stats.eaten++;
  }

  // The tool in hand: the selected hotbar item if it is a tool, else hands.
  toolInHand() {
    const slot = this.inventory.slots[this.selected];
    if (slot && ITEMS[slot.id].kind === 'tool') return ITEMS[slot.id];
    // Fall back to any owned axe/pick so a swing still uses the best tool.
    return null;
  }

  bestToolFor(objectKind) {
    const need = { pine: 'axe', oak: 'axe', rock: 'pick', cinderrock: 'pick' }[objectKind];
    if (!need) return 1;
    const id = need === 'axe' ? 'axe' : 'pick';
    return this.inventory.count(id) > 0 ? ITEMS[id].power : 1;
  }

  swingReady(now) {
    return now - this.swingAt >= 0.38;
  }

  // A light to carry: a torch in the inventory pushes back the dark a little.
  carriedLight() {
    return this.inventory.count('torch') > 0 ? ITEMS.torch.light : 0;
  }
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Game clock: t is seconds since the run started; the sun's place is a
// fraction of the cycle — 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight.
export function sunPhase(t) {
  return (DAY_START + t / DAY_LENGTH) % 1;
}

export function isNight(t) {
  const p = sunPhase(t);
  return p > 0.56 || p < 0.06;
}

// Darkness 0 (full day) .. 1 (deepest night), smooth through dawn and dusk.
export function darkness(t) {
  const p = sunPhase(t);
  if (p < 0.06) return 1 - p / 0.06 * 0.4;         // early dawn, still dark
  if (p < 0.14) return 0.6 - (p - 0.06) / 0.08 * 0.6; // dawn brightens
  if (p < 0.44) return 0;                          // day
  if (p < 0.56) return (p - 0.44) / 0.12;          // dusk falls
  return 1;                                        // night
}

export function dayCount(t) {
  return Math.floor(DAY_START + t / DAY_LENGTH) + 1;
}
