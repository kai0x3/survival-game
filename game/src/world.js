// world.js — the Ashwood itself: a tile world grown from a seed, with five
// biomes (meadow, pinewood, reed marsh, stone hills and the burnt ashfield),
// harvestable things standing on it (trees, rocks, berry thickets, reeds),
// and the structures the survivor builds (campfires, timber walls, lean-tos).
//
// The world is data only: tiles say what the ground is, objects say what
// stands on a tile and how many hits it takes. Rendering lives in render.js,
// gathering and building change the lists here.

import { mulberry32, randInt, ValueNoise } from './rng.js';

export const TILE = 32;
export const WORLD_W = 130;
export const WORLD_H = 130;

// Ground kinds. `walk` says whether the survivor (and deer) can cross it.
export const GROUND = {
  grass:  { walk: true,  base: '#4d7a3d', fleck: '#598c46' },
  meadow: { walk: true,  base: '#63914a', fleck: '#71a355' },
  sand:   { walk: true,  base: '#c2ab72', fleck: '#cfba83' },
  water:  { walk: false, base: '#2e5f74', fleck: '#38748c' },
  marsh:  { walk: true,  base: '#3f6b4f', fleck: '#4a7a5b' },
  rock:   { walk: true,  base: '#7b756a', fleck: '#8a8478' },
  ash:    { walk: true,  base: '#57504a', fleck: '#665e55' },
  ashdeep:{ walk: true,  base: '#403a35', fleck: '#4c453f' },
};

// Standing things that can be gathered. `tool` is the tool that speeds the
// harvest ('hand' speed otherwise), `drops` what falls when it breaks.
export const OBJECT_KINDS = {
  pine:    { hp: 5, tool: 'axe',  drops: { wood: 3 },          name: 'Pine' },
  oak:     { hp: 6, tool: 'axe',  drops: { wood: 4 },          name: 'Oak' },
  rock:    { hp: 5, tool: 'pick', drops: { stone: 3 },         name: 'Boulder' },
  cinderrock: { hp: 6, tool: 'pick', drops: { stone: 2, cindershard: 1 }, name: 'Cinder Rock' },
  berrybush:  { hp: 2, tool: 'hand', drops: { berries: 3 },    name: 'Berry Thicket', regrow: 90 },
  reeds:      { hp: 1, tool: 'hand', drops: { fiber: 2 },      name: 'Reeds' },
};

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.rng = mulberry32(seed * 7919 + 13);
    this.tiles = new Uint8Array(WORLD_W * WORLD_H); // index into GROUND_KEYS
    this.objects = [];   // { kind, tx, ty, hp, maxHp, regrowAt }
    this.structures = []; // { kind: 'campfire'|'wall'|'leanto', x, y, lit }
    this.objectAtTile = new Map();
    this.generate();
  }

  idx(tx, ty) { return ty * WORLD_W + tx; }
  inBounds(tx, ty) { return tx >= 0 && ty >= 0 && tx < WORLD_W && ty < WORLD_H; }

  groundAt(tx, ty) {
    if (!this.inBounds(tx, ty)) return 'water';
    return GROUND_KEYS[this.tiles[this.idx(tx, ty)]];
  }

  groundAtPx(x, y) {
    return this.groundAt(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  isWalkablePx(x, y) {
    const g = GROUND[this.groundAtPx(x, y)];
    return g.walk;
  }

  generate() {
    const elev = new ValueNoise(this.seed + 101, 14);
    const moist = new ValueNoise(this.seed + 202, 11);
    const ashNoise = new ValueNoise(this.seed + 303, 18);
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;

    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const e = elev.fbm(tx, ty);
        const m = moist.fbm(tx, ty);
        // The ashfield: a burnt scar south-east of the centre.
        const ashDist = Math.hypot(tx - cx - 26, ty - cy - 24) / 30;
        const ashness = ashNoise.fbm(tx, ty) * 0.5 + (1 - ashDist) * 0.8;
        let g;
        if (e < 0.335) g = 'water';
        else if (e < 0.365) g = m > 0.55 ? 'marsh' : 'sand';
        else if (ashness > 0.72) g = 'ashdeep';
        else if (ashness > 0.58) g = 'ash';
        else if (e > 0.68) g = 'rock';
        else if (m > 0.58) g = 'grass';
        else g = 'meadow';
        this.tiles[this.idx(tx, ty)] = GROUND_KEYS.indexOf(g);
      }
    }
    // A guaranteed meadow clearing at the centre to wake up in.
    for (let ty = cy - 4; ty <= cy + 4; ty++) {
      for (let tx = cx - 4; tx <= cx + 4; tx++) {
        if (Math.hypot(tx - cx, ty - cy) < 4.5) this.tiles[this.idx(tx, ty)] = GROUND_KEYS.indexOf('meadow');
      }
    }
    this.scatterObjects(elev, moist);
    this.spawn = { x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE };
  }

  scatterObjects(elev, moist) {
    const rng = this.rng;
    for (let ty = 2; ty < WORLD_H - 2; ty++) {
      for (let tx = 2; tx < WORLD_W - 2; tx++) {
        const g = this.groundAt(tx, ty);
        const nearSpawn = Math.hypot(tx - WORLD_W / 2, ty - WORLD_H / 2) < 3;
        if (nearSpawn) continue;
        const r = rng();
        let kind = null;
        if ((g === 'grass' || g === 'meadow') && moist.fbm(tx, ty) > 0.52 && r < 0.16) kind = rng() < 0.6 ? 'pine' : 'oak';
        else if (g === 'meadow' && r < 0.045) kind = 'berrybush';
        else if (g === 'grass' && r < 0.03) kind = 'berrybush';
        else if (g === 'marsh' && r < 0.14) kind = 'reeds';
        else if ((g === 'rock') && r < 0.13) kind = 'rock';
        else if ((g === 'ash' || g === 'ashdeep') && r < 0.09) kind = 'cinderrock';
        else if (g === 'ash' && r < 0.05) kind = 'pine'; // burnt pines at the scar's edge
        if (kind) this.addObject(kind, tx, ty);
      }
    }
  }

  addObject(kind, tx, ty) {
    const def = OBJECT_KINDS[kind];
    const obj = { kind, tx, ty, hp: def.hp, maxHp: def.hp, regrowAt: 0, burnt: kind === 'pine' && this.groundAt(tx, ty).startsWith('ash') };
    this.objects.push(obj);
    this.objectAtTile.set(tx + ',' + ty, obj);
    return obj;
  }

  objectAt(tx, ty) {
    return this.objectAtTile.get(tx + ',' + ty) ?? null;
  }

  // Remove a harvested object; berry thickets regrow after a while.
  harvestObject(obj, now) {
    const def = OBJECT_KINDS[obj.kind];
    if (def.regrow) {
      obj.hp = 0;
      obj.regrowAt = now + def.regrow;
    } else {
      this.objectAtTile.delete(obj.tx + ',' + obj.ty);
      this.objects.splice(this.objects.indexOf(obj), 1);
    }
  }

  updateRegrowth(now) {
    for (const obj of this.objects) {
      if (obj.hp <= 0 && obj.regrowAt && now >= obj.regrowAt) {
        obj.hp = obj.maxHp;
        obj.regrowAt = 0;
      }
    }
  }

  // Structures block movement in a small radius (walls and lean-tos) and the
  // campfire keeps a warm, lit circle that wolves will not enter.
  structureAt(x, y) {
    for (const s of this.structures) {
      if (Math.hypot(s.x - x, s.y - y) < 15) return s;
    }
    return null;
  }

  addStructure(kind, x, y) {
    const s = { kind, x, y, lit: kind === 'campfire', builtAt: 0 };
    this.structures.push(s);
    return s;
  }

  nearestCampfire(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const s of this.structures) {
      if (s.kind !== 'campfire') continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  // Random walkable spot near a point, used to spawn creatures off-screen.
  randomWalkableNear(rng, x, y, minDist, maxDist) {
    for (let tries = 0; tries < 24; tries++) {
      const a = rng() * Math.PI * 2;
      const d = minDist + rng() * (maxDist - minDist);
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d;
      if (px < TILE || py < TILE || px > (WORLD_W - 1) * TILE || py > (WORLD_H - 1) * TILE) continue;
      if (this.isWalkablePx(px, py) && !this.structureAt(px, py)) return { x: px, y: py };
    }
    return null;
  }
}

export const GROUND_KEYS = Object.keys(GROUND);
