import Phaser from 'phaser';
import { SoundFX } from '../audio/SoundFX';
import {
  getSpeakerPitch,
  resolvePortraitKey,
  resolveSpeakerName,
  type PortraitExpr
} from '../data/characters';

export type Expression =
  | PortraitExpr
  | 'mildly_nervous'
  | 'absolute_terror'
  | 'blush'
  | 'cool';

export interface DialogueLine {
  speaker: string;
  expr?: Expression;
  portrait?: string;
  side?: 'left' | 'right';
  text: string;
  pitch?: number;
}

export class DialogueSystem {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private blocker: Phaser.GameObjects.Rectangle;
  private boxBg: Phaser.GameObjects.Rectangle;
  private portraitOuter: Phaser.GameObjects.Rectangle;
  private portraitInner: Phaser.GameObjects.Rectangle;
  private portraitImg: Phaser.GameObjects.Image;
  private speakerBg: Phaser.GameObjects.Rectangle;
  private speakerText: Phaser.GameObjects.Text;
  private bodyText: Phaser.GameObjects.Text;
  private nextArrow: Phaser.GameObjects.Text;

  // Non-blocking mid-game banter popup
  private banterContainer: Phaser.GameObjects.Container;
  private banterPortraitFrame: Phaser.GameObjects.Rectangle;
  private banterPortrait: Phaser.GameObjects.Image;
  private banterSpeaker: Phaser.GameObjects.Text;
  private banterBody: Phaser.GameObjects.Text;
  private banterHideTimer?: Phaser.Time.TimerEvent;
  private banterMotionTween?: Phaser.Tweens.Tween;

  private portraitTween?: Phaser.Tweens.Tween;
  private lines: DialogueLine[] = [];
  private lineIndex = 0;
  private fullText = '';
  private charIndex = 0;
  private isTyping = false;
  private active = false;
  private onComplete?: () => void;
  private typeTimer?: Phaser.Time.TimerEvent;
  private keyHandlersAttached = false;
  private lastAdvanceAt = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.container = scene.add.container(0, 0).setDepth(1200).setScrollFactor(0).setVisible(false);

    // Full-screen tap zone to advance dialogue cleanly anywhere on screen
    this.blocker = scene.add.rectangle(320, 180, 640, 360, 0x000000, 0.16).setInteractive();
    this.blocker.on('pointerdown', () => {
      this.handleAdvance();
    });

    // Stardew-inspired warm parchment + wood frame
    const outerBorder = scene.add.rectangle(320, 306, 616, 98, 0x5c3d2e).setStrokeStyle(3, 0x2b1810);
    this.boxBg = scene.add.rectangle(320, 306, 604, 86, 0xfdf0d5).setStrokeStyle(2, 0xc89f68);

    // Crisp wooden/parchment portrait frame
    this.portraitOuter = scene.add.rectangle(68, 306, 74, 74, 0x3b2820).setStrokeStyle(3, 0x8b5a2b);
    this.portraitInner = scene.add.rectangle(68, 306, 66, 66, 0xe8d5b7).setStrokeStyle(1, 0xc89f68);
    this.portraitImg = scene.add.image(68, 306, 'me_happy').setDisplaySize(64, 64);

    // Speaker badge
    this.speakerBg = scene.add.rectangle(166, 256, 128, 22, 0x5c3d2e).setStrokeStyle(2, 0xf4d58d);
    this.speakerText = scene.add
      .text(166, 256, 'Me', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5);

    // Dialogue text
    this.bodyText = scene.add.text(114, 272, '', {
      fontFamily: 'Courier New, monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#2b1810',
      wordWrap: { width: 484, useAdvancedWrap: true },
      lineSpacing: 5
    });

    // Blinking advance arrow
    this.nextArrow = scene.add
      .text(604, 336, '▼', {
        fontFamily: 'Courier New, monospace',
        fontSize: '13px',
        color: '#c0392b'
      })
      .setOrigin(0.5);

    scene.tweens.add({
      targets: this.nextArrow,
      y: 340,
      duration: 420,
      yoyo: true,
      repeat: -1
    });

    this.container.add([
      this.blocker,
      outerBorder,
      this.boxBg,
      this.portraitOuter,
      this.portraitInner,
      this.portraitImg,
      this.speakerBg,
      this.speakerText,
      this.bodyText,
      this.nextArrow
    ]);

    // Non-blocking corner/top banter popup (for live gameplay reactions)
    this.banterContainer = scene.add.container(174, 76).setDepth(880).setScrollFactor(0).setVisible(false);
    const bShadow = scene.add.rectangle(2, 3, 308, 52, 0x000000, 0.35);
    const bOuter = scene.add.rectangle(0, 0, 308, 52, 0x5c3d2e).setStrokeStyle(2, 0xf4d58d);
    const bInner = scene.add.rectangle(0, 0, 300, 44, 0xfdf0d5).setStrokeStyle(1, 0xc89f68);
    this.banterPortraitFrame = scene.add.rectangle(-124, 0, 42, 42, 0x3b2820).setStrokeStyle(2, 0x8b5a2b);
    this.banterPortrait = scene.add.image(-124, 0, 'gf_happy').setDisplaySize(38, 38);
    this.banterSpeaker = scene.add
      .text(-96, -15, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#7c2d12'
      })
      .setOrigin(0, 0.5);
    this.banterBody = scene.add
      .text(-96, -3, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#2b1810',
        wordWrap: { width: 238, useAdvancedWrap: true },
        lineSpacing: 2
      })
      .setOrigin(0, 0);

    this.banterContainer.add([
      bShadow,
      bOuter,
      bInner,
      this.banterPortraitFrame,
      this.banterPortrait,
      this.banterSpeaker,
      this.banterBody
    ]);

    this.attachKeyboard();
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.destroy();
    });
  }

  private attachKeyboard(): void {
    const kb = this.scene.input.keyboard;
    if (!kb || this.keyHandlersAttached) return;
    this.keyHandlersAttached = true;

    const onKey = (event: KeyboardEvent) => {
      if (!this.active) return;
      if (event.code === 'Space' || event.code === 'KeyZ' || event.code === 'Enter') {
        event.preventDefault();
        this.handleAdvance();
      }
    };
    kb.on('keydown', onKey);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off('keydown', onKey);
    });
  }

  public isActive(): boolean {
    return this.active;
  }

  public showSequence(lines: DialogueLine[], onComplete?: () => void): void {
    if (lines.length === 0) {
      onComplete?.();
      return;
    }

    this.hideBanter();
    this.lines = lines;
    this.lineIndex = 0;
    this.onComplete = onComplete;
    this.active = true;
    this.lastAdvanceAt = this.scene.time.now;
    this.container.setVisible(true);
    this.displayCurrentLine();
  }

  public showBanter(line: DialogueLine, durationMs = 2800): void {
    if (this.active) return;
    if (this.banterHideTimer) {
      this.banterHideTimer.remove(false);
      this.banterHideTimer = undefined;
    }
    if (this.banterMotionTween) {
      this.banterMotionTween.stop();
      this.banterMotionTween = undefined;
    }

    const speakerLabel = resolveSpeakerName(line.speaker);
    const portraitKey =
      line.portrait && this.scene.textures.exists(line.portrait)
        ? line.portrait
        : resolvePortraitKey(line.speaker, line.expr);
    const hasPortrait = Boolean(portraitKey && this.scene.textures.exists(portraitKey));

    this.banterPortraitFrame.setVisible(hasPortrait);
    this.banterPortrait.setVisible(hasPortrait);
    this.banterPortrait.setPosition(-124, 0).setAngle(0);

    if (hasPortrait && portraitKey) {
      this.banterPortrait.setTexture(portraitKey).setDisplaySize(38, 38);
      this.banterSpeaker.setPosition(-96, -14);
      this.banterBody.setPosition(-96, -4).setWordWrapWidth(238);
      const expr = line.expr ?? 'happy';
      if (
        expr === 'terrified' ||
        expr === 'nervous' ||
        expr === 'arcade_nervous' ||
        expr === 'scared' ||
        expr === 'max_panic' ||
        expr === 'absolute_terror'
      ) {
        this.banterMotionTween = this.scene.tweens.add({
          targets: this.banterPortrait,
          x: -122.5,
          y: -1,
          duration: 55,
          yoyo: true,
          repeat: -1
        });
      } else if (expr === 'dizzy' || expr === 'tipsy' || expr === 'drunk_mid' || expr === 'drunk_max') {
        this.banterMotionTween = this.scene.tweens.add({
          targets: this.banterPortrait,
          angle: { from: -4, to: 4 },
          duration: 500,
          ease: 'Sine.InOut',
          yoyo: true,
          repeat: -1
        });
      }
    } else {
      this.banterSpeaker.setPosition(-140, -14);
      this.banterBody.setPosition(-140, -4).setWordWrapWidth(280);
    }

    this.banterSpeaker.setText(speakerLabel.toUpperCase());
    this.banterBody.setText(line.text);
    this.banterContainer.setVisible(true).setAlpha(0).setScale(0.95);

    this.scene.tweens.add({
      targets: this.banterContainer,
      alpha: 1,
      scale: 1,
      duration: 160,
      ease: 'Back.Out'
    });

    this.banterHideTimer = this.scene.time.delayedCall(durationMs, () => {
      if (!this.banterContainer.scene) return;
      this.scene.tweens.add({
        targets: this.banterContainer,
        alpha: 0,
        duration: 200,
        onComplete: () => {
          this.hideBanter();
        }
      });
    });
  }

  public hideBanter(): void {
    if (this.banterHideTimer) {
      this.banterHideTimer.remove(false);
      this.banterHideTimer = undefined;
    }
    if (this.banterMotionTween) {
      this.banterMotionTween.stop();
      this.banterMotionTween = undefined;
    }
    this.banterContainer.setVisible(false).setAlpha(1).setScale(1);
  }

  private stopPortraitTween(): void {
    if (this.portraitTween) {
      this.portraitTween.stop();
      this.portraitTween = undefined;
    }
    this.portraitImg.setAngle(0);
  }

  private displayCurrentLine(): void {
    const line = this.lines[this.lineIndex];
    const speakerLabel = resolveSpeakerName(line.speaker);
    const isNarrator = line.speaker === 'narrator';
    const resolvedKey =
      line.portrait && this.scene.textures.exists(line.portrait)
        ? line.portrait
        : resolvePortraitKey(line.speaker, line.expr);
    const hasPortrait = !isNarrator && Boolean(resolvedKey && this.scene.textures.exists(resolvedKey));

    // Dynamic side: 'gf' sits on right facing inward; 'me' & others sit on left facing right
    const side: 'left' | 'right' = line.side ?? (line.speaker === 'gf' ? 'right' : 'left');

    this.stopPortraitTween();

    this.speakerText.setText(speakerLabel);
    const badgeWidth = Math.max(88, speakerLabel.length * 8.5 + 24);
    this.speakerBg.setSize(badgeWidth, 22);
    this.speakerBg.setFillStyle(isNarrator ? 0x3b2820 : 0x5c3d2e);

    if (!hasPortrait) {
      this.portraitOuter.setVisible(false);
      this.portraitInner.setVisible(false);
      this.portraitImg.setVisible(false);

      this.speakerBg.setX(28 + badgeWidth / 2);
      this.speakerText.setX(28 + badgeWidth / 2);
      this.bodyText.setPosition(34, 274).setWordWrapWidth(562);
      this.nextArrow.setX(602);
    } else if (side === 'right') {
      const px = 572;
      const py = 306;
      this.portraitOuter.setVisible(true).setPosition(px, py);
      this.portraitInner.setVisible(true).setPosition(px, py);
      this.portraitImg
        .setVisible(true)
        .setTexture(resolvedKey!)
        .setPosition(px, py)
        .setDisplaySize(64, 64)
        .setFlipX(true);

      this.speakerBg.setX(526 - badgeWidth / 2);
      this.speakerText.setX(526 - badgeWidth / 2);
      this.bodyText.setPosition(34, 274).setWordWrapWidth(486);
      this.nextArrow.setX(516);
      this.applyPortraitMotion(px, py, line.expr);
    } else {
      const px = 68;
      const py = 306;
      this.portraitOuter.setVisible(true).setPosition(px, py);
      this.portraitInner.setVisible(true).setPosition(px, py);
      this.portraitImg
        .setVisible(true)
        .setTexture(resolvedKey!)
        .setPosition(px, py)
        .setDisplaySize(64, 64)
        .setFlipX(false);

      this.speakerBg.setX(114 + badgeWidth / 2);
      this.speakerText.setX(114 + badgeWidth / 2);
      this.bodyText.setPosition(116, 274).setWordWrapWidth(484);
      this.nextArrow.setX(602);
      this.applyPortraitMotion(px, py, line.expr);
    }

    this.fullText = line.text;
    this.charIndex = 0;
    this.isTyping = true;
    this.bodyText.setText('');
    this.nextArrow.setVisible(false);

    if (this.typeTimer) {
      this.typeTimer.remove(false);
    }

    const pitch = line.pitch ?? getSpeakerPitch(line.speaker);
    this.typeTimer = this.scene.time.addEvent({
      delay: 20,
      loop: true,
      callback: () => {
        if (!this.active) return;
        this.charIndex++;
        this.bodyText.setText(this.fullText.slice(0, this.charIndex));

        if (this.charIndex % 3 === 1 && this.fullText[this.charIndex - 1] !== ' ') {
          SoundFX.blip(pitch);
        }

        if (this.charIndex >= this.fullText.length) {
          this.finishTyping();
        }
      }
    });
  }

  private applyPortraitMotion(baseX: number, baseY: number, expr?: Expression): void {
    if (
      expr === 'terrified' ||
      expr === 'absolute_terror' ||
      expr === 'max_panic' ||
      expr === 'scared' ||
      expr === 'nervous' ||
      expr === 'arcade_nervous' ||
      expr === 'mildly_nervous'
    ) {
      this.portraitTween = this.scene.tweens.add({
        targets: this.portraitImg,
        x: baseX + 2,
        y: baseY - 1,
        duration: 50,
        yoyo: true,
        repeat: -1
      });
    } else if (
      expr === 'dizzy' ||
      expr === 'blush' ||
      expr === 'tipsy' ||
      expr === 'drunk_mid' ||
      expr === 'drunk_max'
    ) {
      this.portraitImg.setPosition(baseX - 1.5, baseY);
      this.portraitTween = this.scene.tweens.add({
        targets: this.portraitImg,
        x: baseX + 1.5,
        angle: { from: -3.5, to: 3.5 },
        duration: 620,
        ease: 'Sine.InOut',
        yoyo: true,
        repeat: -1
      });
    } else {
      this.portraitTween = this.scene.tweens.add({
        targets: this.portraitImg,
        y: baseY - 1.5,
        duration: 1050,
        ease: 'Sine.InOut',
        yoyo: true,
        repeat: -1
      });
    }
  }

  private finishTyping(): void {
    if (this.typeTimer) {
      this.typeTimer.remove(false);
      this.typeTimer = undefined;
    }
    this.isTyping = false;
    this.bodyText.setText(this.fullText);
    this.nextArrow.setVisible(true);
  }

  private handleAdvance(): void {
    if (!this.active) return;
    const now = this.scene.time.now;
    if (now - this.lastAdvanceAt < 110) return;
    this.lastAdvanceAt = now;

    if (this.isTyping) {
      this.finishTyping();
      return;
    }

    SoundFX.tap();
    this.lineIndex++;
    if (this.lineIndex < this.lines.length) {
      this.displayCurrentLine();
    } else {
      this.close();
    }
  }

  public close(): void {
    if (this.typeTimer) {
      this.typeTimer.remove(false);
      this.typeTimer = undefined;
    }
    this.stopPortraitTween();
    this.active = false;
    this.isTyping = false;
    this.container.setVisible(false);
    const cb = this.onComplete;
    this.onComplete = undefined;
    cb?.();
  }

  public destroy(): void {
    if (this.typeTimer) {
      this.typeTimer.remove(false);
    }
    this.stopPortraitTween();
    this.hideBanter();
    this.container.destroy();
    this.banterContainer.destroy();
  }
}
