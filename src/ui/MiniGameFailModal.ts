import Phaser from 'phaser';
import { SaveManager } from '../state/SaveManager';
import { SoundFX } from '../audio/SoundFX';

export interface FailModalOptions {
  title: string;
  reason: string;
  statText?: string;
  onRetry: () => void;
  onSwitchToStory?: () => void;
}

/**
 * Cozy retryable failure overlay shown in Pro Mode when a mini-game failure condition triggers.
 * Always offers an instant Retry and a Switch to Story Mode escape hatch.
 */
export function showMiniGameFailModal(scene: Phaser.Scene, opts: FailModalOptions): Phaser.GameObjects.Container {
  SoundFX.hurt();
  const c = scene.add.container(0, 0).setDepth(920).setScrollFactor(0);
  const veil = scene.add.rectangle(320, 180, 640, 360, 0x0f172a, 0.72).setInteractive();
  const panel = scene.add.rectangle(320, 180, 376, 188, 0x2b213a).setStrokeStyle(3, 0xfbbf24);

  const badge = scene.add
    .text(320, 108, 'PRO MODE — TRY AGAIN!', {
      fontFamily: 'Courier New, monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#1a1a2e',
      backgroundColor: '#fbbf24',
      padding: { x: 8, y: 2 }
    })
    .setOrigin(0.5);

  const title = scene.add
    .text(320, 134, opts.title, {
      fontFamily: 'Courier New, monospace',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#fff6e5'
    })
    .setOrigin(0.5);

  const reason = scene.add
    .text(320, 166, opts.reason, {
      fontFamily: 'Courier New, monospace',
      fontSize: '11px',
      color: '#fde68a',
      align: 'center',
      wordWrap: { width: 334 },
      lineSpacing: 3
    })
    .setOrigin(0.5);

  const children: Phaser.GameObjects.GameObject[] = [veil, panel, badge, title, reason];

  if (opts.statText) {
    children.push(
      scene.add
        .text(320, 198, opts.statText, {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#93c5fd'
        })
        .setOrigin(0.5)
    );
  }

  const retryBtn = scene.add
    .text(244, 236, '↻ RETRY', {
      fontFamily: 'Courier New, monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#1a1a2e',
      backgroundColor: '#86efac',
      padding: { x: 18, y: 7 }
    })
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });

  retryBtn.on('pointerdown', () => {
    SoundFX.tap();
    c.destroy();
    opts.onRetry();
  });

  const storyBtn = scene.add
    .text(392, 236, 'STORY MODE', {
      fontFamily: 'Courier New, monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#fff6e5',
      backgroundColor: '#64748b',
      padding: { x: 12, y: 7 }
    })
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });

  storyBtn.on('pointerdown', () => {
    SoundFX.tap();
    SaveManager.setGameMode('story');
    c.destroy();
    if (opts.onSwitchToStory) {
      opts.onSwitchToStory();
    } else {
      opts.onRetry();
    }
  });

  children.push(retryBtn, storyBtn);
  c.add(children);
  return c;
}
