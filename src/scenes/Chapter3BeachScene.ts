import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';

type Beat = 'intro' | 'waterfall_walk' | 'waterfall_qte' | 'beach_explore' | 'shower_game' | 'outro';

export class Chapter3BeachScene extends Phaser.Scene {
  private controls!: TouchControls;
  private dialogue!: DialogueSystem;
  private setHeaderStatus!: (s: string) => void;

  private player!: Phaser.GameObjects.Sprite;
  private gf!: Phaser.GameObjects.Sprite;
  private objectiveText!: Phaser.GameObjects.Text;
  private telltaleToast!: Phaser.GameObjects.Text;

  private beat: Beat = 'intro';
  private qteBarGroup!: Phaser.GameObjects.Container;
  private qteCursor!: Phaser.GameObjects.Rectangle;
  private qteDir = 1;
  private qtePos = -70;

  private waterfallMarker!: Phaser.GameObjects.Arc;
  private beachMarker!: Phaser.GameObjects.Arc;

  private didFlex = false;
  private didPov = false;
  private isFlexing = false;
  private herPovOn = false;
  private povFallbackOverlay!: Phaser.GameObjects.Rectangle;
  private povHudLabel!: Phaser.GameObjects.Text;
  private povFxPixel?: Phaser.FX.Pixelate;
  private povFxBlur?: Phaser.FX.Blur;

  // Beat 3: Shack Shower mini-game
  private showerContainer!: Phaser.GameObjects.Container;
  private sandSpots: Phaser.GameObjects.Image[] = [];
  private spongeCursor!: Phaser.GameObjects.Rectangle;
  private waterMeterFill!: Phaser.GameObjects.Rectangle;
  private waterText!: Phaser.GameObjects.Text;
  private showerTimer = 15;
  private spotsRemaining = 10;

  constructor() {
    super({ key: 'Chapter3BeachScene' });
  }

  public create(): void {
    this.beat = 'intro';
    this.didFlex = false;
    this.didPov = false;
    this.isFlexing = false;
    this.herPovOn = false;
    this.sandSpots = [];
    this.povFxPixel = undefined;
    this.povFxBlur = undefined;

    this.drawGokarnaMap();

    this.gf = this.add.sprite(220, 148, 'gf_walk', 0).setDisplaySize(24, 36).setDepth(25);
    this.player = this.add.sprite(260, 195, 'me_walk', 0).setDisplaySize(24, 36).setDepth(30);

    // Waypoint rings
    this.waterfallMarker = this.add.circle(138, 128, 24, 0x38bdf8, 0.35).setStrokeStyle(2, 0xfde047).setDepth(15);
    this.tweens.add({ targets: this.waterfallMarker, scale: 1.2, duration: 550, yoyo: true, repeat: -1 });

    this.beachMarker = this.add
      .circle(465, 195, 22, 0xfbbf24, 0.28)
      .setStrokeStyle(2, 0xfde047)
      .setDepth(15)
      .setVisible(false);
    this.tweens.add({ targets: this.beachMarker, scale: 1.15, duration: 550, yoyo: true, repeat: -1 });

    // Fallback blur veil for Canvas mode + POV label
    this.povFallbackOverlay = this.add
      .rectangle(320, 180, 640, 360, 0xfef3c7, 0)
      .setDepth(700)
      .setScrollFactor(0);

    this.povHudLabel = this.add
      .text(320, 56, 'HER POV (NO GLASSES): You are 4 blurry pixels', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#1a1a2edd',
        padding: { x: 8, y: 4 }
      })
      .setOrigin(0.5)
      .setDepth(820)
      .setVisible(false);

    const header = createChapterHeader(this, 'CH.3: PEAK FITNESS VS. NO GLASSES');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus('BEAT 1/3: WATERFALL');

    this.objectiveText = this.add
      .text(320, 38, 'Walk to the glowing waterfall ledge (Left)!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#1a1a2ecc',
        padding: { x: 8, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(810);

    this.telltaleToast = this.add
      .text(14, 34, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#111827ee',
        padding: { x: 8, y: 6 },
        wordWrap: { width: 250 }
      })
      .setOrigin(0, 0)
      .setDepth(850)
      .setVisible(false);

    this.createQteBar();

    this.controls = new TouchControls(this, {
      aLabel: 'ACTION',
      bLabel: 'HER POV',
      showB: false,
      visible: false
    });
    this.dialogue = new DialogueSystem(this);

    this.cameras.main.fadeIn(250, 26, 26, 46);

    this.dialogue.showSequence(
      [
        {
          speaker: 'You',
          portrait: 'me_cool',
          text: 'Gokarna trek day! First stop: that hidden waterfall cliff. Watch me dive in!',
          pitch: 450
        },
        {
          speaker: 'Girlfriend',
          portrait: 'gf_squint',
          text: 'Wait—is that ledge safe? Also I forgot my glasses at the shack so everything past 5 feet is soup.',
          pitch: 610
        }
      ],
      () => {
        this.beat = 'waterfall_walk';
        this.controls.show();
      }
    );
  }

  private drawGokarnaMap(): void {
    const g = this.add.graphics();
    // Lush hill + rocks on left
    g.fillStyle(0x166534, 1);
    g.fillRect(0, 0, 220, 360);
    g.fillStyle(0x4b5563, 1);
    g.fillRect(20, 40, 120, 100);

    // Waterfall & plunge pool
    g.fillStyle(0x38bdf8, 1);
    g.fillRect(54, 48, 52, 120);
    g.fillStyle(0x0284c7, 1);
    g.fillEllipse(105, 190, 130, 88);
    g.fillStyle(0xbae6fd, 0.7);
    g.fillEllipse(84, 166, 48, 18);

    // Golden beach sand
    g.fillStyle(0xf3d08a, 1);
    g.fillRect(210, 0, 290, 360);

    // Ocean shoreline on right
    g.fillStyle(0x7dd3fc, 1);
    g.fillRect(496, 0, 30, 360);
    g.fillStyle(0x0284c7, 1);
    g.fillRect(520, 0, 120, 360);

    // Cozy beach shack at top-right sand
    g.fillStyle(0x78350f, 1);
    g.fillRect(360, 56, 86, 56);
    g.fillStyle(0xb45309, 1);
    g.fillTriangle(352, 56, 403, 28, 454, 56);
    this.add
      .text(403, 84, 'SHACK\nSHOWER', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fef3c7',
        align: 'center'
      })
      .setOrigin(0.5);

    // Palm trees
    this.add.image(252, 76, 'palm_tree').setDisplaySize(38, 48);
    this.add.image(444, 298, 'palm_tree').setDisplaySize(38, 48);
  }

  private createQteBar(): void {
    this.qteBarGroup = this.add.container(320, 232).setDepth(750).setVisible(false);
    const bg = this.add
      .rectangle(0, 0, 184, 42, 0x1a1a2e, 0.92)
      .setStrokeStyle(2, 0xf4d58d)
      .setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => {
      if (this.beat === 'waterfall_qte') {
        this.triggerWaterfallJump(Math.abs(this.qtePos) <= 22);
      }
    });
    const track = this.add.rectangle(0, 6, 156, 10, 0x374151);
    const sweetSpot = this.add.rectangle(0, 6, 40, 12, 0x22c55e);
    this.qteCursor = this.add.rectangle(-70, 6, 8, 18, 0xfde047);
    const label = this.add
      .text(0, -11, 'TAP [A] IN GREEN TO JUMP!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);
    this.qteBarGroup.add([bg, track, sweetSpot, this.qteCursor, label]);
  }

  private showTelltaleToast(msg: string): void {
    this.telltaleToast.setText(msg).setVisible(true).setAlpha(0);
    this.tweens.add({
      targets: this.telltaleToast,
      alpha: 1,
      duration: 240,
      hold: 4200,
      yoyo: true,
      onComplete: () => this.telltaleToast.setVisible(false)
    });
  }

  private triggerWaterfallJump(greatTiming: boolean): void {
    this.beat = 'intro'; // pause movement during jump anim
    this.qteBarGroup.setVisible(false);
    this.waterfallMarker.setVisible(false);

    SoundFX.splash();
    this.tweens.add({
      targets: this.player,
      x: 102,
      y: 185,
      angle: greatTiming ? 360 : -140,
      duration: 520,
      ease: 'Quad.In',
      onComplete: () => {
        this.player.setAngle(0);
        this.cameras.main.shake(140, 0.007);
        this.showTelltaleToast(
          "She will remember that... (Impressed? Or 'stupid boys'? Status: Permanently Unknown)."
        );

        const lines = greatTiming
          ? [
              {
                speaker: 'You',
                portrait: 'me_cool',
                text: 'CANNONBALL!! Ten out of ten form! Did you see that splash?!',
                pitch: 460
              },
              {
                speaker: 'Girlfriend',
                portrait: 'gf_squint',
                text: 'I saw a blur jump off a rock and make a giant noise. Let’s head to the beach!',
                pitch: 610
              }
            ]
          : [
              {
                speaker: 'You',
                portrait: 'me_terrified',
                text: 'WHOA—slipped on moss! Totally meant to do a sideways belly flop!',
                pitch: 440
              },
              {
                speaker: 'Girlfriend',
                portrait: 'gf_smirk',
                text: 'Truly majestic. Come on, dry off down by the beach shoreline!',
                pitch: 620
              }
            ];

        this.dialogue.showSequence(lines, () => {
          this.player.setPosition(340, 195);
          this.gf.setPosition(300, 195);
          this.beat = 'beach_explore';
          this.beachMarker.setVisible(true);
          this.setHeaderStatus('BEAT 2/3: THE BEACH');
          this.controls.setButtonLabels('FLEX', 'HER POV');
          this.controls.setShowB(true);
          this.objectiveText.setText('Near shoreline: Press A (FLEX) & B (HER POV)!');
        });
      }
    });
  }

  private toggleHerPov(): void {
    this.herPovOn = !this.herPovOn;
    this.didPov = true;
    SoundFX.tap();

    const cam = this.cameras.main;
    if (this.herPovOn) {
      this.povHudLabel.setVisible(true);
      this.povFallbackOverlay.setAlpha(0.28);
      if (cam.postFX) {
        this.povFxPixel = cam.postFX.addPixelate(10);
        this.povFxBlur = cam.postFX.addBlur(0, 2, 2, 1.4);
      }
    } else {
      this.povHudLabel.setVisible(false);
      this.povFallbackOverlay.setAlpha(0);
      if (cam.postFX) {
        if (this.povFxPixel) cam.postFX.remove(this.povFxPixel);
        if (this.povFxBlur) cam.postFX.remove(this.povFxBlur);
        this.povFxPixel = undefined;
        this.povFxBlur = undefined;
      }
    }
    this.checkBeat2Progress();
  }

  private clearPovIfActive(): void {
    if (this.herPovOn) {
      this.toggleHerPov();
    }
  }

  private checkBeat2Progress(): void {
    const flexTag = this.didFlex ? 'FLEX [✓]' : 'FLEX [ ]';
    const povTag = this.didPov ? 'HER POV [✓]' : 'HER POV [ ]';
    this.objectiveText.setText(`Shoreline: ${flexTag}  ${povTag}`);

    if (this.didFlex && this.didPov && this.beat === 'beach_explore') {
      this.beat = 'intro';
      this.time.delayedCall(900, () => {
        this.clearPovIfActive();
        this.beachMarker.setVisible(false);
        this.controls.hide();
        this.dialogue.showSequence(
          [
            {
              speaker: 'You',
              portrait: 'me_cool',
              text: 'Wait—you’re telling me my peak fitness flex just looked like a beige potato without glasses?!',
              pitch: 450
            },
            {
              speaker: 'Girlfriend',
              portrait: 'gf_happy',
              text: 'A very handsome, blurry potato! Also we are covered in sand—grab the 2 water bottles for the shack shower!',
              pitch: 620
            }
          ],
          () => {
            this.startShackShowerMiniGame();
          }
        );
      });
    }
  }

  private startShackShowerMiniGame(): void {
    this.beat = 'shower_game';
    this.setHeaderStatus('BEAT 3/3: SHACK SHOWER');
    this.objectiveText.setText('SCRUB ALL SAND! Tap spots or D-Pad + A before 2 bottles run dry!');
    this.controls.setButtonLabels('SCRUB', '');
    this.controls.setShowB(false);
    this.controls.show();

    this.showerTimer = 15;
    this.spotsRemaining = 10;

    this.showerContainer = this.add.container(0, 0).setDepth(780);
    const dim = this.add.rectangle(320, 180, 640, 360, 0x0f172a, 0.72);
    const panel = this.add.rectangle(320, 174, 340, 224, 0x3b2820).setStrokeStyle(3, 0xf4d58d);

    this.add
      .text(320, 82, 'SHACK SHOWER PANIC! (15s)', {
        fontFamily: 'Courier New, monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5)
      .setDepth(785);

    // Water meter (2 bottles!)
    this.showerContainer.add([dim, panel]);

    this.showerContainer.add(this.add.image(208, 120, 'keepsake_water_bottles').setDisplaySize(28, 28));
    const meterBg = this.add.rectangle(340, 120, 180, 16, 0x1e293b).setStrokeStyle(2, 0x93c5fd);
    this.waterMeterFill = this.add.rectangle(252, 120, 176, 10, 0x38bdf8).setOrigin(0, 0.5);
    this.waterText = this.add
      .text(442, 120, '2.0 BTL', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0, 0.5);

    const sandySprite = this.add.image(320, 206, 'me_flex').setDisplaySize(96, 112);
    this.showerContainer.add([meterBg, this.waterMeterFill, this.waterText, sandySprite]);

    // Spawn 10 interactive sand spots over the zoomed sprite
    this.sandSpots = [];
    for (let i = 0; i < 10; i++) {
      const sx = 320 + Phaser.Math.Between(-38, 38);
      const sy = 206 + Phaser.Math.Between(-42, 42);
      const spot = this.add.image(sx, sy, 'sand_spot').setDisplaySize(24, 24).setInteractive({ useHandCursor: true });
      spot.on('pointerdown', () => this.scrubSpot(spot));
      spot.on('pointerover', (pointer: Phaser.Input.Pointer) => {
        if (pointer.isDown) this.scrubSpot(spot);
      });
      this.sandSpots.push(spot);
      this.showerContainer.add(spot);
    }

    // Sponge cursor for D-Pad + A players
    this.spongeCursor = this.add.rectangle(320, 206, 28, 28, 0xfef08a, 0.35).setStrokeStyle(2, 0xfde047);
    this.showerContainer.add(this.spongeCursor);
  }

  private scrubSpot(spot: Phaser.GameObjects.Image): void {
    if (!spot.visible || this.beat !== 'shower_game') return;
    spot.setVisible(false);
    this.spotsRemaining--;
    SoundFX.splash();

    const pop = this.add
      .text(spot.x, spot.y, '*wash!*', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#7dd3fc'
      })
      .setOrigin(0.5)
      .setDepth(800);
    this.tweens.add({ targets: pop, y: spot.y - 20, alpha: 0, duration: 400, onComplete: () => pop.destroy() });

    if (this.spotsRemaining <= 0) {
      this.finishChapter(true);
    }
  }

  private finishChapter(allClean: boolean): void {
    this.beat = 'outro';
    this.controls.hide();

    const lines = allClean
      ? [
          {
            speaker: 'You',
            portrait: 'me_happy',
            text: 'BOOM! Zero sand left and we still had two drops of bottle water to spare!',
            pitch: 460
          },
          {
            speaker: 'Girlfriend',
            portrait: 'gf_happy',
            text: 'Impressive! Let’s keep the two empty water bottles as proof we survived Gokarna beach.',
            pitch: 620
          }
        ]
      : [
          {
            speaker: 'You',
            portrait: 'me_terrified',
            text: `Both water bottles are empty and I still have ${this.spotsRemaining} sand patches on my elbows!`,
            pitch: 440
          },
          {
            speaker: 'Girlfriend',
            portrait: 'gf_smirk',
            text: 'Half-exfoliated, 100% salty, still cute. Come on, the night bus back to Bangalore leaves soon!',
            pitch: 620
          }
        ];

    this.dialogue.showSequence(lines, () => {
      this.scene.start('PhotoRevealScene', {
        chapterId: 'ch3',
        usedAltEnding: !allClean,
        summaryStat: allClean ? 'Shack Shower: 100% Sand-Free!' : `Sand Left: ${this.spotsRemaining} spots (Free Exfoliation!)`
      });
    });
  }

  public update(_time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;

    if (this.beat === 'waterfall_walk' || this.beat === 'beach_explore') {
      const vec = this.controls.getVector();
      const speed = 135;

      if (!this.isFlexing) {
        this.player.x = Phaser.Math.Clamp(this.player.x + vec.x * speed * dt, 128, 504);
        this.player.y = Phaser.Math.Clamp(this.player.y + vec.y * speed * dt, 56, 326);
        this.updateWalkAnim(this.player, 'me_walk', vec.x, vec.y);
      }

      // GF gently follows at a cozy distance
      const dxGf = this.player.x - 36 - this.gf.x;
      const dyGf = this.player.y - this.gf.y;
      const distGf = Math.hypot(dxGf, dyGf);
      if (distGf > 38) {
        const vx = (dxGf / distGf) * 95;
        const vy = (dyGf / distGf) * 95;
        this.gf.x += vx * dt;
        this.gf.y += vy * dt;
        this.updateWalkAnim(this.gf, 'gf_walk', vx, vy);
      } else {
        this.gf.anims.stop();
      }

      if (this.beat === 'waterfall_walk') {
        const distCliff = Phaser.Math.Distance.Between(this.player.x, this.player.y, 138, 128);
        const nearWaterfallA = this.player.x < 210 && this.player.y < 230 && this.controls.consumeJustPressedA();
        if (distCliff < 42 || nearWaterfallA) {
          this.beat = 'waterfall_qte';
          this.qtePos = -72;
          this.qteDir = 1;
          this.qteBarGroup.setVisible(true);
          this.objectiveText.setText('HIT [A] WHEN YELLOW BAR IS IN GREEN!');
        }
      } else if (this.beat === 'beach_explore') {
        const nearShore = this.player.x > 395;
        if (this.controls.consumeJustPressedA()) {
          if (nearShore) {
            this.isFlexing = true;
            this.didFlex = true;
            this.player.anims.stop();
            this.player.setTexture('me_flex').setDisplaySize(28, 34);
            SoundFX.chime();
            this.checkBeat2Progress();
            this.time.delayedCall(1200, () => {
              this.isFlexing = false;
              if (this.player.scene) {
                this.player.setTexture('me_walk', 0).setDisplaySize(24, 36);
              }
            });
          } else {
            this.objectiveText.setText('Walk closer to the glowing shoreline (Right) to FLEX!');
          }
        }
        if (this.controls.consumeJustPressedB()) {
          this.toggleHerPov();
        }
      }
    } else if (this.beat === 'waterfall_qte') {
      this.qtePos += this.qteDir * 210 * dt;
      if (this.qtePos > 72) {
        this.qtePos = 72;
        this.qteDir = -1;
      } else if (this.qtePos < -72) {
        this.qtePos = -72;
        this.qteDir = 1;
      }
      this.qteCursor.setX(this.qtePos);

      if (this.controls.consumeJustPressedA()) {
        const great = Math.abs(this.qtePos) <= 22;
        this.triggerWaterfallJump(great);
      }
    } else if (this.beat === 'shower_game') {
      this.showerTimer = Math.max(0, this.showerTimer - dt);
      const ratio = this.showerTimer / 15;
      this.waterMeterFill.width = 176 * ratio;
      this.waterText.setText(`${(ratio * 2).toFixed(1)} BTL`);

      // Sponge movement via D-pad + scrub via A
      const vec = this.controls.getVector();
      this.spongeCursor.x = Phaser.Math.Clamp(this.spongeCursor.x + vec.x * 165 * dt, 265, 375);
      this.spongeCursor.y = Phaser.Math.Clamp(this.spongeCursor.y + vec.y * 165 * dt, 152, 260);

      if (this.controls.consumeJustPressedA() || this.controls.isADown()) {
        for (const spot of this.sandSpots) {
          if (spot.visible && Phaser.Math.Distance.Between(this.spongeCursor.x, this.spongeCursor.y, spot.x, spot.y) < 28) {
            this.scrubSpot(spot);
          }
        }
      }

      if (this.showerTimer <= 0 && this.beat === 'shower_game') {
        this.finishChapter(false);
      }
    }
  }

  private updateWalkAnim(sprite: Phaser.GameObjects.Sprite, sheet: string, vx: number, vy: number): void {
    if (Math.abs(vx) < 0.08 && Math.abs(vy) < 0.08) {
      sprite.anims.stop();
      return;
    }
    let dir = 'down';
    if (Math.abs(vx) > Math.abs(vy)) {
      dir = vx < 0 ? 'left' : 'right';
    } else {
      dir = vy < 0 ? 'up' : 'down';
    }
    sprite.anims.play(`${sheet}_${dir}`, true);
  }
}
