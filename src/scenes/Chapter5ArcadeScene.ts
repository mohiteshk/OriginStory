import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
import {
  CH5_BALLTOSS_INTRO,
  CH5_BANTER,
  CH5_BOWLING_INTRO,
  CH5_DEBRIEF,
  CH5_SETUP,
  CH5_SHOOTER_INTRO
} from '../data/dialogues';
import {
  getIdleFrame,
  updateCharacterWalkState,
  type WalkDir
} from '../textures/CharacterAnimations';

type ArcadeStage = 'intro' | 'floor' | 'shooter' | 'bowling' | 'balltoss' | 'prize' | 'done';
type BoothKey = 'shooter' | 'bowling' | 'balltoss';

interface ArcadeBooth {
  key: BoothKey;
  x: number;
  y: number;
  ring: Phaser.GameObjects.Arc;
  badge: Phaser.GameObjects.Text;
  done: boolean;
}

export class Chapter5ArcadeScene extends Phaser.Scene {
  private controls!: TouchControls;
  private dialogue!: DialogueSystem;
  private setHeaderStatus!: (s: string) => void;

  private stage: ArcadeStage = 'intro';
  private floorContainer!: Phaser.GameObjects.Container;
  private stageContainer!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;

  // Walking duo on arcade floor (always using Ch.5 arcade outfits)
  private player!: Phaser.GameObjects.Sprite;
  private gf!: Phaser.GameObjects.Sprite;
  private playerAnimPrefix = 'me_arcade';
  private gfAnimPrefix = 'gf_arcade';
  private playerDir: WalkDir = 'down';
  private gfDir: WalkDir = 'down';
  private autoWalkTarget?: { x: number; y: number; action: () => void };

  private booths: ArcadeBooth[] = [];
  private counterRing!: Phaser.GameObjects.Arc;
  private counterBadge!: Phaser.GameObjects.Text;

  private tickets = 0;
  private stageTimer = 20;

  // Game 1: Monster Shooter
  private monsters: Array<{ sprite: Phaser.GameObjects.Image; active: boolean; ttl: number }> = [];
  private crosshair!: Phaser.GameObjects.Arc;
  private monsterSpawnTimer = 0;

  // Game 2: Mini Bowling
  private bowlingBall!: Phaser.GameObjects.Image;
  private bowlingArrow!: Phaser.GameObjects.Triangle;
  private bowlingAngle = 0;
  private bowlingDir = 1;
  private ballRolling = false;
  private pins: Array<{ sprite: Phaser.GameObjects.Image; standing: boolean }> = [];

  // Game 3: Ball Toss
  private dolls: Array<{ sprite: Phaser.GameObjects.Image; knocked: boolean }> = [];
  private tossBarCursor!: Phaser.GameObjects.Rectangle;
  private tossPos = -80;
  private tossDir = 1;
  private tossBusy = false;

  constructor() {
    super({ key: 'Chapter5ArcadeScene' });
  }

  public create(): void {
    this.stage = 'intro';
    this.tickets = 0;
    this.stageTimer = 20;
    this.playerDir = 'down';
    this.gfDir = 'down';
    this.autoWalkTarget = undefined;
    this.booths = [];

    // Neon arcade backdrop
    this.add.rectangle(320, 180, 640, 360, 0x1e0b36);
    const grid = this.add.graphics();
    grid.lineStyle(1, 0x6d28d9, 0.35);
    for (let x = 0; x <= 640; x += 32) grid.lineBetween(x, 0, x, 360);
    for (let y = 0; y <= 360; y += 32) grid.lineBetween(0, y, 640, y);

    const header = createChapterHeader(this, 'CH.5: THE FIRST DATE — ARCADE');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus('TICKETS: 0');

    this.promptText = this.add
      .text(320, 42, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047',
        backgroundColor: '#1a1a2edd',
        padding: { x: 10, y: 4 }
      })
      .setOrigin(0.5)
      .setDepth(500);

    this.floorContainer = this.add.container(0, 0).setDepth(40);
    this.buildArcadeFloor();

    const gfSheetKey = this.textures.exists('gf_walk_arcade') ? 'gf_walk_arcade' : 'gf_walk';
    const meSheetKey = this.textures.exists('me_walk_arcade') ? 'me_walk_arcade' : 'me_walk';
    this.gfAnimPrefix = this.anims.exists('gf_arcade_down') ? 'gf_arcade' : 'gf_walk';
    this.playerAnimPrefix = this.anims.exists('me_arcade_down') ? 'me_arcade' : 'me_walk';

    this.gf = this.add
      .sprite(284, 198, gfSheetKey, getIdleFrame('down'))
      .setDisplaySize(36, 48)
      .setDepth(60);
    this.player = this.add
      .sprite(346, 198, meSheetKey, getIdleFrame('down'))
      .setDisplaySize(36, 48)
      .setDepth(65);

    this.stageContainer = this.add.container(0, 0).setDepth(150);

    this.controls = new TouchControls(this, {
      aLabel: 'PLAY',
      showB: false,
      visible: false
    });
    this.dialogue = new DialogueSystem(this);

    this.cameras.main.fadeIn(250, 26, 26, 46);

    // Beat 1: Setup
    this.dialogue.showSequence(CH5_SETUP, () => {
      this.enterArcadeFloor();
    });
  }

  private buildArcadeFloor(): void {
    const boothConfigs: Array<{
      key: BoothKey;
      x: number;
      y: number;
      title: string;
      icon: string;
      color: number;
    }> = [
      { key: 'shooter', x: 140, y: 112, title: '1. MONSTER\nSHOOTER', icon: 'arcade_monster', color: 0xec4899 },
      { key: 'bowling', x: 320, y: 106, title: '2. MINI\nBOWLING', icon: 'bowling_pin', color: 0x38bdf8 },
      { key: 'balltoss', x: 500, y: 112, title: '3. BALL\nTOSS', icon: 'doll_target', color: 0xf59e0b }
    ];

    boothConfigs.forEach((cfg) => {
      const box = this.add
        .rectangle(cfg.x, cfg.y, 120, 68, 0x2e1065)
        .setStrokeStyle(3, cfg.color)
        .setInteractive({ useHandCursor: true });
      const icon = this.add.image(cfg.x - 36, cfg.y, cfg.icon).setDisplaySize(32, 32);
      const title = this.add
        .text(cfg.x + 14, cfg.y - 6, cfg.title, {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fff6e5',
          align: 'center'
        })
        .setOrigin(0.5);
      const badge = this.add
        .text(cfg.x + 14, cfg.y + 18, '[PLAY]', {
          fontFamily: 'Courier New, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#fde047'
        })
        .setOrigin(0.5);
      const ring = this.add
        .circle(cfg.x, cfg.y + 50, 18, cfg.color, 0.28)
        .setStrokeStyle(2, 0xfde047);
      this.tweens.add({ targets: ring, scale: 1.18, duration: 520, yoyo: true, repeat: -1 });

      const booth: ArcadeBooth = { key: cfg.key, x: cfg.x, y: cfg.y + 50, ring, badge, done: false };
      this.booths.push(booth);

      box.on('pointerdown', () => {
        if (this.stage !== 'floor' || booth.done) return;
        SoundFX.tap();
        this.autoWalkTarget = {
          x: booth.x,
          y: booth.y,
          action: () => this.launchBooth(booth)
        };
      });

      this.floorContainer.add([box, icon, title, badge, ring]);
    });

    // Prize Counter at bottom-center (clear of D-Pad & A button)
    const counter = this.add
      .rectangle(320, 286, 224, 62, 0x3b2820)
      .setStrokeStyle(3, 0xf4d58d)
      .setInteractive({ useHandCursor: true });
    const clerk = this.add.image(244, 286, 'clerk_happy').setDisplaySize(38, 38);
    const nerf = this.add.image(394, 286, 'keepsake_nerf_gun').setDisplaySize(40, 40);
    const counterTitle = this.add
      .text(320, 276, 'PRIZE COUNTER', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5);
    this.counterBadge = this.add
      .text(320, 294, 'PLAY 3 BOOTHS FIRST', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#cbd5e1'
      })
      .setOrigin(0.5);

    this.counterRing = this.add
      .circle(320, 240, 18, 0xfbbf24, 0.32)
      .setStrokeStyle(2, 0xfde047)
      .setVisible(false);
    this.tweens.add({ targets: this.counterRing, scale: 1.18, duration: 520, yoyo: true, repeat: -1 });

    counter.on('pointerdown', () => {
      if (this.stage !== 'floor') return;
      if (!this.allBoothsDone()) {
        SoundFX.bump();
        this.promptText.setText('Play all 3 arcade booths first, then visit the Prize Counter!');
        return;
      }
      SoundFX.tap();
      this.autoWalkTarget = {
        x: 320,
        y: 238,
        action: () => this.startPrizeRedemption()
      };
    });

    this.floorContainer.add([counter, clerk, nerf, counterTitle, this.counterBadge, this.counterRing]);
  }

  private allBoothsDone(): boolean {
    return this.booths.every((b) => b.done);
  }

  private enterArcadeFloor(): void {
    this.clearStage();
    this.stage = 'floor';
    this.autoWalkTarget = undefined;
    this.floorContainer.setVisible(true);
    this.player.setVisible(true);
    this.gf.setVisible(true);

    this.controls.setButtonLabels('PLAY', '');
    this.controls.setShowDpad(true);
    this.controls.show();
    this.setHeaderStatus(`TIX ${this.tickets} | FLOOR`);

    if (this.allBoothsDone()) {
      this.counterRing.setVisible(true);
      this.counterBadge.setText('★ CLAIM PRIZE! ★').setColor('#fde047');
      this.promptText.setText('All 3 booths cleared! Walk to the PRIZE COUNTER!');
    } else {
      const leftCount = this.booths.filter((b) => !b.done).length;
      this.promptText.setText(`Walk to a glowing booth (or tap it)! (${leftCount} left)`);
    }
  }

  private launchBooth(booth: ArcadeBooth): void {
    if (booth.done || this.stage !== 'floor') return;
    booth.done = true;
    booth.ring.setVisible(false);
    booth.badge.setText('DONE ✓').setColor('#86efac');

    this.stage = 'intro';
    this.autoWalkTarget = undefined;
    this.controls.hide();
    this.floorContainer.setVisible(false);
    this.player.setVisible(false);
    this.gf.setVisible(false);

    if (booth.key === 'shooter') {
      this.dialogue.showSequence(CH5_SHOOTER_INTRO, () => this.startMonsterShooter());
    } else if (booth.key === 'bowling') {
      this.dialogue.showSequence(CH5_BOWLING_INTRO, () => this.startMiniBowling());
    } else {
      this.dialogue.showSequence(CH5_BALLTOSS_INTRO, () => this.startBallToss());
    }
  }

  private clearStage(): void {
    this.stageContainer.removeAll(true);
  }

  private addTickets(amount: number, x: number, y: number, customText?: string): void {
    this.tickets += amount;
    const pop = this.add
      .text(x, y, customText ?? `+${amount} TIX`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#1a1a2e',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(600);
    this.tweens.add({ targets: pop, y: y - 28, alpha: 0, duration: 650, onComplete: () => pop.destroy() });
  }

  // ==========================================
  // GAME 1: MONSTER SHOOTER (20s)
  // ==========================================
  private startMonsterShooter(): void {
    this.clearStage();
    this.stage = 'shooter';
    this.stageTimer = 20;
    this.monsters = [];
    this.monsterSpawnTimer = 0.2;

    this.promptText.setText('MONSTER SHOOTER! Tap monsters or D-Pad + [A]!');
    this.controls.setButtonLabels('ZAP!', '');
    this.controls.setShowDpad(true);
    this.controls.show();

    const cabinet = this.add.rectangle(320, 192, 410, 224, 0x2e1065).setStrokeStyle(4, 0xec4899);
    this.stageContainer.add(cabinet);

    const holes = [
      { x: 210, y: 146 },
      { x: 320, y: 146 },
      { x: 430, y: 146 },
      { x: 210, y: 236 },
      { x: 320, y: 236 },
      { x: 430, y: 236 }
    ];

    holes.forEach((h) => {
      const hole = this.add.ellipse(h.x, h.y + 18, 64, 22, 0x090414).setStrokeStyle(2, 0x8b5cf6);
      const monster = this.add
        .image(h.x, h.y, 'arcade_monster')
        .setDisplaySize(44, 44)
        .setVisible(false)
        .setInteractive({ useHandCursor: true });

      const entry = { sprite: monster, active: false, ttl: 0 };
      monster.on('pointerdown', () => {
        this.zapMonster(entry);
      });

      this.monsters.push(entry);
      this.stageContainer.add([hole, monster]);
    });

    this.crosshair = this.add.circle(320, 190, 16, 0xfde047, 0.15).setStrokeStyle(2, 0xfde047);
    this.stageContainer.add(this.crosshair);
  }

  private zapMonster(entry: { sprite: Phaser.GameObjects.Image; active: boolean; ttl: number }): void {
    if (!entry.active || this.stage !== 'shooter') return;
    entry.active = false;
    entry.sprite.setVisible(false);
    SoundFX.clack();
    this.addTickets(15, entry.sprite.x, entry.sprite.y - 12);
  }

  // ==========================================
  // GAME 2: MINI BOWLING (20s)
  // ==========================================
  private startMiniBowling(): void {
    this.clearStage();
    this.stage = 'bowling';
    this.stageTimer = 20;
    this.ballRolling = false;
    this.bowlingAngle = 0;
    this.bowlingDir = 1;

    this.promptText.setText('MINI BOWLING! Tap Lane or [A] to Roll!');
    this.controls.setButtonLabels('BOWL!', '');
    this.controls.setShowDpad(false);
    this.controls.show();

    const lane = this.add.rectangle(320, 196, 170, 240, 0xfde68a).setStrokeStyle(4, 0x92400e);
    lane.setInteractive({ useHandCursor: true });
    lane.on('pointerdown', () => {
      if (this.stage === 'bowling' && !this.ballRolling) {
        this.launchBowlingBall();
      }
    });

    const gutterL = this.add.rectangle(242, 196, 12, 236, 0x451a03);
    const gutterR = this.add.rectangle(398, 196, 12, 236, 0x451a03);

    this.stageContainer.add([lane, gutterL, gutterR]);
    this.setupBowlingPins();

    this.bowlingArrow = this.add.triangle(320, 266, 0, 16, 8, 0, 16, 16, 0xe84a5f);
    this.bowlingBall = this.add.image(320, 290, 'bowling_ball').setDisplaySize(22, 22);
    this.stageContainer.add([this.bowlingArrow, this.bowlingBall]);
  }

  private setupBowlingPins(): void {
    this.pins.forEach((p) => p.sprite.destroy());
    this.pins = [];

    const positions = [
      { x: 320, y: 122 },
      { x: 306, y: 108 },
      { x: 334, y: 108 },
      { x: 292, y: 94 },
      { x: 320, y: 94 },
      { x: 348, y: 94 }
    ];

    positions.forEach((pos) => {
      const sprite = this.add.image(pos.x, pos.y, 'bowling_pin').setDisplaySize(16, 26);
      this.pins.push({ sprite, standing: true });
      this.stageContainer.add(sprite);
    });
  }

  private launchBowlingBall(): void {
    this.ballRolling = true;
    SoundFX.tap();

    const targetX = 320 + Math.sin(this.bowlingAngle) * 74;
    this.tweens.add({
      targets: this.bowlingBall,
      x: targetX,
      y: 94,
      duration: 540,
      ease: 'Quad.Out',
      onComplete: () => {
        if (this.stage !== 'bowling') return;
        let hitCount = 0;
        this.pins.forEach((p) => {
          if (p.standing && Math.abs(p.sprite.x - targetX) <= 34) {
            p.standing = false;
            hitCount++;
            this.tweens.add({
              targets: p.sprite,
              y: p.sprite.y - 18,
              angle: Phaser.Math.Between(-90, 90),
              alpha: 0.2,
              duration: 280
            });
          }
        });

        if (hitCount > 0) {
          SoundFX.pocket();
          const standingLeft = this.pins.filter((p) => p.standing).length;
          const bonus = standingLeft === 0 ? 25 : 0;
          this.addTickets(
            hitCount * 10 + bonus,
            320,
            120,
            standingLeft === 0 ? `STRIKE! +${hitCount * 10 + bonus}` : `+${hitCount * 10} TIX`
          );
          if (standingLeft === 0) {
            this.dialogue.showBanter(CH5_BANTER.strike, 2000);
            this.time.delayedCall(450, () => {
              if (this.stage === 'bowling') this.setupBowlingPins();
            });
          }
        } else {
          SoundFX.bump();
          this.addTickets(5, 320, 120, 'GUTTER! +5 PITY');
          this.dialogue.showBanter(CH5_BANTER.gutter, 2000);
        }

        this.time.delayedCall(420, () => {
          if (this.stage !== 'bowling') return;
          this.bowlingBall.setPosition(320, 290);
          this.ballRolling = false;
        });
      }
    });
  }

  // ==========================================
  // GAME 3: BALL TOSS (20s)
  // ==========================================
  private startBallToss(): void {
    this.clearStage();
    this.stage = 'balltoss';
    this.stageTimer = 20;
    this.tossPos = -80;
    this.tossDir = 1;
    this.tossBusy = false;

    this.promptText.setText('BALL TOSS! Tap Booth or [A] in Green Zone!');
    this.controls.setButtonLabels('TOSS!', '');
    this.controls.setShowDpad(false);
    this.controls.show();

    const booth = this.add.rectangle(320, 184, 340, 210, 0x7c2d12).setStrokeStyle(4, 0xfde047);
    const shelf = this.add.rectangle(320, 198, 220, 12, 0x451a03);
    booth.setInteractive({ useHandCursor: true });
    booth.on('pointerdown', () => {
      if (this.stage === 'balltoss' && !this.tossBusy) this.throwBallAtDolls();
    });
    this.stageContainer.add([booth, shelf]);

    this.spawnDollPyramid();

    const barBg = this.add.rectangle(320, 256, 188, 22, 0x1a1a2e).setStrokeStyle(2, 0xfff6e5);
    const sweet = this.add.rectangle(320, 256, 46, 16, 0x22c55e);
    this.tossBarCursor = this.add.rectangle(240, 256, 8, 26, 0xfde047);
    this.stageContainer.add([barBg, sweet, this.tossBarCursor]);
  }

  private spawnDollPyramid(): void {
    this.dolls.forEach((d) => d.sprite.destroy());
    this.dolls = [];

    const layout = [
      { x: 290, y: 178 },
      { x: 320, y: 178 },
      { x: 350, y: 178 },
      { x: 305, y: 152 },
      { x: 335, y: 152 },
      { x: 320, y: 126 }
    ];

    layout.forEach((pos) => {
      const sprite = this.add.image(pos.x, pos.y, 'doll_target').setDisplaySize(22, 26);
      this.dolls.push({ sprite, knocked: false });
      this.stageContainer.add(sprite);
    });
  }

  private throwBallAtDolls(): void {
    this.tossBusy = true;
    SoundFX.tap();

    const accuracy = Math.abs(this.tossPos);
    const ball = this.add.circle(320, 290, 9, 0xef4444).setStrokeStyle(2, 0xffffff).setDepth(200);
    const targetX = 320 + this.tossPos * 0.9;

    this.tweens.add({
      targets: ball,
      x: targetX,
      y: 160,
      scale: 0.7,
      duration: 280,
      onComplete: () => {
        ball.destroy();
        if (this.stage !== 'balltoss') return;

        let knockedNow = 0;
        const knockRadius = accuracy <= 24 ? 90 : accuracy <= 52 ? 42 : 18;
        this.dolls.forEach((d) => {
          if (!d.knocked && Math.abs(d.sprite.x - targetX) <= knockRadius) {
            d.knocked = true;
            knockedNow++;
            this.tweens.add({
              targets: d.sprite,
              y: d.sprite.y + 42,
              angle: Phaser.Math.Between(-120, 120),
              alpha: 0.15,
              duration: 300
            });
          }
        });

        if (knockedNow > 0) {
          SoundFX.clack();
          this.addTickets(knockedNow * 15, targetX, 130, `CRASH! +${knockedNow * 15}`);
          if (this.dolls.every((d) => d.knocked)) {
            this.dialogue.showBanter(CH5_BANTER.crash, 2000);
            this.time.delayedCall(380, () => {
              if (this.stage === 'balltoss') this.spawnDollPyramid();
            });
          }
        } else {
          SoundFX.bump();
          this.addTickets(10, targetX, 130, 'BOUNCE! +10');
        }

        this.time.delayedCall(260, () => {
          this.tossBusy = false;
        });
      }
    });
  }

  // ==========================================
  // PRIZE COUNTER REDEMPTION
  // ==========================================
  private startPrizeRedemption(): void {
    this.clearStage();
    this.stage = 'prize';
    this.controls.hide();
    this.floorContainer.setVisible(false);
    this.promptText.setText(`TOTAL TICKETS EARNED: ${this.tickets}!`);

    const counter = this.add.rectangle(320, 210, 460, 150, 0x3b2820).setStrokeStyle(3, 0xf4d58d);
    const clerk = this.add.image(200, 148, 'clerk_happy').setDisplaySize(64, 64);
    const prize = this.add.image(420, 165, 'keepsake_nerf_gun').setDisplaySize(76, 76);
    const label = this.add
      .text(420, 216, 'LEGENDARY KNOCKOFF\nNERF GUN', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047',
        align: 'center'
      })
      .setOrigin(0.5);

    this.tweens.add({ targets: prize, y: 158, duration: 700, yoyo: true, repeat: -1 });
    this.stageContainer.add([counter, clerk, prize, label]);

    this.player.setPosition(286, 206).setVisible(true).setDepth(200);
    this.gf.setPosition(332, 206).setVisible(true).setDepth(200);
    this.player.anims.play(`${this.playerAnimPrefix}_idle_up`, true);
    this.gf.anims.play(`${this.gfAnimPrefix}_idle_up`, true);

    const highScore = this.tickets >= 200;
    // Beat 3: Debrief
    this.dialogue.showSequence(CH5_DEBRIEF, () => {
      this.stage = 'done';
      this.scene.start('PhotoRevealScene', {
        chapterId: 'ch5',
        usedAltEnding: !highScore,
        summaryStat: `Arcade Total: ${this.tickets} Tickets -> Nerf Gun Won!`
      });
    });
  }

  public update(_time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;

    if (this.stage === 'floor') {
      const vec = this.controls.getVector();
      let vx = vec.x * 145;
      let vy = vec.y * 145;

      // Cancel auto-walk if player actively steers with D-pad/keys
      if (Math.abs(vec.x) > 0.1 || Math.abs(vec.y) > 0.1) {
        this.autoWalkTarget = undefined;
      } else if (this.autoWalkTarget) {
        const dx = this.autoWalkTarget.x - this.player.x;
        const dy = this.autoWalkTarget.y - this.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 14) {
          const act = this.autoWalkTarget.action;
          this.autoWalkTarget = undefined;
          act();
          return;
        }
        vx = (dx / dist) * 165;
        vy = (dy / dist) * 165;
      }

      this.player.x = Phaser.Math.Clamp(this.player.x + vx * dt, 70, 570);
      this.player.y = Phaser.Math.Clamp(this.player.y + vy * dt, 146, 250);
      this.playerDir = updateCharacterWalkState(this.player, this.playerAnimPrefix, vx, vy, this.playerDir);

      // GF smoothly follows Me across the arcade floor
      const dxGf = this.player.x - 40 - this.gf.x;
      const dyGf = this.player.y - this.gf.y;
      const distGf = Math.hypot(dxGf, dyGf);
      if (distGf > 38) {
        const gvx = (dxGf / distGf) * 115;
        const gvy = (dyGf / distGf) * 115;
        this.gf.x += gvx * dt;
        this.gf.y += gvy * dt;
        this.gfDir = updateCharacterWalkState(this.gf, this.gfAnimPrefix, gvx, gvy, this.gfDir);
      } else {
        this.gfDir = updateCharacterWalkState(this.gf, this.gfAnimPrefix, 0, 0, this.gfDir);
      }

      // Check proximity to booths / prize counter
      if (this.controls.consumeJustPressedA()) {
        const nearBooth = this.booths.find(
          (b) => !b.done && Phaser.Math.Distance.Between(this.player.x, this.player.y, b.x, b.y) < 48
        );
        if (nearBooth) {
          this.launchBooth(nearBooth);
          return;
        }
        if (
          this.allBoothsDone() &&
          Phaser.Math.Distance.Between(this.player.x, this.player.y, 320, 238) < 56
        ) {
          this.startPrizeRedemption();
          return;
        }
      }
    } else if (this.stage === 'shooter') {
      this.stageTimer = Math.max(0, this.stageTimer - dt);
      this.setHeaderStatus(`TIX ${this.tickets} | ${Math.ceil(this.stageTimer)}s`);

      const vec = this.controls.getVector();
      this.crosshair.x = Phaser.Math.Clamp(this.crosshair.x + vec.x * 230 * dt, 150, 490);
      this.crosshair.y = Phaser.Math.Clamp(this.crosshair.y + vec.y * 190 * dt, 100, 280);

      if (this.controls.consumeJustPressedA()) {
        for (const m of this.monsters) {
          if (m.active && Phaser.Math.Distance.Between(this.crosshair.x, this.crosshair.y, m.sprite.x, m.sprite.y) < 38) {
            this.zapMonster(m);
            break;
          }
        }
      }

      this.monsterSpawnTimer -= dt;
      if (this.monsterSpawnTimer <= 0) {
        const inactive = this.monsters.filter((m) => !m.active);
        if (inactive.length > 0) {
          const pick = Phaser.Utils.Array.GetRandom(inactive);
          pick.active = true;
          pick.ttl = 1.45;
          pick.sprite.setVisible(true);
        }
        this.monsterSpawnTimer = 0.48;
      }

      for (const m of this.monsters) {
        if (m.active) {
          m.ttl -= dt;
          if (m.ttl <= 0) {
            m.active = false;
            m.sprite.setVisible(false);
          }
        }
      }

      if (this.stageTimer <= 0) {
        SoundFX.chime();
        this.enterArcadeFloor();
      }
    } else if (this.stage === 'bowling') {
      this.stageTimer = Math.max(0, this.stageTimer - dt);
      this.setHeaderStatus(`TIX ${this.tickets} | ${Math.ceil(this.stageTimer)}s`);

      if (!this.ballRolling) {
        this.bowlingAngle += this.bowlingDir * 2.4 * dt;
        if (this.bowlingAngle > 0.72) {
          this.bowlingAngle = 0.72;
          this.bowlingDir = -1;
        } else if (this.bowlingAngle < -0.72) {
          this.bowlingAngle = -0.72;
          this.bowlingDir = 1;
        }
        this.bowlingArrow.setRotation(this.bowlingAngle);
        this.bowlingArrow.setPosition(320 + Math.sin(this.bowlingAngle) * 24, 266);

        if (this.controls.consumeJustPressedA()) {
          this.launchBowlingBall();
        }
      }

      if (this.stageTimer <= 0) {
        SoundFX.chime();
        this.enterArcadeFloor();
      }
    } else if (this.stage === 'balltoss') {
      this.stageTimer = Math.max(0, this.stageTimer - dt);
      this.setHeaderStatus(`TIX ${this.tickets} | ${Math.ceil(this.stageTimer)}s`);

      this.tossPos += this.tossDir * 230 * dt;
      if (this.tossPos > 84) {
        this.tossPos = 84;
        this.tossDir = -1;
      } else if (this.tossPos < -84) {
        this.tossPos = -84;
        this.tossDir = 1;
      }
      this.tossBarCursor.setX(320 + this.tossPos);

      if (!this.tossBusy && this.controls.consumeJustPressedA()) {
        this.throwBallAtDolls();
      }

      if (this.stageTimer <= 0) {
        SoundFX.chime();
        this.enterArcadeFloor();
      }
    }
  }
}
