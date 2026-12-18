import Phaser from 'phaser';
import { SoundFX } from '../audio/SoundFX';

export type Expression =
  | 'happy'
  | 'smirk'
  | 'squint'
  | 'terrified'
  | 'mildly_nervous'
  | 'absolute_terror'
  | 'blush'
  | 'cool';

export interface DialogueLine {
  speaker: string;
  portrait?: string;
  text: string;
  pitch?: number;
}

export class DialogueSystem {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private blocker: Phaser.GameObjects.Rectangle;
  private boxBg: Phaser.GameObjects.Rectangle;
  private portraitFrame: Phaser.GameObjects.Rectangle;
  private portraitImg: Phaser.GameObjects.Image;
  private speakerBg: Phaser.GameObjects.Rectangle;
  private speakerText: Phaser.GameObjects.Text;
  private bodyText: Phaser.GameObjects.Text;
  private nextArrow: Phaser.GameObjects.Text;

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
    this.blocker = scene.add.rectangle(320, 180, 640, 360, 0x000000, 0.15).setInteractive();
    this.blocker.on('pointerdown', () => {
      this.handleAdvance();
    });

    // Stardew-inspired warm parchment + wood frame
    const outerBorder = scene.add.rectangle(320, 306, 612, 96, 0x5c3d2e).setStrokeStyle(3, 0x2b1810);
    this.boxBg = scene.add.rectangle(320, 306, 600, 84, 0xfdf0d5).setStrokeStyle(2, 0xc89f68);

    // Portrait frame on left
    this.portraitFrame = scene.add.rectangle(66, 306, 70, 70, 0x3b2820).setStrokeStyle(3, 0x8b5a2b);
    const portraitInner = scene.add.rectangle(66, 306, 64, 64, 0xe8d5b7);
    this.portraitImg = scene.add.image(66, 306, 'me_happy').setDisplaySize(60, 60);

    // Speaker badge
    this.speakerBg = scene.add.rectangle(166, 258, 128, 22, 0x5c3d2e).setStrokeStyle(2, 0xf4d58d);
    this.speakerText = scene.add
      .text(166, 258, 'You', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5);

    // Dialogue text
    this.bodyText = scene.add.text(112, 274, '', {
      fontFamily: 'Courier New, monospace',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#2b1810',
      wordWrap: { width: 472, useAdvancedWrap: true },
      lineSpacing: 5
    });

    // Blinking advance arrow
    this.nextArrow = scene.add
      .text(602, 336, '▼', {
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
      this.portraitFrame,
      portraitInner,
      this.portraitImg,
      this.speakerBg,
      this.speakerText,
      this.bodyText,
      this.nextArrow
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

    this.lines = lines;
    this.lineIndex = 0;
    this.onComplete = onComplete;
    this.active = true;
    this.lastAdvanceAt = this.scene.time.now;
    this.container.setVisible(true);
    this.displayCurrentLine();
  }

  private displayCurrentLine(): void {
    const line = this.lines[this.lineIndex];
    this.speakerText.setText(line.speaker);
    const badgeWidth = Math.max(92, line.speaker.length * 9 + 26);
    this.speakerBg.setSize(badgeWidth, 22);
    this.speakerBg.setX(102 + badgeWidth / 2);
    this.speakerText.setX(102 + badgeWidth / 2);

    const portraitKey = line.portrait && this.scene.textures.exists(line.portrait) ? line.portrait : 'me_happy';
    this.portraitImg.setTexture(portraitKey);
    this.portraitImg.setDisplaySize(60, 60);

    this.fullText = line.text;
    this.charIndex = 0;
    this.isTyping = true;
    this.bodyText.setText('');
    this.nextArrow.setVisible(false);

    if (this.typeTimer) {
      this.typeTimer.remove(false);
    }

    this.typeTimer = this.scene.time.addEvent({
      delay: 22,
      loop: true,
      callback: () => {
        if (!this.active) return;
        this.charIndex++;
        this.bodyText.setText(this.fullText.slice(0, this.charIndex));

        if (this.charIndex % 3 === 1 && this.fullText[this.charIndex - 1] !== ' ') {
          SoundFX.blip(line.pitch ?? 480);
        }

        if (this.charIndex >= this.fullText.length) {
          this.finishTyping();
        }
      }
    });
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
    this.container.destroy();
  }
}
