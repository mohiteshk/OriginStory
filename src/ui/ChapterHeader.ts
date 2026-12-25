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

  // Status right-aligned before pause & mute buttons
  const statusText = scene.add
    .text(560, 14, '', {
      fontFamily: 'Courier New, monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#a7f3d0'
    })
    .setOrigin(1, 0.5)
    .setDepth(860)
    .setScrollFactor(0);

  let lastResumedAt = 0;
  const triggerPause = () => {
    if (!scene.scene.isActive(scene.scene.key)) return;
    if (scene.scene.isActive('PauseOverlayScene')) return;
    if (performance.now() - lastResumedAt < 180) return;
    SoundFX.tap();
    scene.input.keyboard?.resetKeys();
    scene.scene.launch('PauseOverlayScene', {
      targetKey: scene.scene.key,
      title,
      onExit
    });
    scene.scene.bringToTop('PauseOverlayScene');
    scene.scene.pause(scene.scene.key);
  };

  // Pause button
  const pauseBtn = scene.add
    .text(590, 14, 'II', {
      fontFamily: 'Courier New, monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#f4d58d',
      backgroundColor: '#2b213a',
      padding: { x: 6, y: 3 }
    })
    .setOrigin(1, 0.5)
    .setDepth(860)
    .setScrollFactor(0)
    .setInteractive({ useHandCursor: true });

  pauseBtn.on(
    'pointerdown',
    (_pointer: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
      event?.stopPropagation();
      triggerPause();
    }
  );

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

  const syncMuteLabel = () => {
    const muted = SaveManager.isMuted();
    muteBtn.setText(muted ? 'MUTE' : 'SFX');
    muteBtn.setColor(muted ? '#9ca3af' : '#f4d58d');
  };

  muteBtn.on('pointerdown', () => {
    const next = !SaveManager.isMuted();
    SaveManager.setMuted(next);
    syncMuteLabel();
    if (!next) SoundFX.tap();
  });

  // Sync mute badge and debounce when returning from PauseOverlayScene
  const onResume = () => {
    lastResumedAt = performance.now();
    syncMuteLabel();
  };
  scene.events.on(Phaser.Scenes.Events.RESUME, onResume);

  // Keyboard shortcut: Esc or P pauses the active chapter
  const kb = scene.input.keyboard;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat) return;
    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      triggerPause();
    }
  };
  kb?.on('keydown', onKeyDown);

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.RESUME, onResume);
    kb?.off('keydown', onKeyDown);
  });

  return {
    statusText,
    setStatus: (text: string) => statusText.setText(text)
  };
}
