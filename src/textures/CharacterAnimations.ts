import Phaser from 'phaser';

export type WalkDir = 'down' | 'left' | 'right' | 'up';

export const WALK_FRAME_WIDTH = 48;
export const WALK_FRAME_HEIGHT = 64;
export const JUMP_FRAME_WIDTH = 64;
export const JUMP_FRAME_HEIGHT = 64;
export const FLEX_FRAME_WIDTH = 64;
export const FLEX_FRAME_HEIGHT = 64;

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
