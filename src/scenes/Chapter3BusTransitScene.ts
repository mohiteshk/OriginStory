import Phaser from 'phaser';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';

export class Chapter3BusTransitScene extends Phaser.Scene {
  private bgTile?: Phaser.GameObjects.TileSprite;
  private bus!: Phaser.GameObjects.Image;
  private busBaseY = 268;
  private dustTimer = 0;
  private elapsed = 0;
  private readonly durationSec = 7.0;
  private transitioning = false;

  constructor() {
    super({ key: 'Chapter3BusTransitScene' });
  }

  public create(): void {
    this.elapsed = 0;
    this.dustTimer = 0;
    this.transitioning = false;

    if (this.textures.exists('bus_coast_bg')) {
      this.bgTile = this.add
        .tileSprite(320, 180, 640, 360, 'bus_coast_bg')
        .setDepth(0);
    } else {
      this.add.rectangle(320, 180, 640, 360, 0x0284c7).setDepth(0);
      this.add.rectangle(320, 290, 640, 80, 0x374151).setDepth(1);
    }

    const header = createChapterHeader(this, 'CH.3 (2/3): COASTAL HIGHWAY');
    header.setStatus('ON THE ROAD');

    const busKey = this.textures.exists('gokarna_bus') ? 'gokarna_bus' : 'palm_tree';
    this.bus = this.add.image(-110, this.busBaseY, busKey).setDisplaySize(188, 112).setDepth(30);

    // Transition caption banner
    this.add
      .rectangle(320, 74, 460, 36, 0x1a1a2e, 0.86)
      .setStrokeStyle(2, 0xf4d58d)
      .setDepth(120);
    this.add
      .text(320, 74, 'After the waterfall... next stop: Gokarna Beach!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5)
      .setDepth(121);

    // Tap-to-skip button
    const skipBtn = this.add
      .text(620, 340, '[ SKIP >> ]', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#f4d58d',
        padding: { x: 10, y: 5 }
      })
      .setOrigin(1, 1)
      .setDepth(200)
      .setInteractive({ useHandCursor: true });

    skipBtn.on('pointerdown', () => {
      SoundFX.tap();
      this.finishTransit();
    });

    const kb = this.input.keyboard;
    if (kb) {
      const onKey = (e: KeyboardEvent) => {
        if (e.code === 'Space' || e.code === 'Enter') {
          this.finishTransit();
        }
      };
      kb.on('keydown', onKey);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.off('keydown', onKey));
    }

    this.cameras.main.fadeIn(260, 20, 24, 42);
  }

  private finishTransit(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(260, 20, 24, 42);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('Chapter3BeachScene');
    });
  }

  public update(time: number, deltaMs: number): void {
    if (this.transitioning) return;
    const dt = deltaMs / 1000;
    this.elapsed += dt;

    // Seamless scrolling coastal road parallax
    if (this.bgTile) {
      this.bgTile.tilePositionX += 96 * dt;
    }

    // Drive bus smoothly left-to-right across the coastal highway over 7 seconds
    const progress = Phaser.Math.Clamp(this.elapsed / this.durationSec, 0, 1);
    const targetX = Phaser.Math.Linear(-100, 750, progress);
    this.bus.x = targetX;
    this.bus.y = this.busBaseY + Math.sin(time * 0.022) * 1.6;

    // Dust puffs behind rear tire
    this.dustTimer -= dt;
    if (this.dustTimer <= 0 && this.bus.x > -40 && this.bus.x < 680) {
      this.dustTimer = 0.12;
      const puff = this.add
        .circle(this.bus.x - 76, this.busBaseY + 46, Phaser.Math.Between(3, 6), 0xfde68a, 0.55)
        .setDepth(25);
      this.tweens.add({
        targets: puff,
        x: puff.x - 34,
        y: puff.y - 8,
        scale: 1.9,
        alpha: 0,
        duration: 420,
        onComplete: () => puff.destroy()
      });
    }

    if (this.elapsed >= this.durationSec) {
      this.finishTransit();
    }
  }
}
