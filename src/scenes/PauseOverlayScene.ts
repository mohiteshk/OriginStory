import Phaser from 'phaser';
import { SoundFX } from '../audio/SoundFX';
import { SaveManager } from '../state/SaveManager';

export interface PauseOverlayData {
  targetKey: string;
  title?: string;
  onExit?: () => void;
}

export class PauseOverlayScene extends Phaser.Scene {
  private targetKey = '';
  private overlayTitle = 'PAUSED';
  private onExit?: () => void;
  private openedAt = 0;
  private keyHandler?: (event: KeyboardEvent) => void;

  constructor() {
    super({ key: 'PauseOverlayScene' });
  }

  public init(data: PauseOverlayData): void {
    this.targetKey = data.targetKey;
    this.overlayTitle = data.title ?? 'PAUSED';
    this.onExit = data.onExit;
  }

  public create(): void {
    this.openedAt = performance.now();

    // Full-screen translucent dimmer blocking clicks to anything underneath
    this.add
      .rectangle(320, 180, 640, 360, 0x0f172a, 0.72)
      .setDepth(10)
      .setInteractive();

    // Warm scrapbook card
    this.add
      .rectangle(323, 183, 290, 214, 0x000000, 0.45)
      .setDepth(15);
    this.add
      .rectangle(320, 180, 290, 214, 0x5c3d2e)
      .setStrokeStyle(3, 0xf4d58d)
      .setDepth(20);
    this.add
      .rectangle(320, 180, 278, 202, 0xfdf0d5)
      .setStrokeStyle(2, 0xc89f68)
      .setDepth(21);

    // Header badge
    this.add
      .rectangle(320, 96, 132, 26, 0x3b2820)
      .setStrokeStyle(2, 0xf4d58d)
      .setDepth(25);
    this.add
      .text(320, 96, 'II  PAUSED', {
        fontFamily: 'Courier New, monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5)
      .setDepth(26);

    // Chapter title subtitle
    this.add
      .text(320, 122, this.overlayTitle, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#7c2d12',
        align: 'center',
        wordWrap: { width: 254, useAdvancedWrap: true }
      })
      .setOrigin(0.5)
      .setDepth(26);

    // Buttons
    this.createMenuButton(320, 154, 'RESUME', '#166534', '#ecfdf5', '#4ade80', () => {
      this.resumeTarget();
    });

    this.createMenuButton(320, 188, 'RESTART', '#92400e', '#fffbeb', '#fbbf24', () => {
      this.restartTarget();
    });

    const muteLabel = () => (SaveManager.isMuted() ? 'SFX: MUTED' : 'SFX: ON');
    const muteBtn = this.createMenuButton(
      320,
      222,
      muteLabel(),
      SaveManager.isMuted() ? '#4b5563' : '#1e3a8a',
      '#f8fafc',
      SaveManager.isMuted() ? '#9ca3af' : '#60a5fa',
      () => {
        const next = !SaveManager.isMuted();
        SaveManager.setMuted(next);
        muteBtn.label.setText(muteLabel());
        muteBtn.bg.setFillStyle(next ? 0x4b5563 : 0x1e3a8a);
        muteBtn.bg.setStrokeStyle(2, next ? 0x9ca3af : 0x60a5fa);
        if (!next) SoundFX.tap();
      }
    );

    this.createMenuButton(320, 256, '< BACK TO MENU', '#7f1d1d', '#fef2f2', '#f87171', () => {
      this.exitToMenu();
    });

    // Keyboard shortcut: Esc or P resumes
    const kb = this.input.keyboard;
    if (kb) {
      this.keyHandler = (event: KeyboardEvent) => {
        if (event.repeat) return;
        if (performance.now() - this.openedAt < 180) return;
        if (event.code === 'Escape' || event.code === 'KeyP') {
          event.preventDefault();
          this.resumeTarget();
        }
      };
      kb.on('keydown', this.keyHandler);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        if (this.keyHandler) {
          kb.off('keydown', this.keyHandler);
          this.keyHandler = undefined;
        }
      });
    }
  }

  private createMenuButton(
    x: number,
    y: number,
    text: string,
    bgColor: string,
    textColor: string,
    borderColor: string,
    onClick: () => void
  ): { bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text } {
    const bgHex = Phaser.Display.Color.HexStringToColor(bgColor).color;
    const borderHex = Phaser.Display.Color.HexStringToColor(borderColor).color;

    const bg = this.add
      .rectangle(x, y, 186, 26, bgHex)
      .setStrokeStyle(2, borderHex)
      .setDepth(25)
      .setInteractive({ useHandCursor: true });

    const label = this.add
      .text(x, y, text, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: textColor
      })
      .setOrigin(0.5)
      .setDepth(26);

    bg.on('pointerover', () => {
      bg.setScale(1.03);
      label.setScale(1.03);
    });
    bg.on('pointerout', () => {
      bg.setScale(1);
      label.setScale(1);
    });
    bg.on('pointerdown', () => {
      SoundFX.tap();
      onClick();
    });

    return { bg, label };
  }

  private resumeTarget(): void {
    SoundFX.tap();
    const target = this.targetKey;
    this.scene.stop('PauseOverlayScene');
    if (target && this.scene.isPaused(target)) {
      this.scene.resume(target);
    }
  }

  private restartTarget(): void {
    const target = this.targetKey;
    const onExit = this.onExit;
    onExit?.();
    this.scene.stop('PauseOverlayScene');
    if (target) {
      this.scene.stop(target);
      this.scene.start(target);
    }
  }

  private exitToMenu(): void {
    const target = this.targetKey;
    const onExit = this.onExit;
    onExit?.();
    this.scene.stop('PauseOverlayScene');
    if (target) {
      this.scene.stop(target);
    }
    this.scene.start('ScrapbookMenuScene');
  }
}
