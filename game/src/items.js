// items.js — everything the survivor can hold, eat, swing or build, and the
// crafting recipes that turn gathered things into answers for the night.
//
// Items are plain data: a name, a one-line use, the colours its little canvas
// icon is drawn with, and flags the rest of the game reads (food value, tool
// power, what it builds). The Inventory is a fixed row of slots with stacks.

export const ITEMS = {
  wood:      { name: 'Ashwood Log',   kind: 'material', icon: ['#8a5a2b', '#6e4520'] },
  stone:     { name: 'River Stone',   kind: 'material', icon: ['#9a958c', '#6f6a61'] },
  fiber:     { name: 'Reed Fiber',    kind: 'material', icon: ['#b7a642', '#8f8130'] },
  berries:   { name: 'Emberberries',  kind: 'food', food: 18, icon: ['#c93a4a', '#8e2434'] },
  rawmeat:   { name: 'Raw Venison',   kind: 'food', food: 10, icon: ['#b3563f', '#7e3a2a'] },
  cookedmeat:{ name: 'Fire-Cooked Venison', kind: 'food', food: 45, icon: ['#8a4a22', '#5f3013'] },
  cindershard:{ name: 'Cinder Shard', kind: 'material', icon: ['#e0722a', '#8f3c10'] },
  axe:       { name: 'Stone Axe',     kind: 'tool', tool: 'axe', power: 2, icon: ['#9a958c', '#8a5a2b'] },
  pick:      { name: 'Stone Pick',    kind: 'tool', tool: 'pick', power: 2, icon: ['#8b877e', '#6e4520'] },
  torch:     { name: 'Torch',         kind: 'tool', tool: 'torch', light: 130, icon: ['#f2a541', '#8a5a2b'] },
  bandage:   { name: 'Reed Bandage',  kind: 'heal', heal: 35, icon: ['#e8e0cc', '#b7a642'] },
  campfireKit:  { name: 'Campfire Kit',  kind: 'build', builds: 'campfire', icon: ['#e0722a', '#8a5a2b'] },
  wallKit:      { name: 'Timber Wall',   kind: 'build', builds: 'wall', icon: ['#a5713a', '#6e4520'] },
  leanToKit:    { name: 'Lean-To Shelter', kind: 'build', builds: 'leanto', icon: ['#7d9b4e', '#8a5a2b'] },
};

// Crafting: what it costs, where it must be made ('anywhere' or standing near
// a lit campfire), and the line the crafting panel shows under the recipe.
export const RECIPES = [
  { makes: 'axe',         cost: { wood: 3, stone: 2, fiber: 1 }, where: 'anywhere', note: 'Chops trees twice as fast' },
  { makes: 'pick',        cost: { wood: 3, stone: 2 },           where: 'anywhere', note: 'Breaks rock twice as fast' },
  { makes: 'torch',       cost: { wood: 2, fiber: 1 },           where: 'anywhere', note: 'A carried circle of light at night' },
  { makes: 'bandage',     cost: { fiber: 3 },                    where: 'anywhere', note: 'Restores 35 health when used' },
  { makes: 'campfireKit', cost: { wood: 5, stone: 3 },           where: 'anywhere', note: 'Light, warmth, cooking — wolves keep back' },
  { makes: 'wallKit',     cost: { wood: 4 },                     where: 'anywhere', note: 'A timber wall that blocks teeth and claws' },
  { makes: 'leanToKit',   cost: { wood: 8, fiber: 4 },           where: 'anywhere', note: 'Sleep-warm shelter: restores warmth nearby' },
  { makes: 'cookedmeat',  cost: { rawmeat: 1 },                  where: 'campfire', note: 'Cook raw venison at a lit campfire' },
];

export class Inventory {
  constructor(slotCount = 24) {
    this.slots = new Array(slotCount).fill(null); // { id, count } or null
  }

  count(id) {
    let n = 0;
    for (const s of this.slots) if (s && s.id === id) n += s.count;
    return n;
  }

  has(cost) {
    return Object.entries(cost).every(([id, n]) => this.count(id) >= n);
  }

  // Add up to a full stack of 99 per slot; returns what did not fit.
  add(id, amount = 1) {
    for (const s of this.slots) {
      if (amount <= 0) break;
      if (s && s.id === id && s.count < 99) {
        const take = Math.min(99 - s.count, amount);
        s.count += take;
        amount -= take;
      }
    }
    for (let i = 0; i < this.slots.length && amount > 0; i++) {
      if (!this.slots[i]) {
        const take = Math.min(99, amount);
        this.slots[i] = { id, count: take };
        amount -= take;
      }
    }
    return amount;
  }

  remove(id, amount = 1) {
    for (let i = this.slots.length - 1; i >= 0 && amount > 0; i--) {
      const s = this.slots[i];
      if (s && s.id === id) {
        const take = Math.min(s.count, amount);
        s.count -= take;
        amount -= take;
        if (s.count <= 0) this.slots[i] = null;
      }
    }
  }

  pay(cost) {
    for (const [id, n] of Object.entries(cost)) this.remove(id, n);
  }

  // Use one of an item from a slot (eat, heal). Returns the item def or null.
  useSlot(index) {
    const s = this.slots[index];
    if (!s) return null;
    const def = ITEMS[s.id];
    if (def.kind !== 'food' && def.kind !== 'heal') return null;
    this.remove(s.id, 1);
    return def;
  }
}

// The six hotbar slots are simply the first six inventory slots; the number
// keys and the mouse wheel pick among them.
export const HOTBAR_SIZE = 6;
