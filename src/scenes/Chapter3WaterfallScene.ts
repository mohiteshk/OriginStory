import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
import { MotionControls } from '../input/MotionControls';
import { ActivityGuard } from '../game/activityGuard';
import {
  CH3_WATERFALL_AFTER,
  CH3_WATERFALL_BEFORE_JUMP,
  CH3_WATERFALL_SETUP,
  CH3_WATERFALL_SPLASH_HIT_REACTIONS
} from '../data/dialogues';
import {
  getIdleFrame,
  updateCharacterWalkState,
  type WalkDir
} from '../textures/CharacterAnimations';
import {
  moveWithinZones,
  ZoneDebugOverlay,
  type CircleTrigger,
  type PolyZone
} from '../game/venueZones';

type Beat =
  | 'intro'
  | 'walk_to_pool'
  | 'splash_game'
  | 'walk_to_cliff'
  | 'climb_phase'
  | 'launch_phase'
  | 'midair_phase'
  | 'outro';

const WATERFALL_WALKABLES: PolyZone[] = [
  {
    label: 'TOP CLIFF LEDGE',
    kind: 'walkable',
    points: [
      { x: 24, y: 60 },
      { x: 176, y: 60 },
      { x: 176, y: 108 },
      { x: 76, y: 108 },
      { x: 24, y: 102 }
    ]
  },
  {
    label: 'CLIFF STAIRS',
    kind: 'walkable',
    points: [
      { x: 74, y: 98 },
      { x: 126, y: 98 },
      { x: 142, y: 262 },
      { x: 86, y: 262 }
    ]
  },
  {
    label: 'SHALLOW BANK & STONES',
    kind: 'walkable',
    points: [
      { x: 86, y: 236 },
      { x: 495, y: 236 },
      { x: 495, y: 316 },
      { x: 86, y: 316 }
    ]
  },
  {
    label: 'DRY SHORE',
    kind: 'walkable',
    points: [
      { x: 382, y: 152 },
      { x: 568, y: 152 },
      { x: 576, y: 278 },
      { x: 382, y: 278 }
    ]
  }
];

const WATERFALL_DEBUG_ZONES: PolyZone[] = [
  ...WATERFALL_WALKABLES,
  {
    label: 'DRY BOULDER',
    kind: 'dry_boulder',
    points: [
      { x: 394, y: 166 },
      { x: 492, y: 166 },
      { x: 492, y: 222 },
      { x: 394, y: 222 }
    ]
  },
  {
    label: 'DEEP WATER POOL',
    kind: 'water',
    points: [
      { x: 162, y: 138 },
      { x: 376, y: 138 },
      { x: 376, y: 234 },
      { x: 162, y: 234 }
    ]
  }
];

const SHALLOW_SPLASH_TRIGGER: CircleTrigger = {
  label: 'SHALLOW SPLASH POOL',
  kind: 'trigger',
  x: 344,
  y: 256,
  radius: 34
};

const CLIFF_JUMP_TRIGGER: CircleTrigger = {
  label: 'CLIFF CLIMB START',
  kind: 'trigger',
  x: 112,
  y: 232,
  radius: 30
};

const GF_SPLASH_PORTRAITS = ['gf_happy', 'gf_uneasy', 'gf_scared', 'gf_drenched'];
const SPLASH_TARGET_HITS = 4;

type HoldKind = 'dry' | 'mossy' | 'gold';

export class Chapter3WaterfallScene extends Phaser.Scene {
  private controls!: TouchControls;
  private motion!: MotionControls;
  private activityGuard!: ActivityGuard;
  private dialogue!: DialogueSystem;
  private debugOverlay!: ZoneDebugOverlay;
  private setHeaderStatus!: (s: string) => void;

  private player!: Phaser.GameObjects.Sprite;
  private gf!: Phaser.GameObjects.Sprite;
  private jumper!: Phaser.GameObjects.Sprite;
  private playerDir: WalkDir = 'left';

  private objectiveText!: Phaser.GameObjects.Text;
  private telltaleToast!: Phaser.GameObjects.Text;
  private poolMarker!: Phaser.GameObjects.Arc;
  private cliffMarker!: Phaser.GameObjects.Arc;

  // GF reaction HUD during Splash Duel
  private gfHud!: Phaser.GameObjects.Container;
  private gfPortrait!: Phaser.GameObjects.Image;
  private gfHudLabel!: Phaser.GameObjects.Text;
  private gfGuardBadge!: Phaser.GameObjects.Text;

  // Mini-Game A: Splash Duel (Wind + Boulder Dash + Towel Guard + Combo)
  private splashArcGraphics!: Phaser.GameObjects.Graphics;
  private splashMeterGroup!: Phaser.GameObjects.Container;
  private splashPowerFill!: Phaser.GameObjects.Rectangle;
  private splashWindLabel!: Phaser.GameObjects.Text;
  private splashScore = 0;
  private splashHits = 0;
  private splashStreak = 0;
  private splashCharging = false;
  private splashPower = 0.25;
  private splashDir = 1;
  private splashAimBias = 0; // -1..1 horizontal/angle fine aim
  private splashWind = 0; // px/s^2 horizontal breeze
  private splashWindTimer = 3.5;

  private gfBoulderX = 442;
  private gfTargetBoulderX = 442;
  private gfMoveTimer = 0.9;
  private gfGuarding = false;
  private gfGuardTimer = 1.6;
  private splashProjectiles: Array<{
    sprite: Phaser.GameObjects.Image;
    x: number;
    y: number;
    vx: number;
    vy: number;
    mega: boolean;
  }> = [];

  // Mini-Game B: 6-Rung Slippery Cliff Scramble (Dry vs Mossy Hold + Balance Gust)
  private climbGroup!: Phaser.GameObjects.Container;
  private climbRung = 0;
  private readonly maxClimbRungs = 6;
  private climbPromptText!: Phaser.GameObjects.Text;
  private climbHoldBgs: Phaser.GameObjects.Rectangle[] = [];
  private climbHoldTexts: Phaser.GameObjects.Text[] = [];
  private climbHoldKinds: HoldKind[] = ['dry', 'mossy', 'dry'];
  private climbBalance = 0; // -1..1 (safe inside -0.58..0.58)
  private climbGust = 0.35;
  private climbGustTimer = 1.4;
  private climbBalanceNeedle!: Phaser.GameObjects.Rectangle;
  private climbCooldown = 0;
  private climbPoints = 0;
  private readonly climbPath = [
    { x: 112, y: 214 },
    { x: 110, y: 188 },
    { x: 114, y: 162 },
    { x: 118, y: 136 },
    { x: 126, y: 112 },
    { x: 138, y: 94 },
    { x: 150, y: 80 }
  ];

  // Mini-Game C: Launch QTE + Bullet-Time 3-Stunt Dive
  private qteBarGroup!: Phaser.GameObjects.Container;
  private qteCursor!: Phaser.GameObjects.Rectangle;
  private qtePos = -72;
  private qteDir = 1;

  private bulletTintOverlay!: Phaser.GameObjects.Rectangle;
  private midairGroup!: Phaser.GameObjects.Container;
  private midairPromptText!: Phaser.GameObjects.Text;
  private timingRingOuter!: Phaser.GameObjects.Arc;
  private timingRingTarget!: Phaser.GameObjects.Arc;
  private midairElapsed = 0;
  private readonly midairTotalSec = 3.55;
  private midairStep = 0; // 0: Tuck, 1: Bullet-Time Flex, 2: Pencil Dive
  private midairWindowResolved = false;
  private midairHits = 0;
  private speedLineTimer = 0;
  private stylePoints = 0;

  private beat: Beat = 'intro';

  constructor() {
    super({ key: 'Chapter3WaterfallScene' });
  }

  public create(): void {
    this.beat = 'intro';
    this.playerDir = 'left';
    this.splashScore = 0;
    this.splashHits = 0;
    this.splashStreak = 0;
    this.splashCharging = false;
    this.splashPower = 0.25;
    this.splashDir = 1;
    this.splashAimBias = 0;
    this.splashWind = 22;
    this.splashWindTimer = 3.5;
    this.gfBoulderX = 442;
    this.gfTargetBoulderX = 442;
    this.gfMoveTimer = 0.9;
    this.gfGuarding = false;
    this.gfGuardTimer = 1.8;
    this.splashProjectiles = [];

    this.climbRung = 0;
    this.climbBalance = 0;
    this.climbGust = 0.35;
    this.climbGustTimer = 1.4;
    this.climbCooldown = 0;
    this.climbPoints = 0;
    this.climbHoldBgs = [];
    this.climbHoldTexts = [];

    this.midairElapsed = 0;
    this.midairStep = 0;
    this.midairWindowResolved = false;
    this.midairHits = 0;
    this.speedLineTimer = 0;
    this.stylePoints = 0;

    if (this.textures.exists('waterfall_venue_bg')) {
      this.add.image(320, 180, 'waterfall_venue_bg').setDisplaySize(640, 360).setDepth(0);
    } else {
      this.add.rectangle(320, 180, 640, 360, 0x166534).setDepth(0);
    }

    this.bulletTintOverlay = this.add
      .rectangle(320, 180, 640, 360, 0x0ea5e9, 0)
      .setDepth(650)
      .setScrollFactor(0);

    // GF stays safe & dry on the flat dry boulder
    this.gf = this.add
      .sprite(this.gfBoulderX, 196, 'gf_walk', getIdleFrame('left'))
      .setDisplaySize(34, 46)
      .setDepth(24);

    this.gfGuardBadge = this.add
      .text(this.gfBoulderX, 164, '🛡 GUARD!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#fde047',
        padding: { x: 4, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(38)
      .setVisible(false);

    // Me starts on the dry shore beside the shallow bank
    this.player = this.add
      .sprite(406, 258, 'me_walk', getIdleFrame('left'))
      .setDisplaySize(34, 46)
      .setDepth(30);

    this.poolMarker = this.add
      .circle(SHALLOW_SPLASH_TRIGGER.x, SHALLOW_SPLASH_TRIGGER.y, 26, 0x38bdf8, 0.34)
      .setStrokeStyle(2, 0xfde047)
      .setDepth(15);
    this.tweens.add({ targets: this.poolMarker, scale: 1.18, duration: 550, yoyo: true, repeat: -1 });

    this.cliffMarker = this.add
      .circle(CLIFF_JUMP_TRIGGER.x, CLIFF_JUMP_TRIGGER.y, 24, 0xfbbf24, 0.34)
      .setStrokeStyle(2, 0xfde047)
      .setDepth(15)
      .setVisible(false);
    this.tweens.add({ targets: this.cliffMarker, scale: 1.18, duration: 550, yoyo: true, repeat: -1 });

    const header = createChapterHeader(this, 'CH.3 (1/3): THE WATERFALL');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus('BEAT 1/2: SPLASH DUEL');

    this.objectiveText = this.add
      .text(320, 38, 'Wade into the glowing shallow pool near her dry boulder!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#1a1a2edd',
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

    this.splashArcGraphics = this.add.graphics().setDepth(35);
    this.createGfHud();
    this.createSplashMeter();
    this.createClimbUi();
    this.createQteBar();
    this.createMidairUi();

    this.controls = new TouchControls(this, {
      aLabel: 'ACTION',
      showB: false,
      visible: false
    });
    this.motion = new MotionControls(this);
    this.motion.createToggleBadge(586, 134);

    this.activityGuard = new ActivityGuard(
      [
        { speaker: 'gf', expr: 'smirk', text: 'Too scared to splash me, Water-Type?' },
        { speaker: 'gf', expr: 'squint', text: 'Are we climbing this cliff today or next week?' },
        { speaker: 'me', expr: 'smirk', text: 'Just warming up my aiming wrist!' }
      ],
      4800,
      5200
    );

    this.dialogue = new DialogueSystem(this);
    this.debugOverlay = new ZoneDebugOverlay(this, WATERFALL_DEBUG_ZONES, [
      SHALLOW_SPLASH_TRIGGER,
      CLIFF_JUMP_TRIGGER
    ]);

    const kb = this.input.keyboard;
    if (kb) {
      const onKey = (e: KeyboardEvent) => {
        if (e.repeat || this.beat !== 'climb_phase') return;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.pickClimbHold(0);
        else if (e.code === 'ArrowUp' || e.code === 'KeyW') this.pickClimbHold(1);
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.pickClimbHold(2);
      };
      kb.on('keydown', onKey);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.off('keydown', onKey));
    }

    this.cameras.main.fadeIn(250, 26, 26, 46);

    this.dialogue.showSequence(CH3_WATERFALL_SETUP, () => {
      this.beat = 'walk_to_pool';
      this.motion.calibrate();
      this.activityGuard.reset(this.time.now);
      this.controls.show();
    });
  }

  private createGfHud(): void {
    this.gfHud = this.add.container(584, 78).setDepth(790).setVisible(false);
    const bg = this.add.rectangle(0, 0, 74, 82, 0x2b1810).setStrokeStyle(3, 0xf4d58d);
    const inner = this.add.rectangle(0, -6, 60, 60, 0xfde2e4);
    this.gfPortrait = this.add.image(0, -6, 'gf_happy').setDisplaySize(56, 56);
    this.gfHudLabel = this.add
      .text(0, 31, `HITS: 0/${SPLASH_TARGET_HITS}`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#a7f3d0'
      })
      .setOrigin(0.5);
    this.gfHud.add([bg, inner, this.gfPortrait, this.gfHudLabel]);
  }

  private createSplashMeter(): void {
    this.splashMeterGroup = this.add.container(320, 322).setDepth(780).setVisible(false);
    const bg = this.add.rectangle(0, 0, 256, 48, 0x1a1a2e, 0.94).setStrokeStyle(2, 0x38bdf8);
    this.splashWindLabel = this.add
      .text(0, -14, 'WIND: ► +20  |  AIM + HOLD [A] (GREEN = MEGA!)', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0.5);
    const track = this.add.rectangle(0, 8, 206, 12, 0x0f172a).setStrokeStyle(1, 0x64748b);
    // Sweet-spot band in center-right (0.56..0.78)
    const sweet = this.add.rectangle(34, 8, 44, 12, 0x22c55e, 0.55).setStrokeStyle(1, 0x86efac);
    this.splashPowerFill = this.add.rectangle(-101, 8, 20, 8, 0x38bdf8).setOrigin(0, 0.5);
    this.splashMeterGroup.add([bg, this.splashWindLabel, track, sweet, this.splashPowerFill]);
  }

  private createClimbUi(): void {
    this.climbGroup = this.add.container(320, 276).setDepth(780).setVisible(false);
    const bg = this.add.rectangle(0, 0, 316, 102, 0x1a1a2e, 0.95).setStrokeStyle(2, 0xf4d58d);
    this.climbPromptText = this.add
      .text(0, -37, 'PICK A DRY HOLD (AVOID MOSS!) [1/6]', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);

    // Balance bar (affected by waterfall mist gusts; steadied via Gyro or D-pad)
    const balLbl = this.add
      .text(-134, -17, 'BALANCE:', {
        fontFamily: 'Courier New, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0, 0.5);
    const balTrack = this.add.rectangle(24, -17, 152, 10, 0x0f172a).setStrokeStyle(1, 0x64748b);
    const balSafe = this.add.rectangle(24, -17, 88, 10, 0x22c55e, 0.45);
    this.climbBalanceNeedle = this.add.rectangle(24, -17, 6, 14, 0xfde047);

    this.climbGroup.add([bg, this.climbPromptText, balLbl, balTrack, balSafe, this.climbBalanceNeedle]);

    const xs = [-96, 0, 96];
    const keys = ['◄ [A]', '▲ [W]', '► [D]'];
    for (let i = 0; i < 3; i++) {
      const btn = this.add
        .rectangle(xs[i], 18, 86, 40, 0x78350f)
        .setStrokeStyle(2, 0xfde047)
        .setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(xs[i], 18, `${keys[i]}\nDRY`, {
          fontFamily: 'Courier New, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#fff6e5',
          align: 'center'
        })
        .setOrigin(0.5);
      const laneIdx = i;
      btn.on('pointerdown', () => this.pickClimbHold(laneIdx));
      this.climbHoldBgs.push(btn);
      this.climbHoldTexts.push(txt);
      this.climbGroup.add([btn, txt]);
    }
  }

  private createQteBar(): void {
    this.qteBarGroup = this.add.container(320, 224).setDepth(780).setVisible(false);
    const bg = this.add
      .rectangle(0, 0, 206, 46, 0x1a1a2e, 0.94)
      .setStrokeStyle(2, 0xf4d58d)
      .setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => {
      if (this.beat === 'launch_phase') {
        this.launchFromCliff(Math.abs(this.qtePos) <= 24);
      }
    });
    const track = this.add.rectangle(0, 8, 156, 10, 0x374151);
    const sweetSpot = this.add.rectangle(0, 8, 44, 12, 0x22c55e);
    this.qteCursor = this.add.rectangle(-70, 8, 8, 18, 0xfde047);
    const label = this.add
      .text(0, -11, 'LAUNCH TIMING: TAP [A] IN GREEN!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);
    this.qteBarGroup.add([bg, track, sweetSpot, this.qteCursor, label]);
  }

  private createMidairUi(): void {
    this.timingRingTarget = this.add
      .circle(235, 110, 18, 0x22c55e, 0.15)
      .setStrokeStyle(2.5, 0x22c55e)
      .setDepth(815)
      .setVisible(false);
    this.timingRingOuter = this.add
      .circle(235, 110, 42, 0xfde047, 0)
      .setStrokeStyle(2.5, 0xfde047)
      .setDepth(816)
      .setVisible(false);

    this.midairGroup = this.add.container(320, 314).setDepth(820).setVisible(false);
    const bg = this.add
      .rectangle(0, 0, 274, 44, 0x1a1a2e, 0.94)
      .setStrokeStyle(2, 0x38bdf8)
      .setInteractive({ useHandCursor: true });
    this.midairPromptText = this.add
      .text(0, 0, 'BULLET TIME [1/3]: TAP [A] FOR CANNONBALL!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);
    bg.on('pointerdown', () => {
      this.triggerMidairPose();
    });
    this.midairGroup.add([bg, this.midairPromptText]);
  }

  private startSplashMiniGame(): void {
    this.beat = 'splash_game';
    this.poolMarker.setVisible(false);
    this.player.setPosition(340, 250);
    this.player.setFrame(getIdleFrame('right'));
    this.gfHud.setVisible(true);
    this.splashMeterGroup.setVisible(true);
    this.controls.setShowDpad(true);
    this.controls.setButtonLabels('SPLASH', '');
    this.controls.setShowB(false);
    this.motion.calibrate();
    this.activityGuard.reset(this.time.now);
    this.objectiveText.setText('SPLASH DUEL! Aim [◄/► or Tilt], Hold/Release [A] when unguarded!');
    this.updateSplashHud();
  }

  private updateSplashHud(): void {
    const idx = Phaser.Math.Clamp(this.splashHits, 0, GF_SPLASH_PORTRAITS.length - 1);
    const key = GF_SPLASH_PORTRAITS[idx];
    if (this.textures.exists(key)) {
      this.gfPortrait.setTexture(key).setDisplaySize(56, 56);
    }
    this.gfHudLabel
      .setText(`HITS: ${Math.min(this.splashHits, SPLASH_TARGET_HITS)}/${SPLASH_TARGET_HITS}`)
      .setColor(this.splashHits >= SPLASH_TARGET_HITS ? '#7dd3fc' : this.splashHits >= 1 ? '#fde047' : '#a7f3d0');
    this.setHeaderStatus(`SPLASH DUEL | HITS ${this.splashHits}/${SPLASH_TARGET_HITS} | PTS ${this.splashScore}`);
  }

  private fireSplashArc(power: number): void {
    this.activityGuard.markAction(this.time.now, 1);
    SoundFX.splash();
    const tex = this.textures.exists('splash_burst') ? 'splash_burst' : 'splash';
    const startX = this.player.x + 12;
    const startY = this.player.y - 10;
    const mega = power >= 0.54 && power <= 0.78;
    const vx = 95 + power * 180 + this.splashAimBias * 42;
    const vy = -(185 + power * 72);
    const size = mega ? 30 : 22;
    const proj = this.add.image(startX, startY, tex).setDisplaySize(size, size).setDepth(42);
    if (mega) proj.setTint(0xbae6fd);
    this.splashProjectiles.push({ sprite: proj, x: startX, y: startY, vx, vy, mega });
  }

  private finishSplashMiniGame(): void {
    this.beat = 'intro';
    this.splashArcGraphics.clear();
    this.splashMeterGroup.setVisible(false);
    this.gfGuardBadge.setVisible(false);
    for (const p of this.splashProjectiles) p.sprite.destroy();
    this.splashProjectiles = [];
    this.controls.hide();

    this.dialogue.showSequence(CH3_WATERFALL_BEFORE_JUMP, () => {
      this.gfHud.setVisible(false);
      this.beat = 'walk_to_cliff';
      this.cliffMarker.setVisible(true);
      this.controls.setShowDpad(true);
      this.controls.setButtonLabels('CLIMB', '');
      this.controls.show();
      this.activityGuard.reset(this.time.now);
      this.setHeaderStatus('BEAT 2/2: CLIFF JUMP');
      this.objectiveText.setText('Cross the stones to the glowing left cliff stairs!');
    });
  }

  private beginCliffClimbPhase(): void {
    this.beat = 'climb_phase';
    this.cliffMarker.setVisible(false);
    this.controls.setShowDpad(true);
    this.controls.setShowB(false);
    this.controls.setButtonLabels('GRAB', '');
    this.climbRung = 0;
    this.climbBalance = 0;
    this.climbGust = 0.32;
    this.climbPoints = 0;
    this.motion.calibrate();
    this.activityGuard.reset(this.time.now);

    const jumpTex = this.textures.exists('me_jump') ? 'me_jump' : 'me_walk';
    this.player.setVisible(false);
    this.jumper = this.add
      .sprite(this.climbPath[0].x, this.climbPath[0].y, jumpTex, 0)
      .setDisplaySize(52, 52)
      .setDepth(45);

    this.climbGroup.setVisible(true);
    this.rollClimbRungHolds();
    this.objectiveText.setText('PHASE 1/3: Pick dry rock holds & stay balanced in the mist!');
    this.setHeaderStatus('PHASE 1/3: ROCK SCRAMBLE');
  }

  private rollClimbRungHolds(): void {
    // Each rung has at least 1 dry hold and 1 mossy trap; higher rungs can spawn a golden grip
    const mossyIdx = Phaser.Math.Between(0, 2);
    const goldIdx = this.climbRung >= 2 ? (mossyIdx + 1) % 3 : -1;

    for (let i = 0; i < 3; i++) {
      let kind: HoldKind = 'dry';
      if (i === mossyIdx) kind = 'mossy';
      else if (i === goldIdx) kind = 'gold';
      this.climbHoldKinds[i] = kind;

      const keyHint = i === 0 ? '◄ [A]' : i === 1 ? '▲ [W]' : '► [D]';
      if (kind === 'dry') {
        this.climbHoldBgs[i].setFillStyle(0x78350f).setStrokeStyle(2, 0xf4d58d);
        this.climbHoldTexts[i].setText(`${keyHint}\nDRY ROCK`).setColor('#fff6e5');
      } else if (kind === 'mossy') {
        this.climbHoldBgs[i].setFillStyle(0x064e3b).setStrokeStyle(2, 0x38bdf8);
        this.climbHoldTexts[i].setText(`${keyHint}\nMOSSY!`).setColor('#7dd3fc');
      } else {
        this.climbHoldBgs[i].setFillStyle(0x854d0e).setStrokeStyle(2, 0xfde047);
        this.climbHoldTexts[i].setText(`${keyHint}\n★ GOLD!`).setColor('#fde047');
      }
    }

    this.climbPromptText.setText(
      `ROCK SCRAMBLE (${this.climbRung + 1}/${this.maxClimbRungs}): TAP A DRY HOLD!`
    );
  }

  private pickClimbHold(laneIdx: number): void {
    if (this.beat !== 'climb_phase' || this.climbCooldown > 0) return;
    this.activityGuard.markAction(this.time.now, 1);

    const kind = this.climbHoldKinds[laneIdx];
    const balanced = Math.abs(this.climbBalance) <= 0.58;

    if (kind === 'mossy') {
      // Slip down 1 rung (never below 0)
      this.climbCooldown = 0.55;
      this.climbRung = Math.max(0, this.climbRung - 1);
      SoundFX.bump();
      this.cameras.main.shake(120, 0.005);
      const target = this.climbPath[this.climbRung];
      this.tweens.add({
        targets: this.jumper,
        x: target.x,
        y: target.y,
        angle: -12,
        duration: 220,
        yoyo: false,
        onComplete: () => {
          if (this.jumper.scene) this.jumper.setAngle(0);
        }
      });
      this.spawnFloatLabel(this.jumper.x + 20, this.jumper.y - 12, 'SLIPPERY MOSS!', '#7dd3fc');
      this.dialogue.showBanter(
        { speaker: 'gf', expr: 'uneasy', text: 'Careful! That rock was pure wet moss!' },
        1700
      );
      this.rollClimbRungHolds();
      return;
    }

    // Dry or Gold hold!
    this.climbRung++;
    const bonus = (kind === 'gold' ? 50 : 25) + (balanced ? 20 : 0);
    this.climbPoints += bonus;
    SoundFX.tap();
    if (kind === 'gold') SoundFX.chime();

    const target = this.climbPath[this.climbRung];
    this.tweens.add({
      targets: this.jumper,
      x: target.x,
      y: target.y,
      duration: 210,
      ease: 'Back.Out'
    });
    this.spawnFloatLabel(
      target.x + 18,
      target.y - 14,
      balanced ? `GRIP +${bonus}!` : `CLIMB +${bonus}`,
      kind === 'gold' ? '#fde047' : '#86efac'
    );

    if (this.climbRung >= this.maxClimbRungs) {
      this.climbGroup.setVisible(false);
      this.time.delayedCall(260, () => this.beginLaunchPhase());
    } else {
      this.rollClimbRungHolds();
    }
  }

  private beginLaunchPhase(): void {
    this.beat = 'launch_phase';
    if (this.textures.exists('me_jump')) this.jumper.setFrame(1);
    this.qtePos = -72;
    this.qteDir = 1;
    this.qteBarGroup.setVisible(true);
    this.controls.setShowDpad(false);
    this.controls.setButtonLabels('LAUNCH', '');
    this.controls.show();
    this.activityGuard.reset(this.time.now);
    this.objectiveText.setText('PHASE 2/3: Hit [A] inside the green zone for maximum airtime!');
    this.setHeaderStatus('PHASE 2/3: LAUNCH');
  }

  private launchFromCliff(greatLaunch: boolean): void {
    this.beat = 'midair_phase';
    this.qteBarGroup.setVisible(false);
    this.midairElapsed = 0;
    this.midairStep = 0;
    this.midairWindowResolved = false;
    this.midairHits = 0;
    this.stylePoints = greatLaunch ? 60 : 25;

    if (this.textures.exists('me_jump')) this.jumper.setFrame(2);
    SoundFX.chime();

    this.controls.setButtonLabels('TUCK', 'FLEX');
    this.controls.setShowB(true);
    this.midairGroup.setVisible(true);
    this.timingRingTarget.setVisible(true);
    this.timingRingOuter.setVisible(true);
    this.midairPromptText.setText('BULLET TIME [1/3]: TAP [A] FOR CANNONBALL!');
    this.objectiveText.setText('PHASE 3/3: Bullet-Time Stunt Combo! Time [A] / [B] with the ring!');
    this.setHeaderStatus(`BULLET TIME | STYLE ${this.stylePoints}`);

    // Dramatic slow-motion Bullet-Time zoom + cyan tint
    this.tweens.add({
      targets: this.bulletTintOverlay,
      alpha: 0.2,
      duration: 380
    });
    this.tweens.add({
      targets: this.cameras.main,
      zoom: 3.38,
      scrollY: 16,
      duration: 1200,
      ease: 'Sine.InOut'
    });
  }

  private triggerMidairPose(): void {
    if (this.beat !== 'midair_phase' || this.midairWindowResolved) return;
    this.midairWindowResolved = true;
    this.midairHits++;
    this.activityGuard.markAction(this.time.now, 1);
    SoundFX.chime();

    if (this.midairStep === 0) {
      if (this.textures.exists('me_jump')) this.jumper.setFrame(3);
      this.stylePoints += 75;
      this.spawnFloatLabel(this.jumper.x, this.jumper.y - 22, 'CANNONBALL +75!', '#fde047');
    } else if (this.midairStep === 1) {
      if (this.textures.exists('me_jump')) this.jumper.setFrame(4);
      this.stylePoints += 100;
      this.cameras.main.flash(140, 224, 242, 254);
      this.spawnFloatLabel(this.jumper.x, this.jumper.y - 22, 'BULLET-TIME FLEX +100!', '#7dd3fc');
    } else {
      if (this.textures.exists('me_jump')) this.jumper.setFrame(6);
      this.stylePoints += 100;
      this.spawnFloatLabel(this.jumper.x, this.jumper.y - 22, 'PENCIL DIVE +100!', '#86efac');
    }
    this.setHeaderStatus(`BULLET TIME | STYLE ${this.stylePoints}`);
  }

  private finishCliffDiveImpact(): void {
    this.beat = 'outro';
    this.midairGroup.setVisible(false);
    this.timingRingTarget.setVisible(false);
    this.timingRingOuter.setVisible(false);
    this.controls.hide();

    this.tweens.add({ targets: this.bulletTintOverlay, alpha: 0, duration: 300 });
    this.tweens.add({
      targets: this.cameras.main,
      zoom: 3,
      scrollY: 0,
      duration: 420
    });

    const bellyflop = this.midairHits < 2;
    this.cameras.main.shake(bellyflop ? 300 : 220, bellyflop ? 0.015 : 0.011);
    SoundFX.splash();

    if (this.textures.exists('me_jump')) {
      this.jumper.setFrame(7);
    }

    const burstKey = this.textures.exists('splash_burst') ? 'splash_burst' : 'splash';
    for (let i = 0; i < (bellyflop ? 8 : 6); i++) {
      const sp = this.add
        .image(262 + (i - 2.5) * 16, 196, burstKey)
        .setDisplaySize(58, 52)
        .setDepth(52);
      this.tweens.add({
        targets: sp,
        y: 144 - Math.random() * 32,
        scaleX: sp.scaleX * 1.5,
        scaleY: sp.scaleY * 1.5,
        alpha: 0,
        duration: 680,
        onComplete: () => sp.destroy()
      });
    }

    const totalWaterfallScore = this.splashScore + this.climbPoints + this.stylePoints;
    this.registry.set('ch3WaterfallScore', totalWaterfallScore);

    this.showTelltaleToast(
      bellyflop
        ? 'BELLYFLOP! She will remember that splash radius forever.'
        : "She will remember that Bullet-Time Dive... (Impressed? Or 'stupid boys'? Permanently Unknown)."
    );

    this.time.delayedCall(750, () => {
      this.dialogue.showSequence(CH3_WATERFALL_AFTER, () => {
        this.cameras.main.fadeOut(280, 20, 24, 42);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('Chapter3BusTransitScene');
        });
      });
    });
  }

  private spawnFloatLabel(x: number, y: number, text: string, color: string): void {
    const lbl = this.add
      .text(x, y, text, {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color,
        stroke: '#1a1a2e',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(840);
    this.tweens.add({ targets: lbl, y: y - 26, alpha: 0, duration: 750, onComplete: () => lbl.destroy() });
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

  public update(time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.debugOverlay.updatePlayerPos(this.player.x, this.player.y);

    if (this.beat === 'walk_to_pool' || this.beat === 'walk_to_cliff') {
      const vec = this.controls.getVector();
      const speed = 135;
      if (Math.abs(vec.x) > 0.15 || Math.abs(vec.y) > 0.15) {
        this.activityGuard.markAction(time, 0.05);
      }
      const next = moveWithinZones(
        this.player.x,
        this.player.y,
        vec.x * speed * dt,
        vec.y * speed * dt,
        WATERFALL_WALKABLES
      );
      this.player.setPosition(next.x, next.y);
      this.playerDir = updateCharacterWalkState(this.player, 'me_walk', vec.x, vec.y, this.playerDir);

      const gfFace: WalkDir = this.player.x < this.gf.x - 14 ? 'left' : 'down';
      this.gf.setFrame(getIdleFrame(gfFace));

      if (this.beat === 'walk_to_pool') {
        const dPool = Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          SHALLOW_SPLASH_TRIGGER.x,
          SHALLOW_SPLASH_TRIGGER.y
        );
        if (dPool <= SHALLOW_SPLASH_TRIGGER.radius) {
          this.startSplashMiniGame();
        }
      } else {
        const dCliff = Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          CLIFF_JUMP_TRIGGER.x,
          CLIFF_JUMP_TRIGGER.y
        );
        if (dCliff <= CLIFF_JUMP_TRIGGER.radius || (dCliff < 48 && this.controls.consumeJustPressedA())) {
          this.beginCliffClimbPhase();
        }
      }
      return;
    }

    if (this.beat === 'splash_game') {
      // Wind gusts shift gently
      this.splashWindTimer -= dt;
      if (this.splashWindTimer <= 0) {
        this.splashWindTimer = Phaser.Math.FloatBetween(2.8, 4.5);
        this.splashWind = Phaser.Math.Between(-38, 38);
      }
      const windArrow = this.splashWind >= 0 ? '►' : '◄';
      this.splashWindLabel.setText(
        `WIND ${windArrow} ${Math.abs(Math.round(this.splashWind))}  |  AIM + HOLD [A] (GREEN=MEGA!)`
      );

      // GF dashes unpredictably between boulder perches & occasionally raises Towel Guard
      this.gfMoveTimer -= dt;
      if (this.gfMoveTimer <= 0) {
        this.gfMoveTimer = Phaser.Math.FloatBetween(0.75, 1.55);
        const perches = [404, 442, 484];
        this.gfTargetBoulderX = Phaser.Utils.Array.GetRandom(perches);
      }
      const diffX = this.gfTargetBoulderX - this.gfBoulderX;
      if (Math.abs(diffX) > 3) {
        const dir = diffX > 0 ? 1 : -1;
        this.gfBoulderX += dir * (78 + this.splashHits * 14) * dt;
        updateCharacterWalkState(this.gf, 'gf_walk', dir, 0, dir > 0 ? 'right' : 'left');
      } else {
        this.gf.setFrame(getIdleFrame('left'));
      }
      this.gf.setPosition(this.gfBoulderX, 196 + Math.sin(time * 0.008) * 1.5);

      this.gfGuardTimer -= dt;
      if (this.gfGuardTimer <= 0) {
        this.gfGuarding = !this.gfGuarding;
        this.gfGuardTimer = this.gfGuarding ? 1.15 : Phaser.Math.FloatBetween(1.6, 2.5);
      }
      this.gfGuardBadge.setVisible(this.gfGuarding).setPosition(this.gf.x, this.gf.y - 32);

      // Aim bias via D-pad or Gyro
      const vec = this.controls.getVector();
      const tilt = this.motion.getTiltVector();
      const aimInput = Phaser.Math.Clamp(vec.x + tilt.x, -1, 1);
      if (Math.abs(aimInput) > 0.12) {
        this.splashAimBias = Phaser.Math.Clamp(this.splashAimBias + aimInput * 1.4 * dt, -1, 1);
      }

      // Hold & Release A on power arc meter
      if (this.controls.isADown()) {
        this.splashCharging = true;
        this.activityGuard.markAction(time, 0.2);
        this.splashPower += this.splashDir * 1.25 * dt;
        if (this.splashPower >= 1) {
          this.splashPower = 1;
          this.splashDir = -1;
        } else if (this.splashPower <= 0.1) {
          this.splashPower = 0.1;
          this.splashDir = 1;
        }
      } else if (this.splashCharging) {
        this.splashCharging = false;
        this.fireSplashArc(this.splashPower);
      }

      this.splashPowerFill.width = 202 * this.splashPower;
      this.splashPowerFill.setFillStyle(
        this.splashPower >= 0.54 && this.splashPower <= 0.78 ? 0x22c55e : 0x38bdf8
      );
      this.drawSplashPreviewArc();

      // Flying splash projectiles with wind drift
      for (let i = this.splashProjectiles.length - 1; i >= 0; i--) {
        const p = this.splashProjectiles[i];
        p.vx += this.splashWind * dt;
        p.vy += 380 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.sprite.setPosition(p.x, p.y).setRotation(p.sprite.rotation + dt * 5);

        const hitDist = p.mega ? 34 : 27;
        const hitGf = Phaser.Math.Distance.Between(p.x, p.y, this.gf.x, this.gf.y) < hitDist;
        if (hitGf) {
          p.sprite.destroy();
          this.splashProjectiles.splice(i, 1);
          if (this.gfGuarding && !p.mega) {
            this.splashStreak = 0;
            SoundFX.bump();
            this.spawnFloatLabel(this.gf.x, this.gf.y - 26, 'BLOCKED!', '#fde047');
            continue;
          }
          this.splashHits++;
          this.splashStreak++;
          const pts = (p.mega ? 150 : 100) + (this.splashStreak > 1 ? this.splashStreak * 25 : 0);
          this.splashScore += pts;
          SoundFX.splash();
          this.cameras.main.shake(95, 0.004);
          this.spawnFloatLabel(
            this.gf.x,
            this.gf.y - 26,
            p.mega ? `MEGA SPLASH! +${pts}` : `SPLASHED! +${pts}`,
            '#7dd3fc'
          );
          this.updateSplashHud();

          const rIdx = Math.min(CH3_WATERFALL_SPLASH_HIT_REACTIONS.length - 1, this.splashHits - 1);
          this.dialogue.showBanter(CH3_WATERFALL_SPLASH_HIT_REACTIONS[rIdx], 2100);

          if (this.splashHits >= SPLASH_TARGET_HITS) {
            this.time.delayedCall(650, () => {
              if (this.beat === 'splash_game') this.finishSplashMiniGame();
            });
            return;
          }
        } else if (p.y > 290 || p.x > 580 || p.x < 120) {
          if (p.y > 280) this.splashStreak = 0;
          p.sprite.destroy();
          this.splashProjectiles.splice(i, 1);
        }
      }

      const idleQuip = this.activityGuard.pollIdleQuip(time);
      if (idleQuip) this.dialogue.showBanter(idleQuip, 2200);
      return;
    }

    if (this.beat === 'climb_phase') {
      this.climbCooldown = Math.max(0, this.climbCooldown - dt);
      this.climbGustTimer -= dt;
      if (this.climbGustTimer <= 0) {
        this.climbGustTimer = Phaser.Math.FloatBetween(1.2, 2.2);
        this.climbGust = Phaser.Math.FloatBetween(-0.55, 0.55);
      }

      // Balance needle pushed by mist gust, countered by Gyro tilt or D-pad Left/Right
      const vec = this.controls.getVector();
      const tilt = this.motion.getTiltVector();
      const steerBal = Phaser.Math.Clamp(vec.x * 0.45 + tilt.x * 1.1, -1, 1);
      this.climbBalance = Phaser.Math.Clamp(
        this.climbBalance + (this.climbGust * 0.65 + steerBal * 1.3) * dt,
        -1,
        1
      );
      this.climbBalanceNeedle.setX(24 + this.climbBalance * 70);
      this.climbBalanceNeedle.setFillStyle(Math.abs(this.climbBalance) <= 0.58 ? 0xfde047 : 0xef4444);

      if (this.controls.consumeJustPressedA()) {
        // Grab safest non-mossy hold when using gamepad A button
        const safeIdx = this.climbHoldKinds.findIndex((k) => k === 'gold');
        const dryIdx = this.climbHoldKinds.findIndex((k) => k === 'dry');
        this.pickClimbHold(safeIdx >= 0 ? safeIdx : dryIdx >= 0 ? dryIdx : 0);
      }
      const idleQuip = this.activityGuard.pollIdleQuip(time);
      if (idleQuip) this.dialogue.showBanter(idleQuip, 2200);
      return;
    }

    if (this.beat === 'launch_phase') {
      this.qtePos += this.qteDir * 215 * dt;
      if (this.qtePos > 72) {
        this.qtePos = 72;
        this.qteDir = -1;
      } else if (this.qtePos < -72) {
        this.qtePos = -72;
        this.qteDir = 1;
      }
      this.qteCursor.setX(this.qtePos);
      if (this.controls.consumeJustPressedA()) {
        this.launchFromCliff(Math.abs(this.qtePos) <= 24);
      }
      return;
    }

    if (this.beat === 'midair_phase') {
      this.midairElapsed += dt;
      const t = Phaser.Math.Clamp(this.midairElapsed / this.midairTotalSec, 0, 1);

      // Slow-mo Bullet-Time parabolic arc across 3.55s:
      // 0..0.34 ascent (150,80 -> 220,54), 0.34..0.68 apex float (220,54 -> 244,68), 0.68..1.0 dive (244,68 -> 262,204)
      let jx = 150;
      let jy = 80;
      let nextStep = 0;
      if (t < 0.34) {
        const p = t / 0.34;
        jx = Phaser.Math.Linear(150, 220, p);
        jy = Phaser.Math.Linear(80, 54, Math.sin((p * Math.PI) / 2));
        nextStep = 0;
      } else if (t < 0.68) {
        const p = (t - 0.34) / 0.34;
        jx = Phaser.Math.Linear(220, 244, p);
        jy = 54 + p * p * 16;
        nextStep = 1;
      } else {
        const p = (t - 0.68) / 0.32;
        jx = Phaser.Math.Linear(244, 262, p);
        jy = Phaser.Math.Linear(70, 204, p * p);
        nextStep = 2;
      }
      this.jumper.setPosition(jx, jy);

      if (nextStep !== this.midairStep) {
        this.midairStep = nextStep;
        this.midairWindowResolved = false;
        if (this.midairStep === 1) {
          this.midairPromptText.setText('BULLET TIME [2/3]: TAP [B] OR [A] FOR FLEX!');
        } else {
          this.midairPromptText.setText('BULLET TIME [3/3]: TAP [A] FOR PENCIL DIVE!');
        }
      }

      // Update shrinking timing ring around jumper
      const stepProgress =
        this.midairStep === 0
          ? t / 0.34
          : this.midairStep === 1
            ? (t - 0.34) / 0.34
            : (t - 0.68) / 0.32;
      this.timingRingTarget.setPosition(jx, jy);
      this.timingRingOuter.setPosition(jx, jy).setScale(Math.max(0.35, 1.15 - stepProgress * 0.8));

      // Bullet-time speed lines
      this.speedLineTimer -= dt;
      if (this.speedLineTimer <= 0) {
        this.speedLineTimer = 0.14;
        const sl = this.add
          .rectangle(jx + Phaser.Math.Between(-36, 36), jy - 24, 1.5, 22, 0xe0f2fe, 0.55)
          .setDepth(40);
        this.tweens.add({ targets: sl, y: jy + 26, alpha: 0, duration: 280, onComplete: () => sl.destroy() });
      }

      if (this.controls.consumeJustPressedA() || this.controls.consumeJustPressedB()) {
        this.triggerMidairPose();
      }

      if (t >= 1) {
        this.finishCliffDiveImpact();
      }
    }
  }

  private drawSplashPreviewArc(): void {
    this.splashArcGraphics.clear();
    const startX = this.player.x + 12;
    const startY = this.player.y - 10;
    const vx0 = 95 + this.splashPower * 180 + this.splashAimBias * 42;
    const vy0 = -(185 + this.splashPower * 72);
    const mega = this.splashPower >= 0.54 && this.splashPower <= 0.78;

    for (let step = 1; step <= 9; step++) {
      const t = step * 0.085;
      const ax = startX + vx0 * t + 0.5 * this.splashWind * t * t;
      const ay = startY + vy0 * t + 0.5 * 380 * t * t;
      this.splashArcGraphics.fillStyle(
        mega ? 0x22c55e : this.splashCharging ? 0xfde047 : 0x7dd3fc,
        0.9 - step * 0.08
      );
      this.splashArcGraphics.fillCircle(ax, ay, mega ? 2.6 : 2.1);
    }
  }
}
