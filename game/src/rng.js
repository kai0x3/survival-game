// rng.js — a small seeded random number generator and value-noise helpers.
// The Ashwood is grown from one seed, so every visit to a seed grows the same
// world: the same lakes, pine stands, berry thickets and ash fields.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Smooth value noise over a grid of random lattice points, bilinearly
// interpolated with a smoothstep curve. Used for elevation and moisture maps.
export class ValueNoise {
  constructor(seed, cellSize) {
    this.cell = cellSize;
    this.seedMix = Math.imul(seed | 0, 1013904223);
    this.grid = new Map();
  }

  lattice(ix, iy) {
    const key = ix + ',' + iy;
    let v = this.grid.get(key);
    if (v === undefined) {
      // Hash the lattice point with the seed mixed in, so the map is endless,
      // order-independent, and different for every seed.
      let h = (ix * 374761393 + iy * 668265263 + this.seedMix) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      v = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
      this.grid.set(key, v);
    }
    return v;
  }

  at(x, y) {
    const gx = x / this.cell;
    const gy = y / this.cell;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = gx - ix;
    const fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = this.lattice(ix, iy);
    const b = this.lattice(ix + 1, iy);
    const c = this.lattice(ix, iy + 1);
    const d = this.lattice(ix + 1, iy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  // Two octaves: broad shapes with a little detail on top.
  fbm(x, y) {
    return this.at(x, y) * 0.7 + this.at(x * 2.3, y * 2.3) * 0.3;
  }
}
