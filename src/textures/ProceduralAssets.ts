import Phaser from 'phaser';
import type { Expression } from '../ui/DialogueSystem';

type Ctx = CanvasRenderingContext2D;

const HD_TEX_SCALE = 8;

function makeCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx, w: number, h: number) => void
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx, width, height);
  tex.refresh();
}

function makeScaledTexture(
  scene: Phaser.Scene,
  key: string,
  logicalW: number,
  logicalH: number,
  drawLogical: (ctx: Ctx, w: number, h: number) => void
): void {
  makeCanvasTexture(scene, key, logicalW * HD_TEX_SCALE, logicalH * HD_TEX_SCALE, (ctx) => {
    ctx.save();
    ctx.scale(HD_TEX_SCALE, HD_TEX_SCALE);
    drawLogical(ctx, logicalW, logicalH);
    ctx.restore();
  });
}

function roundRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string | CanvasGradient,
  stroke?: string,
  lineWidth = 0.8
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function ellipse(
  ctx: Ctx,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill?: string | CanvasGradient,
  stroke?: string,
  lineWidth = 0.8
): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function linearGrad(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  return g;
}

function radialGrad(
  ctx: Ctx,
  x0: number,
  y0: number,
  r0: number,
  x1: number,
  y1: number,
  r1: number,
  stops: [number, string][]
): CanvasGradient {
  const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  return g;
}

function drawPortrait(ctx: Ctx, role: 'me' | 'gf' | 'clerk' | 'friend', expr: Expression): void {
  const bgStops: Record<string, [string, string]> = {
    me: ['#dbeafe', '#93c5fd'],
    gf: ['#ffe4e6', '#fda4af'],
    clerk: ['#fef3c7', '#fcd34d'],
    friend: ['#d1fae5', '#6ee7b7']
  };
  const [bgTop, bgBot] = bgStops[role];
  ctx.fillStyle = linearGrad(ctx, 0, 0, 0, 48, [
    [0, bgTop],
    [1, bgBot]
  ]);
  ctx.fillRect(0, 0, 48, 48);

  // Soft vignette glow
  ellipse(ctx, 24, 22, 20, 20, 'rgba(255,255,255,0.28)');

  const skin = role === 'gf' ? '#f7cfa8' : role === 'me' ? '#eeb88c' : '#e6b889';
  const skinShade = '#d49664';
  const shirtMap: Record<string, [string, string]> = {
    me: ['#3b82f6', '#1d4ed8'],
    gf: ['#f43f5e', '#be123c'],
    clerk: ['#fbbf24', '#d97706'],
    friend: ['#10b981', '#047857']
  };
  const [shirtTop, shirtBot] = shirtMap[role];

  // Shoulders & shirt
  roundRect(
    ctx,
    9,
    35,
    30,
    15,
    8,
    linearGrad(ctx, 0, 35, 0, 48, [
      [0, shirtTop],
      [1, shirtBot]
    ]),
    '#1e1b2455',
    0.7
  );
  // Collar highlight
  ellipse(ctx, 24, 36.5, 6.5, 2.2, 'rgba(255,255,255,0.32)');

  // Neck
  roundRect(ctx, 20, 30, 8, 7, 3, skinShade);

  // Back hair for GF
  if (role === 'gf') {
    const hairDark = expr === 'absolute_terror' ? '#1c1226' : '#2f1f33';
    roundRect(ctx, 9.5, 11, 29, 27, 10, hairDark);
    if (expr === 'absolute_terror') {
      // Wild frizzed wet strands
      ellipse(ctx, 8, 13, 3, 5, hairDark);
      ellipse(ctx, 40, 13, 3, 5, hairDark);
      ellipse(ctx, 9.5, 29, 2.5, 6, hairDark);
      ellipse(ctx, 38.5, 29, 2.5, 6, hairDark);
    }
  }

  // Ears
  ellipse(ctx, 12, 22, 2.4, 3.2, skinShade, '#1e1b2444', 0.5);
  ellipse(ctx, 36, 22, 2.4, 3.2, skinShade, '#1e1b2444', 0.5);

  // Head with gentle radial shading
  roundRect(
    ctx,
    12.5,
    11,
    23,
    22.5,
    9.5,
    radialGrad(ctx, 21, 18, 2, 24, 22, 16, [
      [0, skin],
      [0.85, skin],
      [1, skinShade]
    ]),
    '#2b181066',
    0.7
  );

  // Front hair
  if (role === 'me') {
    const hGrad = linearGrad(ctx, 12, 4, 36, 17, [
      [0, '#2e263b'],
      [1, '#191620']
    ]);
    roundRect(ctx, 11.5, 6, 25, 9, 5, hGrad);
    ellipse(ctx, 22, 7.5, 10, 4.2, '#2a2335');
    roundRect(ctx, 11, 11, 3.8, 7.5, 2, '#1c1824');
    roundRect(ctx, 33.2, 11, 3.8, 7, 2, '#1c1824');
    // Messy hair tufts
    ellipse(ctx, 20, 13.8, 3, 2, '#1c1824');
    ellipse(ctx, 27, 13.2, 2.5, 1.8, '#1c1824');
  } else if (role === 'gf') {
    const hGrad = linearGrad(ctx, 12, 6, 36, 16, [
      [0, '#3e2942'],
      [1, '#261829']
    ]);
    roundRect(ctx, 11.5, 6.5, 25, 8, 5, hGrad);
    ellipse(ctx, 16, 13, 5, 3, '#2d1e2f');
    ellipse(ctx, 32, 13, 5, 3, '#2d1e2f');
    // Cute golden hair clip
    roundRect(ctx, 30.5, 9.5, 4.8, 2, 1, '#fbbf24', '#92400e', 0.4);
  } else if (role === 'clerk') {
    roundRect(ctx, 11, 5.5, 26, 8, 5, '#ef4444', '#7f1d1d', 0.6);
    roundRect(ctx, 12, 11, 29, 3.2, 1.5, '#b91c1c', '#7f1d1d', 0.5);
  } else {
    roundRect(ctx, 11.5, 7, 25, 7.5, 4.5, '#423023');
  }

  // Eyes & expressions
  if (expr === 'cool') {
    roundRect(ctx, 13.5, 17.5, 9.5, 6, 2, '#111827', '#374151', 0.5);
    roundRect(ctx, 25, 17.5, 9.5, 6, 2, '#111827', '#374151', 0.5);
    ctx.fillStyle = '#111827';
    ctx.fillRect(22.5, 19.2, 3, 1.6);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(15, 19);
    ctx.lineTo(18.5, 19);
    ctx.moveTo(26.5, 19);
    ctx.lineTo(30, 19);
    ctx.stroke();
  } else if (expr === 'squint') {
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(15.5, 20.5);
    ctx.lineTo(20.5, 20.5);
    ctx.moveTo(27.5, 20.5);
    ctx.lineTo(32.5, 20.5);
    ctx.moveTo(15.5, 17);
    ctx.lineTo(20.5, 17.6);
    ctx.moveTo(27.5, 17.6);
    ctx.lineTo(32.5, 17);
    ctx.stroke();
  } else if (expr === 'terrified' || expr === 'absolute_terror') {
    ellipse(ctx, 18, 20, 3.2, 3.4, '#ffffff', '#1f2937', 0.6);
    ellipse(ctx, 30, 20, 3.2, 3.4, '#ffffff', '#1f2937', 0.6);
    ellipse(ctx, 18, 20.2, 1.2, 1.2, '#111827');
    ellipse(ctx, 30, 20.2, 1.2, 1.2, '#111827');
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(18, 15.5, 3, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(30, 15.5, 3, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    // Expressive rounded eyes with highlights
    ellipse(ctx, 18, 20.5, 2.3, 2.7, '#ffffff');
    ellipse(ctx, 30, 20.5, 2.3, 2.7, '#ffffff');
    ellipse(ctx, 18.2, 20.8, 1.6, 2.0, '#1f2937');
    ellipse(ctx, 29.8, 20.8, 1.6, 2.0, '#1f2937');
    ellipse(ctx, 18.8, 19.9, 0.6, 0.6, '#ffffff');
    ellipse(ctx, 30.4, 19.9, 0.6, 0.6, '#ffffff');

    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    if (expr === 'smirk') {
      ctx.moveTo(15.5, 16.2);
      ctx.lineTo(20.5, 15.5);
      ctx.moveTo(27.5, 16.8);
      ctx.lineTo(32.5, 16.2);
    } else if (expr === 'mildly_nervous') {
      ctx.moveTo(15.5, 17);
      ctx.lineTo(20.5, 15.8);
      ctx.moveTo(27.5, 15.8);
      ctx.lineTo(32.5, 17);
    } else {
      ctx.moveTo(15.8, 16.4);
      ctx.lineTo(20.2, 16.4);
      ctx.moveTo(27.8, 16.4);
      ctx.lineTo(32.2, 16.4);
    }
    ctx.stroke();
  }

  // Soft cheek blush
  if (expr === 'blush' || expr === 'happy') {
    ellipse(ctx, 15.5, 24.5, 2.6, 1.4, 'rgba(251,113,133,0.48)');
    ellipse(ctx, 32.5, 24.5, 2.6, 1.4, 'rgba(251,113,133,0.48)');
  }

  // Mouth
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1.2;
  if (expr === 'happy' || expr === 'cool' || expr === 'blush') {
    ctx.beginPath();
    ctx.arc(24, 26.2, 4.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(20.5, 28);
    ctx.quadraticCurveTo(25, 28.8, 28.2, 26.8);
    ctx.stroke();
  } else if (expr === 'squint') {
    ctx.beginPath();
    ctx.moveTo(20.5, 28);
    ctx.lineTo(27.5, 28);
    ctx.stroke();
  } else if (expr === 'mildly_nervous') {
    ctx.beginPath();
    ctx.moveTo(19.5, 28.2);
    ctx.quadraticCurveTo(21.5, 27.2, 23.5, 28.2);
    ctx.quadraticCurveTo(25.5, 29.2, 28.5, 27.8);
    ctx.stroke();
  } else if (expr === 'terrified') {
    ellipse(ctx, 24, 28, 3, 2.3, '#ef4444', '#7f1d1d', 0.9);
  } else if (expr === 'absolute_terror') {
    roundRect(ctx, 19, 25.5, 10, 5.5, 2.5, '#7f1d1d', '#450a0a', 0.8);
    roundRect(ctx, 20.2, 26.2, 7.6, 1.2, 0.5, '#ffffff');
    roundRect(ctx, 20.2, 29.2, 7.6, 1.2, 0.5, '#ffffff');
  }

  // Sweat drops for nervous & terror states
  const drawDrop = (dx: number, dy: number, s = 1) => {
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.quadraticCurveTo(dx + 2.4 * s, dy + 3.2 * s, dx, dy + 4.8 * s);
    ctx.quadraticCurveTo(dx - 2.4 * s, dy + 3.2 * s, dx, dy);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ellipse(ctx, dx - 0.5 * s, dy + 2.7 * s, 0.5 * s, 0.9 * s, '#e0f2fe');
  };
  if (expr === 'mildly_nervous' || expr === 'terrified' || expr === 'absolute_terror') {
    drawDrop(38.5, 12.5, 1);
  }
  if (expr === 'absolute_terror') {
    drawDrop(8.5, 15, 0.95);
    drawDrop(40, 23, 0.85);
  }
}

function drawWalkSheet(ctx: Ctx, role: 'me' | 'gf'): void {
  const skin = role === 'gf' ? '#f7cfa8' : '#eeb88c';
  const hair = role === 'gf' ? '#2d1e2f' : '#1e1b24';
  const shirt = role === 'gf' ? '#e11d48' : '#2563eb';
  const pants = role === 'gf' ? '#1e3a8a' : '#374151';

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const ox = col * 16;
      const oy = row * 24;
      const bob = col % 2 === 1 ? -0.8 : 0;
      const step = col === 1 ? 1.1 : col === 3 ? -1.1 : 0;

      // Ground shadow
      ellipse(ctx, ox + 8, oy + 22, 4.5, 1.4, 'rgba(0,0,0,0.28)');

      // Legs
      roundRect(ctx, ox + 5, oy + 16 + (step > 0 ? -1 : 0), 2.5, 5.5, 1, pants);
      roundRect(ctx, ox + 8.5, oy + 16 + (step < 0 ? -1 : 0), 2.5, 5.5, 1, pants);

      // Torso
      roundRect(ctx, ox + 4, oy + 9.5 + bob, 8, 7.5, 2.2, shirt, '#1e1b2455', 0.4);

      // Arms
      roundRect(ctx, ox + 2, oy + 10 + bob + step, 2.2, 5.2, 1, skin);
      roundRect(ctx, ox + 11.8, oy + 10 + bob - step, 2.2, 5.2, 1, skin);

      // Head & Hair
      if (role === 'gf') {
        roundRect(ctx, ox + 3.2, oy + 3.5 + bob, 9.6, 8.2, 3, hair);
      }
      roundRect(ctx, ox + 4, oy + 2 + bob, 8, 8, 3.2, skin, '#2b181055', 0.4);
      roundRect(ctx, ox + 3.3, oy + 1.2 + bob, 9.4, 3.6, 2, hair);

      if (row === 0) {
        ellipse(ctx, ox + 6, oy + 6.5 + bob, 0.8, 1, '#111827');
        ellipse(ctx, ox + 10, oy + 6.5 + bob, 0.8, 1, '#111827');
      } else if (row === 1) {
        ellipse(ctx, ox + 5, oy + 6.5 + bob, 0.8, 1, '#111827');
      } else if (row === 2) {
        ellipse(ctx, ox + 11, oy + 6.5 + bob, 0.8, 1, '#111827');
      } else {
        roundRect(ctx, ox + 3.8, oy + 2.6 + bob, 8.4, 6.8, 2.8, hair);
      }
    }
  }
}

export function generateAllProceduralAssets(scene: Phaser.Scene): void {
  const meExprs: Expression[] = ['happy', 'smirk', 'squint', 'terrified', 'blush', 'cool'];
  meExprs.forEach((expr) => {
    makeScaledTexture(scene, `me_${expr}`, 48, 48, (ctx) => drawPortrait(ctx, 'me', expr));
  });

  const gfExprs: Expression[] = [
    'happy',
    'smirk',
    'squint',
    'mildly_nervous',
    'terrified',
    'absolute_terror',
    'blush'
  ];
  gfExprs.forEach((expr) => {
    makeScaledTexture(scene, `gf_${expr}`, 48, 48, (ctx) => drawPortrait(ctx, 'gf', expr));
  });

  makeScaledTexture(scene, 'clerk_happy', 48, 48, (ctx) => drawPortrait(ctx, 'clerk', 'happy'));
  makeScaledTexture(scene, 'friend_smirk', 48, 48, (ctx) => drawPortrait(ctx, 'friend', 'smirk'));

  // High-res walk sheets (512x768 -> 128x192 per frame)
  if (!scene.textures.exists('me_walk')) {
    makeScaledTexture(scene, 'me_walk', 64, 96, (ctx) => drawWalkSheet(ctx, 'me'));
    const tex = scene.textures.get('me_walk');
    scene.textures.addSpriteSheet('me_walk', tex, {
      frameWidth: 16 * HD_TEX_SCALE,
      frameHeight: 24 * HD_TEX_SCALE
    });
  }
  if (!scene.textures.exists('gf_walk')) {
    makeScaledTexture(scene, 'gf_walk', 64, 96, (ctx) => drawWalkSheet(ctx, 'gf'));
    const tex = scene.textures.get('gf_walk');
    scene.textures.addSpriteSheet('gf_walk', tex, {
      frameWidth: 16 * HD_TEX_SCALE,
      frameHeight: 24 * HD_TEX_SCALE
    });
  }

  // Shirtless flexing sprite with sunglasses
  makeScaledTexture(scene, 'me_flex', 24, 28, (ctx) => {
    ellipse(ctx, 12, 25.5, 5.5, 1.5, 'rgba(0,0,0,0.28)');
    roundRect(ctx, 7, 17.5, 10, 6.5, 2, '#1d4ed8', '#1e3a8a', 0.5);
    roundRect(ctx, 8, 22, 3, 4.2, 1.2, '#eab68b');
    roundRect(ctx, 13, 22, 3, 4.2, 1.2, '#eab68b');
    // Buff torso
    roundRect(ctx, 6, 9.5, 12, 9.5, 3, '#eab68b', '#c98a5b', 0.5);
    roundRect(ctx, 8, 11.5, 3.2, 2, 1, '#d49a6a');
    roundRect(ctx, 12.8, 11.5, 3.2, 2, 1, '#d49a6a');
    // Flexed arms
    roundRect(ctx, 2, 7, 4.2, 5.2, 1.8, '#eab68b');
    roundRect(ctx, 4, 10, 3.2, 3, 1.2, '#eab68b');
    roundRect(ctx, 17.8, 7, 4.2, 5.2, 1.8, '#eab68b');
    roundRect(ctx, 16.8, 10, 3.2, 3, 1.2, '#eab68b');
    // Head + shades
    roundRect(ctx, 8, 3, 8, 7.2, 3, '#eab68b');
    roundRect(ctx, 7.2, 1.2, 9.6, 3.2, 1.8, '#1e1b24');
    roundRect(ctx, 7.8, 5, 8.4, 2.2, 0.8, '#111827');
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(8.8, 5.4, 2, 0.8);
    ctx.fillRect(13.2, 5.4, 2, 0.8);
    // Sparkles
    ellipse(ctx, 2, 3.5, 1.3, 1.3, '#fde047');
    ellipse(ctx, 22, 2.5, 1.3, 1.3, '#fde047');
  });

  // Keepsakes (256x256)
  makeScaledTexture(scene, 'keepsake_raft_paddle', 32, 32, (ctx) => {
    ctx.save();
    ctx.translate(16, 16);
    ctx.rotate(-Math.PI / 4);
    roundRect(ctx, -12, -3.5, 11, 7, 2.5, '#2563eb', '#1e3a8a', 0.7);
    roundRect(ctx, -10.5, -2, 7.5, 2.2, 1, '#60a5fa');
    roundRect(ctx, -2, -1.3, 14, 2.6, 1.2, '#b45309', '#78350f', 0.6);
    roundRect(ctx, 10.5, -2.5, 4, 5, 1.5, '#f59e0b', '#92400e', 0.6);
    ctx.restore();
  });

  makeScaledTexture(scene, 'keepsake_carrom_striker', 32, 32, (ctx) => {
    ellipse(ctx, 16, 16, 12.5, 12.5, '#fef3c7', '#92400e', 0.9);
    ellipse(ctx, 16, 16, 8.5, 8.5, '#f59e0b', '#b45309', 0.7);
    ellipse(ctx, 16, 16, 4.5, 4.5, '#dc2626');
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(15, 11.2, 2, 9.6);
    ctx.fillRect(11.2, 15, 9.6, 2);
  });

  makeScaledTexture(scene, 'keepsake_water_bottles', 32, 32, (ctx) => {
    // Two glossy water bottles
    roundRect(ctx, 5, 9, 9.5, 19, 3, '#bae6fd', '#0284c7', 0.7);
    roundRect(ctx, 7.2, 5, 5, 4.2, 1.2, '#2563eb');
    roundRect(ctx, 5.5, 15, 8.5, 5, 1, '#0284c7');
    roundRect(ctx, 17.5, 10, 9.5, 18, 3, '#e0f2fe', '#0284c7', 0.7);
    roundRect(ctx, 19.7, 6, 5, 4.2, 1.2, '#2563eb');
    roundRect(ctx, 18, 16, 8.5, 5, 1, '#0284c7');
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(6.8, 10.5, 1.4, 14);
    ctx.fillRect(19.3, 11.5, 1.4, 13);
  });

  makeScaledTexture(scene, 'keepsake_bus_ticket', 32, 32, (ctx) => {
    roundRect(ctx, 3.5, 8, 25, 16, 2.5, '#fde68a', '#92400e', 0.8);
    roundRect(ctx, 3.5, 8, 25, 4.5, 2, '#db2777');
    roundRect(ctx, 6.5, 14.5, 14, 2, 1, '#78350f');
    roundRect(ctx, 6.5, 18.5, 18, 2, 1, '#78350f');
    ellipse(ctx, 24, 15.5, 1.8, 1.8, '#dc2626');
  });

  makeScaledTexture(scene, 'keepsake_nerf_gun', 32, 32, (ctx) => {
    roundRect(ctx, 4, 11, 22, 8.5, 2.5, '#f97316', '#9a3412', 0.7);
    roundRect(ctx, 24, 12, 5.5, 5.5, 1.5, '#ef4444');
    roundRect(ctx, 7, 18.5, 5.2, 8.5, 1.8, '#1d4ed8');
    roundRect(ctx, 11.5, 13.5, 11, 3, 1, '#facc15');
    roundRect(ctx, 9, 8.5, 6.5, 3, 1, '#2563eb');
  });

  // Chapter 1 rafting assets (empty raft hull so real walk sprites sit inside!)
  makeScaledTexture(scene, 'raft', 44, 56, (ctx) => {
    roundRect(ctx, 3, 3, 38, 50, 14, '#f59e0b', '#78350f', 1.2);
    roundRect(ctx, 6, 6, 32, 44, 11, '#fbbf24');
    roundRect(ctx, 10, 10, 24, 36, 8, '#78350f');
    roundRect(ctx, 12, 12, 20, 32, 6, '#5c2e14');
    // Bench planks
    roundRect(ctx, 11, 20, 22, 4, 1.5, '#b45309', '#451a03', 0.6);
    roundRect(ctx, 11, 35, 22, 4, 1.5, '#b45309', '#451a03', 0.6);
    // Side paddle
    roundRect(ctx, 0.5, 33, 43, 2.5, 1, '#78350f', '#451a03', 0.5);
  });

  makeScaledTexture(scene, 'splash', 28, 28, (ctx) => {
    ellipse(ctx, 14, 16, 11, 7, 'rgba(56,189,248,0.68)');
    ellipse(ctx, 14, 12, 8, 7, 'rgba(125,211,252,0.82)');
    ellipse(ctx, 14, 8, 4.5, 4, '#ffffff');
    ellipse(ctx, 6.5, 10, 2.5, 2.5, '#ffffff');
    ellipse(ctx, 21.5, 10, 2.5, 2.5, '#ffffff');
  });

  makeScaledTexture(scene, 'waterfall', 52, 44, (ctx) => {
    roundRect(ctx, 0, 0, 52, 11, 4, '#6b7280', '#374151', 0.8);
    roundRect(
      ctx,
      4,
      6,
      44,
      33,
      4,
      linearGrad(ctx, 0, 6, 0, 39, [
        [0, '#38bdf8'],
        [1, '#bae6fd']
      ])
    );
    roundRect(ctx, 8, 8, 8, 28, 3, 'rgba(224,242,254,0.85)');
    roundRect(ctx, 23, 8, 6, 28, 3, 'rgba(255,255,255,0.85)');
    roundRect(ctx, 36, 8, 8, 28, 3, 'rgba(224,242,254,0.85)');
    ellipse(ctx, 26, 38, 23, 4.5, 'rgba(255,255,255,0.85)');
  });

  makeScaledTexture(scene, 'river_rock', 28, 24, (ctx) => {
    ellipse(ctx, 14, 17, 11.5, 4.5, 'rgba(186,230,253,0.65)');
    ellipse(ctx, 14, 13.5, 11, 6.5, '#4b5563', '#1f2937', 0.7);
    ellipse(ctx, 13, 10.5, 8.5, 5, '#6b7280');
    ellipse(ctx, 12, 8.5, 5, 2.5, '#9ca3af');
  });

  // Chapter 2 Carrom assets
  makeScaledTexture(scene, 'carrom_striker', 24, 24, (ctx) => {
    ellipse(
      ctx,
      12,
      12,
      11,
      11,
      radialGrad(ctx, 9, 9, 1, 12, 12, 11, [
        [0, '#fef9c3'],
        [1, '#eab308']
      ]),
      '#854d0e',
      0.8
    );
    ellipse(ctx, 12, 12, 7.2, 7.2, '#f59e0b', '#b45309', 0.6);
    ellipse(ctx, 12, 12, 3.2, 3.2, '#dc2626');
  });

  makeScaledTexture(scene, 'coin_white', 16, 16, (ctx) => {
    ellipse(ctx, 8, 8, 7, 7, '#f8fafc', '#94a3b8', 0.8);
    ellipse(ctx, 8, 8, 4.8, 4.8, '#e2e8f0', '#cbd5e1', 0.6);
    ellipse(ctx, 8, 8, 2.2, 2.2, '#cbd5e1');
  });

  makeScaledTexture(scene, 'coin_black', 16, 16, (ctx) => {
    ellipse(ctx, 8, 8, 7, 7, '#1e293b', '#0f172a', 0.8);
    ellipse(ctx, 8, 8, 4.8, 4.8, '#334155', '#1e293b', 0.6);
    ellipse(ctx, 8, 8, 2.2, 2.2, '#0f172a');
  });

  makeScaledTexture(scene, 'coin_queen', 16, 16, (ctx) => {
    ellipse(ctx, 8, 8, 7, 7, '#e11d48', '#881337', 0.8);
    ellipse(ctx, 8, 8, 4.8, 4.8, '#fb7185', '#be123c', 0.6);
    ellipse(ctx, 8, 8, 2.2, 2.2, '#fef08a');
  });

  makeScaledTexture(scene, 'beer_mug', 22, 24, (ctx) => {
    roundRect(ctx, 14, 9, 6, 9.5, 2.5, undefined, '#e5e7eb', 2.2);
    roundRect(
      ctx,
      4,
      6,
      12,
      16,
      2.5,
      linearGrad(ctx, 0, 6, 0, 22, [
        [0, '#fcd34d'],
        [1, '#d97706']
      ]),
      '#92400e',
      0.7
    );
    ellipse(ctx, 10, 5.5, 7, 3, '#ffffff');
    ellipse(ctx, 6.5, 6.2, 3.2, 2.2, '#ffffff');
    ellipse(ctx, 13.5, 6.2, 3.2, 2.2, '#ffffff');
    roundRect(ctx, 6, 9, 2.2, 10, 1, 'rgba(255,255,255,0.45)');
  });

  // Chapter 3 Beach assets
  makeScaledTexture(scene, 'sand_spot', 18, 18, (ctx) => {
    ellipse(ctx, 9, 9.5, 7, 5, '#b45309');
    ellipse(ctx, 9, 8.5, 5.5, 4, '#d97706');
    ellipse(ctx, 8, 7.5, 2.8, 2.2, '#f59e0b');
  });

  makeScaledTexture(scene, 'palm_tree', 40, 52, (ctx) => {
    // Curved trunk
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(20, 49);
    ctx.quadraticCurveTo(18, 34, 20.5, 17);
    ctx.stroke();
    ellipse(ctx, 20, 49, 6, 2, '#92400e');
    // Fronds
    ellipse(ctx, 11, 13, 9, 3.2, '#15803d');
    ellipse(ctx, 29, 13, 9, 3.2, '#16a34a');
    ellipse(ctx, 13, 7.5, 7.5, 3, '#22c55e');
    ellipse(ctx, 27, 7.5, 7.5, 3, '#15803d');
    ellipse(ctx, 18, 16, 2.6, 2.4, '#854d0e');
    ellipse(ctx, 22, 16.5, 2.4, 2.2, '#713f12');
  });

  // Chapter 4 Boss
  makeScaledTexture(scene, 'brain_boss', 72, 64, (ctx) => {
    ellipse(ctx, 36, 30, 30, 17, '#6d28d9');
    ellipse(ctx, 24, 26, 16, 14, '#7c3aed');
    ellipse(ctx, 48, 26, 16, 14, '#7c3aed');
    ellipse(ctx, 36, 17, 18, 11, '#8b5cf6');
    // Brain folds
    ellipse(ctx, 26, 22, 8, 6, '#f472b6', '#be185d', 0.8);
    ellipse(ctx, 45, 22, 8, 6, '#f472b6', '#be185d', 0.8);
    ellipse(ctx, 36, 30, 12, 7, '#ec4899', '#be185d', 0.8);
    // Stressed eyes
    ellipse(ctx, 26, 30, 4.2, 4.2, '#ffffff', '#111827', 0.8);
    ellipse(ctx, 46, 30, 4.2, 4.2, '#ffffff', '#111827', 0.8);
    ellipse(ctx, 26.5, 30.5, 1.8, 1.8, '#111827');
    ellipse(ctx, 46.5, 30.5, 1.8, 1.8, '#111827');
    // Jagged worry mouth
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(26, 41);
    ctx.lineTo(30, 39);
    ctx.lineTo(34, 42);
    ctx.lineTo(38, 39);
    ctx.lineTo(42, 42);
    ctx.lineTo(46, 40);
    ctx.stroke();
    // Lightning bolts
    roundRect(ctx, 10, 46, 5, 10, 1.5, '#facc15', '#a16207', 0.6);
    roundRect(ctx, 57, 46, 5, 10, 1.5, '#facc15', '#a16207', 0.6);
  });

  // Chapter 5 Arcade assets
  makeScaledTexture(scene, 'arcade_monster', 32, 32, (ctx) => {
    roundRect(ctx, 4.5, 6.5, 23, 19.5, 8, '#84cc16', '#365314', 0.9);
    ellipse(ctx, 16, 17, 11.5, 7, '#65a30d');
    ellipse(ctx, 10.5, 14, 2.8, 2.8, '#ffffff');
    ellipse(ctx, 21.5, 14, 2.8, 2.8, '#ffffff');
    ellipse(ctx, 11, 14.5, 1.2, 1.2, '#111827');
    ellipse(ctx, 22, 14.5, 1.2, 1.2, '#111827');
    roundRect(ctx, 10, 20.5, 12, 4, 1.5, '#111827');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 20.8, 2.2, 2);
    ctx.fillRect(17.8, 20.8, 2.2, 2);
  });

  makeScaledTexture(scene, 'arcade_monster_red', 32, 32, (ctx) => {
    roundRect(ctx, 4.5, 6.5, 23, 19.5, 8, '#ef4444', '#7f1d1d', 1.1);
    ellipse(ctx, 11, 14, 3, 2.5, '#fef08a');
    ellipse(ctx, 21, 14, 3, 2.5, '#fef08a');
    roundRect(ctx, 10, 21, 12, 3, 1, '#450a0a');
  });

  makeScaledTexture(scene, 'arcade_monster_gold', 32, 32, (ctx) => {
    roundRect(ctx, 5, 8, 22, 18, 8, '#fbbf24', '#92400e', 1);
    roundRect(ctx, 10, 3, 12, 5, 1, '#fde047', '#92400e', 0.7);
    ellipse(ctx, 12, 15, 2, 2.4, '#1f2937');
    ellipse(ctx, 20, 15, 2, 2.4, '#1f2937');
  });

  makeScaledTexture(scene, 'arcade_crosshair', 32, 32, (ctx) => {
    ellipse(ctx, 16, 16, 12, 12, undefined, '#38bdf8', 2);
    ellipse(ctx, 16, 16, 3, 3, '#fde047');
  });

  makeScaledTexture(scene, 'arcade_baseball', 24, 24, (ctx) => {
    ellipse(ctx, 12, 12, 10, 10, '#f8fafc', '#475569', 1);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(6, 12, 6, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(18, 12, 6, Math.PI - 0.7, Math.PI + 0.7);
    ctx.stroke();
  });

  // Fallback portrait aliases for newly added expressions
  const extraMePortraits: Array<[string, Expression]> = [
    ['me_beach_exertion', 'cool'],
    ['me_shocked_happy', 'happy'],
    ['me_beaming', 'happy']
  ];
  for (const [k, fallback] of extraMePortraits) {
    makeScaledTexture(scene, k, 48, 48, (ctx) => drawPortrait(ctx, 'me', fallback));
  }
  const extraGfPortraits: Array<[string, Expression]> = [
    ['gf_shy_surprised', 'blush'],
    ['gf_laugh', 'happy']
  ];
  for (const [k, fallback] of extraGfPortraits) {
    makeScaledTexture(scene, k, 48, 48, (ctx) => drawPortrait(ctx, 'gf', fallback));
  }

  makeScaledTexture(scene, 'bowling_pin', 14, 24, (ctx) => {
    ellipse(ctx, 7, 16, 4.5, 6.5, '#f8fafc', '#94a3b8', 0.7);
    ellipse(ctx, 7, 5, 2.6, 3.2, '#f8fafc', '#94a3b8', 0.7);
    roundRect(ctx, 4.4, 7.2, 5.2, 2.8, 1, '#dc2626');
  });

  makeScaledTexture(scene, 'bowling_ball', 18, 18, (ctx) => {
    ellipse(
      ctx,
      9,
      9,
      8,
      8,
      radialGrad(ctx, 6.5, 6, 1, 9, 9, 8, [
        [0, '#60a5fa'],
        [1, '#1e3a8a']
      ]),
      '#172554',
      0.7
    );
    ellipse(ctx, 6, 6, 1.1, 1.1, '#93c5fd');
    ellipse(ctx, 9, 5, 1.1, 1.1, '#93c5fd');
    ellipse(ctx, 7, 8.8, 1.1, 1.1, '#93c5fd');
  });

  makeScaledTexture(scene, 'doll_target', 18, 22, (ctx) => {
    ellipse(ctx, 9, 6.5, 5, 4.5, '#f472b6', '#9d174d', 0.7);
    roundRect(ctx, 3.5, 10.5, 11, 10, 3.5, '#ec4899', '#9d174d', 0.7);
    ellipse(ctx, 7, 6, 1, 1, '#111827');
    ellipse(ctx, 11, 6, 1, 1, '#111827');
    roundRect(ctx, 7.2, 8.5, 3.6, 1, 0.5, '#7f1d1d');
  });

  makeScaledTexture(scene, 'nerf_dart', 14, 8, (ctx) => {
    roundRect(ctx, 0.5, 2, 10, 4, 1.5, '#3b82f6');
    roundRect(ctx, 9.5, 1, 4, 6, 2, '#f97316');
  });

  // High-resolution polaroid photos (1600x1040) & menu thumbnails (768x512)
  generateSouvenirArt(scene);
}

function generateSouvenirArt(scene: Phaser.Scene): void {
  // Ch1 photo: River rafting scene
  makeScaledTexture(scene, 'photo_ch1', 200, 130, (ctx) => {
    ctx.fillStyle = linearGrad(ctx, 0, 0, 0, 130, [
      [0, '#0369a1'],
      [0.5, '#0284c7'],
      [1, '#0ea5e9']
    ]);
    ctx.fillRect(0, 0, 200, 130);
    // Lush green riverbanks
    ctx.fillStyle = linearGrad(ctx, 0, 0, 36, 0, [
      [0, '#14532d'],
      [1, '#16a34a']
    ]);
    ctx.fillRect(0, 0, 34, 130);
    ctx.fillStyle = linearGrad(ctx, 166, 0, 200, 0, [
      [0, '#16a34a'],
      [1, '#14532d']
    ]);
    ctx.fillRect(166, 0, 34, 130);
    // Water ripples & foam
    roundRect(ctx, 42, 18, 116, 10, 5, 'rgba(186,230,253,0.4)');
    ellipse(ctx, 100, 96, 48, 16, 'rgba(255,255,255,0.28)');
    // Raft & characters
    roundRect(ctx, 74, 46, 52, 56, 16, '#f59e0b', '#92400e', 2);
    roundRect(ctx, 83, 53, 34, 42, 10, '#92400e');
    roundRect(ctx, 90, 54, 20, 14, 4, '#e11d48');
    ellipse(ctx, 100, 50, 8, 6, '#f5cba7');
    roundRect(ctx, 90, 74, 20, 14, 4, '#2563eb');
    ellipse(ctx, 100, 70, 8, 6, '#eab68b');
    ellipse(ctx, 68, 64, 7, 7, 'rgba(255,255,255,0.85)');
    ellipse(ctx, 132, 70, 7, 7, 'rgba(255,255,255,0.85)');
  });

  // Ch2 photo: Carrom board & beer
  makeScaledTexture(scene, 'photo_ch2', 200, 130, (ctx) => {
    ctx.fillStyle = linearGrad(ctx, 0, 0, 0, 130, [
      [0, '#3b1706'],
      [1, '#5c240a']
    ]);
    ctx.fillRect(0, 0, 200, 130);
    roundRect(ctx, 44, 10, 112, 110, 6, '#78350f', '#27150b', 2);
    roundRect(ctx, 54, 20, 92, 90, 3, '#fde68a', '#92400e', 1.2);
    for (const [px0, py0] of [
      [60, 26],
      [140, 26],
      [60, 104],
      [140, 104]
    ]) {
      ellipse(ctx, px0, py0, 4.5, 4.5, '#111827');
    }
    ellipse(ctx, 100, 65, 5.5, 5.5, '#e11d48', '#881337', 0.8);
    ellipse(ctx, 86, 58, 4.5, 4.5, '#1e293b');
    ellipse(ctx, 112, 74, 4.5, 4.5, '#f8fafc', '#94a3b8', 0.8);
    // Beer mug on side
    roundRect(ctx, 168, 76, 18, 25, 3, '#fbbf24', '#92400e', 1.2);
    ellipse(ctx, 177, 75, 11, 5, '#ffffff');
  });

  // Ch3 photo: Beach sunset & blurry flex
  makeScaledTexture(scene, 'photo_ch3', 200, 130, (ctx) => {
    ctx.fillStyle = linearGrad(ctx, 0, 0, 0, 56, [
      [0, '#ea580c'],
      [1, '#fb923c']
    ]);
    ctx.fillRect(0, 0, 200, 56);
    ellipse(
      ctx,
      100,
      31,
      17,
      17,
      radialGrad(ctx, 100, 31, 2, 100, 31, 18, [
        [0, '#fef08a'],
        [1, '#facc15']
      ])
    );
    ctx.fillStyle = linearGrad(ctx, 0, 54, 0, 88, [
      [0, '#0284c7'],
      [1, '#38bdf8']
    ]);
    ctx.fillRect(0, 54, 200, 34);
    ctx.fillStyle = linearGrad(ctx, 0, 86, 0, 130, [
      [0, '#fde047'],
      [1, '#f59e0b']
    ]);
    ctx.fillRect(0, 86, 200, 44);
    // Couple on shore
    roundRect(ctx, 74, 58, 18, 42, 6, '#eab68b');
    roundRect(ctx, 76, 82, 14, 17, 3, '#1d4ed8');
    roundRect(ctx, 75, 64, 16, 4.5, 1.5, '#111827');
    roundRect(ctx, 108, 62, 16, 38, 6, '#e11d48');
    ellipse(ctx, 116, 57, 6.5, 6.5, '#f5cba7');
  });

  // Ch4 photo: Night bus at Marathahalli
  makeScaledTexture(scene, 'photo_ch4', 200, 130, (ctx) => {
    ctx.fillStyle = linearGrad(ctx, 0, 0, 0, 130, [
      [0, '#090d1a'],
      [1, '#1e1b4b']
    ]);
    ctx.fillRect(0, 0, 200, 130);
    ellipse(ctx, 22, 20, 2.2, 2.2, '#fde047');
    ellipse(ctx, 172, 26, 2.2, 2.2, '#fde047');
    roundRect(ctx, 24, 24, 152, 84, 10, '#312e81', '#6366f1', 1.5);
    roundRect(ctx, 36, 34, 128, 46, 6, '#1e1b4b', '#818cf8', 1);
    roundRect(ctx, 78, 52, 16, 24, 4, '#2563eb');
    roundRect(ctx, 106, 54, 16, 22, 4, '#e11d48');
    // Heart glow
    ellipse(ctx, 97, 43, 4.5, 4.5, '#fb7185');
    ellipse(ctx, 103, 43, 4.5, 4.5, '#fb7185');
    ctx.beginPath();
    ctx.moveTo(92.8, 44.5);
    ctx.lineTo(100, 52);
    ctx.lineTo(107.2, 44.5);
    ctx.fillStyle = '#fb7185';
    ctx.fill();
    roundRect(ctx, 40, 88, 120, 12, 4, '#f59e0b');
  });

  // Ch5 photo: Arcade & Knockoff Nerf Gun
  makeScaledTexture(scene, 'photo_ch5', 200, 130, (ctx) => {
    ctx.fillStyle = linearGrad(ctx, 0, 0, 0, 130, [
      [0, '#1e0845'],
      [1, '#3b0764']
    ]);
    ctx.fillRect(0, 0, 200, 130);
    roundRect(ctx, 18, 22, 42, 84, 5, '#4c1d95', '#a78bfa', 1.2);
    roundRect(ctx, 24, 30, 30, 26, 3, '#38bdf8');
    roundRect(ctx, 140, 22, 42, 84, 5, '#831843', '#f472b6', 1.2);
    roundRect(ctx, 146, 30, 30, 26, 3, '#a3e635');
    roundRect(ctx, 74, 46, 20, 56, 6, '#2563eb');
    roundRect(ctx, 106, 50, 20, 52, 6, '#e11d48');
    ellipse(ctx, 84, 40, 8, 7.5, '#eab68b');
    ellipse(ctx, 116, 44, 8, 7.5, '#f5cba7');
    roundRect(ctx, 84, 62, 34, 10, 3, '#f97316', '#9a3412', 1);
  });

  // High-res menu thumbnails derived cleanly (768x512)
  const thumbW = 96 * HD_TEX_SCALE;
  const thumbH = 64 * HD_TEX_SCALE;
  for (let i = 1; i <= 5; i++) {
    makeCanvasTexture(scene, `thumb_ch${i}`, thumbW, thumbH, (ctx) => {
      const source = scene.textures.get(`photo_ch${i}`).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      ctx.drawImage(source, 0, 0, thumbW, thumbH);
    });
  }
}
