// render.js — draws the Ashwood: seeded ground tiles in five biomes, the
// things standing on them, the survivor and the wild creatures, then the
// day-night light itself — a warm day, a blue dusk, and a night that is
// truly dark except where firelight, torchlight and moonlight push it back.
// Rain streaks, drifting embers over the ashfield and fireflies in the night
// meadow are drawn here too. Everything is canvas paths in one palette, so
// the HUD (ui.js) can share the same wood-and-ember look.

import { TILE, WORLD_W, WORLD_H, GROUND } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

// Deterministic per-tile decoration hash, so the ground flecks never shimmer.
function tileHash(tx, ty) {
  let h = (tx * 374761393 + ty * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.particles = []; // embers, fireflies, rain, hit sparks, pickup glints
    // The night is drawn on its own layer: darkness filled in, light holes
    // erased from the layer only, then the layer laid over the world.
    this.lightLayer = document.createElement('canvas');
    this.lightLayer.width = VIEW_W;
    this.lightLayer.height = VIEW_H;
    this.lightCtx = this.lightLayer.getContext('2d');
  }

  // ---- world ------------------------------------------------------------

  drawWorld(world, camX, camY, t) {
    const ctx = this.ctx;
    const tx0 = Math.max(0, Math.floor(camX / TILE));
    const ty0 = Math.max(0, Math.floor(camY / TILE));
    const tx1 = Math.min(WORLD_W - 1, Math.ceil((camX + VIEW_W) / TILE));
    const ty1 = Math.min(WORLD_H - 1, Math.ceil((camY + VIEW_H) / TILE));
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const g = world.groundAt(tx, ty);
        const def = GROUND[g];
        const x = tx * TILE - camX;
        const y = ty * TILE - camY;
        ctx.fillStyle = def.base;
        ctx.fillRect(x, y, TILE + 1, TILE + 1);
        // Two quiet flecks per tile, fixed by the tile hash.
        const h = tileHash(tx, ty);
        ctx.fillStyle = def.fleck;
        ctx.fillRect(x + 4 + h * 20, y + 5 + h * 18, 5, 3);
        ctx.fillRect(x + 18 - h * 12, y + 21 - h * 9, 4, 3);
        if (g === 'water') {
          ctx.strokeStyle = 'rgba(160,210,225,0.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          const off = (t * 14 + h * 40) % 24;
          ctx.moveTo(x + 4 + off * 0.4, y + 10 + h * 12);
          ctx.lineTo(x + 14 + off * 0.4, y + 10 + h * 12);
          ctx.stroke();
        }
      }
    }
  }

  drawObject(obj, camX, camY, t) {
    const ctx = this.ctx;
    const x = obj.tx * TILE + TILE / 2 - camX;
    const y = obj.ty * TILE + TILE / 2 - camY;
    if (x < -60 || y < -60 || x > VIEW_W + 60 || y > VIEW_H + 60) return;
    const sway = Math.sin(t * 1.3 + obj.tx * 1.7 + obj.ty) * 1.5;
    ctx.save();
    ctx.translate(x, y);
    if (obj.hp <= 0) { // a harvested berry thicket, bare until it regrows
      ctx.fillStyle = '#4a5d33';
      ctx.beginPath(); ctx.arc(0, 4, 9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    switch (obj.kind) {
      case 'pine': {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.ellipse(0, 12, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = obj.burnt ? '#3a332c' : '#6e4520';
        ctx.fillRect(-2.5, 2, 5, 11);
        const green = obj.burnt ? '#2e2a26' : '#2f5d33';
        const green2 = obj.burnt ? '#38332c' : '#3a7040';
        ctx.fillStyle = green;
        ctx.beginPath(); ctx.moveTo(-14 + sway * 0.4, 6); ctx.lineTo(0 + sway, -14); ctx.lineTo(14 + sway * 0.4, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = green2;
        ctx.beginPath(); ctx.moveTo(-11 + sway * 0.6, -4); ctx.lineTo(0 + sway * 1.3, -24); ctx.lineTo(11 + sway * 0.6, -4); ctx.closePath(); ctx.fill();
        break;
      }
      case 'oak': {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6e4520';
        ctx.fillRect(-3, 0, 6, 13);
        ctx.fillStyle = '#4a7a35';
        ctx.beginPath(); ctx.arc(-6 + sway, -8, 10, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(7 + sway, -10, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#598c46';
        ctx.beginPath(); ctx.arc(0 + sway, -16, 10, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'rock':
      case 'cinderrock': {
        const cinder = obj.kind === 'cinderrock';
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(0, 11, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = cinder ? '#4c453f' : '#8a8478';
        ctx.beginPath();
        ctx.moveTo(-13, 11); ctx.lineTo(-8, -4); ctx.lineTo(0, -11); ctx.lineTo(9, -5); ctx.lineTo(13, 11); ctx.closePath(); ctx.fill();
        ctx.fillStyle = cinder ? '#665e55' : '#9a958c';
        ctx.beginPath();
        ctx.moveTo(-8, -4); ctx.lineTo(0, -11); ctx.lineTo(9, -5); ctx.lineTo(2, 2); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
        if (cinder) {
          ctx.fillStyle = '#e0722a';
          ctx.beginPath(); ctx.arc(-3, -2, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(5, 4, 1.6, 0, Math.PI * 2); ctx.fill();
        }
        // Crack lines deepen as the boulder is worked.
        if (obj.hp < obj.maxHp) {
          ctx.strokeStyle = 'rgba(20,16,12,0.6)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(0, 0); ctx.lineTo(-3, 8); ctx.stroke();
        }
        break;
      }
      case 'berrybush': {
        ctx.fillStyle = '#46682f';
        ctx.beginPath(); ctx.arc(-6, 2, 10, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(6, 0, 11, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0, -7, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c93a4a';
        for (const [bx, by] of [[-7, -2], [3, -9], [8, 3], [-2, 5], [0, -2]]) {
          ctx.beginPath(); ctx.arc(bx, by, 2.4, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'reeds': {
        ctx.strokeStyle = '#b7a642';
        ctx.lineWidth = 2.4;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 5, 12);
          ctx.quadraticCurveTo(i * 5 + sway * 1.6, 0, i * 6 + sway * 2.4, -11 - Math.abs(i) * -2);
          ctx.stroke();
        }
        break;
      }
    }
    ctx.restore();
  }

  drawStructure(s, camX, camY, t) {
    const ctx = this.ctx;
    const x = s.x - camX;
    const y = s.y - camY;
    ctx.save();
    ctx.translate(x, y);
    if (s.kind === 'campfire') {
      ctx.fillStyle = '#6f6a61';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 13, Math.sin(a) * 8 + 4, 3.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#6e4520';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-9, 8); ctx.lineTo(8, 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8, 1); ctx.lineTo(9, 8); ctx.stroke();
      const flick = 1 + Math.sin(t * 11 + s.x) * 0.16 + Math.sin(t * 23) * 0.08;
      ctx.fillStyle = '#e0722a';
      ctx.beginPath(); ctx.ellipse(0, 0, 6.5 * flick, 10 * flick, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2a541';
      ctx.beginPath(); ctx.ellipse(0, 2, 4 * flick, 6.5 * flick, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.ellipse(0, 4, 2 * flick, 3.6 * flick, 0, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'wall') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(-17, 8, 34, 6);
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(-16, -12, 32, 24);
      ctx.fillStyle = '#a5713a';
      ctx.fillRect(-16, -12, 32, 7);
      ctx.fillRect(-16, 1, 32, 7);
      ctx.strokeStyle = '#5f3c17';
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -12, 32, 24);
      ctx.beginPath(); ctx.moveTo(-16, -5); ctx.lineTo(16, -5); ctx.moveTo(-16, 8); ctx.lineTo(16, 8); ctx.stroke();
    } else if (s.kind === 'leanto') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(0, 12, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6e4520';
      ctx.fillRect(-20, -14, 4, 28);
      ctx.fillRect(16, -14, 4, 28);
      ctx.fillStyle = '#7d9b4e';
      ctx.beginPath();
      ctx.moveTo(-24, -12); ctx.lineTo(24, -12); ctx.lineTo(14, 8); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8fae5f';
      ctx.beginPath();
      ctx.moveTo(-24, -12); ctx.lineTo(24, -12); ctx.lineTo(19, -2); ctx.lineTo(-19, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3d2c14';
      ctx.fillRect(-9, 2, 18, 10);
    }
    ctx.restore();
  }

  // ---- creatures and the survivor ----------------------------------------

  drawCreature(c, camX, camY, t) {
    const ctx = this.ctx;
    const x = c.x - camX;
    const y = c.y - camY;
    if (x < -50 || y < -50 || x > VIEW_W + 50 || y > VIEW_H + 50) return;
    const flash = performance.now() / 1000 - c.hurtAt < 0.12;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, c.radius * 0.8, c.radius, c.radius * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    const dirx = Math.cos(c.face);
    if (c.kind === 'deer') {
      const body = flash ? '#e8e0cc' : '#a98a68';
      const legSwing = Math.sin(c.phase) * 4;
      ctx.strokeStyle = '#8a6c4e';
      ctx.lineWidth = 3;
      for (const [lx, s] of [[-7, 1], [7, -1], [-3, -1], [4, 1]]) {
        ctx.beginPath(); ctx.moveTo(lx, 4); ctx.lineTo(lx + legSwing * s * 0.4, 13); ctx.stroke();
      }
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 8.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(dirx * 13, -3, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9b18c';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(dirx * 14, -8); ctx.lineTo(dirx * 17, -13); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(dirx * 12, -8); ctx.lineTo(dirx * 10, -13); ctx.stroke();
    } else if (c.kind === 'wolf') {
      const body = flash ? '#e8e0cc' : '#4c453f';
      const legSwing = Math.sin(c.phase) * 4;
      ctx.strokeStyle = '#38332c';
      ctx.lineWidth = 3.4;
      for (const [lx, s] of [[-8, 1], [8, -1], [-4, -1], [5, 1]]) {
        ctx.beginPath(); ctx.moveTo(lx, 4); ctx.lineTo(lx + legSwing * s * 0.4, 13); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(-20, -6 + Math.sin(c.phase * 0.7) * 2); ctx.stroke();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(dirx * 14, -2, 6.5, 0, Math.PI * 2); ctx.fill();
      // Snout and two ember eyes that give it away in the dark.
      ctx.fillStyle = flash ? '#e8e0cc' : '#38332c';
      ctx.beginPath(); ctx.arc(dirx * 19, -1, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath(); ctx.arc(dirx * 15 - 2.4, -4, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(dirx * 15 + 2.4, -4, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(dirx * 10, -8); ctx.lineTo(dirx * 12, -13); ctx.lineTo(dirx * 14, -8); ctx.closePath(); ctx.fill();
    } else if (c.kind === 'mite') {
      const body = flash ? '#e8e0cc' : '#5d3a26';
      ctx.strokeStyle = '#3d2415';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const off = Math.sin(c.phase + i * 2.1) * 3;
        ctx.beginPath(); ctx.moveTo(-4 + i * 4, 2); ctx.lineTo(-8 + i * 4 + off, 8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-4 + i * 4, -2); ctx.lineTo(-8 + i * 4 - off, -8); ctx.stroke();
      }
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0722a';
      ctx.beginPath(); ctx.arc(2, -1, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb03a';
      ctx.beginPath(); ctx.arc(dirx * 7, 0, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (c.hp < c.maxHp && !c.dead) {
      ctx.fillStyle = 'rgba(10,8,6,0.65)';
      ctx.fillRect(x - 14, y - 26, 28, 4.5);
      ctx.fillStyle = '#c93a4a';
      ctx.fillRect(x - 13, y - 25, 26 * Math.max(0, c.hp / c.maxHp), 2.5);
    }
  }

  drawPlayer(p, camX, camY, t) {
    const ctx = this.ctx;
    const x = p.x - camX;
    const y = p.y - camY;
    const flash = t - p.hurtAt < 0.15;
    const bob = p.moving ? Math.sin(p.stepPhase) * 1.6 : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 12, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Legs.
    ctx.strokeStyle = '#4a3620';
    ctx.lineWidth = 4;
    const lp = p.moving ? Math.sin(p.stepPhase) * 5 : 0;
    ctx.beginPath(); ctx.moveTo(-4, 5); ctx.lineTo(-4 + lp, 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 5); ctx.lineTo(4 - lp, 13); ctx.stroke();
    // Cloak (ember-red) and body.
    ctx.fillStyle = flash ? '#f0e6da' : '#a63d2a';
    ctx.beginPath(); ctx.ellipse(0, bob * 0.4, 10.5, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#f0e6da' : '#c2543a';
    ctx.beginPath(); ctx.ellipse(0, -2 + bob * 0.4, 8.5, 9, 0, 0, Math.PI * 2); ctx.fill();
    // Head with a hood.
    ctx.fillStyle = '#e0b48c';
    ctx.beginPath(); ctx.arc(0, -11 + bob * 0.4, 5.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8e3320';
    ctx.beginPath(); ctx.arc(0, -12.5 + bob * 0.4, 6.4, Math.PI, Math.PI * 2); ctx.fill();
    // The swing: an arm and tool arc toward the facing when swinging.
    const swingAge = t - p.swingAt;
    if (swingAge < 0.22) {
      const k = swingAge / 0.22;
      const a = p.face - 0.9 + k * 1.8;
      ctx.strokeStyle = '#e0b48c';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13 - 2); ctx.stroke();
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13 - 2); ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 21 - 4); ctx.stroke();
      ctx.fillStyle = '#9a958c';
      ctx.beginPath(); ctx.arc(Math.cos(a) * 23, Math.sin(a) * 23 - 5, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ---- light, weather, particles -----------------------------------------

  // The darkness is a separate layer: fill it with night, erase warm holes
  // for every light (the survivor's own small glow, a carried torch, each
  // campfire), then lay the layer over the world and tint the firelight.
  drawLighting(world, player, camX, camY, t, dark) {
    if (dark <= 0.01) return;
    const ctx = this.ctx;
    const lc = this.lightCtx;
    lc.save();
    lc.clearRect(0, 0, VIEW_W, VIEW_H);
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = `rgba(9, 12, 32, ${0.22 + dark * 0.58})`;
    lc.fillRect(0, 0, VIEW_W, VIEW_H);
    lc.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, strength) => {
      const g = lc.createRadialGradient(x, y, r * 0.08, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath(); lc.arc(x, y, r, 0, Math.PI * 2); lc.fill();
    };
    hole(player.x - camX, player.y - camY, 76 + player.carriedLight(), 0.92);
    for (const s of world.structures) {
      if (s.kind !== 'campfire') continue;
      const flick = 1 + Math.sin(t * 9 + s.x * 2) * 0.05;
      hole(s.x - camX, s.y - camY, 198 * flick, 0.97);
    }
    lc.restore();
    ctx.drawImage(this.lightLayer, 0, 0);
    // Warm tint inside the firelight.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of world.structures) {
      if (s.kind !== 'campfire') continue;
      const x = s.x - camX;
      const y = s.y - camY;
      const g = ctx.createRadialGradient(x, y, 8, x, y, 190);
      g.addColorStop(0, `rgba(255, 140, 40, ${0.16 * dark + 0.05})`);
      g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 190, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawRain(camX, camY, t, rng) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(170,200,225,0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = ((i * 173.3 + t * 620) % (VIEW_W + 60)) - 30;
      const y = ((i * 271.7 + t * 900) % (VIEW_H + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + 13);
    }
    ctx.stroke();
  }

  spawnParticle(p) {
    this.particles.push(p);
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += (p.vx ?? 0) * dt;
      p.y += (p.vy ?? 0) * dt;
      if (p.gravity) p.vy += p.gravity * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  drawParticles(camX, camY) {
    const ctx = this.ctx;
    for (const p of this.particles) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = a * (p.alpha ?? 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - camX, p.y - camY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Floating text: "+3 Ashwood Log", "Night is falling", damage ticks.
  drawFloaters(floaters, camX, camY) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px Georgia, serif';
    for (const f of floaters) {
      const a = Math.max(0, Math.min(1, f.life / 0.5));
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.strokeStyle = 'rgba(10,8,6,0.7)';
      ctx.lineWidth = 3;
      const x = f.x - camX;
      const y = f.y - camY - (1.4 - f.life) * 22;
      ctx.strokeText(f.text, x, y);
      ctx.fillText(f.text, x, y);
    }
    ctx.globalAlpha = 1;
  }
}
