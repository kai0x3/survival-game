// main.js — EMBERFALL, Survive the Ashwood: the game itself. It owns the
// run's state (title, playing, paused, dead), the clock and weather, and it
// wires the pieces together each frame: input moves the survivor, swings
// gather and fight, the pack and crafting panels answer clicks, creatures
// hunt, needs drain, and the renderer draws the world and its light.
//
// The loop: gather by day (wood, stone, berries, reed fiber), craft the
// tools and the campfire before dusk, cook and mend by the fire, and keep
// the wolves out of the light until dawn. Every day survived makes the
// nights a little bolder.

import { World, TILE, WORLD_W, WORLD_H, OBJECT_KINDS } from './world.js';
import { Player, clamp, sunPhase, isNight, darkness, dayCount } from './player.js';
import { CreatureKeeper, Creature, CREATURE_KINDS } from './creatures.js';
import { ITEMS, RECIPES } from './items.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Renderer, VIEW_W, VIEW_H } from './render.js';
import {
  HUD, drawPack, drawCraft, drawTitleScreen, drawDeathScreen, drawPauseScreen,
  drawPlacementGhost, recipeRowRect, PACK_LAYOUT, CRAFT_LAYOUT,
} from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

class Game {
  constructor(seed = 7) {
    this.world = new World(seed);
    this.player = new Player(this.world.spawn.x, this.world.spawn.y);
    this.keeper = new CreatureKeeper(this.world);
    this.renderer = new Renderer(ctx);
    this.hud = new HUD();
    this.sounds = new SoundBank();
    this.input = new Input(canvas);
    this.state = 'title'; // title | playing | paused | dead
    this.panel = null;    // null | 'pack' | 'craft'
    this.t = 0;
    this.floaters = [];
    this.raining = false;
    this.rainTimer = 34;
    this.announcedDusk = false;
    this.announcedDawn = true;
    this.ambientFxTimer = 0;
    this.camX = 0;
    this.camY = 0;
  }

  get nearFire() {
    return this.world.nearestCampfire(this.player.x, this.player.y, 125) !== null;
  }

  get nearShelter() {
    return this.world.structures.some(
      (s) => s.kind === 'leanto' && Math.hypot(s.x - this.player.x, s.y - this.player.y) < 78,
    );
  }

  floater(x, y, text, color = '#efe3c8') {
    this.floaters.push({ x, y, text, color, life: 1.5, maxLife: 1.5 });
  }

  // ---- interaction --------------------------------------------------------

  swing() {
    const p = this.player;
    const now = this.t;
    if (!p.swingReady(now)) return;
    p.swingAt = now;
    this.sounds.swing();
    const range = 52;
    const facing = p.face;

    // Creatures first: a swing that connects with teeth should land.
    let hitSomething = false;
    for (const c of this.keeper.creatures) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d > range + c.radius) continue;
      const a = Math.atan2(c.y - p.y, c.x - p.x);
      if (Math.abs(angDiff(a, facing)) > 1.15) continue;
      const tool = p.toolInHand();
      const dmg = 7 * (tool ? tool.power : 1);
      c.hurt(dmg, p.x, p.y);
      hitSomething = true;
      this.floater(c.x, c.y - 20, `-${dmg}`, '#ffb03a');
      this.renderer.spawnParticle({ x: c.x, y: c.y, vx: Math.cos(a) * 40, vy: -30, life: 0.3, maxLife: 0.3, size: 3, color: '#e0722a' });
      if (c.dead) this.onCreatureKilled(c);
    }
    if (hitSomething) return;

    // Then the standing world: trees, rocks, thickets, reeds.
    const tx = Math.floor((p.x + Math.cos(facing) * 30) / TILE);
    const ty = Math.floor((p.y + Math.sin(facing) * 30) / TILE);
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const obj = this.world.objectAt(tx + ox, ty + oy);
        if (!obj || obj.hp <= 0) continue;
        const cx = obj.tx * TILE + TILE / 2;
        const cy = obj.ty * TILE + TILE / 2;
        if (Math.hypot(cx - p.x, cy - p.y) > 56) continue;
        const power = p.bestToolFor(obj.kind);
        obj.hp -= power;
        const kind = obj.kind;
        if (kind === 'pine' || kind === 'oak') this.sounds.chop();
        else if (kind === 'rock' || kind === 'cinderrock') this.sounds.mine();
        else this.sounds.pickup();
        this.renderer.spawnParticle({ x: cx, y: cy - 6, vx: (Math.random() - 0.5) * 60, vy: -50, life: 0.4, maxLife: 0.4, size: 3, color: kind === 'rock' || kind === 'cinderrock' ? '#9a958c' : '#598c46', gravity: 160 });
        if (obj.hp <= 0) this.onObjectHarvested(obj);
        return;
      }
    }
  }

  onObjectHarvested(obj) {
    const def = OBJECT_KINDS[obj.kind];
    this.world.harvestObject(obj, this.t);
    this.sounds.crack();
    let total = 0;
    for (const [id, n] of Object.entries(def.drops)) {
      this.player.inventory.add(id, n);
      total += n;
      this.floater(obj.tx * TILE + 16, obj.ty * TILE, `+${n} ${ITEMS[id].name}`, '#ffd98a');
    }
    this.player.stats.gathered += total;
  }

  onCreatureKilled(c) {
    const def = CREATURE_KINDS[c.kind];
    this.player.stats.kills++;
    this.sounds.crack();
    for (const [id, n] of Object.entries(def.drops)) {
      if (this.player.inventory.add(id, n) === 0) {
        this.floater(c.x, c.y - 16, `+${n} ${ITEMS[id].name}`, '#ffd98a');
      }
    }
  }

  onPlayerHit(dmg, from) {
    this.player.hurt(dmg, this.t);
    this.sounds.bite();
    this.floater(this.player.x, this.player.y - 24, `-${dmg}`, '#ff7a5c');
    if (this.player.dead) this.state = 'dead';
  }

  selectedDef() {
    const slot = this.player.inventory.slots[this.player.selected];
    return slot ? ITEMS[slot.id] : null;
  }

  placementKind() {
    const def = this.selectedDef();
    return def && def.kind === 'build' ? def.builds : null;
  }

  mouseWorld() {
    return { x: this.input.mouseX + this.camX, y: this.input.mouseY + this.camY };
  }

  placementValid(x, y) {
    const p = this.player;
    if (Math.hypot(x - p.x, y - p.y) > 110) return false;
    if (!this.world.isWalkablePx(x, y)) return false;
    if (this.world.structureAt(x, y)) return false;
    if (Math.hypot(x - p.x, y - p.y) < 24) return false;
    return true;
  }

  placeSelected(x, y) {
    const kind = this.placementKind();
    if (!kind || !this.placementValid(x, y)) return;
    const slot = this.player.inventory.slots[this.player.selected];
    this.player.inventory.remove(slot.id, 1);
    this.world.addStructure(kind, x, y);
    this.player.stats.built++;
    this.sounds.place();
    this.floater(x, y - 18, kind === 'campfire' ? 'Campfire lit' : kind === 'wall' ? 'Wall raised' : 'Lean-to raised', '#9ec97f');
  }

  useSelected() {
    const p = this.player;
    const def = p.inventory.useSlot(p.selected);
    if (!def) return;
    if (def.kind === 'food') { p.eat(def); this.sounds.eat(); this.floater(p.x, p.y - 24, `+${def.food} food`, '#9ec97f'); }
    if (def.kind === 'heal') { p.heal(def.heal); this.sounds.eat(); this.floater(p.x, p.y - 24, `+${def.heal} health`, '#9ec97f'); }
  }

  craft(recipe) {
    const p = this.player;
    if (!p.inventory.has(recipe.cost)) return;
    if (recipe.where === 'campfire' && !this.nearFire) return;
    p.inventory.pay(recipe.cost);
    p.inventory.add(recipe.makes, 1);
    p.stats.crafted++;
    this.sounds.craft();
    this.hud.toast(`Crafted ${ITEMS[recipe.makes].name}`, recipe.note);
  }

  // ---- panels' clicks -------------------------------------------------------

  handlePanelClick() {
    const mx = this.input.mouseX;
    const my = this.input.mouseY;
    if (this.panel === 'craft') {
      for (let i = 0; i < RECIPES.length; i++) {
        const r = recipeRowRect(i);
        if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
          this.craft(RECIPES[i]);
          return;
        }
      }
      const L = CRAFT_LAYOUT;
      if (mx < L.x || mx > L.x + L.w || my < L.y || my > L.y + L.h) this.panel = null;
    } else if (this.panel === 'pack') {
      const L = PACK_LAYOUT;
      const p = this.player;
      for (let i = 0; i < p.inventory.slots.length; i++) {
        const col = i % L.cols;
        const row = Math.floor(i / L.cols);
        const x = L.x + 24 + col * (L.slot + L.gap);
        const y = L.y + 78 + row * (L.slot + L.gap);
        if (mx >= x && mx <= x + L.slot && my >= y && my <= y + L.slot) {
          p.selected = i;
          const def = p.inventory.slots[i] ? ITEMS[p.inventory.slots[i].id] : null;
          if (def && (def.kind === 'food' || def.kind === 'heal')) this.useSelected();
          return;
        }
      }
      if (mx < L.x || mx > L.x + L.w || my < L.y || my > L.y + L.h) this.panel = null;
    }
  }

  // ---- the frame ------------------------------------------------------------

  update(dt) {
    const p = this.player;
    const input = this.input;
    this.t += dt;

    // Panels and pause keys.
    if (input.wasPressed('KeyC')) this.panel = this.panel === 'craft' ? null : 'craft';
    if (input.wasPressed('KeyI', 'Tab')) this.panel = this.panel === 'pack' ? null : 'pack';
    if (input.wasPressed('Escape')) this.panel = null;
    if (input.wasPressed('KeyP')) { this.state = 'paused'; return; }

    // Hotbar selection: number keys and the wheel.
    for (let i = 0; i < 6; i++) if (input.wasPressed('Digit' + (i + 1))) p.selected = i;
    if (input.wheel !== 0) {
      p.selected = (p.selected + input.wheel + p.inventory.slots.length) % p.inventory.slots.length;
    }

    // Movement.
    let mx = 0;
    let my = 0;
    if (input.down('KeyW', 'ArrowUp')) my -= 1;
    if (input.down('KeyS', 'ArrowDown')) my += 1;
    if (input.down('KeyA', 'ArrowLeft')) mx -= 1;
    if (input.down('KeyD', 'ArrowRight')) mx += 1;
    const sprinting = input.down('ShiftLeft', 'ShiftRight') && (mx !== 0 || my !== 0);
    p.moving = mx !== 0 || my !== 0;
    if (p.moving) {
      const len = Math.hypot(mx, my);
      const speed = p.speed * (sprinting ? 1.45 : 1);
      const nx = p.x + (mx / len) * speed * dt;
      const ny = p.y + (my / len) * speed * dt;
      if (this.canStand(nx, p.y)) p.x = nx;
      if (this.canStand(p.x, ny)) p.y = ny;
      p.stepPhase += dt * (sprinting ? 13 : 10);
    }

    // Aim and act.
    const mw = this.mouseWorld();
    p.face = Math.atan2(mw.y - p.y, mw.x - p.x);
    if (input.clicked) {
      if (this.panel) this.handlePanelClick();
      else if (this.placementKind()) this.placeSelected(mw.x, mw.y);
      else this.swing();
    } else if (input.mouseDown && !this.panel && !this.placementKind()) {
      this.swing();
    }
    if (input.wasPressed('KeyE')) this.useSelected();

    // Needs, weather, wild things.
    p.updateNeeds(dt, {
      sprinting,
      night: isNight(this.t),
      raining: this.raining,
      nearFire: this.nearFire,
      nearShelter: this.nearShelter,
    });
    if (p.dead) { this.state = 'dead'; return; }
    this.updateWeather(dt);
    this.world.updateRegrowth(this.t);
    this.keeper.update(dt, this.t, {
      player: p,
      world: this.world,
      night: isNight(this.t),
      day: dayCount(this.t),
      onPlayerHit: (dmg, c) => this.onPlayerHit(dmg, c),
    });
    if (p.dead) { this.state = 'dead'; return; }

    // Day turning: warn at dusk, breathe at dawn.
    const phase = sunPhase(this.t);
    if (phase > 0.44 && phase < 0.56 && !this.announcedDusk) {
      this.announcedDusk = true;
      this.announcedDawn = false;
      this.hud.toast('Night is falling', 'Get a fire lit — the wolves are waking');
      this.sounds.howl();
    }
    if (phase >= 0.06 && phase < 0.2 && !this.announcedDawn) {
      this.announcedDawn = true;
      this.announcedDusk = false;
      this.hud.toast(`Day ${dayCount(this.t)} — you made it through`, 'Gather, craft and build while the light lasts');
    }

    // Ambient life: fireflies over the night meadow, embers over the ash.
    this.ambientFxTimer -= dt;
    if (this.ambientFxTimer <= 0) {
      this.ambientFxTimer = 0.35;
      const ground = this.world.groundAtPx(p.x, p.y);
      if (isNight(this.t) && (ground === 'meadow' || ground === 'grass')) {
        this.renderer.spawnParticle({
          x: p.x + (Math.random() - 0.5) * 700, y: p.y + (Math.random() - 0.5) * 460,
          vx: (Math.random() - 0.5) * 9, vy: -4 - Math.random() * 5,
          life: 2.6, maxLife: 2.6, size: 2.2, color: '#d8e86a', alpha: 0.8,
        });
      } else if (ground.startsWith('ash')) {
        this.renderer.spawnParticle({
          x: p.x + (Math.random() - 0.5) * 700, y: p.y + (Math.random() - 0.5) * 460,
          vx: (Math.random() - 0.5) * 8, vy: -14 - Math.random() * 10,
          life: 2.2, maxLife: 2.2, size: 1.8, color: '#e0722a', alpha: 0.85,
        });
      }
    }

    this.sounds.updateAmbient(dt, isNight(this.t), this.raining);
    this.hud.updateToasts(dt);
    for (const f of this.floaters) f.life -= dt;
    this.floaters = this.floaters.filter((f) => f.life > 0);
    this.renderer.updateParticles(dt);

    // Camera follows, clamped to the world.
    this.camX = clamp(p.x - VIEW_W / 2, 0, WORLD_W * TILE - VIEW_W);
    this.camY = clamp(p.y - VIEW_H / 2, 0, WORLD_H * TILE - VIEW_H);
  }

  canStand(x, y) {
    const p = this.player;
    for (const [ox, oy] of [[-9, -6], [9, -6], [-9, 9], [9, 9]]) {
      if (!this.world.isWalkablePx(x + ox, y + oy)) return false;
    }
    const s = this.world.structureAt(x, y);
    if (s && s.kind !== 'campfire') return false;
    return true;
  }

  updateWeather(dt) {
    this.rainTimer -= dt;
    if (this.rainTimer <= 0) {
      if (this.raining) {
        this.raining = false;
        this.rainTimer = 40 + Math.random() * 50;
      } else if (Math.random() < 0.5) {
        this.raining = true;
        this.rainTimer = 16 + Math.random() * 18;
        this.hud.toast('Rain sweeps the Ashwood', 'Cold bites harder — keep to the fire');
      } else {
        this.rainTimer = 24 + Math.random() * 30;
      }
    }
  }

  render() {
    const { world, player: p, renderer } = this;
    this.camX = clamp(p.x - VIEW_W / 2, 0, WORLD_W * TILE - VIEW_W);
    this.camY = clamp(p.y - VIEW_H / 2, 0, WORLD_H * TILE - VIEW_H);
    const camX = this.camX;
    const camY = this.camY;

    renderer.drawWorld(world, camX, camY, this.t);
    // Ground things first, then standing things sorted by depth with the cast.
    for (const s of world.structures) renderer.drawStructure(s, camX, camY, this.t);
    const drawables = [];
    for (const obj of world.objects) drawables.push({ y: obj.ty * TILE + 20, draw: () => renderer.drawObject(obj, camX, camY, this.t) });
    for (const c of this.keeper.creatures) drawables.push({ y: c.y + 10, draw: () => renderer.drawCreature(c, camX, camY, this.t) });
    drawables.push({ y: p.y + 10, draw: () => renderer.drawPlayer(p, camX, camY, this.t) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    renderer.drawParticles(camX, camY);
    if (this.raining) renderer.drawRain(camX, camY, this.t);
    renderer.drawLighting(world, p, camX, camY, this.t, darkness(this.t));
    renderer.drawFloaters(this.floaters, camX, camY);

    // Placement ghost rides the mouse while a build kit is selected.
    if (this.state === 'playing' && !this.panel && this.placementKind()) {
      const mw = this.mouseWorld();
      renderer.ctx.save();
      this.hud.draw(ctx, this);
      renderer.ctx.restore();
      drawPlacementGhost(ctx, this.input.mouseX, this.input.mouseY, this.placementValid(mw.x, mw.y), this.placementKind());
      ctx.fillStyle = 'rgba(239,227,200,0.85)';
      ctx.font = '13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Click to build here', this.input.mouseX, this.input.mouseY - 26);
      return;
    }

    if (this.state === 'playing' || this.state === 'paused') {
      this.hud.draw(ctx, this);
      if (this.panel === 'pack') drawPack(ctx, this);
      if (this.panel === 'craft') drawCraft(ctx, this);
    }
    if (this.state === 'title') drawTitleScreen(ctx, this.t);
    if (this.state === 'paused') drawPauseScreen(ctx);
    if (this.state === 'dead') drawDeathScreen(ctx, this);
  }
}

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ---- staging for the maker's screenshots --------------------------------
// ?stage=cover|gather|night|craft sets a real scene of the game (real
// structures, real pack, a real wolf) and ?freeze=1 holds it still, so the
// screenshots in screenshots/ are honest renders of this code playing.
function stageScene(game, params) {
  const stage = params.get('stage');
  if (!stage) return;
  const { world, player: p } = game;
  const sx = world.spawn.x;
  const sy = world.spawn.y;
  const stock = (id, n) => p.inventory.add(id, n);
  if (stage === 'cover') {
    game.t = 26;
    world.addStructure('campfire', sx + 58, sy + 36);
    world.addStructure('wall', sx + 106, sy + 14);
    world.addStructure('leanto', sx - 96, sy + 44);
    stock('wood', 7); stock('stone', 4); stock('berries', 3); stock('fiber', 2); stock('axe', 1);
    p.selected = 0;
    const deer = new Creature('deer', sx + 122, sy - 60, Math.random);
    deer.face = -2.2;
    game.keeper.creatures.push(deer);
    game.floater(sx + 58, sy + 6, 'Campfire lit', '#9ec97f');
  } else if (stage === 'gather') {
    game.t = 10;
    // Stand the survivor beside the nearest pine, mid-swing.
    let best = null;
    let bestD = 1e9;
    for (const obj of world.objects) {
      if (obj.kind !== 'pine') continue;
      const d = Math.hypot(obj.tx * TILE - sx, obj.ty * TILE - sy);
      if (d < bestD) { bestD = d; best = obj; }
    }
    if (best) {
      p.x = best.tx * TILE - 18;
      p.y = best.ty * TILE + 32;
      p.face = Math.atan2(best.ty * TILE + 16 - p.y, best.tx * TILE + 16 - p.x);
      p.swingAt = game.t - 0.09;
      best.hp = best.maxHp - 2;
    }
    stock('wood', 6); stock('stone', 2); stock('fiber', 2); stock('berries', 2);
    game.floater(p.x + 26, p.y - 30, '+3 Ashwood Log', '#ffd98a');
  } else if (stage === 'night') {
    game.t = 150;
    world.addStructure('campfire', sx + 44, sy + 30);
    world.addStructure('wall', sx + 88, sy + 26);
    stock('wood', 5); stock('stone', 3); stock('torch', 1); stock('berries', 2); stock('cookedmeat', 1);
    p.health = 76;
    p.hunger = 44;
    p.warmth = 58;
    const wolf = new Creature('wolf', sx + 218, sy - 36, Math.random);
    wolf.face = Math.atan2(sy - wolf.y, sx - wolf.x);
    game.keeper.creatures.push(wolf);
    game.hud.toast('Night has fallen', 'The wolves circle the firelight');
  } else if (stage === 'craft') {
    game.t = 34;
    world.addStructure('campfire', sx + 52, sy + 34);
    world.addStructure('wall', sx - 66, sy - 30);
    stock('wood', 12); stock('stone', 6); stock('fiber', 5); stock('rawmeat', 2); stock('berries', 3);
    game.panel = 'craft';
  }
  game.state = 'playing';
}

// ---- boot -------------------------------------------------------------------

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const game = new Game(seed);
stageScene(game, params);
const frozen = params.get('freeze') === '1';

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!frozen) {
    if (game.state === 'title') {
      game.t += dt;
      if (game.input.clicked) {
        game.sounds.unlock();
        game.state = 'playing';
        game.hud.toast('Day 1 — the Ashwood', 'Gather before dusk: wood, stone, berries, fiber');
      }
    } else if (game.state === 'playing') {
      game.update(dt);
    } else if (game.state === 'paused') {
      if (game.input.wasPressed('KeyP', 'Escape')) game.state = 'playing';
    } else if (game.state === 'dead') {
      if (game.input.clicked) location.reload();
    }
  }
  game.render();
  game.input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
