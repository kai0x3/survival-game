// ui.js — everything drawn over the world: the three survival gauges
// (health, hunger, warmth) with the day dial, the hotbar and the full pack,
// the crafting panel with its recipes and costs, build-placement hints,
// toasts, and the title, pause and death screens. All of it is drawn in the
// game's own palette — dark wood panels, ember-orange trim, parchment text —
// so the interface reads as part of the Ashwood, not pasted onto it.

import { ITEMS, RECIPES, HOTBAR_SIZE } from './items.js';
import { VIEW_W, VIEW_H } from './render.js';
import { dayCount, sunPhase } from './player.js';

export const PANEL = {
  wood: '#2b1d10',
  woodLight: '#3d2a16',
  trim: '#e0722a',
  parchment: '#efe3c8',
  dim: '#b8a888',
  slot: '#1d1409',
};

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,11,6,0.55)';
  roundRect(ctx, x + 3, y + 4, w, h, 10);
  ctx.fill();
  ctx.fillStyle = PANEL.wood;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PANEL.trim;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

// A little procedural icon for an item: two-tone shapes per kind, drawn in a
// slot of the given size. No image files anywhere in the game.
export function drawItemIcon(ctx, id, x, y, size) {
  const def = ITEMS[id];
  if (!def) return;
  const [main, dark] = def.icon;
  const s = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineWidth = 2;
  switch (def.kind) {
    case 'material':
      if (id === 'wood') {
        ctx.fillStyle = main;
        ctx.fillRect(-9, -4, 18, 8);
        ctx.fillStyle = dark;
        ctx.fillRect(-9, 2, 18, 2);
        ctx.strokeStyle = dark;
        ctx.beginPath(); ctx.arc(7, 0, 3, 0, Math.PI * 2); ctx.stroke();
      } else if (id === 'stone') {
        ctx.fillStyle = main;
        ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-4, -5); ctx.lineTo(4, -7); ctx.lineTo(9, 2); ctx.lineTo(6, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(4, -7); ctx.lineTo(2, 0); ctx.lineTo(-3, 1); ctx.closePath(); ctx.fill();
      } else if (id === 'fiber') {
        ctx.strokeStyle = main;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(i * 3.4, 8); ctx.quadraticCurveTo(i * 3.4 + 2, 0, i * 4, -8); ctx.stroke();
        }
      } else if (id === 'cindershard') {
        ctx.fillStyle = main;
        ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 2); ctx.lineTo(1, 9); ctx.lineTo(-6, 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'food':
      if (id === 'berries') {
        ctx.fillStyle = '#c93a4a';
        for (const [bx, by] of [[-4, 2], [4, 3], [0, -3], [-1, 7]]) {
          ctx.beginPath(); ctx.arc(bx, by, 3.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = '#46682f';
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(3, -9); ctx.stroke();
      } else {
        ctx.fillStyle = main;
        ctx.beginPath(); ctx.ellipse(0, 1, 9, 6, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e8e0cc';
        ctx.beginPath(); ctx.arc(8, -4, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(6.4, -4, 5, 2.4);
        if (id === 'cookedmeat') {
          ctx.strokeStyle = '#5f3013';
          ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(4, 3); ctx.stroke();
        }
      }
      break;
    case 'tool':
      ctx.strokeStyle = dark;
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-6, 9); ctx.lineTo(4, -4); ctx.stroke();
      ctx.fillStyle = main;
      if (id === 'axe') {
        ctx.beginPath(); ctx.moveTo(2, -8); ctx.quadraticCurveTo(11, -6, 10, 2); ctx.quadraticCurveTo(6, 0, 3, -1); ctx.closePath(); ctx.fill();
      } else if (id === 'pick') {
        ctx.beginPath(); ctx.moveTo(-4, -6); ctx.quadraticCurveTo(4, -11, 11, -5); ctx.lineTo(9, -2); ctx.quadraticCurveTo(3, -6, -3, -3); ctx.closePath(); ctx.fill();
      } else if (id === 'torch') {
        ctx.fillStyle = '#f2a541';
        ctx.beginPath(); ctx.ellipse(5, -7, 4.4, 6.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath(); ctx.ellipse(5, -5, 2.2, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'heal':
      ctx.fillStyle = main;
      roundRect(ctx, -9, -6, 18, 12, 3);
      ctx.fill();
      ctx.strokeStyle = '#c93a4a';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, -3.4); ctx.lineTo(0, 3.4); ctx.moveTo(-3.4, 0); ctx.lineTo(3.4, 0); ctx.stroke();
      break;
    case 'build':
      ctx.fillStyle = dark;
      ctx.fillRect(-9, 3, 18, 5);
      ctx.fillStyle = main;
      if (id === 'campfireKit') {
        ctx.beginPath(); ctx.ellipse(0, -2, 5, 7.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath(); ctx.ellipse(0, 0, 2.4, 3.6, 0, 0, Math.PI * 2); ctx.fill();
      } else if (id === 'wallKit') {
        ctx.fillStyle = main;
        ctx.fillRect(-9, -8, 18, 13);
        ctx.strokeStyle = dark;
        ctx.beginPath(); ctx.moveTo(-9, -2); ctx.lineTo(9, -2); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(-10, 3); ctx.lineTo(0, -9); ctx.lineTo(10, 3); ctx.closePath(); ctx.fill();
      }
      break;
  }
  ctx.restore();
}

function drawSlot(ctx, slot, x, y, size, selected) {
  ctx.fillStyle = PANEL.slot;
  roundRect(ctx, x, y, size, size, 6);
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffd98a' : 'rgba(224,114,42,0.55)';
  ctx.lineWidth = selected ? 2.4 : 1.2;
  ctx.stroke();
  if (!slot) return;
  drawItemIcon(ctx, slot.id, x + size / 2, y + size / 2, size * 0.78);
  if (slot.count > 1) {
    ctx.fillStyle = PANEL.parchment;
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(slot.count), x + size - 4, y + size - 4);
  }
}

function gauge(ctx, x, y, w, value, color, label) {
  ctx.fillStyle = 'rgba(10,7,4,0.72)';
  roundRect(ctx, x - 2, y - 2, w + 4, 17, 6);
  ctx.fill();
  ctx.fillStyle = '#191008';
  roundRect(ctx, x, y, w, 13, 5);
  ctx.fill();
  ctx.fillStyle = color;
  if (value > 0.5) {
    roundRect(ctx, x, y, Math.max(6, (w * value) / 100), 13, 5);
    ctx.fill();
  }
  ctx.fillStyle = PANEL.parchment;
  ctx.font = 'bold 10.5px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 5, y + 10.5);
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(value)), x + w - 5, y + 10.5);
}

export class HUD {
  constructor() {
    this.toasts = []; // { text, sub, life }
  }

  toast(text, sub = '') {
    this.toasts.push({ text, sub, life: 3.6 });
    if (this.toasts.length > 2) this.toasts.shift();
  }

  draw(ctx, game) {
    const { player, t } = game;
    // Gauges, top-left.
    gauge(ctx, 18, 16, 218, player.health, '#c93a4a', 'HEALTH');
    gauge(ctx, 18, 40, 218, player.hunger, '#e08a2a', 'HUNGER');
    gauge(ctx, 18, 64, 218, player.warmth, '#5a93c9', 'WARMTH');

    // Day dial, top-right: a sun/moon arc and the day count.
    panel(ctx, VIEW_W - 196, 14, 178, 62);
    ctx.fillStyle = PANEL.parchment;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Day ${dayCount(t)}`, VIEW_W - 182, 38);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = PANEL.dim;
    const phase = sunPhase(t);
    const label = phase < 0.14 ? 'Dawn' : phase < 0.44 ? 'Daytime' : phase < 0.56 ? 'Dusk' : 'Night — stay by the fire';
    ctx.fillText(label, VIEW_W - 182, 58);
    // The dial itself.
    const cx = VIEW_W - 44;
    const cy = 45;
    ctx.strokeStyle = 'rgba(239,227,200,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
    const a = phase * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = phase > 0.5 && phase < 0.95 ? '#cfd8ea' : '#f2a541';
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17, 4.6, 0, Math.PI * 2); ctx.fill();

    // Hotbar, bottom-centre: the first six pack slots.
    const size = 46;
    const totalW = HOTBAR_SIZE * (size + 6) - 6;
    const x0 = (VIEW_W - totalW) / 2;
    const y0 = VIEW_H - size - 14;
    panel(ctx, x0 - 10, y0 - 8, totalW + 20, size + 16);
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      drawSlot(ctx, player.inventory.slots[i], x0 + i * (size + 6), y0, size, player.selected === i);
      ctx.fillStyle = PANEL.dim;
      ctx.font = '10px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(i + 1), x0 + i * (size + 6) + 3, y0 + 11);
    }
    const sel = player.inventory.slots[player.selected];
    if (sel) {
      ctx.fillStyle = PANEL.parchment;
      ctx.font = '13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(ITEMS[sel.id].name, VIEW_W / 2, y0 - 14);
    }

    // Controls hint, bottom-left, quiet.
    ctx.fillStyle = 'rgba(239,227,200,0.55)';
    ctx.font = '12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · Mouse aim · Click gather / fight · E use · C craft · I pack · Shift run', 16, VIEW_H - 16);

    // Toasts.
    let ty = 108;
    for (const toast of this.toasts) {
      const a = Math.min(1, toast.life / 0.8);
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = 'bold 21px Georgia, serif';
      ctx.fillStyle = '#ffd98a';
      ctx.strokeStyle = 'rgba(10,7,4,0.8)';
      ctx.lineWidth = 4;
      ctx.strokeText(toast.text, VIEW_W / 2, ty);
      ctx.fillText(toast.text, VIEW_W / 2, ty);
      if (toast.sub) {
        ctx.font = '14px Georgia, serif';
        ctx.fillStyle = PANEL.parchment;
        ctx.strokeText(toast.sub, VIEW_W / 2, ty + 20);
        ctx.fillText(toast.sub, VIEW_W / 2, ty + 20);
      }
      ctx.globalAlpha = 1;
      ty += 52;
    }
  }

  updateToasts(dt) {
    for (const toast of this.toasts) toast.life -= dt;
    this.toasts = this.toasts.filter((toast) => toast.life > 0);
  }
}

// The full pack + crafting panel. Returns nothing; clicks are resolved by
// main.js against the same layout constants exported below.
export const PACK_LAYOUT = { x: 240, y: 120, w: 800, h: 520, slot: 52, gap: 8, cols: 6 };

export function drawPack(ctx, game) {
  const { player } = game;
  const L = PACK_LAYOUT;
  panel(ctx, L.x, L.y, L.w, L.h);
  ctx.fillStyle = PANEL.parchment;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Survivor’s Pack', L.x + 24, L.y + 38);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = PANEL.dim;
  ctx.fillText('Click food or a bandage to use it. Number keys pick the hotbar slot.', L.x + 24, L.y + 60);
  for (let i = 0; i < player.inventory.slots.length; i++) {
    const col = i % L.cols;
    const row = Math.floor(i / L.cols);
    const x = L.x + 24 + col * (L.slot + L.gap);
    const y = L.y + 78 + row * (L.slot + L.gap);
    drawSlot(ctx, player.inventory.slots[i], x, y, L.slot, player.selected === i);
  }
  const sel = player.inventory.slots[player.selected];
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = PANEL.parchment;
  if (sel) {
    const def = ITEMS[sel.id];
    ctx.fillText(`${def.name} × ${sel.count}`, L.x + 24, L.y + L.h - 24);
  }
  ctx.fillStyle = PANEL.dim;
  ctx.font = '12.5px Georgia, serif';
  const stats = player.stats;
  ctx.textAlign = 'right';
  ctx.fillText(`Gathered ${stats.gathered} · Crafted ${stats.crafted} · Built ${stats.built} · Kills ${stats.kills}`, L.x + L.w - 24, L.y + L.h - 24);
}

export const CRAFT_LAYOUT = { x: 190, y: 96, w: 900, h: 560, rowH: 56 };

export function recipeRowRect(index) {
  const L = CRAFT_LAYOUT;
  return { x: L.x + 20, y: L.y + 84 + index * L.rowH, w: L.w - 40, h: L.rowH - 8 };
}

export function drawCraft(ctx, game) {
  const { player, nearFire } = game;
  const L = CRAFT_LAYOUT;
  panel(ctx, L.x, L.y, L.w, L.h);
  ctx.fillStyle = PANEL.parchment;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Crafting — what your hands can answer the night with', L.x + 24, L.y + 38);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = PANEL.dim;
  ctx.fillText(nearFire ? 'You stand by a lit campfire: cooking is possible.' : 'Cooking needs a lit campfire nearby.', L.x + 24, L.y + 60);
  RECIPES.forEach((recipe, i) => {
    const r = recipeRowRect(i);
    const afford = player.inventory.has(recipe.cost);
    const placeOk = recipe.where === 'anywhere' || nearFire;
    ctx.fillStyle = afford && placeOk ? 'rgba(224,114,42,0.13)' : 'rgba(0,0,0,0.25)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fill();
    ctx.strokeStyle = afford && placeOk ? PANEL.trim : 'rgba(184,168,136,0.3)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawItemIcon(ctx, recipe.makes, r.x + 26, r.y + r.h / 2, 34);
    ctx.fillStyle = PANEL.parchment;
    ctx.font = 'bold 15.5px Georgia, serif';
    ctx.fillText(ITEMS[recipe.makes].name, r.x + 52, r.y + 21);
    ctx.font = '12.5px Georgia, serif';
    ctx.fillStyle = PANEL.dim;
    ctx.fillText(recipe.note, r.x + 52, r.y + 39);
    // Cost, right-aligned, each part green when held and red when missing.
    ctx.font = '13.5px Georgia, serif';
    let cx = r.x + r.w - 14;
    const parts = Object.entries(recipe.cost).reverse();
    for (const [id, n] of parts) {
      const have = player.inventory.count(id);
      const text = `${ITEMS[id].name} ${have}/${n}`;
      const wText = ctx.measureText(text).width;
      cx -= wText;
      ctx.fillStyle = have >= n ? '#9ec97f' : '#d9705f';
      ctx.textAlign = 'left';
      ctx.fillText(text, cx, r.y + r.h / 2 + 5);
      cx -= 16;
    }
    ctx.textAlign = 'left';
    if (!placeOk) {
      ctx.fillStyle = '#d9705f';
      ctx.font = '12px Georgia, serif';
      ctx.fillText('needs campfire', r.x + 52, r.y + r.h - 6);
    }
  });
  ctx.fillStyle = PANEL.dim;
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText('Click a recipe to craft it. C or Esc closes.', L.x + 24, L.y + L.h - 16);
}

// Placement ghost: a translucent square where a wall, fire or shelter will
// stand, green when the spot is free and red when it is not.
export function drawPlacementGhost(ctx, x, y, ok, kind) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = ok ? '#9ec97f' : '#d9705f';
  if (kind === 'wall') ctx.fillRect(x - 16, y - 12, 32, 24);
  else if (kind === 'leanto') { ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function bigTitle(ctx, title, sub) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.strokeStyle = 'rgba(10,7,4,0.85)';
  ctx.lineWidth = 8;
  ctx.strokeText(title, VIEW_W / 2, 218);
  ctx.fillText(title, VIEW_W / 2, 218);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = PANEL.parchment;
  ctx.fillText(sub, VIEW_W / 2, 254);
}

export function drawTitleScreen(ctx, t) {
  ctx.fillStyle = 'rgba(12,9,6,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigTitle(ctx, 'EMBERFALL', 'Survive the Ashwood — gather by day, hold the firelight by night');
  panel(ctx, VIEW_W / 2 - 330, 300, 660, 268);
  ctx.fillStyle = PANEL.parchment;
  ctx.font = '16.5px Georgia, serif';
  ctx.textAlign = 'left';
  const lines = [
    'You wake in a burnt-edge forest with empty hands and a long day ahead.',
    'Chop, gather and build before dusk: hunger and cold drain you, and',
    'ash wolves hunt everything that strays from the firelight.',
    '',
    'WASD / arrows — move        Mouse — aim, click — gather & fight',
    'E — eat or use the selected item      Shift — run (hungrier)',
    'C — crafting      I — pack      1–6 — hotbar      P — pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2 - 300, 342 + i * 27));
  ctx.textAlign = 'center';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  const pulse = 0.75 + Math.sin(t * 3) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillText('— Click to wake up —', VIEW_W / 2, 620);
  ctx.globalAlpha = 1;
}

export function drawDeathScreen(ctx, game) {
  ctx.fillStyle = 'rgba(20,4,4,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigTitle(ctx, 'THE EMBERS GO OUT', `You survived ${dayCount(game.t) - 1} full day${dayCount(game.t) > 2 ? 's' : ''} in the Ashwood`);
  const s = game.player.stats;
  panel(ctx, VIEW_W / 2 - 240, 320, 480, 190);
  ctx.fillStyle = PANEL.parchment;
  ctx.font = '17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Gathered ${s.gathered} things · Crafted ${s.crafted}`, VIEW_W / 2, 366);
  ctx.fillText(`Built ${s.built} structures · Drove off ${s.kills} creatures`, VIEW_W / 2, 398);
  ctx.fillText(`Ate ${s.eaten} meals`, VIEW_W / 2, 430);
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('Click to try another life', VIEW_W / 2, 478);
}

export function drawPauseScreen(ctx) {
  ctx.fillStyle = 'rgba(10,8,5,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillStyle = PANEL.parchment;
  ctx.fillText('Paused — the Ashwood waits', VIEW_W / 2, 380);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = PANEL.dim;
  ctx.fillText('P or Esc to return', VIEW_W / 2, 416);
}
