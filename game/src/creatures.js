// creatures.js — the other lives of the Ashwood: ash deer that graze the
// meadows and flee a raised axe, cinder mites that skitter through the burnt
// fields by day, and the ash wolves that own the night — they hunt the
// survivor through the dark but will not cross a campfire's light.

import { mulberry32 } from './rng.js';

export const CREATURE_KINDS = {
  deer:  { hp: 22, speed: 96,  radius: 13, damage: 0,  drops: { rawmeat: 2 }, name: 'Ash Deer' },
  mite:  { hp: 12, speed: 118, radius: 8,  damage: 5,  drops: { fiber: 1, cindershard: 1 }, name: 'Cinder Mite' },
  wolf:  { hp: 42, speed: 122, radius: 13, damage: 11, drops: { rawmeat: 2 }, name: 'Ash Wolf' },
};

export class Creature {
  constructor(kind, x, y, rng) {
    const def = CREATURE_KINDS[kind];
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.radius = def.radius;
    this.face = rng() * Math.PI * 2;
    this.wanderAt = 0;
    this.wanderDir = this.face;
    this.attackAt = -9;
    this.hurtAt = -9;
    this.phase = rng() * Math.PI * 2; // gait / skitter phase
    this.dead = false;
  }

  hurt(amount, fromX, fromY) {
    this.hp -= amount;
    this.hurtAt = performance.now() / 1000;
    // Knockback away from the blow.
    const a = Math.atan2(this.y - fromY, this.x - fromX);
    this.x += Math.cos(a) * 10;
    this.y += Math.sin(a) * 10;
    if (this.hp <= 0) this.dead = true;
  }
}

// Keep the wild population alive: deer graze by day anywhere green, mites
// haunt the ashfield, and wolves slip in from the dark once night falls —
// more of them, and bolder, on later nights.
export class CreatureKeeper {
  constructor(world) {
    this.world = world;
    this.rng = mulberry32(world.seed * 31 + 7);
    this.creatures = [];
    this.spawnTimer = 0;
  }

  update(dt, now, ctx) {
    const { player, night, day } = ctx;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 1.6;
      this.maybeSpawn(player, night, day);
    }
    for (const c of this.creatures) this.stepCreature(c, dt, now, ctx);
    this.creatures = this.creatures.filter((c) => !c.dead);
  }

  maybeSpawn(player, night, day) {
    const rng = this.rng;
    const counts = { deer: 0, mite: 0, wolf: 0 };
    for (const c of this.creatures) counts[c.kind]++;
    const trySpawn = (kind, minD, maxD) => {
      const spot = this.world.randomWalkableNear(rng, player.x, player.y, minD, maxD);
      if (spot) this.creatures.push(new Creature(kind, spot.x, spot.y, rng));
    };
    if (!night && counts.deer < 5) trySpawn('deer', 380, 720);
    if (counts.mite < 4) {
      // Mites only rise from ash ground: try a few spots and keep ash ones.
      for (let i = 0; i < 3; i++) {
        const spot = this.world.randomWalkableNear(rng, player.x, player.y, 300, 640);
        if (spot && this.world.groundAtPx(spot.x, spot.y).startsWith('ash')) {
          this.creatures.push(new Creature('mite', spot.x, spot.y, rng));
          break;
        }
      }
    }
    if (night && counts.wolf < Math.min(2 + day, 6)) trySpawn('wolf', 420, 760);
    if (!night && counts.wolf > 0 && rng() < 0.3) {
      // Wolves slink off at dawn.
      const w = this.creatures.find((c) => c.kind === 'wolf');
      if (w) w.dead = true;
    }
  }

  stepCreature(c, dt, now, ctx) {
    const { player, world } = ctx;
    const def = CREATURE_KINDS[c.kind];
    const distP = Math.hypot(player.x - c.x, player.y - c.y);
    c.phase += dt * (c.kind === 'mite' ? 14 : 7);

    let moveA = null;
    let speed = def.speed;

    if (c.kind === 'deer') {
      if (distP < 130) { moveA = Math.atan2(c.y - player.y, c.x - player.x); speed = 168; }
      else moveA = this.wander(c, now);
    } else if (c.kind === 'mite') {
      if (distP < 210) moveA = Math.atan2(player.y - c.y, player.x - c.x);
      else moveA = this.wander(c, now);
    } else if (c.kind === 'wolf') {
      // The wolf hunts, but firelight is a wall: it circles at the edge of a
      // campfire's glow and only rushes in if the survivor leaves it.
      const fire = world.nearestCampfire(c.x, c.y, 190);
      const playerNearFire = world.nearestCampfire(player.x, player.y, 120) !== null;
      if (distP < 46) {
        moveA = null; // in biting range: handled below
      } else if (fire && !playerNearFire) {
        moveA = Math.atan2(player.y - c.y, player.x - c.x);
      } else if (playerNearFire && distP < 260) {
        // Circle the light, snapping at the dark.
        const a = Math.atan2(c.y - player.y, c.x - player.x) + 0.9 * dt + 0.35;
        const tx = player.x + Math.cos(a) * 150;
        const ty = player.y + Math.sin(a) * 150;
        moveA = Math.atan2(ty - c.y, tx - c.x);
        speed = 96;
      } else if (distP < 520) {
        moveA = Math.atan2(player.y - c.y, player.x - c.x);
      } else {
        moveA = this.wander(c, now);
      }
    }

    if (moveA !== null && moveA !== undefined) {
      c.face = moveA;
      const nx = c.x + Math.cos(moveA) * speed * dt;
      const ny = c.y + Math.sin(moveA) * speed * dt;
      if (world.isWalkablePx(nx, c.y) && !world.structureAt(nx, c.y)) c.x = nx;
      if (world.isWalkablePx(c.x, ny) && !world.structureAt(c.x, ny)) c.y = ny;
    }

    // Biting and clawing: a hostile in reach strikes on its own cooldown.
    if (def.damage > 0 && distP < c.radius + player.radius + 6 && now - c.attackAt > 1.05) {
      c.attackAt = now;
      ctx.onPlayerHit(def.damage, c);
    }
  }

  wander(c, now) {
    if (now > c.wanderAt) {
      c.wanderAt = now + 1.5 + this.rng() * 2.5;
      c.wanderDir = this.rng() * Math.PI * 2;
    }
    return c.wanderDir;
  }
}
