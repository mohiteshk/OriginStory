import Phaser from 'phaser';
import { CHAPTERS, DLC_TEASER } from '../data/chapters';
import { ACHIEVEMENTS } from '../data/achievements';
import { SaveManager } from '../state/SaveManager';
import { SoundFX } from '../audio/SoundFX';
import { isFullscreenActive, toggleFullscreen } from '../main';

export class ScrapbookMenuScene extends Phaser.Scene {
  private modalContainer?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'ScrapbookMenuScene' });
  }

  public create(): void {
    this.modalContainer = undefined;
    this.drawWoodenTableBackdrop();
    this.drawHeader();
    this.drawPolaroidGrid();
    this.drawBottomControls();
    this.cameras.main.fadeIn(260, 26, 26, 46);
  }

  private drawWoodenTableBackdrop(): void {
    const g = this.add.graphics();
    g.fillStyle(0x3a2214, 1);
    g.fillRect(0, 0, 640, 360);

    for (let y = 0; y < 360; y += 36) {
      g.fillStyle(y % 72 === 0 ? 0x462918 : 0x3e2415, 1);
      g.fillRect(0, y, 640, 34);
      g.fillStyle(0x27150b, 0.7);
      g.fillRect(0, y + 34, 640, 2);
    }

    // Open scrapbook parchment mat
    g.fillStyle(0x24140b, 0.45);
    g.fillRoundedRect(24, 42, 594, 272, 8);
    g.fillStyle(0xf6e7cb, 1);
    g.fillRoundedRect(20, 38, 600, 272, 8);
    g.lineStyle(3, 0x8b5a2b, 1);
    g.strokeRoundedRect(20, 38, 600, 272, 8);

    // Center spine crease
    g.fillStyle(0xd9c29c, 0.9);
    g.fillRect(318, 42, 4, 264);
  }

  private drawHeader(): void {
    this.add
      .text(22, 19, 'VOLUME 1: GOKARNA & THE FIRST DATE', {
        fontFamily: 'Courier New, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f4d58d',
        stroke: '#1a1a2e',
        strokeThickness: 3
      })
      .setOrigin(0, 0.5);

    // Compact segmented [STORY | PRO] mode switch
    const isPro = SaveManager.isProMode();
    const pillBg = this.add
      .rectangle(466, 19, 118, 22, 0x1a1a2e)
      .setStrokeStyle(2, isPro ? 0xf59e0b : 0x64748b);

    const storySeg = this.add
      .text(437, 19, 'STORY', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: !isPro ? '#1a1a2e' : '#94a3b8',
        backgroundColor: !isPro ? '#86efac' : '#1a1a2e',
        padding: { x: 8, y: 3 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const proSeg = this.add
      .text(497, 19, 'PRO', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: isPro ? '#1a1a2e' : '#94a3b8',
        backgroundColor: isPro ? '#fbbf24' : '#1a1a2e',
        padding: { x: 10, y: 3 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    storySeg.on('pointerdown', () => {
      if (!SaveManager.isProMode()) return;
      SoundFX.tap();
      SaveManager.setGameMode('story');
      this.scene.restart();
    });

    proSeg.on('pointerdown', () => {
      if (SaveManager.isProMode()) return;
      SoundFX.alert();
      SaveManager.setGameMode('pro');
      this.scene.restart();
    });

    void pillBg;

    // Settings gear button (tucks away Dev Unlock & Reset Progress)
    const gearBtn = this.add
      .text(548, 19, '⚙', {
        fontFamily: 'Courier New, monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: SaveManager.isDevUnlockAll() ? '#86efac' : '#f4d58d',
        backgroundColor: '#1a1a2e',
        padding: { x: 7, y: 2 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    gearBtn.on('pointerdown', () => {
      SoundFX.tap();
      this.openSettingsModal();
    });

    // Fullscreen button
    const fullBtn = this.add
      .text(618, 19, isFullscreenActive() ? '⤢ EXIT' : '⤢ FULL', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#93c5fd',
        backgroundColor: '#1a1a2e',
        padding: { x: 6, y: 4 }
      })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });

    fullBtn.on('pointerdown', () => {
      SoundFX.tap();
      void toggleFullscreen();
    });

    const onFsChange = () => {
      if (fullBtn.scene) {
        fullBtn.setText(isFullscreenActive() ? '⤢ EXIT' : '⤢ FULL');
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('fullscreenchange', onFsChange);
    });
  }

  private drawPolaroidGrid(): void {
    const startX = 128;
    const startY = 108;
    const colGap = 192;
    const rowGap = 128;
    const tilts = [-0.028, 0.02, -0.02, 0.024, -0.022, 0.028];

    CHAPTERS.forEach((ch, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = startX + col * colGap;
      const y = startY + row * rowGap;

      const unlocked = SaveManager.isChapterUnlocked(ch.id);
      const completed = SaveManager.isChapterCompleted(ch.id);
      const proCleared = SaveManager.isProChapterCompleted(ch.id);
      const best = SaveManager.getChapterBest(ch.id);

      const card = this.add.container(x, y);
      card.setRotation(tilts[idx]);

      const shadow = this.add.rectangle(3, 4, 166, 110, 0x000000, 0.25);
      const paper = this.add.rectangle(0, 0, 166, 110, 0xfffdf7).setStrokeStyle(2, 0xd6c3a5);
      const tape = this.add.rectangle(0, -55, 34, 10, 0xfde68a, 0.85).setStrokeStyle(1, 0xd97706, 0.4);

      const photoTex = this.textures.exists(ch.photoKey) ? ch.photoKey : ch.thumbKey;
      const thumb = this.add.image(0, -14, photoTex).setDisplaySize(148, 66);

      const title = this.add
        .text(0, 29, `Ch.${ch.number}: ${ch.title}`, {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#2b1810',
          align: 'center',
          wordWrap: { width: 154 }
        })
        .setOrigin(0.5);

      const sub = this.add
        .text(0, 46, unlocked ? ch.location : `Locked (Finish Ch.${ch.number - 1})`, {
          fontFamily: 'Courier New, monospace',
          fontSize: '9px',
          color: unlocked ? '#6b4c35' : '#991b1b'
        })
        .setOrigin(0.5);

      card.add([shadow, paper, thumb, tape, title, sub]);

      if (completed) {
        const starBadge = best ? '★'.repeat(best.stars) + '☆'.repeat(3 - best.stars) : 'DONE ★';
        const stamp = this.add
          .text(52, -42, starBadge, {
            fontFamily: 'Courier New, monospace',
            fontSize: '9px',
            fontStyle: 'bold',
            color: best && best.stars === 3 ? '#b45309' : '#15803d',
            backgroundColor: best && best.stars === 3 ? '#fef08a' : '#dcfce7',
            padding: { x: 4, y: 2 }
          })
          .setOrigin(0.5)
          .setRotation(0.1);
        card.add(stamp);
      }

      if (proCleared) {
        const proSeal = this.add
          .text(-56, -42, 'PRO ✓', {
            fontFamily: 'Courier New, monospace',
            fontSize: '8px',
            fontStyle: 'bold',
            color: '#1a1a2e',
            backgroundColor: '#fbbf24',
            padding: { x: 4, y: 2 }
          })
          .setOrigin(0.5)
          .setRotation(-0.12);
        card.add(proSeal);
      }

      if (!unlocked) {
        const veil = this.add.rectangle(0, -14, 148, 66, 0x0f172a, 0.72);
        const lockLabel = this.add
          .text(0, -14, '🔒 LOCKED', {
            fontFamily: 'Courier New, monospace',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#f4d58d'
          })
          .setOrigin(0.5);
        card.add([veil, lockLabel]);
      }

      paper.setInteractive({ useHandCursor: true });
      paper.on('pointerover', () => card.setScale(1.04));
      paper.on('pointerout', () => card.setScale(1));
      paper.on('pointerdown', () => {
        if (!unlocked) {
          SoundFX.bump();
          this.tweens.add({
            targets: card,
            x: x + 4,
            duration: 45,
            yoyo: true,
            repeat: 3,
            onComplete: () => card.setX(x)
          });
          this.showToast(`Finish Chapter ${ch.number - 1} first — or open ⚙ Settings to unlock!`);
          return;
        }
        SoundFX.tap();
        this.cameras.main.fadeOut(220, 26, 26, 46);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start(ch.sceneKey);
        });
      });
    });

    // 6th slot: Volume 2 Udaipur DLC Teaser
    const dlcX = startX + 2 * colGap;
    const dlcY = startY + rowGap;
    const dlcCard = this.add.container(dlcX, dlcY).setRotation(tilts[5]);
    const dlcShadow = this.add.rectangle(3, 4, 166, 110, 0x000000, 0.25);
    const dlcPaper = this.add.rectangle(0, 0, 166, 110, 0x2b213a).setStrokeStyle(2, 0xf4d58d);
    const dlcPhoto = this.add.rectangle(0, -14, 148, 66, 0x1a1a2e).setStrokeStyle(1, 0x6b4c35);
    const dlcTag = this.add
      .text(0, -24, DLC_TEASER.tag, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f4d58d',
        backgroundColor: '#7c2d12',
        padding: { x: 6, y: 2 }
      })
      .setOrigin(0.5);
    const dlcSub = this.add
      .text(0, -3, '🔒 Future Trip DLC', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        color: '#cbd5e1'
      })
      .setOrigin(0.5);
    const dlcTitle = this.add
      .text(0, 30, DLC_TEASER.title, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5);
    const dlcHint = this.add
      .text(0, 45, DLC_TEASER.subtitle, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        color: '#fde68a'
      })
      .setOrigin(0.5);

    dlcCard.add([dlcShadow, dlcPaper, dlcPhoto, dlcTag, dlcSub, dlcTitle, dlcHint]);
    dlcPaper.setInteractive({ useHandCursor: true });
    dlcPaper.on('pointerdown', () => {
      SoundFX.tap();
      this.openDlcModal();
    });
  }

  private drawBottomControls(): void {
    const keepsakeCount = SaveManager.getUnlockedKeepsakeCount();
    const achCount = SaveManager.getUnlockedAchievementCount();
    const muted = SaveManager.isMuted();

    // 3 balanced, uncluttered wooden-brass buttons
    const keepsakeBtn = this.add
      .text(134, 333, `★ KEEPSAKE BOX (${keepsakeCount}/${CHAPTERS.length})`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#8b5a2b',
        padding: { x: 12, y: 6 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    keepsakeBtn.on('pointerdown', () => {
      SoundFX.tap();
      this.scene.start('KeepsakeBoxScene');
    });

    const achBtn = this.add
      .text(354, 333, `🏆 ACHIEVEMENTS (${achCount}/${ACHIEVEMENTS.length})`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#f4d58d',
        padding: { x: 12, y: 6 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    achBtn.on('pointerdown', () => {
      SoundFX.tap();
      this.scene.start('AchievementsScene');
    });

    const muteBtn = this.add
      .text(552, 333, muted ? '🔇 MUTE' : '♫ SFX ON', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: muted ? '#cbd5e1' : '#a7f3d0',
        backgroundColor: '#1a1a2e',
        padding: { x: 12, y: 6 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    muteBtn.on('pointerdown', () => {
      const next = !SaveManager.isMuted();
      SaveManager.setMuted(next);
      if (!next) SoundFX.tap();
      muteBtn.setText(next ? '🔇 MUTE' : '♫ SFX ON');
      muteBtn.setColor(next ? '#cbd5e1' : '#a7f3d0');
    });

    this.toastText = this.add
      .text(320, 353, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fde68a'
      })
      .setOrigin(0.5);
  }

  private showToast(msg: string): void {
    if (!this.toastText) return;
    this.toastText.setText(msg);
    this.time.delayedCall(2600, () => {
      if (this.toastText && this.toastText.text === msg) {
        this.toastText.setText('');
      }
    });
  }

  private openSettingsModal(): void {
    if (this.modalContainer) this.modalContainer.destroy();

    const c = this.add.container(0, 0).setDepth(500);
    const veil = this.add.rectangle(320, 180, 640, 360, 0x000000, 0.62).setInteractive();
    const box = this.add.rectangle(320, 180, 340, 198, 0x2b213a).setStrokeStyle(3, 0xf4d58d);
    const heading = this.add
      .text(320, 108, 'SCRAPBOOK SETTINGS', {
        fontFamily: 'Courier New, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5);

    const modeDesc = SaveManager.isProMode()
      ? 'PRO MODE: Lives, hazards & score thresholds ON.'
      : 'STORY MODE: Cozy, zero hard fail states.';
    const modeNote = this.add
      .text(320, 134, modeDesc, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        color: SaveManager.isProMode() ? '#fde047' : '#a7f3d0',
        align: 'center'
      })
      .setOrigin(0.5);

    const devOn = SaveManager.isDevUnlockAll();
    const devBtn = this.add
      .text(320, 168, devOn ? 'DEV UNLOCK ALL: ON' : 'DEV UNLOCK ALL: OFF', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: devOn ? '#1a1a2e' : '#e2e8f0',
        backgroundColor: devOn ? '#86efac' : '#334155',
        padding: { x: 14, y: 6 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    devBtn.on('pointerdown', () => {
      SoundFX.tap();
      SaveManager.toggleDevUnlockAll();
      this.scene.restart();
    });

    const resetBtn = this.add
      .text(320, 206, 'RESET SAVE PROGRESS', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fecaca',
        backgroundColor: '#7f1d1d',
        padding: { x: 12, y: 5 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    let resetArmed = false;
    resetBtn.on('pointerdown', () => {
      if (!resetArmed) {
        resetArmed = true;
        SoundFX.bump();
        resetBtn.setText('TAP AGAIN TO CONFIRM RESET');
        return;
      }
      SoundFX.hurt();
      SaveManager.resetProgress();
      this.scene.restart();
    });

    const closeBtn = this.add
      .text(320, 252, '[ CLOSE ]', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#f4d58d',
        padding: { x: 14, y: 5 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const close = () => {
      SoundFX.tap();
      c.destroy();
      this.modalContainer = undefined;
    };
    closeBtn.on('pointerdown', close);
    veil.on('pointerdown', close);

    c.add([veil, box, heading, modeNote, devBtn, resetBtn, closeBtn]);
    this.modalContainer = c;
  }

  private openDlcModal(): void {
    if (this.modalContainer) this.modalContainer.destroy();

    const c = this.add.container(0, 0).setDepth(500);
    const veil = this.add.rectangle(320, 180, 640, 360, 0x000000, 0.65).setInteractive();
    const box = this.add.rectangle(320, 180, 380, 190, 0x2b213a).setStrokeStyle(3, 0xf4d58d);
    const heading = this.add
      .text(320, 118, DLC_TEASER.title, {
        fontFamily: 'Courier New, monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5);

    const body = this.add
      .text(320, 174, DLC_TEASER.teaserNote, {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        color: '#fff6e5',
        align: 'center',
        wordWrap: { width: 340 },
        lineSpacing: 5
      })
      .setOrigin(0.5);

    const closeBtn = this.add
      .text(320, 244, '[ CLOSE ]', {
        fontFamily: 'Courier New, monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#f4d58d',
        padding: { x: 14, y: 6 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const close = () => {
      SoundFX.tap();
      c.destroy();
      this.modalContainer = undefined;
    };

    closeBtn.on('pointerdown', close);
    veil.on('pointerdown', close);

    c.add([veil, box, heading, body, closeBtn]);
    this.modalContainer = c;
  }
}
