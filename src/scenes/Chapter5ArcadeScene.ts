import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
import { MotionControls } from '../input/MotionControls';
import { ActivityGuard } from '../game/activityGuard';
import { SaveManager } from '../state/SaveManager';
import { tryUnlockAchievement } from '../ui/AchievementToast';
import { showMiniGameFailModal } from '../ui/MiniGameFailModal';
import {
  isBowlingSettled,
  stepBowlingPhysics,
  type BowlingBallState,
  type BowlingLaneBounds,
  type BowlingPinState
} from '../game/bowlingPhysics';
import {
  stepBallTossPhysics,
  type DollBodyState,
  type TossBallState
} from '../game/ballTossPhysics';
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

interface ShooterTarget {
  sprite: Phaser.GameObjects.Image;
  kind: 'green' | 'red' | 'gold';
  active: boolean;
  ttl: number;
}

export class Chapter5ArcadeScene extends Phaser.Scene {
  private controls!: TouchControls;
  private motion!: MotionControls;
  private activityGuard!: ActivityGuard;
  private dialogue!: DialogueSystem;
  private setHeaderStatus!: (s: string) => void;

  private stage: ArcadeStage = 'intro';
  private floorBg!: Phaser.GameObjects.Image;
  private floorContainer!: Phaser.GameObjects.Container;
  private stageContainer!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;

  // Walking duo on arcade floor (Ch.5 arcade outfits)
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
  private stageTimer = 22;

  // Game 1: Monster Shooter (Green +15, Red Penalty -15, Gold +30)
  private monsters: ShooterTarget[] = [];
  private crosshair!: Phaser.GameObjects.Image;
  private shooterStreak = 0;
  private shooterShots = 0;
  private shooterBombs = 0;
  private shooterStartTickets = 0;
  private monsterSpawnTimer = 0;

  // Game 2: Mini Bowling (3 x 2-Ball Frames + Real 2D Physics + Gyro Nudge)
  private bowlingBounds: BowlingLaneBounds = {
    centerX: 320,
    deckTopY: 152,
    pitTopY: 146,
    deckBottomY: 294
  };
  private bowlingBallSprite!: Phaser.GameObjects.Image;
  private bowlingArrow!: Phaser.GameObjects.Triangle;
  private bowlingState!: BowlingBallState;
  private bowlingPins: Array<{
    state: BowlingPinState;
    sprite: Phaser.GameObjects.Image;
    shadow: Phaser.GameObjects.Ellipse;
  }> = [];
  private bowlingStartX = 320;
  private bowlingAngle = 0;
  private bowlingDir = 1;
  private bowlingRolling = false;
  private bowlingFrame = 1;
  private bowlingBallInFrame = 1;
  private bowlingFrameHits = 0;
  private bowlingTotalPins = 0;
  private readonly totalBowlingFrames = 3;

  // Game 3: Ball Toss (Smash Hit-style Swipe + 3D Depth + Pyramid Collapse)
  private tossBallSprite!: Phaser.GameObjects.Image;
  private tossBallShadow!: Phaser.GameObjects.Ellipse;
  private tossState!: TossBallState;
  private tossDolls: Array<{ state: DollBodyState; sprite: Phaser.GameObjects.Image }> = [];
  private tossAimLine!: Phaser.GameObjects.Graphics;
  private tossBallsLeft = 10;
  private tossWave = 1;
  private tossShelfDir = 1;
  private tossShelfOffset = 0;
  private swipeStart?: { x: number; y: number; time: number };
  private tossAimAngle = 0; // keyboard/dpad fallback

  constructor() {
    super({ key: 'Chapter5ArcadeScene' });
  }

  public create(): void {
    this.stage = 'intro';
    this.tickets = 0;
    this.stageTimer = 22;
    this.playerDir = 'down';
    this.gfDir = 'down';
    this.autoWalkTarget = undefined;
    this.booths = [];
    this.monsters = [];
    this.bowlingPins = [];
    this.tossDolls = [];

    if (this.textures.exists('arcade_floor_bg')) {
      this.floorBg = this.add.image(320, 180, 'arcade_floor_bg').setDisplaySize(640, 360).setDepth(0);
    } else {
      this.floorBg = this.add.image(320, 180, 'palm_tree').setDisplaySize(640, 360).setDepth(0).setVisible(false);
      this.add.rectangle(320, 180, 640, 360, 0x1e0b36).setDepth(0);
    }

    const header = createChapterHeader(this, 'CH.5: THE FIRST DATE — ARCADE');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus('TICKETS: 0');

    this.promptText = this.add
      .text(320, 40, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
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
    this.motion = new MotionControls(this);
    this.motion.createToggleBadge(584, 40);

    this.activityGuard = new ActivityGuard(
      [
        { speaker: 'gf', expr: 'arcade_amused', text: "Tap the screen, Water-Type! What are you waiting for?!" },
        { speaker: 'gf', expr: 'arcade_smirk', text: 'Are those tickets going to win themselves?' },
        { speaker: 'me', expr: 'arcade_nervous', text: 'Focus! Locking in right now!' }
      ],
      4500,
      5000
    );

    this.dialogue = new DialogueSystem(this);
    this.cameras.main.fadeIn(250, 26, 26, 46);

    this.dialogue.showSequence(CH5_SETUP, () => {
      this.enterArcadeFloor();
    });
  }

  private buildArcadeFloor(): void {
    // Positioned cleanly along the arcade cabinets & claw machines in arcade_floor_bg.png
    const boothConfigs: Array<{
      key: BoothKey;
      x: number;
      y: number;
      title: string;
      icon: string;
      color: number;
    }> = [
      { key: 'shooter', x: 136, y: 126, title: '1. MONSTER\nSHOOTER', icon: 'arcade_monster', color: 0xec4899 },
      { key: 'bowling', x: 320, y: 126, title: '2. MINI\nBOWLING', icon: 'bowling_pin', color: 0x38bdf8 },
      { key: 'balltoss', x: 504, y: 126, title: '3. BALL\nTOSS', icon: 'doll_target', color: 0xf59e0b }
    ];

    boothConfigs.forEach((cfg) => {
      const box = this.add
        .rectangle(cfg.x, cfg.y, 118, 52, 0x1a1a2e, 0.86)
        .setStrokeStyle(2.5, cfg.color)
        .setInteractive({ useHandCursor: true });
      const icon = this.add.image(cfg.x - 36, cfg.y, cfg.icon).setDisplaySize(28, 28);
      const title = this.add
        .text(cfg.x + 14, cfg.y - 7, cfg.title, {
          fontFamily: 'Courier New, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#fff6e5',
          align: 'center'
        })
        .setOrigin(0.5);
      const badge = this.add
        .text(cfg.x + 14, cfg.y + 15, '[PLAY]', {
          fontFamily: 'Courier New, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#fde047'
        })
        .setOrigin(0.5);
      const ring = this.add
        .circle(cfg.x, cfg.y + 42, 16, cfg.color, 0.34)
        .setStrokeStyle(2, 0xfde047);
      this.tweens.add({ targets: ring, scale: 1.18, duration: 520, yoyo: true, repeat: -1 });

      const booth: ArcadeBooth = { key: cfg.key, x: cfg.x, y: cfg.y + 42, ring, badge, done: false };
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

    // Prize Counter hotspot aligned onto the bottom-center counter in arcade_floor_bg.png
    const counter = this.add
      .rectangle(320, 294, 210, 50, 0x2b1810, 0.88)
      .setStrokeStyle(2.5, 0xf4d58d)
      .setInteractive({ useHandCursor: true });
    const clerk = this.add.image(244, 294, 'clerk_happy').setDisplaySize(32, 32);
    const nerf = this.add.image(396, 294, 'keepsake_nerf_gun').setDisplaySize(34, 34);
    const counterTitle = this.add
      .text(320, 285, 'PRIZE COUNTER', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5);
    this.counterBadge = this.add
      .text(320, 302, 'PLAY 3 BOOTHS FIRST', {
        fontFamily: 'Courier New, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#cbd5e1'
      })
      .setOrigin(0.5);

    this.counterRing = this.add
      .circle(320, 240, 17, 0xfbbf24, 0.36)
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
    this.floorBg.setVisible(true);
    this.floorContainer.setVisible(true);
    this.player.setVisible(true);
    this.gf.setVisible(true);

    this.controls.setButtonLabels('PLAY', '');
    this.controls.setShowDpad(true);
    this.controls.setShowB(false);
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

  private addTickets(amount: number, x: number, y: number, customText?: string, color = '#fde047'): void {
    this.tickets = Math.max(0, this.tickets + amount);
    const pop = this.add
      .text(x, y, customText ?? `${amount >= 0 ? '+' : ''}${amount} TIX`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color,
        stroke: '#1a1a2e',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(600);
    this.tweens.add({ targets: pop, y: y - 28, alpha: 0, duration: 650, onComplete: () => pop.destroy() });
  }

  // ==========================================
  // GAME 1: MONSTER SHOOTER (Green +15, Red -15, Gold +30)
  // ==========================================
  private startMonsterShooter(): void {
    this.clearStage();
    this.stage = 'shooter';
    this.stageTimer = 22;
    this.monsters = [];
    this.shooterStreak = 0;
    this.shooterShots = 0;
    this.shooterBombs = 0;
    this.shooterStartTickets = this.tickets;
    this.monsterSpawnTimer = 0.15;
    this.activityGuard.reset(this.time.now);

    this.promptText.setText('ZAP GREEN (+15) & GOLD (+30) — AVOID RED BOMBS (-15)!');
    this.controls.setButtonLabels('ZAP!', '');
    this.controls.setShowDpad(true);
    this.controls.setShowB(false);
    this.controls.show();

    const backdrop = this.add.rectangle(320, 180, 640, 360, 0x120624, 0.72);
    const cabinet = this.add.rectangle(320, 192, 424, 228, 0x2e1065).setStrokeStyle(4, 0xec4899);
    this.stageContainer.add([backdrop, cabinet]);

    const holes = [
      { x: 206, y: 146 },
      { x: 320, y: 146 },
      { x: 434, y: 146 },
      { x: 206, y: 236 },
      { x: 320, y: 236 },
      { x: 434, y: 236 }
    ];

    holes.forEach((h) => {
      const hole = this.add.ellipse(h.x, h.y + 18, 66, 22, 0x090414).setStrokeStyle(2, 0x8b5cf6);
      const monster = this.add
        .image(h.x, h.y, 'arcade_monster')
        .setDisplaySize(46, 46)
        .setVisible(false)
        .setInteractive({ useHandCursor: true });

      const entry: ShooterTarget = { sprite: monster, kind: 'green', active: false, ttl: 0 };
      monster.on('pointerdown', () => {
        this.zapMonster(entry);
      });

      this.monsters.push(entry);
      this.stageContainer.add([hole, monster]);
    });

    const chTex = this.textures.exists('arcade_crosshair') ? 'arcade_crosshair' : 'arcade_monster';
    this.crosshair = this.add.image(320, 190, chTex).setDisplaySize(32, 32).setDepth(210);
    this.stageContainer.add(this.crosshair);
  }

  private zapMonster(entry: ShooterTarget): void {
    if (!entry.active || this.stage !== 'shooter') return;
    entry.active = false;
    entry.sprite.setVisible(false);
    this.shooterShots++;
    this.activityGuard.markAction(this.time.now, 1);

    if (entry.kind === 'red') {
      this.shooterStreak = 0;
      this.shooterBombs++;
      tryUnlockAchievement(this, 'ch5_bomb_magnet');
      SoundFX.hurt();
      this.cameras.main.flash(180, 239, 68, 68);
      this.cameras.main.shake(150, 0.008);
      this.addTickets(-15, entry.sprite.x, entry.sprite.y - 12, 'BOMB! -15 TIX', '#fca5a5');
      this.dialogue.showBanter(CH5_BANTER.redMonster, 2000);
      if (SaveManager.isProMode() && this.shooterBombs >= 3) {
        this.stage = 'done';
        this.controls.hide();
        showMiniGameFailModal(this, {
          title: 'Machine Locked Out!',
          reason: '3 red bombs tripped the arcade fuse. Retry Monster Shooter cleanly!',
          statText: `Bombs Hit: ${this.shooterBombs}/3`,
          onRetry: () => {
            this.tickets = this.shooterStartTickets;
            this.startMonsterShooter();
          },
          onSwitchToStory: () => this.startMonsterShooter()
        });
      }
      return;
    }

    if (entry.kind === 'gold') tryUnlockAchievement(this, 'ch5_gold_hunter');
    this.shooterStreak++;
    SoundFX.clack();
    const mult = this.shooterStreak >= 5 ? 2 : 1;
    const base = entry.kind === 'gold' ? 30 : 15;
    const pts = base * mult;
    this.addTickets(
      pts,
      entry.sprite.x,
      entry.sprite.y - 12,
      entry.kind === 'gold' ? `GOLD! +${pts}` : mult > 1 ? `x2! +${pts}` : `+${pts} TIX`,
      entry.kind === 'gold' ? '#fde047' : '#86efac'
    );
  }

  // ==========================================
  // GAME 2: MINI BOWLING (3 x 2-Ball Frames + Real Physics + Gyro Nudge)
  // ==========================================
  private startMiniBowling(): void {
    this.clearStage();
    this.stage = 'bowling';
    this.bowlingRolling = false;
    this.bowlingStartX = 320;
    this.bowlingTotalPins = 0;
    this.bowlingAngle = 0;
    this.bowlingDir = 1;
    this.bowlingFrame = 1;
    this.bowlingBallInFrame = 1;
    this.bowlingFrameHits = 0;
    this.motion.calibrate();
    this.activityGuard.reset(this.time.now);

    this.controls.setButtonLabels('BOWL!', '');
    this.controls.setShowDpad(true);
    this.controls.setShowB(false);
    this.controls.show();

    if (this.textures.exists('arcade_bowling_bg')) {
      const bg = this.add.image(320, 180, 'arcade_bowling_bg').setDisplaySize(640, 360);
      this.stageContainer.add(bg);
    } else {
      const bg = this.add.rectangle(320, 180, 640, 360, 0x1e0b36);
      const lane = this.add.rectangle(320, 196, 128, 224, 0xfde68a).setStrokeStyle(4, 0x92400e);
      this.stageContainer.add([bg, lane]);
    }

    const hitLane = this.add
      .rectangle(320, 200, 180, 240, 0x000000, 0.01)
      .setInteractive({ useHandCursor: true });
    hitLane.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.stage === 'bowling' && !this.bowlingRolling) {
        const wp = this.cameras.main.getWorldPoint(p.x, p.y);
        this.bowlingStartX = Phaser.Math.Clamp(wp.x, 282, 358);
        this.bowlingBallSprite.setX(this.bowlingStartX);
        this.launchBowlingBall();
      }
    });
    this.stageContainer.add(hitLane);

    this.setupBowlingPins();

    this.bowlingArrow = this.add.triangle(320, 268, 0, 16, 8, 0, 16, 16, 0xfde047);
    this.bowlingBallSprite = this.add.image(320, 294, 'bowling_ball').setDisplaySize(24, 24);
    this.stageContainer.add([this.bowlingArrow, this.bowlingBallSprite]);

    this.bowlingState = {
      x: 320,
      y: 294,
      vx: 0,
      vy: 0,
      spin: 0,
      radius: 11,
      inGutter: false,
      finished: true
    };
    this.refreshBowlingPrompt();
  }

  private refreshBowlingPrompt(): void {
    this.promptText.setText(
      `MINI BOWLING FRAME ${this.bowlingFrame}/${this.totalBowlingFrames} (BALL ${this.bowlingBallInFrame}/2) — AIM & BOWL!`
    );
    this.setHeaderStatus(`TIX ${this.tickets} | FRAME ${this.bowlingFrame}/${this.totalBowlingFrames}`);
  }

  private setupBowlingPins(): void {
    this.bowlingPins.forEach((p) => {
      p.sprite.destroy();
      p.shadow.destroy();
    });
    this.bowlingPins = [];

    // Grounded strictly on the wooden pin deck (y=154..184) of arcade_bowling_bg.png
    const positions = [
      { x: 320, y: 182 },
      { x: 309, y: 170 },
      { x: 331, y: 170 },
      { x: 298, y: 158 },
      { x: 320, y: 158 },
      { x: 342, y: 158 }
    ];

    positions.forEach((pos, id) => {
      const shadow = this.add.ellipse(pos.x, pos.y + 1, 13, 5, 0x000000, 0.42);
      const sprite = this.add
        .image(pos.x, pos.y, 'bowling_pin')
        .setOrigin(0.5, 0.92)
        .setDisplaySize(14, 24);
      const state: BowlingPinState = {
        id,
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        angle: 0,
        angularVel: 0,
        radius: 6,
        knocked: false,
        standing: true
      };
      this.bowlingPins.push({ state, sprite, shadow });
      this.stageContainer.add([shadow, sprite]);
    });
  }

  private launchBowlingBall(): void {
    this.bowlingRolling = true;
    this.activityGuard.markAction(this.time.now, 1);
    SoundFX.tap();

    const speed = 310;
    this.bowlingState = {
      x: this.bowlingStartX,
      y: 294,
      vx: Math.sin(this.bowlingAngle) * speed * 0.65,
      vy: -Math.cos(this.bowlingAngle) * speed,
      spin: -this.bowlingAngle * 0.35,
      radius: 11,
      inGutter: false,
      finished: false
    };
    this.bowlingArrow.setVisible(false);
  }

  private resolveBowlingRoll(): void {
    this.bowlingRolling = false;
    const hitThisRoll = this.bowlingPins.filter((p) => p.state.knocked).length - this.bowlingFrameHits;
    this.bowlingFrameHits += Math.max(0, hitThisRoll);
    this.bowlingTotalPins += Math.max(0, hitThisRoll);

    // Hide pins that tumbled this roll
    for (const p of this.bowlingPins) {
      if (p.state.knocked) {
        p.sprite.setVisible(false);
        p.shadow.setVisible(false);
      }
    }

    const standingLeft = this.bowlingPins.filter((p) => p.state.standing).length;
    if (standingLeft === 0) {
      const isStrike = this.bowlingBallInFrame === 1;
      if (isStrike) tryUnlockAchievement(this, 'ch5_first_strike');
      const bonus = isStrike ? 50 : 30;
      const pts = Math.max(1, hitThisRoll) * 12 + bonus;
      SoundFX.pocket();
      this.addTickets(pts, 320, 128, isStrike ? `STRIKE! +${pts}` : `SPARE! +${pts}`, '#fde047');
      this.dialogue.showBanter(isStrike ? CH5_BANTER.strike : CH5_BANTER.spare, 2000);
      this.advanceBowlingFrame(true);
    } else if (hitThisRoll > 0) {
      SoundFX.clack();
      this.addTickets(hitThisRoll * 12, 320, 128, `+${hitThisRoll * 12} TIX`, '#86efac');
      this.advanceBowlingFrame(false);
    } else {
      tryUnlockAchievement(this, 'ch5_gutter_pity');
      SoundFX.bump();
      this.addTickets(5, 320, 128, 'GUTTER! +5 PITY', '#fca5a5');
      this.dialogue.showBanter(CH5_BANTER.gutter, 2000);
      this.advanceBowlingFrame(false);
    }
  }

  private advanceBowlingFrame(frameCleared: boolean): void {
    this.time.delayedCall(520, () => {
      if (this.stage !== 'bowling') return;
      if (frameCleared || this.bowlingBallInFrame === 2) {
        if (this.bowlingFrame >= this.totalBowlingFrames) {
          if (SaveManager.isProMode() && this.bowlingTotalPins < 6) {
            this.stage = 'done';
            this.controls.hide();
            showMiniGameFailModal(this, {
              title: 'Alley Warmup Failed!',
              reason: 'Pro Mode needs at least 6 total pins knocked down across the 3 frames.',
              statText: `Pins Knocked: ${this.bowlingTotalPins}/6`,
              onRetry: () => {
                this.bowlingFrame = 1;
                this.bowlingBallInFrame = 1;
                this.bowlingFrameHits = 0;
                this.startMiniBowling();
              },
              onSwitchToStory: () => this.enterArcadeFloor()
            });
            return;
          }
          SoundFX.chime();
          this.enterArcadeFloor();
          return;
        }
        this.bowlingFrame++;
        this.bowlingBallInFrame = 1;
        this.bowlingFrameHits = 0;
        this.setupBowlingPins();
      } else {
        this.bowlingBallInFrame = 2;
      }

      this.bowlingBallSprite.setPosition(this.bowlingStartX, 294).setDisplaySize(24, 24);
      this.bowlingArrow.setVisible(true);
      this.refreshBowlingPrompt();
    });
  }

  // ==========================================
  // GAME 3: BALL TOSS (Smash Hit-Style Swipe + 3D Depth + Pyramid Collapse)
  // ==========================================
  private startBallToss(): void {
    this.clearStage();
    this.stage = 'balltoss';
    this.tossBallsLeft = 10;
    this.tossWave = 1;
    this.tossShelfDir = 1;
    this.tossShelfOffset = 0;
    this.tossAimAngle = 0;
    this.swipeStart = undefined;
    this.activityGuard.reset(this.time.now);

    this.controls.setButtonLabels('TOSS!', '');
    this.controls.setShowDpad(true);
    this.controls.setShowB(false);
    this.controls.show();

    if (this.textures.exists('arcade_balltoss_bg')) {
      const bg = this.add.image(320, 180, 'arcade_balltoss_bg').setDisplaySize(640, 360);
      this.stageContainer.add(bg);
    } else {
      const bg = this.add.rectangle(320, 180, 640, 360, 0x7c2d12);
      const shelf = this.add.rectangle(320, 206, 260, 14, 0x451a03);
      this.stageContainer.add([bg, shelf]);
    }

    this.tossAimLine = this.add.graphics().setDepth(170);
    this.stageContainer.add(this.tossAimLine);

    this.spawnDollPyramid();

    this.tossBallShadow = this.add.ellipse(320, 304, 28, 10, 0x000000, 0.35).setDepth(180);
    const ballTex = this.textures.exists('arcade_baseball') ? 'arcade_baseball' : 'bowling_ball';
    this.tossBallSprite = this.add.image(320, 290, ballTex).setDisplaySize(32, 32).setDepth(190);
    this.stageContainer.add([this.tossBallShadow, this.tossBallSprite]);

    this.tossState = {
      x: 320,
      y: 290,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      active: false,
      hitChecked: false
    };

    // Smash Hit-style upward swipe/flick zone across the booth
    const swipeZone = this.add
      .rectangle(320, 180, 640, 360, 0x000000, 0.001)
      .setInteractive();
    swipeZone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.stage !== 'balltoss' || this.tossState.active) return;
      const wp = this.cameras.main.getWorldPoint(p.x, p.y);
      this.swipeStart = { x: wp.x, y: wp.y, time: this.time.now };
    });
    swipeZone.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.stage !== 'balltoss' || this.tossState.active || !this.swipeStart) return;
      const wp = this.cameras.main.getWorldPoint(p.x, p.y);
      const dx = wp.x - this.swipeStart.x;
      const dy = wp.y - this.swipeStart.y;
      const dtMs = Math.max(40, this.time.now - this.swipeStart.time);
      this.swipeStart = undefined;

      if (dy < -18) {
        // True upward swipe flick: direction + speed control aim & arc power!
        const swipeDist = Math.hypot(dx, dy);
        const speedNorm = Phaser.Math.Clamp(swipeDist / (dtMs * 0.45), 0.55, 1.35);
        const vx = Phaser.Math.Clamp((dx / Math.abs(dy)) * 185, -180, 180);
        this.launchTossBall(vx, -285 * speedNorm, 1.45 * speedNorm);
      } else {
        // Quick tap aimed horizontally at tap point
        const vx = Phaser.Math.Clamp((wp.x - 320) * 1.15, -170, 170);
        this.launchTossBall(vx, -275, 1.42);
      }
    });
    this.stageContainer.add(swipeZone);

    this.refreshBallTossPrompt();
  }

  private refreshBallTossPrompt(): void {
    this.promptText.setText(
      `BALL TOSS WAVE ${this.tossWave}: SWIPE UP FROM BALL (OR D-PAD + [A]) | BALLS: ${this.tossBallsLeft}`
    );
    this.setHeaderStatus(`TIX ${this.tickets} | BALLS ${this.tossBallsLeft}`);
  }

  private spawnDollPyramid(): void {
    this.tossDolls.forEach((d) => d.sprite.destroy());
    this.tossDolls = [];

    const baseY = 196;
    const layout = [
      { x: 278, y: baseY, tier: 0, gold: false },
      { x: 320, y: baseY, tier: 0, gold: false },
      { x: 362, y: baseY, tier: 0, gold: false },
      { x: 299, y: baseY - 30, tier: 1, gold: false },
      { x: 341, y: baseY - 30, tier: 1, gold: false },
      { x: 320, y: baseY - 60, tier: 2, gold: this.tossWave >= 2 }
    ];

    layout.forEach((pos, id) => {
      const sprite = this.add.image(pos.x, pos.y, 'doll_target').setDisplaySize(26, 30).setDepth(165);
      if (pos.gold) sprite.setTint(0xfde047);
      const state: DollBodyState = {
        id,
        tier: pos.tier,
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        angle: 0,
        angularVel: 0,
        radius: 13,
        isGold: pos.gold,
        knocked: false
      };
      this.tossDolls.push({ state, sprite });
      this.stageContainer.add(sprite);
    });
  }

  private launchTossBall(vx: number, vy: number, vz: number): void {
    if (this.tossState.active || this.tossBallsLeft <= 0) return;
    this.tossBallsLeft--;
    this.activityGuard.markAction(this.time.now, 1);
    SoundFX.tap();
    this.tossAimLine.clear();

    this.tossState = {
      x: 320,
      y: 290,
      z: 0,
      vx,
      vy,
      vz,
      active: true,
      hitChecked: false
    };
    this.refreshBallTossPrompt();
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

    const highScore = this.tickets >= 260;
    if (!highScore) tryUnlockAchievement(this, 'ch5_first_date_discount');
    const stars: 1 | 2 | 3 = this.tickets >= 340 ? 3 : this.tickets >= 200 ? 2 : 1;
    const rankLabel =
      stars === 3
        ? 'Arcade Power Couple'
        : stars === 2
          ? 'Ticket Hustlers'
          : 'First-Date Rookies';

    this.dialogue.showSequence(CH5_DEBRIEF, () => {
      this.stage = 'done';
      this.scene.start('PhotoRevealScene', {
        chapterId: 'ch5',
        usedAltEnding: !highScore,
        score: this.tickets,
        stars,
        rankLabel,
        summaryStat: `Arcade Total: ${this.tickets} Tickets -> Nerf Gun Won!`
      });
    });
  }

  public update(time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;

    if (this.stage === 'floor') {
      const vec = this.controls.getVector();
      let vx = vec.x * 145;
      let vy = vec.y * 145;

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
      this.player.y = Phaser.Math.Clamp(this.player.y + vy * dt, 152, 244);
      this.playerDir = updateCharacterWalkState(this.player, this.playerAnimPrefix, vx, vy, this.playerDir);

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
      return;
    }

    if (this.stage === 'shooter') {
      this.stageTimer = Math.max(0, this.stageTimer - dt);
      this.setHeaderStatus(`TIX ${this.tickets} | ${Math.ceil(this.stageTimer)}s`);

      const vec = this.controls.getVector();
      const tilt = this.motion.getTiltVector();
      const mx = Phaser.Math.Clamp(vec.x + tilt.x * 0.9, -1, 1);
      const my = Phaser.Math.Clamp(vec.y + tilt.y * 0.9, -1, 1);
      if (Math.abs(mx) > 0.15 || Math.abs(my) > 0.15) {
        this.activityGuard.markAction(time, 0.04);
      }
      this.crosshair.x = Phaser.Math.Clamp(this.crosshair.x + mx * 235 * dt, 140, 500);
      this.crosshair.y = Phaser.Math.Clamp(this.crosshair.y + my * 195 * dt, 100, 282);

      if (this.controls.consumeJustPressedA()) {
        this.activityGuard.markAction(time, 1);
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
          const roll = Math.random();
          if (roll < 0.28) {
            pick.kind = 'red';
            pick.sprite.setTexture('arcade_monster_red').setDisplaySize(46, 46);
          } else if (roll < 0.4) {
            pick.kind = 'gold';
            pick.sprite.setTexture('arcade_monster_gold').setDisplaySize(46, 46);
          } else {
            pick.kind = 'green';
            pick.sprite.setTexture('arcade_monster').setDisplaySize(46, 46);
          }
          pick.active = true;
          pick.ttl = pick.kind === 'gold' ? 1.15 : 1.5;
          pick.sprite.setVisible(true);
        }
        this.monsterSpawnTimer = 0.46;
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

      const idleQuip = this.activityGuard.pollIdleQuip(time);
      if (idleQuip) this.dialogue.showBanter(idleQuip, 2100);

      if (this.stageTimer <= 0) {
        if (this.shooterShots < 2) {
          this.stageTimer = 2.5;
          this.setHeaderStatus('ZAP MONSTERS FIRST!');
        } else if (SaveManager.isProMode() && this.tickets - this.shooterStartTickets < 60) {
          const earned = Math.max(0, this.tickets - this.shooterStartTickets);
          this.stage = 'done';
          this.controls.hide();
          showMiniGameFailModal(this, {
            title: 'Short on Tickets!',
            reason: 'Pro Mode Monster Shooter needs at least +60 tickets in one round.',
            statText: `Earned: +${earned}/60 TIX`,
            onRetry: () => {
              this.tickets = this.shooterStartTickets;
              this.startMonsterShooter();
            },
            onSwitchToStory: () => this.enterArcadeFloor()
          });
        } else {
          SoundFX.chime();
          this.enterArcadeFloor();
        }
      }
      return;
    }

    if (this.stage === 'bowling') {
      if (!this.bowlingRolling) {
        const vec = this.controls.getVector();
        if (Math.abs(vec.x) > 0.18) {
          this.activityGuard.markAction(time, 0.05);
          this.bowlingStartX = Phaser.Math.Clamp(this.bowlingStartX + vec.x * 110 * dt, 276, 364);
          this.bowlingBallSprite.setX(this.bowlingStartX);
        }

        this.bowlingAngle += this.bowlingDir * 2.2 * dt;
        if (this.bowlingAngle > 0.65) {
          this.bowlingAngle = 0.65;
          this.bowlingDir = -1;
        } else if (this.bowlingAngle < -0.65) {
          this.bowlingAngle = -0.65;
          this.bowlingDir = 1;
        }
        this.bowlingArrow.setRotation(this.bowlingAngle);
        this.bowlingArrow.setPosition(
          this.bowlingStartX + Math.sin(this.bowlingAngle) * 26,
          268
        );

        if (this.controls.consumeJustPressedA()) {
          this.launchBowlingBall();
        }

        const idleQuip = this.activityGuard.pollIdleQuip(time);
        if (idleQuip) this.dialogue.showBanter(idleQuip, 2100);
      } else {
        const vec = this.controls.getVector();
        const tilt = this.motion.getTiltVector();
        const steerX = Phaser.Math.Clamp(vec.x + tilt.x, -1, 1) * 145;
        const events = stepBowlingPhysics(
          this.bowlingState,
          this.bowlingPins.map((p) => p.state),
          this.bowlingBounds,
          steerX,
          dt
        );
        if (events.pinHits > 0) SoundFX.clack();
        if (events.enteredGutter) SoundFX.bump();

        const depthScale = Phaser.Math.Linear(
          1.0,
          0.64,
          Phaser.Math.Clamp((294 - this.bowlingState.y) / 148, 0, 1)
        );
        this.bowlingBallSprite
          .setPosition(this.bowlingState.x, this.bowlingState.y)
          .setDisplaySize(24 * depthScale, 24 * depthScale)
          .setRotation(this.bowlingBallSprite.rotation + dt * 9);

        for (const p of this.bowlingPins) {
          p.sprite.setPosition(p.state.x, p.state.y).setRotation(p.state.angle);
          p.shadow.setPosition(p.state.x, p.state.y + 1);
        }

        if (isBowlingSettled(this.bowlingState, this.bowlingPins.map((p) => p.state))) {
          this.resolveBowlingRoll();
        }
      }
      return;
    }

    if (this.stage === 'balltoss') {
      // Wave 2+ gently oscillates the shelf horizontally!
      let shelfDriftVx = 0;
      if (this.tossWave >= 2) {
        shelfDriftVx = this.tossShelfDir * (this.tossWave >= 3 ? 52 : 34);
        this.tossShelfOffset += shelfDriftVx * dt;
        if (this.tossShelfOffset > 52) {
          this.tossShelfOffset = 52;
          this.tossShelfDir = -1;
        } else if (this.tossShelfOffset < -52) {
          this.tossShelfOffset = -52;
          this.tossShelfDir = 1;
        }
      }

      if (!this.tossState.active) {
        const vec = this.controls.getVector();
        const tilt = this.motion.getTiltVector();
        const aimDir = Phaser.Math.Clamp(vec.x + tilt.x * 0.85, -1, 1);
        if (Math.abs(aimDir) > 0.15) {
          this.activityGuard.markAction(time, 0.04);
          this.tossAimAngle = Phaser.Math.Clamp(this.tossAimAngle + aimDir * 1.45 * dt, -0.75, 0.75);
        }

        // Subtle aim guide dots above the foreground baseball
        this.tossAimLine.clear();
        for (let i = 1; i <= 5; i++) {
          const ax = 320 + Math.sin(this.tossAimAngle) * (i * 18);
          const ay = 276 - i * 16;
          this.tossAimLine.fillStyle(0xfde047, 0.75 - i * 0.11);
          this.tossAimLine.fillCircle(ax, ay, 2.2);
        }

        if (this.controls.consumeJustPressedA()) {
          this.launchTossBall(Math.sin(this.tossAimAngle) * 195, -278, 1.42);
        }
      }

      const res = stepBallTossPhysics(
        this.tossState,
        this.tossDolls.map((d) => d.state),
        shelfDriftVx,
        dt
      );

      if (res.newlyKnocked.length > 0) {
        SoundFX.clack();
        let gained = 0;
        let hasGold = false;
        for (const d of res.newlyKnocked) {
          gained += d.isGold ? 40 : 15;
          if (d.isGold) hasGold = true;
        }
        if (hasGold) tryUnlockAchievement(this, 'ch5_gold_crash');
        this.addTickets(
          gained,
          this.tossState.x,
          140,
          hasGold ? `GOLD CRASH! +${gained}` : `CRASH! +${gained}`,
          hasGold ? '#fde047' : '#86efac'
        );
      }

      // Sync doll sprites
      for (const d of this.tossDolls) {
        d.sprite.setPosition(d.state.x, d.state.y).setRotation(d.state.angle);
        if (d.state.y > 320) d.sprite.setVisible(false);
      }

      // Sync 3D depth-scaled baseball + shadow
      if (this.tossState.active) {
        const s = Phaser.Math.Linear(1.0, 0.44, Phaser.Math.Clamp(this.tossState.z, 0, 1.1));
        this.tossBallSprite.setPosition(this.tossState.x, this.tossState.y).setDisplaySize(32 * s, 32 * s);
        this.tossBallShadow
          .setPosition(this.tossState.x, Phaser.Math.Linear(304, 212, Phaser.Math.Clamp(this.tossState.z, 0, 1)))
          .setScale(s);
      } else {
        this.tossBallSprite.setPosition(320, 290).setDisplaySize(32, 32);
        this.tossBallShadow.setPosition(320, 304).setScale(1);
      }

      // Wave cleared check
      if (this.tossDolls.every((d) => d.state.knocked)) {
        this.dialogue.showBanter(CH5_BANTER.crash, 1800);
        this.tossWave++;
        this.tossShelfOffset = 0;
        this.spawnDollPyramid();
        this.refreshBallTossPrompt();
      } else if (!this.tossState.active && this.tossBallsLeft <= 0) {
        if (SaveManager.isProMode() && this.tossWave <= 1) {
          this.stage = 'done';
          this.controls.hide();
          showMiniGameFailModal(this, {
            title: 'Pyramid Survived!',
            reason: 'Pro Mode Ball Toss requires clearing Wave 1 before running out of balls.',
            statText: `Wave Cleared: ${this.tossWave - 1}/1`,
            onRetry: () => this.startBallToss(),
            onSwitchToStory: () => this.enterArcadeFloor()
          });
          return;
        }
        SoundFX.chime();
        this.enterArcadeFloor();
      }

      const idleQuip = this.activityGuard.pollIdleQuip(time);
      if (idleQuip) this.dialogue.showBanter(idleQuip, 2100);
    }
  }
}
