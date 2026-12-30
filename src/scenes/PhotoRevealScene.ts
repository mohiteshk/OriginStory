import Phaser from 'phaser';
import { CHAPTERS, getChapterById } from '../data/chapters';
import { getKeepsakeById } from '../data/keepsakes';
import { SaveManager } from '../state/SaveManager';
import { SoundFX } from '../audio/SoundFX';
import { tryUnlockAchievement } from '../ui/AchievementToast';

export interface PhotoRevealData {
  chapterId: string;
  usedAltEnding?: boolean;
  summaryStat?: string;
  score?: number;
  stars?: 1 | 2 | 3;
  rankLabel?: string;
}

export class PhotoRevealScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PhotoRevealScene' });
  }

  public create(data: PhotoRevealData): void {
    const chapter = getChapterById(data?.chapterId ?? 'ch1') ?? CHAPTERS[0];
    const keepsake = getKeepsakeById(chapter.keepsakeId);

    const { isNewKeepsake } = SaveManager.completeChapter(chapter.id, chapter.keepsakeId);
    const hasScore = typeof data?.score === 'number';
    const earnedStars: 1 | 2 | 3 = data?.stars ?? (data?.usedAltEnding ? 1 : 2);
    const earnedScore = data?.score ?? (data?.usedAltEnding ? 50 : 100);
    const rankLabel = data?.rankLabel ?? (earnedStars === 3 ? 'Gold Memory' : earnedStars === 2 ? 'Silver Memory' : 'Chaotic Good');
    const { isNewBest } = SaveManager.recordChapterResult(
      chapter.id,
      earnedScore,
      earnedStars,
      rankLabel,
      Boolean(data?.usedAltEnding)
    );

    const clearedInPro = SaveManager.isProMode();
    if (clearedInPro) {
      SaveManager.markProChapterCompleted(chapter.id);
      tryUnlockAchievement(this, 'meta_pro_chapter');
      if (SaveManager.getProCompletedCount() >= CHAPTERS.length) {
        tryUnlockAchievement(this, 'meta_pro_all');
      }
    }
    tryUnlockAchievement(this, 'meta_first_chapter');
    const allThreeStars = CHAPTERS.every((c) => SaveManager.getChapterBest(c.id)?.stars === 3);
    if (allThreeStars) tryUnlockAchievement(this, 'meta_all_three_stars');
    const allBothEndings = CHAPTERS.every((c) => {
      const seen = SaveManager.getChapterBest(c.id)?.endingsSeen ?? [];
      return seen.includes('main') && seen.includes('alt');
    });
    if (allBothEndings) tryUnlockAchievement(this, 'meta_all_alt_endings');

    SoundFX.cameraShutter();
    this.time.delayedCall(200, () => SoundFX.chime());

    this.cameras.main.setBackgroundColor('#1a1a2e');
    this.cameras.main.fadeIn(400, 255, 250, 240);

    // Subtle warm desk backdrop
    const g = this.add.graphics();
    g.fillStyle(0x2b1d14, 1);
    g.fillRect(0, 0, 640, 360);
    g.fillStyle(0x3a261a, 1);
    g.fillRect(18, 18, 604, 324);
    g.lineStyle(2, 0xf4d58d, 0.45);
    g.strokeRect(18, 18, 604, 324);

    // Left: Polaroid Frame
    const polaroid = this.add.container(172, 178).setRotation(-0.03);
    const pShadow = this.add.rectangle(4, 6, 254, 232, 0x000000, 0.45);
    const pCard = this.add.rectangle(0, 0, 254, 232, 0xfffdf5).setStrokeStyle(2, 0xd6c3a5);
    const pMaskBg = this.add.rectangle(0, -18, 224, 150, 0x1a1a2e);

    // Photo (preserve aspect fit inside 224x150 frame)
    const texKey = this.textures.exists(chapter.photoKey) ? chapter.photoKey : 'photo_ch1';
    const photoImg = this.add.image(0, -18, texKey);
    const scaleX = 224 / photoImg.width;
    const scaleY = 150 / photoImg.height;
    const fitScale = Math.min(scaleX, scaleY);
    photoImg.setScale(fitScale);

    const pTape = this.add.rectangle(0, -116, 46, 14, 0xfde68a, 0.85).setStrokeStyle(1, 0xd97706, 0.5);
    const pCaption = this.add
      .text(0, 78, chapter.polaroidCaption, {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#2b1810',
        align: 'center',
        wordWrap: { width: 230 }
      })
      .setOrigin(0.5);

    polaroid.add([pShadow, pCard, pMaskBg, photoImg, pTape, pCaption]);

    // Gentle drop-in animation
    polaroid.setScale(1.1);
    this.tweens.add({
      targets: polaroid,
      scale: 1,
      duration: 420,
      ease: 'Back.Out'
    });

    // Right: Memory note + Keepsake Unlocked card + Actions
    const proTag = clearedInPro ? ' [PRO ✓]' : '';
    this.add
      .text(468, 42, `CHAPTER ${chapter.number} COMPLETE!${proTag}`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: clearedInPro ? '#fbbf24' : '#f4d58d'
      })
      .setOrigin(0.5);

    const starStr = `${'★'.repeat(earnedStars)}${'☆'.repeat(3 - earnedStars)}`;
    const recordTag = hasScore && isNewBest ? '  NEW BEST!' : '';
    this.add
      .text(468, 60, `${starStr}  ${rankLabel}${hasScore ? ` (${earnedScore} pts)` : ''}${recordTag}`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: isNewBest ? '#fde047' : '#a7f3d0'
      })
      .setOrigin(0.5);

    if (data?.summaryStat) {
      this.add
        .text(468, 76, data.summaryStat, {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#93c5fd'
        })
        .setOrigin(0.5);
    }

    const noteText = data?.usedAltEnding ? chapter.altPhotoNote : chapter.photoNote;
    const noteBox = this.add.rectangle(468, 134, 272, 102, 0x1a1a2e, 0.85).setStrokeStyle(2, 0xc89f68);
    void noteBox;
    this.add
      .text(468, 134, `"${noteText}"`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        color: '#fff6e5',
        align: 'center',
        wordWrap: { width: 252 },
        lineSpacing: 4
      })
      .setOrigin(0.5);

    // Keepsake Unlocked Banner
    const kBanner = this.add.rectangle(468, 228, 272, 68, 0x3b2820).setStrokeStyle(2, 0xfbbf24);
    void kBanner;
    const kLabel = isNewKeepsake ? '★ NEW KEEPSAKE UNLOCKED! ★' : '★ KEEPSAKE IN COLLECTION ★';
    this.add
      .text(468, 204, kLabel, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);

    if (keepsake) {
      this.add.image(362, 236, keepsake.iconKey).setDisplaySize(34, 34);
      this.add
        .text(388, 228, keepsake.name, {
          fontFamily: 'Courier New, monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fff6e5'
        })
        .setOrigin(0, 0.5);
      this.add
        .text(388, 245, keepsake.tagline, {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          color: '#fde68a'
        })
        .setOrigin(0, 0.5);
    }

    // Bottom buttons: Menu | Replay | Next (or Keepsake Box)
    const menuBtn = this.add
      .text(366, 304, 'MENU', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#f4d58d',
        padding: { x: 10, y: 8 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    menuBtn.on('pointerdown', () => {
      SoundFX.tap();
      this.scene.start('ScrapbookMenuScene');
    });

    const replayBtn = this.add
      .text(454, 304, 'REPLAY ↻', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#3b82f6',
        padding: { x: 10, y: 8 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    replayBtn.on('pointerdown', () => {
      SoundFX.tap();
      this.scene.start(chapter.sceneKey);
    });

    const nextIdx = CHAPTERS.findIndex((c) => c.id === chapter.id) + 1;
    if (nextIdx < CHAPTERS.length) {
      const nextCh = CHAPTERS[nextIdx];
      const nextBtn = this.add
        .text(552, 304, `NEXT: CH.${nextCh.number} >`, {
          fontFamily: 'Courier New, monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#fff6e5',
          backgroundColor: '#e84a5f',
          padding: { x: 10, y: 8 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

      nextBtn.on('pointerdown', () => {
        SoundFX.tap();
        this.scene.start(nextCh.sceneKey);
      });
    } else {
      const boxBtn = this.add
        .text(552, 304, 'KEEPSAKES ★', {
          fontFamily: 'Courier New, monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#fff6e5',
          backgroundColor: '#ec4899',
          padding: { x: 10, y: 8 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

      boxBtn.on('pointerdown', () => {
        SoundFX.tap();
        this.scene.start('KeepsakeBoxScene');
      });
    }
  }
}
