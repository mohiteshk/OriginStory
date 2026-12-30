import Phaser from 'phaser';

export type WalkDir = 'down' | 'left' | 'right' | 'up';

export const WALK_FRAME_WIDTH = 48;
export const WALK_FRAME_HEIGHT = 64;
export const JUMP_FRAME_WIDTH = 64;
export const JUMP_FRAME_HEIGHT = 64;
export const FLEX_FRAME_WIDTH = 64;
export const FLEX_FRAME_HEIGHT = 64;
export const WATERFALL_ACTION_FRAME_SIZE = 64;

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
    createSingle('me_wf_ready', 0);
    createSingle('me_wf_scoop', 1);
    createSingle('me_wf_charge', 2);
    createSingle('me_wf_throw', 3);
  }

  if (scene.textures.exists('gf_waterfall_block')) {
    const variants: Array<{ name: string; windup: number; impact: number }> = [
      { name: 'kick', windup: 0, impact: 4 },
      { name: 'punch', windup: 1, impact: 5 },
      { name: 'kiss', windup: 2, impact: 6 },
      { name: 'dodge', windup: 3, impact: 7 }
    ];
    for (const v of variants) {
      const key = `gf_wf_block_${v.name}`;
      if (!scene.anims.exists(key)) {
        scene.anims.create({
          key,
          frames: [
            { key: 'gf_waterfall_block', frame: v.windup },
            { key: 'gf_waterfall_block', frame: v.impact }
          ],
          frameRate: 6,
          repeat: 0
        });
      }
    }
  }

  if (scene.textures.exists('gf_waterfall_selfie')) {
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
    createSelfie('gf_wf_selfie_walk', 0);
    createSelfie('gf_wf_selfie_pose', 1);
    createSelfie('gf_wf_selfie_flash', 2);
    createSelfie('gf_wf_terrified', 3);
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
