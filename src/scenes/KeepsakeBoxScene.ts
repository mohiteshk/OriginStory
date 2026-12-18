import Phaser from 'phaser';
import { KEEPSAKES, type KeepsakeMeta } from '../data/keepsakes';
import { SaveManager } from '../state/SaveManager';
import { SoundFX } from '../audio/SoundFX';

export class KeepsakeBoxScene extends Phaser.Scene {
  private detailIcon!: Phaser.GameObjects.Image;
  private detailTitle!: Phaser.GameObjects.Text;
  private detailOrigin!: Phaser.GameObjects.Text;
  private detailTagline!: Phaser.GameObjects.Text;
  private detailDesc!: Phaser.GameObjects.Text;
  private slotHighlight!: Phaser.GameObjects.Rectangle;

  constructor() {
    super({ key: 'KeepsakeBoxScene' });
  }

  public create(): void {
    this.cameras.main.setBackgroundColor('#1a1a2e');

    // Wooden chest background
    const g = this.add.graphics();
    g.fillStyle(0x3a2214, 1);
    g.fillRect(0, 0, 640, 360);
    g.fillStyle(0x5c3d2e, 1);
    g.fillRoundedRect(20, 44, 600, 296, 8);
    g.lineStyle(3, 0xf4d58d, 0.9);
    g.strokeRoundedRect(20, 44, 600, 296, 8);

    // Header
    this.add
      .text(24, 22, 'KEEPSAKE BOX — SOUVENIRS & INSIDE JOKES', {
        fontFamily: 'Courier New, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0, 0.5);

    const backBtn = this.add
      .text(616, 22, '< BACK TO MENU', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#f4d58d',
        padding: { x: 8, y: 4 }
      })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });

    backBtn.on('pointerdown', () => {
      SoundFX.tap();
      this.scene.start('ScrapbookMenuScene');
    });

    // Detail panel on the right
    this.add.rectangle(466, 192, 276, 256, 0x2b1810).setStrokeStyle(2, 0xc89f68);
    this.add.rectangle(466, 118, 84, 84, 0x1a1a2e).setStrokeStyle(2, 0xf4d58d);

    this.detailIcon = this.add.image(466, 118, KEEPSAKES[0].iconKey).setDisplaySize(64, 64);
    this.detailTitle = this.add
      .text(466, 178, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fde047',
        align: 'center',
        wordWrap: { width: 256 }
      })
      .setOrigin(0.5);

    this.detailOrigin = this.add
      .text(466, 198, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        color: '#93c5fd'
      })
      .setOrigin(0.5);

    this.detailTagline = this.add
      .text(466, 216, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fbcfe8'
      })
      .setOrigin(0.5);

    this.detailDesc = this.add
      .text(466, 270, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        color: '#fff6e5',
        align: 'center',
        wordWrap: { width: 252 },
        lineSpacing: 5
      })
      .setOrigin(0.5);

    // Left grid (2 columns x 3 rows, 5 items)
    this.slotHighlight = this.add.rectangle(0, 0, 128, 72, 0xf4d58d, 0.15).setStrokeStyle(3, 0xfde047);

    KEEPSAKES.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 104 + col * 136;
      const y = 102 + row * 82;

      const unlocked = SaveManager.isKeepsakeUnlocked(item.id);
      const slot = this.add.rectangle(x, y, 124, 68, 0x3b2820).setStrokeStyle(2, 0x8b5a2b);

      const icon = this.add.image(x - 36, y, item.iconKey).setDisplaySize(36, 36);
      if (!unlocked) {
        icon.setTint(0x0f172a);
        icon.setAlpha(0.5);
      }

      const label = this.add
        .text(x - 10, y, unlocked ? item.name : '???\n(Locked)', {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: unlocked ? '#fff6e5' : '#94a3b8',
          wordWrap: { width: 72 }
        })
        .setOrigin(0, 0.5);

      void label;
      slot.setInteractive({ useHandCursor: true });
      slot.on('pointerdown', () => {
        SoundFX.tap();
        this.selectKeepsake(item, x, y, unlocked);
      });

      if (idx === 0) {
        this.selectKeepsake(item, x, y, unlocked);
      }
    });
  }

  private selectKeepsake(item: KeepsakeMeta, x: number, y: number, unlocked: boolean): void {
    this.slotHighlight.setPosition(x, y);
    this.detailIcon.setTexture(item.iconKey).setDisplaySize(64, 64);

    if (unlocked) {
      this.detailIcon.clearTint().setAlpha(1);
      this.detailTitle.setText(item.name);
      this.detailOrigin.setText(item.chapterLabel);
      this.detailTagline.setText(`"${item.tagline}"`);
      this.detailDesc.setText(item.description);
    } else {
      this.detailIcon.setTint(0x0f172a).setAlpha(0.45);
      this.detailTitle.setText('??? (Locked Keepsake)');
      this.detailOrigin.setText(item.chapterLabel);
      this.detailTagline.setText('Complete this chapter to unlock!');
      this.detailDesc.setText('A mysterious souvenir from Gokarna & Bangalore awaits inside.');
    }
  }
}
