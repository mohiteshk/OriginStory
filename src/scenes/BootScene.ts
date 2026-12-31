import Phaser from 'phaser';
import dropinAssets from 'virtual:dropin-assets';
import { generateAllProceduralAssets } from '../textures/ProceduralAssets';
import {
  FLEX_FRAME_HEIGHT,
  FLEX_FRAME_WIDTH,
  JUMP_FRAME_HEIGHT,
  JUMP_FRAME_WIDTH,
  registerCharacterWalkAnimations,
  registerFlexAnimations,
  registerJumpAnimations,
  registerWaterfallActionAnimations,
  WALK_FRAME_HEIGHT,
  WALK_FRAME_WIDTH,
  WATERFALL_ACTION_FRAME_SIZE,
  WATERFALL_WIDE_FRAME_HEIGHT,
  WATERFALL_WIDE_FRAME_WIDTH
} from '../textures/CharacterAnimations';
import { applyHdCamera } from '../main';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    applyHdCamera(this);
    // Loading bar in cozy dark scrapbook palette
    this.cameras.main.setBackgroundColor('#1a1a2e');
    this.add
      .text(320, 160, 'Opening Scrapbook...', {
        fontFamily: 'Courier New, monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5);

    const barBg = this.add.rectangle(320, 192, 220, 14, 0x2b213a).setStrokeStyle(2, 0xf4d58d);
    const barFill = this.add.rectangle(214, 192, 0, 8, 0xe84a5f).setOrigin(0, 0.5);

    this.load.on('progress', (val: number) => {
      barFill.width = 212 * val;
    });

    this.load.on('loaderror', () => {
      // Silently fall back to procedural textures if any drop-in asset fails to decode
    });

    // Queue any existing drop-in assets discovered under /public/assets/
    const baseUrl = import.meta.env.BASE_URL || '/';
    for (const rawAssetPath of dropinAssets) {
      const assetPath = `${baseUrl}${rawAssetPath.replace(/^\//, '')}`;
      const portraitMatch = rawAssetPath.match(/\/assets\/portraits\/([^/]+)\.(png|jpe?g|webp)$/i);
      if (portraitMatch) {
        this.load.image(portraitMatch[1], assetPath);
        continue;
      }

      const photoMatch = rawAssetPath.match(/\/assets\/photos\/(ch[1-5])\.(png|jpe?g|webp)$/i);
      if (photoMatch) {
        this.load.image(`photo_${photoMatch[1]}`, assetPath);
        continue;
      }

      const spriteMatch = rawAssetPath.match(
        /\/assets\/sprites\/(me_walk|gf_walk|me_walk_ch1|gf_walk_ch1|me_walk_shirtless|me_walk_arcade|gf_walk_arcade)\.(png|webp)$/i
      );
      if (spriteMatch) {
        this.load.spritesheet(spriteMatch[1], assetPath, {
          frameWidth: WALK_FRAME_WIDTH,
          frameHeight: WALK_FRAME_HEIGHT
        });
        continue;
      }

      const jumpMatch = rawAssetPath.match(/\/assets\/sprites\/(me_jump)\.(png|webp)$/i);
      if (jumpMatch) {
        this.load.spritesheet(jumpMatch[1], assetPath, {
          frameWidth: JUMP_FRAME_WIDTH,
          frameHeight: JUMP_FRAME_HEIGHT
        });
        continue;
      }

      const flexMatch = rawAssetPath.match(/\/assets\/sprites\/(me_flex)\.(png|webp)$/i);
      if (flexMatch) {
        this.load.spritesheet(flexMatch[1], assetPath, {
          frameWidth: FLEX_FRAME_WIDTH,
          frameHeight: FLEX_FRAME_HEIGHT
        });
        continue;
      }

      const wfWideMatch = rawAssetPath.match(
        /\/assets\/sprites\/(me_waterfall_actions|gf_block_kick|gf_block_punch|gf_block_kiss|gf_block_dodge)\.(png|webp)$/i
      );
      if (wfWideMatch) {
        this.load.spritesheet(wfWideMatch[1], assetPath, {
          frameWidth: WATERFALL_WIDE_FRAME_WIDTH,
          frameHeight: WATERFALL_WIDE_FRAME_HEIGHT
        });
        continue;
      }

      const wfActionMatch = rawAssetPath.match(
        /\/assets\/sprites\/(gf_waterfall_walk_phone|gf_waterfall_selfie|me_climb_slip)\.(png|webp)$/i
      );
      if (wfActionMatch) {
        this.load.spritesheet(wfActionMatch[1], assetPath, {
          frameWidth: WATERFALL_ACTION_FRAME_SIZE,
          frameHeight: WATERFALL_ACTION_FRAME_SIZE
        });
        continue;
      }

      const propMatch = rawAssetPath.match(/\/assets\/props\/([^/]+)\.(png|jpe?g|webp)$/i);
      if (propMatch) {
        this.load.image(propMatch[1], assetPath);
        continue;
      }

      const bgMatch = rawAssetPath.match(/\/assets\/bg\/([^/]+)\.(png|jpe?g|webp)$/i);
      if (bgMatch) {
        this.load.image(bgMatch[1], assetPath);
      }
    }

    void barBg;
  }

  public create(): void {
    // Fill in procedural pixel art for every texture not supplied in /public/assets/
    generateAllProceduralAssets(this);

    // Register 4-direction Stardew-style walk + idle animations & jump animations
    registerCharacterWalkAnimations(this, 'me_walk');
    registerCharacterWalkAnimations(this, 'gf_walk');
    registerCharacterWalkAnimations(this, 'me_walk_ch1', 'me_ch1');
    registerCharacterWalkAnimations(this, 'gf_walk_ch1', 'gf_ch1');
    registerCharacterWalkAnimations(this, 'me_walk_shirtless');
    registerCharacterWalkAnimations(this, 'me_walk_arcade', 'me_arcade');
    registerCharacterWalkAnimations(this, 'gf_walk_arcade', 'gf_arcade');
    registerJumpAnimations(this, 'me_jump');
    registerFlexAnimations(this, 'me_flex');
    registerWaterfallActionAnimations(this);

    this.scene.start('ScrapbookMenuScene');
  }
}
