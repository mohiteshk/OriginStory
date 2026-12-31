import Phaser from 'phaser';

export type WalkDir = 'down' | 'left' | 'right' | 'up';

export const WALK_FRAME_WIDTH = 48;
export const WALK_FRAME_HEIGHT = 64;
export const JUMP_FRAME_WIDTH = 64;
export const JUMP_FRAME_HEIGHT = 64;
export const FLEX_FRAME_WIDTH = 64;
export const FLEX_FRAME_HEIGHT = 64;
export const WATERFALL_ACTION_FRAME_SIZE = 64;
export const WATERFALL_WIDE_FRAME_WIDTH = 80;
export const WATERFALL_WIDE_FRAME_HEIGHT = 64;

const DIR_ROW: Record<WalkDir, number> = {
  down: 0,
  left: 1,
  right: 2,
  up: 3
};

export function getIdleFrame(dir: WalkDir): number {
  return DIR_ROW[dir] * 3 + 1;
}

export function registerCharacterWalkAnimations(
  scene: Phaser.Scene,
  sheetKey: string,
  animPrefix: string = sheetKey
): void {
  if (!scene.textures.exists(sheetKey)) return;
  const tex = scene.textures.get(sheetKey);
  const frameTotal = tex.frameTotal;
  const colsPerRow = frameTotal > 14 ? 4 : 3;

  (['down', 'left', 'right', 'up'] as WalkDir[]).forEach((dir) => {
    const row = DIR_ROW[dir];
    const animKey = `${animPrefix}_${dir}`;
    if (!scene.anims.exists(animKey)) {
      const indices =
        colsPerRow === 3
          ? [row * 3 + 0, row * 3 + 1, row * 3 + 2, row * 3 + 1]
          : [row * 4 + 0, row * 4 + 1, row * 4 + 2, row * 4 + 3];
      scene.anims.create({
        key: animKey,
        frames: indices.map((frame) => ({ key: sheetKey, frame })),
        frameRate: 7,
        repeat: -1
      });
    }

    const idleKey = `${animPrefix}_idle_${dir}`;
    if (!scene.anims.exists(idleKey)) {
      const idleFrame = colsPerRow === 3 ? row * 3 + 1 : row * 4 + 0;
      scene.anims.create({
        key: idleKey,
        frames: [{ key: sheetKey, frame: idleFrame }],
        frameRate: 1,
        repeat: 0
      });
    }
  });
}

export function updateCharacterWalkState(
  sprite: Phaser.GameObjects.Sprite,
  sheetKey: string,
  vx: number,
  vy: number,
  currentDir: WalkDir = 'down'
): WalkDir {
  if (Math.abs(vx) < 0.08 && Math.abs(vy) < 0.08) {
    sprite.anims.play(`${sheetKey}_idle_${currentDir}`, true);
    return currentDir;
  }

  let nextDir: WalkDir = currentDir;
  if (Math.abs(vx) > Math.abs(vy)) {
    nextDir = vx < 0 ? 'left' : 'right';
  } else {
    nextDir = vy < 0 ? 'up' : 'down';
  }
  sprite.anims.play(`${sheetKey}_${nextDir}`, true);
  return nextDir;
}

export function registerJumpAnimations(scene: Phaser.Scene, sheetKey = 'me_jump'): void {
  if (!scene.textures.exists(sheetKey)) return;
  if (!scene.anims.exists('me_jump_dive')) {
    scene.anims.create({
      key: 'me_jump_dive',
      frames: [
        { key: sheetKey, frame: 1 },
        { key: sheetKey, frame: 2 },
        { key: sheetKey, frame: 5 },
        { key: sheetKey, frame: 6 },
        { key: sheetKey, frame: 7 }
      ],
      frameRate: 8,
      repeat: 0
    });
  }
  if (!scene.anims.exists('me_jump_cannonball')) {
    scene.anims.create({
      key: 'me_jump_cannonball',
      frames: [
        { key: sheetKey, frame: 0 },
        { key: sheetKey, frame: 1 },
        { key: sheetKey, frame: 2 },
        { key: sheetKey, frame: 3 },
        { key: sheetKey, frame: 7 }
      ],
      frameRate: 8,
      repeat: 0
    });
  }
}

export function registerFlexAnimations(scene: Phaser.Scene, sheetKey = 'me_flex'): void {
  if (!scene.textures.exists(sheetKey)) return;
  const tex = scene.textures.get(sheetKey);
  const frameTotal = tex.frameTotal;
  const hasMultiFrame = frameTotal >= 5; // __BASE + 4 frames

  if (!scene.anims.exists('me_flex_pump')) {
    scene.anims.create({
      key: 'me_flex_pump',
      frames: hasMultiFrame
        ? [
            { key: sheetKey, frame: 0 },
            { key: sheetKey, frame: 1 },
            { key: sheetKey, frame: 2 },
            { key: sheetKey, frame: 3 },
            { key: sheetKey, frame: 2 },
            { key: sheetKey, frame: 3 }
          ]
        : [{ key: sheetKey, frame: 0 }],
      frameRate: 7,
      repeat: 0
    });
  }

  if (!scene.anims.exists('me_flex_hold')) {
    scene.anims.create({
      key: 'me_flex_hold',
      frames: hasMultiFrame
        ? [
            { key: sheetKey, frame: 2 },
            { key: sheetKey, frame: 3 }
          ]
        : [{ key: sheetKey, frame: 0 }],
      frameRate: 6,
      repeat: -1
    });
  }
}

export function registerWaterfallActionAnimations(scene: Phaser.Scene): void {
  if (scene.textures.exists('me_waterfall_actions')) {
    const tex = scene.textures.get('me_waterfall_actions');
    const hasEightFrames = tex.frameTotal >= 9; // __BASE + 8 frames (4x2 of 80x64)

    if (hasEightFrames) {
      if (!scene.anims.exists('me_wf_crouch_in')) {
        scene.anims.create({
          key: 'me_wf_crouch_in',
          frames: [
            { key: 'me_waterfall_actions', frame: 0 },
            { key: 'me_waterfall_actions', frame: 1 },
            { key: 'me_waterfall_actions', frame: 2 }
          ],
          frameRate: 12,
          repeat: 0
        });
      }
      if (!scene.anims.exists('me_wf_charge')) {
        scene.anims.create({
          key: 'me_wf_charge',
          frames: [
            { key: 'me_waterfall_actions', frame: 2 },
            { key: 'me_waterfall_actions', frame: 3 }
          ],
          frameRate: 8,
          repeat: 0
        });
      }
      if (!scene.anims.exists('me_wf_throw')) {
        scene.anims.create({
          key: 'me_wf_throw',
          frames: [
            { key: 'me_waterfall_actions', frame: 4 },
            { key: 'me_waterfall_actions', frame: 5 }
          ],
          frameRate: 13,
          repeat: 0
        });
      }
      if (!scene.anims.exists('me_wf_recover')) {
        scene.anims.create({
          key: 'me_wf_recover',
          frames: [
            { key: 'me_waterfall_actions', frame: 6 },
            { key: 'me_waterfall_actions', frame: 7 }
          ],
          frameRate: 9,
          repeat: 0
        });
      }
    } else {
      const createSingle = (key: string, frame: number) => {
        if (!scene.anims.exists(key)) {
          scene.anims.create({
            key,
            frames: [{ key: 'me_waterfall_actions', frame }],
            frameRate: 1,
            repeat: 0
          });
        }
      };
      createSingle('me_wf_crouch_in', 1);
      createSingle('me_wf_charge', 2);
      createSingle('me_wf_throw', 3);
      createSingle('me_wf_recover', 0);
    }
  }

  // Her 4-frame phone-walk cycle facing left
  if (scene.textures.exists('gf_waterfall_walk_phone') && !scene.anims.exists('gf_wf_selfie_walk')) {
    scene.anims.create({
      key: 'gf_wf_selfie_walk',
      frames: [
        { key: 'gf_waterfall_walk_phone', frame: 0 },
        { key: 'gf_waterfall_walk_phone', frame: 1 },
        { key: 'gf_waterfall_walk_phone', frame: 2 },
        { key: 'gf_waterfall_walk_phone', frame: 3 }
      ],
      frameRate: 7,
      repeat: -1
    });
  }

  // Her 4-frame cool block reactions (separate 4x1 sheets of 80x64)
  const blockSpecs: Array<{ name: string; sheet: string; frameRate: number }> = [
    { name: 'kick', sheet: 'gf_block_kick', frameRate: 9 },
    { name: 'punch', sheet: 'gf_block_punch', frameRate: 9 },
    { name: 'kiss', sheet: 'gf_block_kiss', frameRate: 7 },
    { name: 'dodge', sheet: 'gf_block_dodge', frameRate: 8 }
  ];
  for (const v of blockSpecs) {
    const key = `gf_wf_block_${v.name}`;
    if (scene.textures.exists(v.sheet) && !scene.anims.exists(key)) {
      scene.anims.create({
        key,
        frames: [
          { key: v.sheet, frame: 0 },
          { key: v.sheet, frame: 1 },
          { key: v.sheet, frame: 2 },
          { key: v.sheet, frame: 3 }
        ],
        frameRate: v.frameRate,
        repeat: 0
      });
    }
  }

  // Her 4x2 selfie & mildly-afraid sheet (64x64 cells)
  if (scene.textures.exists('gf_waterfall_selfie')) {
    const tex = scene.textures.get('gf_waterfall_selfie');
    const hasEightFrames = tex.frameTotal >= 9;

    if (hasEightFrames) {
      if (!scene.anims.exists('gf_wf_selfie_enter')) {
        scene.anims.create({
          key: 'gf_wf_selfie_enter',
          frames: [
            { key: 'gf_waterfall_selfie', frame: 0 },
            { key: 'gf_waterfall_selfie', frame: 1 }
          ],
          frameRate: 7,
          repeat: 0
        });
      }
      if (!scene.anims.exists('gf_wf_selfie_flash')) {
        scene.anims.create({
          key: 'gf_wf_selfie_flash',
          frames: [
            { key: 'gf_waterfall_selfie', frame: 2 },
            { key: 'gf_waterfall_selfie', frame: 1 },
            { key: 'gf_waterfall_selfie', frame: 2 }
          ],
          frameRate: 9,
          repeat: 0
        });
      }
      if (!scene.anims.exists('gf_wf_selfie_check')) {
        scene.anims.create({
          key: 'gf_wf_selfie_check',
          frames: [{ key: 'gf_waterfall_selfie', frame: 3 }],
          frameRate: 1,
          repeat: 0
        });
      }
      if (!scene.anims.exists('gf_wf_terrified')) {
        scene.anims.create({
          key: 'gf_wf_terrified',
          frames: [
            { key: 'gf_waterfall_selfie', frame: 4 },
            { key: 'gf_waterfall_selfie', frame: 5 },
            { key: 'gf_waterfall_selfie', frame: 6 },
            { key: 'gf_waterfall_selfie', frame: 7 }
          ],
          frameRate: 11,
          repeat: 0
        });
      }
    } else {
      const createSelfie = (key: string, frame: number) => {
        if (!scene.anims.exists(key)) {
          scene.anims.create({
            key,
            frames: [{ key: 'gf_waterfall_selfie', frame }],
            frameRate: 1,
            repeat: 0
          });
        }
      };
      createSelfie('gf_wf_selfie_enter', 1);
      createSelfie('gf_wf_selfie_flash', 2);
      createSelfie('gf_wf_selfie_check', 1);
      createSelfie('gf_wf_terrified', 3);
    }
  }

  if (scene.textures.exists('me_climb_slip')) {
    const createSlip = (key: string, frame: number) => {
      if (!scene.anims.exists(key)) {
        scene.anims.create({
          key,
          frames: [{ key: 'me_climb_slip', frame }],
          frameRate: 1,
          repeat: 0
        });
      }
    };
    createSlip('me_slip_skid', 0);
    createSlip('me_slip_flail', 1);
    createSlip('me_slip_embarrassed', 2);
  }
}
