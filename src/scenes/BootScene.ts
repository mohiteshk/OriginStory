import Phaser from 'phaser';
import dropinAssets from 'virtual:dropin-assets';
import { generateAllProceduralAssets } from '../textures/ProceduralAssets';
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
    for (const assetPath of dropinAssets) {
      const portraitMatch = assetPath.match(/\/assets\/portraits\/([^/]+)\.(png|jpe?g|webp)$/i);
      if (portraitMatch) {
        this.load.image(portraitMatch[1], assetPath);
        continue;
      }

      const photoMatch = assetPath.match(/\/assets\/photos\/(ch[1-5])\.(png|jpe?g|webp)$/i);
      if (photoMatch) {
        this.load.image(`photo_${photoMatch[1]}`, assetPath);
        continue;
      }

      const spriteMatch = assetPath.match(/\/assets\/sprites\/(me_walk|gf_walk)\.(png|webp)$/i);
      if (spriteMatch) {
        this.load.image(`${spriteMatch[1]}_raw`, assetPath);
      }
    }

    // Keep reference so barBg isn't flagged unused
    void barBg;
  }

  public create(): void {
    // Convert any dropped-in 4x4 walk sheets dynamically regardless of frame resolution
    this.sliceWalkSheetIfPresent('me_walk_raw', 'me_walk');
    this.sliceWalkSheetIfPresent('gf_walk_raw', 'gf_walk');

    // Fill in procedural pixel art for every texture not supplied in /public/assets/
    generateAllProceduralAssets(this);

    // Register 4-direction walk animations
    this.registerWalkAnimations('me_walk');
    this.registerWalkAnimations('gf_walk');

    this.scene.start('ScrapbookMenuScene');
  }

  private sliceWalkSheetIfPresent(rawKey: string, sheetKey: string): void {
    if (!this.textures.exists(rawKey)) return;
    const sourceImg = this.textures.get(rawKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const frameWidth = Math.max(8, Math.floor(sourceImg.width / 4));
    const frameHeight = Math.max(8, Math.floor(sourceImg.height / 4));
    if (!this.textures.exists(sheetKey)) {
      this.textures.addSpriteSheet(sheetKey, sourceImg as HTMLImageElement, { frameWidth, frameHeight });
    }
  }

  private registerWalkAnimations(sheetKey: string): void {
    const dirs = ['down', 'left', 'right', 'up'];
    dirs.forEach((dir, row) => {
      const animKey = `${sheetKey}_${dir}`;
      if (this.anims.exists(animKey)) return;
      this.anims.create({
        key: animKey,
        frames: this.anims.generateFrameNumbers(sheetKey, { start: row * 4, end: row * 4 + 3 }),
        frameRate: 8,
        repeat: -1
      });
    });
  }
}
