import Phaser from 'phaser';
import type { Expression } from '../ui/DialogueSystem';

type Ctx = CanvasRenderingContext2D;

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
  ctx.imageSmoothingEnabled = false;
  draw(ctx, width, height);
  tex.refresh();
}

function px(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function drawPortrait(
  ctx: Ctx,
  role: 'me' | 'gf' | 'clerk' | 'friend',
  expr: Expression
): void {
  // Warm backdrop
  const bgMap: Record<string, string> = {
    me: '#cbe4f9',
    gf: '#fde2e4',
    clerk: '#fef3c7',
    friend: '#d1fae5'
  };
  px(ctx, 0, 0, 48, 48, bgMap[role]);
  // Subtle pixel border shadow
  px(ctx, 0, 44, 48, 4, '#00000022');

  const skin = role === 'gf' ? '#f5cba7' : role === 'me' ? '#eab68b' : '#e5b887';
  const skinShade = '#d49a6a';

  // Shoulders / shirt
  const shirtColor =
    role === 'me'
      ? '#2563eb'
      : role === 'gf'
        ? '#e11d48'
        : role === 'clerk'
          ? '#f59e0b'
          : '#059669';
  px(ctx, 10, 36, 28, 12, shirtColor);
  px(ctx, 18, 36, 12, 4, '#ffffff33');

  // Neck
  px(ctx, 20, 31, 8, 6, skinShade);

  // Back hair for GF
  if (role === 'gf') {
    const hairColor = expr === 'absolute_terror' ? '#1f1629' : '#2d1e2f';
    px(ctx, 10, 12, 28, 25, hairColor);
    if (expr === 'absolute_terror') {
      // Wild frizzed wet hair tufts
      px(ctx, 7, 10, 4, 6, hairColor);
      px(ctx, 37, 10, 4, 6, hairColor);
      px(ctx, 9, 26, 3, 7, hairColor);
      px(ctx, 36, 26, 3, 7, hairColor);
    }
  }

  // Head
  px(ctx, 13, 12, 22, 21, skin);
  px(ctx, 15, 31, 18, 3, skinShade);

  // Ears
  px(ctx, 11, 19, 2, 5, skinShade);
  px(ctx, 35, 19, 2, 5, skinShade);

  // Hair front
  if (role === 'me') {
    px(ctx, 12, 7, 24, 8, '#1e1b24');
    px(ctx, 14, 5, 16, 4, '#2d2638');
    px(ctx, 11, 11, 4, 7, '#1e1b24');
    px(ctx, 33, 11, 4, 6, '#1e1b24');
    // Messy tuft
    px(ctx, 19, 13, 4, 3, '#1e1b24');
    px(ctx, 26, 12, 3, 3, '#1e1b24');
  } else if (role === 'gf') {
    px(ctx, 12, 7, 24, 7, '#2d1e2f');
    px(ctx, 13, 12, 6, 4, '#2d1e2f');
    px(ctx, 29, 12, 6, 4, '#2d1e2f');
    // Cute yellow hair clip
    px(ctx, 31, 10, 4, 2, '#fbbf24');
  } else if (role === 'clerk') {
    // Cap
    px(ctx, 11, 6, 26, 7, '#dc2626');
    px(ctx, 12, 11, 28, 3, '#b91c1c');
  } else {
    px(ctx, 12, 8, 24, 6, '#3f2e21');
  }

  // Eyes & expressions
  if (expr === 'cool') {
    // Sunglasses!
    px(ctx, 14, 18, 9, 6, '#111827');
    px(ctx, 25, 18, 9, 6, '#111827');
    px(ctx, 22, 19, 4, 2, '#111827');
    px(ctx, 15, 19, 3, 1, '#93c5fd');
    px(ctx, 26, 19, 3, 1, '#93c5fd');
  } else if (expr === 'squint') {
    px(ctx, 16, 20, 5, 2, '#1f2937');
    px(ctx, 27, 20, 5, 2, '#1f2937');
    px(ctx, 16, 17, 5, 1, '#1f2937');
    px(ctx, 27, 17, 5, 1, '#1f2937');
  } else if (expr === 'terrified' || expr === 'absolute_terror') {
    // Wide white eyes with tiny pupils
    px(ctx, 15, 17, 6, 6, '#ffffff');
    px(ctx, 27, 17, 6, 6, '#ffffff');
    px(ctx, 17, 19, 2, 2, '#111827');
    px(ctx, 29, 19, 2, 2, '#111827');
    // Raised eyebrows
    px(ctx, 15, 14, 6, 1, '#1f2937');
    px(ctx, 27, 14, 6, 1, '#1f2937');
  } else {
    // Normal bright eyes
    px(ctx, 16, 18, 4, 5, '#ffffff');
    px(ctx, 28, 18, 4, 5, '#ffffff');
    px(ctx, 17, 19, 3, 4, '#1f2937');
    px(ctx, 28, 19, 3, 4, '#1f2937');
    px(ctx, 18, 19, 1, 1, '#ffffff');
    px(ctx, 29, 19, 1, 1, '#ffffff');
    // Brows
    if (expr === 'smirk') {
      px(ctx, 16, 15, 5, 1, '#1f2937');
      px(ctx, 27, 16, 5, 1, '#1f2937');
    } else if (expr === 'mildly_nervous') {
      px(ctx, 15, 16, 5, 1, '#1f2937');
      px(ctx, 28, 15, 5, 1, '#1f2937');
    } else {
      px(ctx, 16, 16, 4, 1, '#1f2937');
      px(ctx, 28, 16, 4, 1, '#1f2937');
    }
  }

  // Blush
  if (expr === 'blush' || expr === 'happy') {
    px(ctx, 14, 24, 4, 2, '#fb7185aa');
    px(ctx, 30, 24, 4, 2, '#fb7185aa');
  }

  // Mouth
  if (expr === 'happy' || expr === 'cool' || expr === 'blush') {
    px(ctx, 20, 27, 8, 2, '#7f1d1d');
    px(ctx, 21, 28, 6, 2, '#ffffff');
  } else if (expr === 'smirk') {
    px(ctx, 21, 28, 6, 1, '#7f1d1d');
    px(ctx, 27, 27, 2, 1, '#7f1d1d');
  } else if (expr === 'squint') {
    px(ctx, 21, 28, 6, 1, '#7f1d1d');
  } else if (expr === 'mildly_nervous') {
    px(ctx, 20, 28, 3, 1, '#7f1d1d');
    px(ctx, 23, 27, 2, 1, '#7f1d1d');
    px(ctx, 25, 28, 3, 1, '#7f1d1d');
  } else if (expr === 'terrified') {
    px(ctx, 21, 26, 6, 4, '#7f1d1d');
    px(ctx, 22, 27, 4, 2, '#ef4444');
  } else if (expr === 'absolute_terror') {
    px(ctx, 19, 25, 10, 6, '#7f1d1d');
    px(ctx, 20, 26, 8, 1, '#ffffff');
    px(ctx, 20, 29, 8, 1, '#ffffff');
  }

  // Sweat / water drops for nervous & terror states
  if (expr === 'mildly_nervous' || expr === 'terrified' || expr === 'absolute_terror') {
    px(ctx, 37, 13, 3, 5, '#38bdf8');
    px(ctx, 38, 12, 1, 2, '#e0f2fe');
  }
  if (expr === 'absolute_terror') {
    px(ctx, 7, 15, 3, 5, '#38bdf8');
    px(ctx, 39, 23, 3, 4, '#38bdf8');
  }
}

function drawWalkSheet(ctx: Ctx, role: 'me' | 'gf'): void {
  // 4 columns (frames), 4 rows (0=down, 1=left, 2=right, 3=up), each frame 16x24
  const skin = role === 'gf' ? '#f5cba7' : '#eab68b';
  const hair = role === 'gf' ? '#2d1e2f' : '#1e1b24';
  const shirt = role === 'gf' ? '#e11d48' : '#2563eb';
  const pants = role === 'gf' ? '#1e3a8a' : '#374151';

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const ox = col * 16;
      const oy = row * 24;
      const bob = col % 2 === 1 ? -1 : 0;
      const step = col === 1 ? 1 : col === 3 ? -1 : 0;

      // Shadow
      px(ctx, ox + 4, oy + 21, 8, 2, '#00000044');

      // Legs
      px(ctx, ox + 5, oy + 16 + (step > 0 ? -1 : 0), 2, 5, pants);
      px(ctx, ox + 9, oy + 16 + (step < 0 ? -1 : 0), 2, 5, pants);

      // Torso
      px(ctx, ox + 4, oy + 10 + bob, 8, 7, shirt);

      // Arms
      px(ctx, ox + 2, oy + 10 + bob + step, 2, 5, skin);
      px(ctx, ox + 12, oy + 10 + bob - step, 2, 5, skin);

      // Head
      px(ctx, ox + 4, oy + 2 + bob, 8, 8, skin);
      px(ctx, ox + 3, oy + 1 + bob, 10, 4, hair);

      if (role === 'gf') {
        px(ctx, ox + 3, oy + 4 + bob, 2, 7, hair);
        px(ctx, ox + 11, oy + 4 + bob, 2, 7, hair);
      }

      // Direction face details
      if (row === 0) {
        // Down
        px(ctx, ox + 5, oy + 6 + bob, 2, 2, '#111827');
        px(ctx, ox + 9, oy + 6 + bob, 2, 2, '#111827');
      } else if (row === 1) {
        // Left
        px(ctx, ox + 4, oy + 6 + bob, 2, 2, '#111827');
      } else if (row === 2) {
        // Right
        px(ctx, ox + 10, oy + 6 + bob, 2, 2, '#111827');
      } else {
        // Up (hair covers back of head)
        px(ctx, ox + 4, oy + 3 + bob, 8, 6, hair);
      }
    }
  }
}

export function generateAllProceduralAssets(scene: Phaser.Scene): void {
  const meExprs: Expression[] = ['happy', 'smirk', 'squint', 'terrified', 'blush', 'cool'];
  meExprs.forEach((expr) => {
    makeCanvasTexture(scene, `me_${expr}`, 48, 48, (ctx) => drawPortrait(ctx, 'me', expr));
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
    makeCanvasTexture(scene, `gf_${expr}`, 48, 48, (ctx) => drawPortrait(ctx, 'gf', expr));
  });

  makeCanvasTexture(scene, 'clerk_happy', 48, 48, (ctx) => drawPortrait(ctx, 'clerk', 'happy'));
  makeCanvasTexture(scene, 'friend_smirk', 48, 48, (ctx) => drawPortrait(ctx, 'friend', 'smirk'));

  // Walk sheets (if not dropped in)
  if (!scene.textures.exists('me_walk')) {
    makeCanvasTexture(scene, 'me_walk', 64, 96, (ctx) => drawWalkSheet(ctx, 'me'));
    const tex = scene.textures.get('me_walk');
    scene.textures.addSpriteSheet('me_walk', tex, { frameWidth: 16, frameHeight: 24 });
  }
  if (!scene.textures.exists('gf_walk')) {
    makeCanvasTexture(scene, 'gf_walk', 64, 96, (ctx) => drawWalkSheet(ctx, 'gf'));
    const tex = scene.textures.get('gf_walk');
    scene.textures.addSpriteSheet('gf_walk', tex, { frameWidth: 16, frameHeight: 24 });
  }

  // Shirtless flexing sprite with sunglasses
  makeCanvasTexture(scene, 'me_flex', 24, 28, (ctx) => {
    px(ctx, 7, 24, 10, 2, '#00000044');
    // Shorts
    px(ctx, 7, 18, 10, 6, '#1d4ed8');
    // Legs
    px(ctx, 8, 22, 3, 4, '#eab68b');
    px(ctx, 13, 22, 3, 4, '#eab68b');
    // Buff torso
    px(ctx, 6, 10, 12, 9, '#eab68b');
    px(ctx, 8, 12, 3, 2, '#d49a6a');
    px(ctx, 13, 12, 3, 2, '#d49a6a');
    // Flexed arms
    px(ctx, 2, 7, 4, 5, '#eab68b');
    px(ctx, 4, 10, 3, 3, '#eab68b');
    px(ctx, 18, 7, 4, 5, '#eab68b');
    px(ctx, 17, 10, 3, 3, '#eab68b');
    // Head + shades
    px(ctx, 8, 3, 8, 7, '#eab68b');
    px(ctx, 7, 1, 10, 3, '#1e1b24');
    px(ctx, 8, 5, 8, 2, '#111827');
    px(ctx, 9, 5, 2, 1, '#93c5fd');
    px(ctx, 13, 5, 2, 1, '#93c5fd');
    // Sparkles
    px(ctx, 1, 3, 2, 2, '#fde047');
    px(ctx, 21, 2, 2, 2, '#fde047');
  });

  // Keepsakes (32x32)
  makeCanvasTexture(scene, 'keepsake_raft_paddle', 32, 32, (ctx) => {
    px(ctx, 6, 22, 10, 6, '#2563eb');
    px(ctx, 5, 24, 9, 5, '#3b82f6');
    for (let i = 0; i < 16; i++) {
      px(ctx, 13 + i * 0.7, 22 - i, 3, 3, '#b45309');
    }
    px(ctx, 23, 5, 5, 3, '#f59e0b');
  });

  makeCanvasTexture(scene, 'keepsake_carrom_striker', 32, 32, (ctx) => {
    px(ctx, 6, 6, 20, 20, '#fef3c7');
    px(ctx, 8, 4, 16, 24, '#fef3c7');
    px(ctx, 4, 8, 24, 16, '#fef3c7');
    px(ctx, 9, 9, 14, 14, '#f59e0b');
    px(ctx, 12, 12, 8, 8, '#dc2626');
    px(ctx, 15, 11, 2, 10, '#fffbeb');
    px(ctx, 11, 15, 10, 2, '#fffbeb');
  });

  makeCanvasTexture(scene, 'keepsake_water_bottles', 32, 32, (ctx) => {
    // Two plastic water bottles
    px(ctx, 5, 9, 9, 19, '#bae6fd');
    px(ctx, 7, 5, 5, 4, '#2563eb');
    px(ctx, 6, 15, 7, 5, '#0284c7');
    px(ctx, 17, 10, 9, 18, '#e0f2fe');
    px(ctx, 19, 6, 5, 4, '#2563eb');
    px(ctx, 18, 16, 7, 5, '#0284c7');
  });

  makeCanvasTexture(scene, 'keepsake_bus_ticket', 32, 32, (ctx) => {
    px(ctx, 4, 8, 24, 16, '#fde68a');
    px(ctx, 4, 8, 24, 4, '#db2777');
    px(ctx, 7, 14, 14, 2, '#78350f');
    px(ctx, 7, 18, 18, 2, '#78350f');
    px(ctx, 22, 14, 3, 2, '#dc2626');
  });

  makeCanvasTexture(scene, 'keepsake_nerf_gun', 32, 32, (ctx) => {
    px(ctx, 4, 11, 22, 8, '#f97316');
    px(ctx, 24, 12, 5, 5, '#ef4444');
    px(ctx, 7, 19, 5, 8, '#1d4ed8');
    px(ctx, 12, 13, 10, 3, '#facc15');
    px(ctx, 9, 9, 6, 3, '#2563eb');
  });

  // Chapter 1 rafting assets
  makeCanvasTexture(scene, 'raft', 36, 44, (ctx) => {
    // Yellow inflatable raft with two passengers
    px(ctx, 4, 4, 28, 36, '#f59e0b');
    px(ctx, 2, 8, 32, 28, '#fbbf24');
    px(ctx, 7, 9, 22, 26, '#92400e');
    // GF in front (panicking)
    px(ctx, 13, 10, 10, 8, '#e11d48');
    px(ctx, 14, 6, 8, 6, '#f5cba7');
    px(ctx, 13, 5, 10, 3, '#2d1e2f');
    // Me in back (steering happily)
    px(ctx, 13, 24, 10, 8, '#2563eb');
    px(ctx, 14, 20, 8, 6, '#eab68b');
    px(ctx, 13, 19, 10, 3, '#1e1b24');
    // Paddle
    px(ctx, 0, 26, 36, 2, '#78350f');
  });

  makeCanvasTexture(scene, 'splash', 28, 28, (ctx) => {
    px(ctx, 4, 12, 20, 12, '#38bdf8aa');
    px(ctx, 8, 6, 12, 14, '#7dd3fccc');
    px(ctx, 10, 4, 8, 8, '#ffffff');
    px(ctx, 4, 8, 4, 4, '#ffffff');
    px(ctx, 20, 8, 4, 4, '#ffffff');
  });

  makeCanvasTexture(scene, 'waterfall', 52, 44, (ctx) => {
    px(ctx, 0, 0, 52, 10, '#6b7280');
    px(ctx, 4, 6, 44, 32, '#38bdf8');
    px(ctx, 8, 8, 8, 28, '#bae6fd');
    px(ctx, 24, 8, 6, 28, '#e0f2fe');
    px(ctx, 36, 8, 8, 28, '#bae6fd');
    px(ctx, 2, 34, 48, 8, '#ffffffcc');
  });

  makeCanvasTexture(scene, 'river_rock', 28, 24, (ctx) => {
    px(ctx, 4, 6, 20, 14, '#4b5563');
    px(ctx, 2, 10, 24, 10, '#6b7280');
    px(ctx, 6, 4, 14, 6, '#9ca3af');
    px(ctx, 4, 18, 20, 4, '#bae6fd99');
  });

  // Chapter 2 Carrom assets
  makeCanvasTexture(scene, 'carrom_striker', 24, 24, (ctx) => {
    px(ctx, 5, 1, 14, 22, '#fef08a');
    px(ctx, 1, 5, 22, 14, '#fef08a');
    px(ctx, 3, 3, 18, 18, '#fef08a');
    px(ctx, 6, 6, 12, 12, '#f59e0b');
    px(ctx, 9, 9, 6, 6, '#dc2626');
  });

  makeCanvasTexture(scene, 'coin_white', 16, 16, (ctx) => {
    px(ctx, 3, 1, 10, 14, '#f8fafc');
    px(ctx, 1, 3, 14, 10, '#f8fafc');
    px(ctx, 4, 4, 8, 8, '#e2e8f0');
    px(ctx, 6, 6, 4, 4, '#cbd5e1');
  });

  makeCanvasTexture(scene, 'coin_black', 16, 16, (ctx) => {
    px(ctx, 3, 1, 10, 14, '#1e293b');
    px(ctx, 1, 3, 14, 10, '#1e293b');
    px(ctx, 4, 4, 8, 8, '#334155');
    px(ctx, 6, 6, 4, 4, '#0f172a');
  });

  makeCanvasTexture(scene, 'coin_queen', 16, 16, (ctx) => {
    px(ctx, 3, 1, 10, 14, '#e11d48');
    px(ctx, 1, 3, 14, 10, '#e11d48');
    px(ctx, 4, 4, 8, 8, '#fb7185');
    px(ctx, 6, 6, 4, 4, '#fef08a');
  });

  makeCanvasTexture(scene, 'beer_mug', 22, 24, (ctx) => {
    px(ctx, 4, 6, 12, 16, '#fbbf24');
    px(ctx, 16, 9, 4, 9, '#e5e7eb');
    px(ctx, 3, 3, 14, 5, '#ffffff');
    px(ctx, 6, 8, 3, 11, '#fde68a');
  });

  // Chapter 3 Beach assets
  makeCanvasTexture(scene, 'sand_spot', 18, 18, (ctx) => {
    px(ctx, 4, 3, 10, 12, '#d97706');
    px(ctx, 2, 6, 14, 7, '#b45309');
    px(ctx, 6, 5, 5, 5, '#f59e0b');
  });

  makeCanvasTexture(scene, 'palm_tree', 40, 52, (ctx) => {
    px(ctx, 18, 18, 5, 32, '#78350f');
    px(ctx, 16, 46, 9, 4, '#92400e');
    px(ctx, 4, 10, 16, 6, '#15803d');
    px(ctx, 20, 10, 16, 6, '#16a34a');
    px(ctx, 8, 4, 12, 6, '#22c55e');
    px(ctx, 20, 4, 12, 6, '#15803d');
    px(ctx, 16, 14, 8, 5, '#854d0e');
  });

  // Chapter 4 Boss
  makeCanvasTexture(scene, 'brain_boss', 72, 64, (ctx) => {
    // Anxious dark cloud
    px(ctx, 12, 16, 48, 32, '#6d28d9');
    px(ctx, 6, 22, 60, 22, '#7c3aed');
    px(ctx, 18, 8, 36, 14, '#8b5cf6');
    // Brain squiggles
    px(ctx, 20, 16, 12, 10, '#f472b6');
    px(ctx, 36, 16, 14, 10, '#f472b6');
    px(ctx, 24, 24, 22, 12, '#ec4899');
    // Stressed eyes
    px(ctx, 22, 26, 8, 8, '#ffffff');
    px(ctx, 42, 26, 8, 8, '#ffffff');
    px(ctx, 25, 29, 3, 3, '#111827');
    px(ctx, 45, 29, 3, 3, '#111827');
    // Jagged worry mouth
    px(ctx, 26, 40, 20, 3, '#111827');
    // Lightning bolts
    px(ctx, 10, 46, 5, 10, '#facc15');
    px(ctx, 56, 46, 5, 10, '#facc15');
  });

  // Chapter 5 Arcade assets
  makeCanvasTexture(scene, 'arcade_monster', 32, 32, (ctx) => {
    px(ctx, 6, 6, 20, 20, '#84cc16');
    px(ctx, 4, 10, 24, 14, '#65a30d');
    px(ctx, 8, 12, 5, 5, '#ffffff');
    px(ctx, 19, 12, 5, 5, '#ffffff');
    px(ctx, 10, 14, 2, 2, '#111827');
    px(ctx, 21, 14, 2, 2, '#111827');
    px(ctx, 10, 21, 12, 4, '#111827');
    px(ctx, 12, 21, 2, 2, '#ffffff');
    px(ctx, 18, 21, 2, 2, '#ffffff');
  });

  makeCanvasTexture(scene, 'bowling_pin', 14, 24, (ctx) => {
    px(ctx, 5, 2, 4, 5, '#f8fafc');
    px(ctx, 4, 7, 6, 3, '#dc2626');
    px(ctx, 3, 10, 8, 12, '#f8fafc');
  });

  makeCanvasTexture(scene, 'bowling_ball', 18, 18, (ctx) => {
    px(ctx, 3, 1, 12, 16, '#1d4ed8');
    px(ctx, 1, 3, 16, 12, '#1d4ed8');
    px(ctx, 5, 5, 2, 2, '#93c5fd');
    px(ctx, 8, 4, 2, 2, '#93c5fd');
    px(ctx, 6, 8, 2, 2, '#93c5fd');
  });

  makeCanvasTexture(scene, 'doll_target', 18, 22, (ctx) => {
    px(ctx, 4, 2, 10, 9, '#f472b6');
    px(ctx, 3, 11, 12, 10, '#ec4899');
    px(ctx, 6, 5, 2, 2, '#111827');
    px(ctx, 10, 5, 2, 2, '#111827');
    px(ctx, 7, 9, 4, 1, '#7f1d1d');
  });

  makeCanvasTexture(scene, 'nerf_dart', 14, 8, (ctx) => {
    px(ctx, 0, 2, 10, 4, '#3b82f6');
    px(ctx, 10, 1, 4, 6, '#f97316');
  });

  // Procedural fallback polaroid artwork (200x130) & menu thumbnails (96x64)
  generateSouvenirArt(scene);
}

function generateSouvenirArt(scene: Phaser.Scene): void {
  // Ch1 photo: River rafting scene
  makeCanvasTexture(scene, 'photo_ch1', 200, 130, (ctx) => {
    px(ctx, 0, 0, 200, 130, '#0284c7');
    px(ctx, 0, 0, 32, 130, '#15803d');
    px(ctx, 168, 0, 32, 130, '#15803d');
    px(ctx, 40, 20, 120, 12, '#38bdf8');
    px(ctx, 50, 80, 90, 28, '#ffffff44');
    // Raft & characters
    px(ctx, 76, 48, 48, 52, '#f59e0b');
    px(ctx, 84, 54, 32, 40, '#92400e');
    px(ctx, 90, 54, 20, 14, '#e11d48');
    px(ctx, 92, 46, 16, 10, '#f5cba7');
    px(ctx, 90, 74, 20, 14, '#2563eb');
    px(ctx, 92, 66, 16, 10, '#eab68b');
    px(ctx, 64, 58, 12, 12, '#ffffffcc');
    px(ctx, 124, 64, 12, 12, '#ffffffcc');
  });

  // Ch2 photo: Carrom board & beer
  makeCanvasTexture(scene, 'photo_ch2', 200, 130, (ctx) => {
    px(ctx, 0, 0, 200, 130, '#451a03');
    px(ctx, 44, 10, 112, 110, '#78350f');
    px(ctx, 54, 20, 92, 90, '#fde68a');
    px(ctx, 56, 22, 8, 8, '#111827');
    px(ctx, 136, 22, 8, 8, '#111827');
    px(ctx, 56, 100, 8, 8, '#111827');
    px(ctx, 136, 100, 8, 8, '#111827');
    px(ctx, 95, 60, 10, 10, '#e11d48');
    px(ctx, 82, 54, 8, 8, '#1e293b');
    px(ctx, 108, 70, 8, 8, '#f8fafc');
    // Beer mug on side
    px(ctx, 168, 76, 18, 24, '#fbbf24');
    px(ctx, 166, 70, 22, 8, '#ffffff');
  });

  // Ch3 photo: Beach sunset & blurry flex
  makeCanvasTexture(scene, 'photo_ch3', 200, 130, (ctx) => {
    px(ctx, 0, 0, 200, 52, '#fb923c');
    px(ctx, 85, 16, 30, 30, '#fde047');
    px(ctx, 0, 52, 200, 34, '#0284c7');
    px(ctx, 0, 86, 200, 44, '#fcd34d');
    // Couple silhouettes
    px(ctx, 74, 58, 18, 42, '#eab68b');
    px(ctx, 76, 82, 14, 16, '#1d4ed8');
    px(ctx, 75, 64, 16, 4, '#111827');
    px(ctx, 108, 62, 16, 38, '#e11d48');
    px(ctx, 110, 52, 12, 12, '#f5cba7');
  });

  // Ch4 photo: Night bus at Marathahalli
  makeCanvasTexture(scene, 'photo_ch4', 200, 130, (ctx) => {
    px(ctx, 0, 0, 200, 130, '#0f172a');
    // Stars & city lights
    px(ctx, 20, 18, 4, 4, '#fde047');
    px(ctx, 170, 24, 4, 4, '#fde047');
    // Bus frame
    px(ctx, 24, 24, 152, 84, '#312e81');
    px(ctx, 36, 34, 128, 46, '#1e1b4b');
    // Window glow + couple holding hands
    px(ctx, 78, 52, 16, 24, '#2563eb');
    px(ctx, 106, 54, 16, 22, '#e11d48');
    px(ctx, 94, 40, 12, 10, '#fb7185');
    px(ctx, 96, 38, 8, 4, '#fb7185');
    px(ctx, 40, 88, 120, 12, '#f59e0b');
  });

  // Ch5 photo: Arcade & Knockoff Nerf Gun
  makeCanvasTexture(scene, 'photo_ch5', 200, 130, (ctx) => {
    px(ctx, 0, 0, 200, 130, '#2e1065');
    // Arcade cabinets
    px(ctx, 18, 22, 42, 84, '#4c1d95');
    px(ctx, 24, 30, 30, 26, '#38bdf8');
    px(ctx, 140, 22, 42, 84, '#831843');
    px(ctx, 146, 30, 30, 26, '#a3e635');
    // Couple holding orange nerf gun
    px(ctx, 74, 46, 20, 56, '#2563eb');
    px(ctx, 106, 50, 20, 52, '#e11d48');
    px(ctx, 76, 34, 16, 14, '#eab68b');
    px(ctx, 108, 38, 16, 14, '#f5cba7');
    px(ctx, 84, 62, 34, 10, '#f97316');
  });

  // Menu thumbnails derived cleanly
  for (let i = 1; i <= 5; i++) {
    makeCanvasTexture(scene, `thumb_ch${i}`, 96, 64, (ctx) => {
      const source = scene.textures.get(`photo_ch${i}`).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      ctx.drawImage(source, 0, 0, 96, 64);
    });
  }
}
