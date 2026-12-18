import Phaser from 'phaser';
import { SoundFX } from '../audio/SoundFX';
import { SaveManager } from '../state/SaveManager';

export function createChapterHeader(
  scene: Phaser.Scene,
  title: string,
  onExit?: () => void
): { statusText: Phaser.GameObjects.Text; setStatus: (text: string) => void } {
  const bar = scene.add.rectangle(320, 14, 640, 28, 0x1a1a2e, 0.85).setDepth(850).setScrollFactor(0);
  bar.setStrokeStyle(1, 0x5c3d2e, 0.9);

  // Back button
  const backBtn = scene.add
    .text(10, 14, '< MENU', {
      fontFamily: 'Courier New, monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#f4d58d',
      backgroundColor: '#3b2820',
      padding: { x: 6, y: 3 }
    })
    .setOrigin(0, 0.5)
    .setDepth(860)
    .setScrollFactor(0)
    .setInteractive({ useHandCursor: true });

  backBtn.on('pointerdown', () => {
    SoundFX.tap();
    onExit?.();
    scene.scene.start('ScrapbookMenuScene');
  });

  // Title
  scene.add
    .text(78, 14, title, {
      fontFamily: 'Courier New, monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#fff6e5'
    })
    .setOrigin(0, 0.5)
    .setDepth(860)
    .setScrollFactor(0);

  // Status right-aligned before mute icon
  const statusText = scene.add
    .text(588, 14, '', {
      fontFamily: 'Courier New, monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#a7f3d0'
    })
    .setOrigin(1, 0.5)
    .setDepth(860)
    .setScrollFactor(0);

  // Mute toggle
  const muteBtn = scene.add
    .text(630, 14, SaveManager.isMuted() ? 'MUTE' : 'SFX', {
      fontFamily: 'Courier New, monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: SaveManager.isMuted() ? '#9ca3af' : '#f4d58d',
      backgroundColor: '#2b213a',
      padding: { x: 4, y: 3 }
    })
    .setOrigin(1, 0.5)
    .setDepth(860)
    .setScrollFactor(0)
    .setInteractive({ useHandCursor: true });

  muteBtn.on('pointerdown', () => {
    const next = !SaveManager.isMuted();
    SaveManager.setMuted(next);
    muteBtn.setText(next ? 'MUTE' : 'SFX');
    muteBtn.setColor(next ? '#9ca3af' : '#f4d58d');
    if (!next) SoundFX.tap();
  });

  return {
    statusText,
    setStatus: (text: string) => statusText.setText(text)
  };
}
