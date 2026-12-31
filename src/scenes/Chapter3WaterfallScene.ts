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
  pointInPolygon,
  ZoneDebugOverlay,
  type CircleTrigger,
  type PolyZone
} from '../game/venueZones';

type Beat =
  | 'intro'
  | 'splash_roam'
  | 'walk_to_cliff'
  | 'climb_phase'
  | 'launch_phase'
  | 'midair_phase'
  | 'fail_modal'
  | 'outro';

type GfAiState =
  | 'dry_shore'
  | 'to_selfie'
  | 'selfie_pose'
  | 'selfie_flash'
  | 'terrified'
  | 'blocking'
  | 'retreating';

type BlockVariant = 'kick' | 'punch' | 'kiss' | 'dodge';

const BLOCK_VARIANTS: Array<{
  kind: BlockVariant;
  bit: number;
  label: string;
  color: string;
}> = [
  { kind: 'kick', bit: 1, label: 'KIA! KICKED!', color: '#7dd3fc' },
  { kind: 'punch', bit: 2, label: 'POW! PUNCHED!', color: '#fde047' },
  { kind: 'kiss', bit: 4, label: 'MUWAH! BLOCKED!', color: '#f9a8d4' },
  { kind: 'dodge', bit: 8, label: 'WHOOSH! DODGED!', color: '#a7f3d0' }
];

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
      { x: 86, y: 224 },
      { x: 520, y: 224 },
      { x: 520, y: 316 },
      { x: 86, y: 316 }
    ]
  },
  {
    label: 'LOWER RIGHT BANK',
    kind: 'walkable',
    points: [
      { x: 382, y: 218 },
      { x: 568, y: 218 },
      { x: 576, y: 286 },
      { x: 382, y: 286 }
    ]
  }
];

// Entire shoreline near the water lets the player crouch & throw water freely
const WATER_THROW_ZONE: PolyZone = {
  label: 'SPLASH ZONE (FREE THROW)',
  kind: 'water',
  points: [
    { x: 138, y: 224 },
    { x: 472, y: 224 },
    { x: 472, y: 288 },
    { x: 138, y: 288 }
  ]
};

// Elevated dry shore where she retreats — blocked from player movement so she cannot be cornered
const GF_DRY_SHORE_BLOCKER: PolyZone = {
  label: 'GF SAFE DRY SHORE',
  kind: 'dry_boulder',
  points: [
    { x: 404, y: 146 },
    { x: 576, y: 146 },
    { x: 576, y: 222 },
    { x: 404, y: 222 }
  ]
};

const WATERFALL_DEBUG_ZONES: PolyZone[] = [
  ...WATERFALL_WALKABLES,
  WATER_THROW_ZONE,
  GF_DRY_SHORE_BLOCKER,
  {
    label: 'DEEP WATER POOL',
    kind: 'water',
    points: [
      { x: 162, y: 138 },
      { x: 376, y: 138 },
      { x: 376, y: 222 },
      { x: 162, y: 222 }
    ]
  }
];

const GF_DRY_PERCHES = [
  { x: 478, y: 184 },
  { x: 514, y: 188 },
  { x: 448, y: 178 }
];

const GF_SELFIE_SPOTS = [
  { x: 378, y: 196 },
  { x: 356, y: 204 }
];

const CLIFF_JUMP_TRIGGER: CircleTrigger = {
  label: 'CLIFF CLIMB START',
  kind: 'trigger',
  x: 112,
  y: 232,
  radius: 30
};

const GF_SPLASH_PORTRAITS = ['gf_happy', 'gf_uneasy', 'gf_scared', 'gf_drenched'];
const SPLASH_TARGET_HITS = 4;

// Exact uniform 0.75x pixel scale across ALL waterfall sheets (48x64 -> 36x48, 64x64 -> 48x48, 80x64 -> 60x48)
const WF_WALK_DISPLAY_W = 36;
const WF_WALK_DISPLAY_H = 48;
const WF_ACTION_DISPLAY_W = 48;
const WF_ACTION_DISPLAY_H = 48;
const WF_WIDE_DISPLAY_W = 60;
const WF_WIDE_DISPLAY_H = 48;
const ME_WF_ANCHOR_X = 34 / 80;
const GF_BLOCK_ANCHOR_X: Record<BlockVariant, number> = {
  kick: 48 / 80,
  punch: 48 / 80,
  kiss: 46 / 80,
  dodge: 44 / 80
};

type PlayerActionPhase = 'walk' | 'crouch_in' | 'charge' | 'throw' | 'recover';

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
  private playerDir: WalkDir = 'right';
  private playerActionPhase: PlayerActionPhase = 'walk';
  private playerActionLockedUntil = 0;

  private objectiveText!: Phaser.GameObjects.Text;
  private telltaleToast!: Phaser.GameObjects.Text;
  private cliffMarker!: Phaser.GameObjects.Arc;
  private waterGlow!: Phaser.GameObjects.Graphics;

  // GF reaction HUD during Splash Duel
  private gfHud!: Phaser.GameObjects.Container;
  private gfPortrait!: Phaser.GameObjects.Image;
  private gfHudLabel!: Phaser.GameObjects.Text;
  private gfAlertBadge!: Phaser.GameObjects.Text;
  private shutterFlashOverlay!: Phaser.GameObjects.Arc;

  // Flexible Splash Duel state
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
  private splashWind = 16;
  private splashWindTimer = 3.8;
  private inWaterZone = false;
  private usedGyro = false;

  // GF dynamic dry-shore ↔ selfie ↔ terrified ↔ cool-block AI
  private gfState: GfAiState = 'dry_shore';
  private gfStateTimer = 3.4;
  private gfSelfieChecked = false;
  private gfTarget = { x: 478, y: 184 };
  private gfBlockVariant: BlockVariant = 'kick';
  private gfSelfieCount = 0;
  private splashProjectiles: Array<{
    sprite: Phaser.GameObjects.Image;
    x: number;
    y: number;
    vx: number;
    vy: number;
    mega: boolean;
  }> = [];

  // Mini-Game B: 6-Rung Slippery Cliff Scramble (with Pro Mode 3-Grip stamina)
  private climbGroup!: Phaser.GameObjects.Container;
  private climbRung = 0;
  private readonly maxClimbRungs = 6;
  private climbSlips = 0;
  private climbGoldGrabbed = false;
  private climbGripLives = 3;
  private climbRedTimer = 0;
  private climbPromptText!: Phaser.GameObjects.Text;
  private climbGripText!: Phaser.GameObjects.Text;
  private climbHoldBgs: Phaser.GameObjects.Rectangle[] = [];
  private climbHoldTexts: Phaser.GameObjects.Text[] = [];
  private climbHoldKinds: HoldKind[] = ['dry', 'mossy', 'dry'];
  private climbBalance = 0;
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
  private greatLaunch = false;

  private bulletTintOverlay!: Phaser.GameObjects.Rectangle;
  private midairGroup!: Phaser.GameObjects.Container;
  private midairPromptText!: Phaser.GameObjects.Text;
  private timingRingOuter!: Phaser.GameObjects.Arc;
  private timingRingTarget!: Phaser.GameObjects.Arc;
  private midairElapsed = 0;
  private readonly midairTotalSec = 3.55;
  private midairStep = 0;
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
    this.playerDir = 'right';
    this.playerActionPhase = 'walk';
    this.playerActionLockedUntil = 0;
    this.splashScore = 0;
    this.splashHits = 0;
    this.splashStreak = 0;
    this.splashCharging = false;
    this.splashPower = 0.25;
    this.splashDir = 1;
    this.splashWind = 14;
    this.splashWindTimer = 3.8;
    this.inWaterZone = false;
    this.usedGyro = false;

    this.gfState = 'dry_shore';
    this.gfStateTimer = 2.6;
    this.gfSelfieChecked = false;
    this.gfTarget = { ...GF_DRY_PERCHES[0] };
    this.gfSelfieCount = 0;
    this.splashProjectiles = [];

    this.climbRung = 0;
    this.climbSlips = 0;
    this.climbGoldGrabbed = false;
    this.climbGripLives = 3;
    this.climbRedTimer = 0;
    this.climbBalance = 0;
    this.climbGust = 0.32;
    this.climbGustTimer = 1.4;
    this.climbCooldown = 0;
    this.climbPoints = 0;
    this.climbHoldBgs = [];
    this.climbHoldTexts = [];

    this.midairElapsed = 0;
    this.midairStep = 0;
    this.midairWindowResolved = false;
    this.midairHits = 0;
    this.greatLaunch = false;
    this.speedLineTimer = 0;
    this.stylePoints = 0;

    if (this.textures.exists('waterfall_venue_bg')) {
      this.add.image(320, 180, 'waterfall_venue_bg').setDisplaySize(640, 360).setDepth(0);
    } else {
      this.add.rectangle(320, 180, 640, 360, 0x166534).setDepth(0);
    }

    // Subtle shoreline shimmer showing the flexible splash zone
    this.waterGlow = this.add.graphics().setDepth(12);
    this.waterGlow.lineStyle(2, 0x7dd3fc, 0.45);
    this.waterGlow.fillStyle(0x38bdf8, 0.12);
    this.waterGlow.beginPath();
    WATER_THROW_ZONE.points.forEach((p, idx) => {
      if (idx === 0) this.waterGlow.moveTo(p.x, p.y);
      else this.waterGlow.lineTo(p.x, p.y);
    });
    this.waterGlow.closePath();
    this.waterGlow.fillPath();
    this.waterGlow.strokePath();
    this.tweens.add({
      targets: this.waterGlow,
      alpha: 0.45,
      duration: 900,
      yoyo: true,
      repeat: -1
    });

    this.bulletTintOverlay = this.add
      .rectangle(320, 180, 640, 360, 0x0ea5e9, 0)
      .setDepth(650)
      .setScrollFactor(0);

    // GF starts on the dry shore safe zone (exact 0.75 uniform scale matching action sheets)
    this.gf = this.add
      .sprite(this.gfTarget.x, this.gfTarget.y, 'gf_walk', getIdleFrame('left'))
      .setDisplaySize(WF_WALK_DISPLAY_W, WF_WALK_DISPLAY_H)
      .setOrigin(0.5, 0.5)
      .setDepth(24);

    this.gfAlertBadge = this.add
      .text(this.gf.x, this.gf.y - 34, '!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#dc2626',
        padding: { x: 6, y: 1 },
        stroke: '#1a1a2e',
        strokeThickness: 2
      })
      .setOrigin(0.5)
      .setDepth(44)
      .setVisible(false);

    this.shutterFlashOverlay = this.add
      .circle(this.gf.x, this.gf.y - 8, 22, 0xffffff, 0)
      .setDepth(46);

    // Me starts on the shallow shoreline (exact 0.75 uniform scale matching action sheets)
    this.player = this.add
      .sprite(306, 256, 'me_walk', getIdleFrame('right'))
      .setDisplaySize(WF_WALK_DISPLAY_W, WF_WALK_DISPLAY_H)
      .setOrigin(0.5, 0.5)
      .setDepth(30);

    this.cliffMarker = this.add
      .circle(CLIFF_JUMP_TRIGGER.x, CLIFF_JUMP_TRIGGER.y, 24, 0xfbbf24, 0.34)
      .setStrokeStyle(2, 0xfde047)
      .setDepth(15)
      .setVisible(false);
    this.tweens.add({ targets: this.cliffMarker, scale: 1.18, duration: 550, yoyo: true, repeat: -1 });

    const header = createChapterHeader(this, 'CH.3 (1/3): THE WATERFALL');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus(
      SaveManager.isProMode() ? 'PRO | SPLASH DUEL 0/4' : 'SPLASH DUEL 0/4'
    );

    this.objectiveText = this.add
      .text(320, 38, 'Walk anywhere near the water & hold [A] to splash her when she steps close!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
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
      aLabel: 'SPLASH',
      showB: false,
      visible: false
    });
    this.motion = new MotionControls(this);
    this.motion.createToggleBadge(586, 134);

    this.activityGuard = new ActivityGuard(
      [
        { speaker: 'gf', expr: 'smirk', text: 'Too scared to splash me, Water-Type?' },
        { speaker: 'gf', expr: 'happy', text: 'Ooh, lighting is SO good for a waterfall selfie!' },
        { speaker: 'me', expr: 'smirk', text: 'Just warming up my scooping crouch!' }
      ],
      5500,
      5600
    );

    this.dialogue = new DialogueSystem(this);
    this.debugOverlay = new ZoneDebugOverlay(this, WATERFALL_DEBUG_ZONES, [CLIFF_JUMP_TRIGGER]);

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
      this.beat = 'splash_roam';
      this.gfHud.setVisible(true);
      this.motion.calibrate();
      this.activityGuard.reset(this.time.now);
      this.controls.show();
      this.updateSplashHud();
      // Have her come down for her first selfie fairly soon so players see the loop immediately
      this.gfStateTimer = 1.6;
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
    this.splashMeterGroup = this.add.container(320, 326).setDepth(780).setVisible(false);
    const bg = this.add.rectangle(0, 0, 248, 42, 0x1a1a2e, 0.94).setStrokeStyle(2, 0x38bdf8);
    this.splashWindLabel = this.add
      .text(0, -12, 'HOLD [A] — RELEASE IN GREEN FOR MEGA!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0.5);
    const track = this.add.rectangle(0, 8, 206, 11, 0x0f172a).setStrokeStyle(1, 0x64748b);
    const sweet = this.add.rectangle(34, 8, 44, 11, 0x22c55e, 0.55).setStrokeStyle(1, 0x86efac);
    this.splashPowerFill = this.add.rectangle(-101, 8, 20, 7, 0x38bdf8).setOrigin(0, 0.5);
    this.splashMeterGroup.add([bg, this.splashWindLabel, track, sweet, this.splashPowerFill]);
  }

  private createClimbUi(): void {
    this.climbGroup = this.add.container(320, 276).setDepth(780).setVisible(false);
    const bg = this.add.rectangle(0, 0, 322, 108, 0x1a1a2e, 0.95).setStrokeStyle(2, 0xf4d58d);
    this.climbPromptText = this.add
      .text(0, -40, 'PICK A DRY HOLD (AVOID MOSS!) [1/6]', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);

    this.climbGripText = this.add
      .text(146, -20, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#86efac'
      })
      .setOrigin(1, 0.5);

    const balLbl = this.add
      .text(-146, -20, 'BALANCE:', {
        fontFamily: 'Courier New, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0, 0.5);
    const balTrack = this.add.rectangle(-10, -20, 148, 10, 0x0f172a).setStrokeStyle(1, 0x64748b);
    const balSafe = this.add.rectangle(-10, -20, 86, 10, 0x22c55e, 0.45);
    this.climbBalanceNeedle = this.add.rectangle(-10, -20, 6, 14, 0xfde047);

    this.climbGroup.add([
      bg,
      this.climbPromptText,
      this.climbGripText,
      balLbl,
      balTrack,
      balSafe,
      this.climbBalanceNeedle
    ]);

    const xs = [-98, 0, 98];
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
    bg.on('pointerdown', () => this.triggerMidairPose());
    this.midairGroup.add([bg, this.midairPromptText]);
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
    const modeTag = SaveManager.isProMode() ? 'PRO | ' : '';
    this.setHeaderStatus(`${modeTag}SPLASH ${this.splashHits}/${SPLASH_TARGET_HITS} | PTS ${this.splashScore}`);
  }

  private setPlayerActionSprite(animKey: string): void {
    if (!this.textures.exists('me_waterfall_actions') || !this.anims.exists(animKey)) return;
    const faceLeft = this.gf.x < this.player.x;
    this.player.setFlipX(faceLeft);
    this.player.setOrigin(faceLeft ? 1 - ME_WF_ANCHOR_X : ME_WF_ANCHOR_X, 0.5);
    this.player.setDisplaySize(WF_WIDE_DISPLAY_W, WF_WIDE_DISPLAY_H);
    this.player.anims.play(animKey, true);
  }

  private restorePlayerWalkSprite(): void {
    this.playerActionPhase = 'walk';
    this.player.setFlipX(false);
    this.player.setOrigin(0.5, 0.5);
    this.player.setTexture('me_walk', getIdleFrame(this.playerDir));
    this.player.setDisplaySize(WF_WALK_DISPLAY_W, WF_WALK_DISPLAY_H);
  }

  private setGfActionSprite(animKey: string, wideAnchorX?: number): void {
    if (!this.anims.exists(animKey)) return;
    this.gf.setFlipX(false);
    if (wideAnchorX !== undefined) {
      this.gf.setOrigin(wideAnchorX, 0.5);
      this.gf.setDisplaySize(WF_WIDE_DISPLAY_W, WF_WIDE_DISPLAY_H);
    } else {
      this.gf.setOrigin(0.5, 0.5);
      this.gf.setDisplaySize(WF_ACTION_DISPLAY_W, WF_ACTION_DISPLAY_H);
    }
    this.gf.anims.play(animKey, true);
  }

  private restoreGfWalkSprite(): void {
    this.gf.setFlipX(false);
    this.gf.setOrigin(0.5, 0.5);
    this.gf.setTexture('gf_walk', getIdleFrame('left'));
    this.gf.setDisplaySize(WF_WALK_DISPLAY_W, WF_WALK_DISPLAY_H);
  }

  private computeThrowVelocity(power: number): { vx: number; vy: number; mega: boolean } {
    const startX = this.player.x + (this.gf.x >= this.player.x ? 10 : -10);
    const startY = this.player.y - 10;
    const dx = this.gf.x - startX;
    const dy = this.gf.y - startY;
    const mega = power >= 0.54 && power <= 0.78;
    const flightTime = Phaser.Math.Clamp(0.46 + (1 - power) * 0.28, 0.42, 0.85);
    const reachFactor = this.gfState === 'dry_shore' ? 0.62 + power * 0.42 : 0.72 + power * 0.46;
    const vx = (dx * reachFactor) / flightTime - 0.5 * this.splashWind * flightTime;
    const vy = dy / flightTime - 0.5 * 380 * flightTime;
    return { vx, vy, mega };
  }

  private fireSplashArc(power: number): void {
    this.activityGuard.markAction(this.time.now, 1);
    SoundFX.splash();
    this.playerActionPhase = 'throw';
    this.setPlayerActionSprite('me_wf_throw');
    this.playerActionLockedUntil = this.time.now + 180;

    const tex = this.textures.exists('splash_burst') ? 'splash_burst' : 'splash';
    const startX = this.player.x + (this.gf.x >= this.player.x ? 12 : -12);
    const startY = this.player.y - 10;
    const { vx, vy, mega } = this.computeThrowVelocity(power);
    const size = mega ? 30 : 22;
    const proj = this.add.image(startX, startY, tex).setDisplaySize(size, size).setDepth(42);
    if (mega) proj.setTint(0xbae6fd);
    this.splashProjectiles.push({ sprite: proj, x: startX, y: startY, vx, vy, mega });

    // If she's near the waterfall, trigger her terrified `!` telegraph right away
    if (this.gfState === 'selfie_pose' || this.gfState === 'selfie_flash' || this.gfState === 'to_selfie') {
      this.enterGfTerrified();
    }
  }

  private enterGfTerrified(): void {
    if (this.gfState === 'terrified' || this.gfState === 'blocking' || this.gfState === 'retreating') {
      return;
    }
    this.gfState = 'terrified';
    // Enough time for her 4-frame mildly-afraid anticipation sequence to read clearly
    this.gfStateTimer = SaveManager.isProMode() ? 0.36 : 0.46;
    this.setGfActionSprite('gf_wf_terrified');
    this.gfAlertBadge.setVisible(true).setPosition(this.gf.x, this.gf.y - 36).setScale(1.25);
    this.tweens.add({ targets: this.gfAlertBadge, scale: 1, duration: 120, ease: 'Back.Out' });
    SoundFX.alert();
  }

  private triggerGfCoolBlock(): void {
    const picked = Phaser.Utils.Array.GetRandom(BLOCK_VARIANTS);
    this.gfBlockVariant = picked.kind;
    this.gfState = 'blocking';
    this.gfStateTimer = 0.72;
    this.gfAlertBadge.setVisible(false);
    this.setGfActionSprite(`gf_wf_block_${picked.kind}`, GF_BLOCK_ANCHOR_X[picked.kind]);
    SoundFX.bump();
    this.spawnFloatLabel(this.gf.x, this.gf.y - 30, picked.label, picked.color);

    // Track cross-run cool-block bitmask for Matrix Mode achievement
    const mask = SaveManager.setAchievementBit('ch3_block_mask', picked.bit);
    if ((mask & 15) === 15) {
      tryUnlockAchievement(this, 'ch3_all_blocks');
    }

    if (picked.kind === 'kiss') {
      for (let i = 0; i < 3; i++) {
        const heart = this.add
          .text(this.gf.x - 16 - i * 10, this.gf.y - 8 + i * 4, '♥', {
            fontFamily: 'Courier New, monospace',
            fontSize: '12px',
            color: '#f472b6'
          })
          .setOrigin(0.5)
          .setDepth(50);
        this.tweens.add({
          targets: heart,
          x: heart.x - 28,
          y: heart.y - 16,
          alpha: 0,
          duration: 550,
          onComplete: () => heart.destroy()
        });
      }
    } else if (picked.kind === 'dodge') {
      this.tweens.add({
        targets: this.gf,
        x: this.gf.x + 12,
        duration: 180,
        yoyo: true
      });
    }
  }

  private sendGfBackToDryShore(): void {
    this.gfState = 'retreating';
    this.gfAlertBadge.setVisible(false);
    this.gfTarget = { ...Phaser.Utils.Array.GetRandom(GF_DRY_PERCHES) };
    this.restoreGfWalkSprite();
  }

  private finishSplashMiniGame(): void {
    this.beat = 'intro';
    this.splashArcGraphics.clear();
    this.splashMeterGroup.setVisible(false);
    this.gfAlertBadge.setVisible(false);
    this.waterGlow.setVisible(false);
    for (const p of this.splashProjectiles) p.sprite.destroy();
    this.splashProjectiles = [];
    this.restorePlayerWalkSprite();
    this.restoreGfWalkSprite();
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
    this.climbSlips = 0;
    this.climbGoldGrabbed = false;
    this.climbGripLives = 3;
    this.climbRedTimer = 0;
    this.climbBalance = 0;
    this.climbGust = 0.32;
    this.climbPoints = 0;
    this.climbCooldown = 0;
    this.motion.calibrate();
    this.activityGuard.reset(this.time.now);

    const jumpTex = this.textures.exists('me_jump') ? 'me_jump' : 'me_walk';
    this.player.setVisible(false);
    if (this.jumper) this.jumper.destroy();
    this.jumper = this.add
      .sprite(this.climbPath[0].x, this.climbPath[0].y, jumpTex, 0)
      .setDisplaySize(52, 52)
      .setDepth(45);

    this.climbGroup.setVisible(true);
    this.updateClimbGripLabel();
    this.rollClimbRungHolds();
    this.objectiveText.setText('PHASE 1/3: Pick dry rock holds & stay balanced in the mist!');
    this.setHeaderStatus(
      SaveManager.isProMode() ? 'PRO | ROCK SCRAMBLE' : 'PHASE 1/3: ROCK SCRAMBLE'
    );
  }

  private updateClimbGripLabel(): void {
    if (!SaveManager.isProMode()) {
      this.climbGripText.setText('STORY').setColor('#a7f3d0');
      return;
    }
    const hearts = '●'.repeat(this.climbGripLives) + '○'.repeat(Math.max(0, 3 - this.climbGripLives));
    this.climbGripText
      .setText(`GRIP ${hearts}`)
      .setColor(this.climbGripLives <= 1 ? '#fca5a5' : '#fde047');
  }

  private rollClimbRungHolds(): void {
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

  private triggerClimbSlip(reasonLabel: string): void {
    this.climbSlips++;
    this.climbCooldown = 0.95;
    this.climbRung = Math.max(0, this.climbRung - 1);
    tryUnlockAchievement(this, 'ch3_moss_slipper');
    SoundFX.bump();
    this.cameras.main.shake(140, 0.006);

    const target = this.climbPath[this.climbRung];
    const hasSlipSheet = this.textures.exists('me_climb_slip');

    if (hasSlipSheet) {
      this.jumper.anims.play('me_slip_skid', true);
    }

    this.time.delayedCall(150, () => {
      if (!this.jumper?.scene) return;
      if (hasSlipSheet) this.jumper.anims.play('me_slip_flail', true);
      this.tweens.add({
        targets: this.jumper,
        x: target.x,
        y: target.y,
        duration: 240,
        ease: 'Quad.In',
        onComplete: () => {
          if (!this.jumper?.scene) return;
          if (hasSlipSheet) this.jumper.anims.play('me_slip_embarrassed', true);
          this.spawnFloatLabel(this.jumper.x + 22, this.jumper.y - 22, 'WHOOPS... 😳', '#f9a8d4');
          this.time.delayedCall(460, () => {
            if (!this.jumper?.scene || this.beat !== 'climb_phase') return;
            if (this.textures.exists('me_jump')) {
              this.jumper.setTexture('me_jump', 0).setDisplaySize(52, 52);
            }
          });
        }
      });
    });

    this.spawnFloatLabel(this.jumper.x + 20, this.jumper.y - 12, reasonLabel, '#7dd3fc');
    this.dialogue.showBanter(
      { speaker: 'gf', expr: 'laugh', text: 'Hahaha! Smooth climb, Water-Type! Watch the moss!' },
      1900
    );

    if (SaveManager.isProMode()) {
      this.climbGripLives--;
      this.updateClimbGripLabel();
      if (this.climbGripLives <= 0) {
        this.beat = 'fail_modal';
        this.climbGroup.setVisible(false);
        this.controls.hide();
        showMiniGameFailModal(this, {
          title: 'Lost Your Grip!',
          reason: 'Three slippery moss mistakes sent you splashing back into the shallow pool.',
          statText: `Reached Rung ${this.climbRung + 1}/${this.maxClimbRungs} | Points: ${this.climbPoints}`,
          onRetry: () => {
            this.controls.show();
            this.beginCliffClimbPhase();
          },
          onSwitchToStory: () => {
            this.controls.show();
            this.beginCliffClimbPhase();
          }
        });
        return;
      }
    }

    this.rollClimbRungHolds();
  }

  private pickClimbHold(laneIdx: number): void {
    if (this.beat !== 'climb_phase' || this.climbCooldown > 0) return;
    this.activityGuard.markAction(this.time.now, 1);

    const kind = this.climbHoldKinds[laneIdx];
    const balanced = Math.abs(this.climbBalance) <= 0.58;

    if (kind === 'mossy') {
      this.triggerClimbSlip('SLIPPERY MOSS!');
      return;
    }

    this.climbRung++;
    if (kind === 'gold') this.climbGoldGrabbed = true;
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
      if (this.climbSlips === 0 && this.climbGoldGrabbed) {
        tryUnlockAchievement(this, 'ch3_clean_scramble');
      }
      this.climbGroup.setVisible(false);
      this.time.delayedCall(260, () => this.beginLaunchPhase());
    } else {
      this.rollClimbRungHolds();
    }
  }

  private beginLaunchPhase(): void {
    this.beat = 'launch_phase';
    if (this.textures.exists('me_jump')) this.jumper.setTexture('me_jump', 1).setDisplaySize(52, 52);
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
    this.greatLaunch = greatLaunch;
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

    this.tweens.add({ targets: this.bulletTintOverlay, alpha: 0.2, duration: 380 });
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
    this.tweens.add({ targets: this.cameras.main, zoom: 3, scrollY: 0, duration: 420 });

    const bellyflop = this.midairHits < 2;
    if (bellyflop) {
      tryUnlockAchievement(this, 'ch3_bellyflop');
    } else if (this.greatLaunch && this.midairHits === 3) {
      tryUnlockAchievement(this, 'ch3_perfect_dive');
    }
    if (SaveManager.isGyroEnabled() && this.usedGyro) {
      tryUnlockAchievement(this, 'meta_gyro_player');
    }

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
    this.tweens.add({
      targets: lbl,
      y: y - 26,
      alpha: 0,
      duration: 780,
      onComplete: () => lbl.destroy()
    });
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

    if (this.beat === 'fail_modal') return;

    if (this.beat === 'splash_roam') {
      this.updateSplashRoam(time, dt);
      return;
    }

    if (this.beat === 'walk_to_cliff') {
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
        WATERFALL_WALKABLES,
        [GF_DRY_SHORE_BLOCKER]
      );
      this.player.setPosition(next.x, next.y);
      this.playerDir = updateCharacterWalkState(this.player, 'me_walk', vec.x, vec.y, this.playerDir);

      const dCliff = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        CLIFF_JUMP_TRIGGER.x,
        CLIFF_JUMP_TRIGGER.y
      );
      if (dCliff <= CLIFF_JUMP_TRIGGER.radius || (dCliff < 48 && this.controls.consumeJustPressedA())) {
        this.beginCliffClimbPhase();
      }
      return;
    }

    if (this.beat === 'climb_phase') {
      this.climbCooldown = Math.max(0, this.climbCooldown - dt);
      this.climbGustTimer -= dt;
      if (this.climbGustTimer <= 0) {
        this.climbGustTimer = Phaser.Math.FloatBetween(1.2, 2.2);
        this.climbGust = Phaser.Math.FloatBetween(-0.55, 0.55);
      }

      const vec = this.controls.getVector();
      const tilt = this.motion.getTiltVector();
      if (Math.abs(tilt.x) > 0.18) this.usedGyro = true;
      const steerBal = Phaser.Math.Clamp(vec.x * 0.45 + tilt.x * 1.1, -1, 1);
      this.climbBalance = Phaser.Math.Clamp(
        this.climbBalance + (this.climbGust * 0.65 + steerBal * 1.3) * dt,
        -1,
        1
      );
      this.climbBalanceNeedle.setX(-10 + this.climbBalance * 68);
      const inRed = Math.abs(this.climbBalance) > 0.58;
      this.climbBalanceNeedle.setFillStyle(inRed ? 0xef4444 : 0xfde047);

      if (SaveManager.isProMode() && inRed && this.climbCooldown <= 0) {
        this.climbRedTimer += dt;
        if (this.climbRedTimer >= 1.1) {
          this.climbRedTimer = 0;
          this.triggerClimbSlip('LOST BALANCE!');
          return;
        }
      } else {
        this.climbRedTimer = 0;
      }

      if (this.controls.consumeJustPressedA()) {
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

      const stepProgress =
        this.midairStep === 0
          ? t / 0.34
          : this.midairStep === 1
            ? (t - 0.34) / 0.34
            : (t - 0.68) / 0.32;
      this.timingRingTarget.setPosition(jx, jy);
      this.timingRingOuter.setPosition(jx, jy).setScale(Math.max(0.35, 1.15 - stepProgress * 0.8));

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

  private updateSplashRoam(time: number, dt: number): void {
    // Wind shifts gently
    this.splashWindTimer -= dt;
    if (this.splashWindTimer <= 0) {
      this.splashWindTimer = Phaser.Math.FloatBetween(3.2, 5.2);
      this.splashWind = Phaser.Math.Between(-28, 28);
    }
    const windArrow = this.splashWind >= 0 ? '►' : '◄';
    this.splashWindLabel.setText(
      `WIND ${windArrow}${Math.abs(Math.round(this.splashWind))}  |  RELEASE IN GREEN = MEGA!`
    );

    // Check if player is anywhere inside the flexible shoreline throw zone
    this.inWaterZone = pointInPolygon(this.player.x, this.player.y, WATER_THROW_ZONE.points);
    const tilt = this.motion.getTiltVector();
    if (Math.abs(tilt.x) > 0.18) this.usedGyro = true;

    const aDown = this.controls.isADown();
    const lockedThrowing = time < this.playerActionLockedUntil;

    if (this.inWaterZone && aDown && !lockedThrowing) {
      if (!this.splashCharging) {
        this.splashCharging = true;
        this.splashPower = 0.22;
        this.splashDir = 1;
        this.playerActionPhase = 'crouch_in';
        this.setPlayerActionSprite('me_wf_crouch_in');
        if (this.gfState === 'selfie_pose' || this.gfState === 'selfie_flash' || this.gfState === 'to_selfie') {
          this.enterGfTerrified();
        }
      } else if (
        this.playerActionPhase === 'crouch_in' &&
        !this.player.anims.isPlaying &&
        this.splashPower > 0.34
      ) {
        this.playerActionPhase = 'charge';
        this.setPlayerActionSprite('me_wf_charge');
      }

      this.activityGuard.markAction(time, 0.2);
      this.splashPower += this.splashDir * 1.15 * dt;
      if (this.splashPower >= 1) {
        this.splashPower = 1;
        this.splashDir = -1;
      } else if (this.splashPower <= 0.12) {
        this.splashPower = 0.12;
        this.splashDir = 1;
      }
      this.splashMeterGroup.setVisible(true);
      this.splashPowerFill.width = 202 * this.splashPower;
      this.splashPowerFill.setFillStyle(
        this.splashPower >= 0.54 && this.splashPower <= 0.78 ? 0x22c55e : 0x38bdf8
      );
      this.drawSplashPreviewArc();
    } else {
      if (this.splashCharging) {
        this.splashCharging = false;
        this.splashMeterGroup.setVisible(false);
        this.splashArcGraphics.clear();
        if (this.inWaterZone) {
          this.fireSplashArc(this.splashPower);
        } else {
          this.playerActionPhase = 'recover';
          this.setPlayerActionSprite('me_wf_recover');
          this.playerActionLockedUntil = time + 220;
        }
      }

      if (!lockedThrowing) {
        if (this.playerActionPhase === 'throw') {
          this.playerActionPhase = 'recover';
          this.setPlayerActionSprite('me_wf_recover');
          this.playerActionLockedUntil = time + 220;
        } else {
          if (this.playerActionPhase === 'recover') {
            this.restorePlayerWalkSprite();
          }

          const vec = this.controls.getVector();
          const speed = 132;
          if (Math.abs(vec.x) > 0.15 || Math.abs(vec.y) > 0.15) {
            this.activityGuard.markAction(time, 0.05);
          }
          const next = moveWithinZones(
            this.player.x,
            this.player.y,
            vec.x * speed * dt,
            vec.y * speed * dt,
            WATERFALL_WALKABLES,
            [GF_DRY_SHORE_BLOCKER]
          );
          this.player.setPosition(next.x, next.y);
          if (this.player.texture.key !== 'me_walk') {
            this.restorePlayerWalkSprite();
          }
          this.playerDir = updateCharacterWalkState(this.player, 'me_walk', vec.x, vec.y, this.playerDir);
        }
      }
    }

    // Update contextual prompt
    if (this.inWaterZone) {
      this.controls.setButtonLabels('SPLASH', '');
      this.objectiveText.setText(
        this.gfState === 'dry_shore'
          ? 'HOLD [A] to splash — wait for her to come click a selfie!'
          : 'SHE IS NEAR THE WATER! Hold & release [A] to splash her!'
      );
    } else {
      this.controls.setButtonLabels('MOVE', '');
      this.objectiveText.setText('Step into the shimmering shallow water anywhere to throw water!');
    }

    // Update GF AI state machine
    this.updateGfSplashAi(dt);

    // Update flying splash projectiles
    for (let i = this.splashProjectiles.length - 1; i >= 0; i--) {
      const p = this.splashProjectiles[i];
      p.vx += this.splashWind * dt;
      p.vy += 380 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.sprite.setPosition(p.x, p.y).setRotation(p.sprite.rotation + dt * 5);

      const hitDist = p.mega ? 34 : 28;
      const hitGf = Phaser.Math.Distance.Between(p.x, p.y, this.gf.x, this.gf.y) < hitDist;

      if (hitGf) {
        p.sprite.destroy();
        this.splashProjectiles.splice(i, 1);

        const wasSelfie =
          this.gfState === 'selfie_pose' || this.gfState === 'selfie_flash';
        const isCleanHit =
          wasSelfie ||
          (this.gfState === 'terrified' && (p.mega || !SaveManager.isProMode())) ||
          (p.mega && this.gfState !== 'dry_shore');

        if (!isCleanHit && this.gfState !== 'retreating') {
          this.splashStreak = 0;
          this.triggerGfCoolBlock();
          continue;
        }

        // Clean splash hit!
        this.splashHits++;
        this.splashStreak++;
        const photobomb = wasSelfie || (this.gfState === 'terrified' && this.gfSelfieCount > 0);
        if (photobomb) {
          tryUnlockAchievement(this, 'ch3_photobomb_splash');
        }
        const pts = (photobomb ? 200 : p.mega ? 150 : 100) + (this.splashStreak > 1 ? this.splashStreak * 25 : 0);
        this.splashScore += pts;
        SoundFX.splash();
        this.cameras.main.shake(105, 0.005);
        this.spawnFloatLabel(
          this.gf.x,
          this.gf.y - 28,
          photobomb ? `PHOTOBOMB! +${pts}` : p.mega ? `MEGA SPLASH! +${pts}` : `SPLASHED! +${pts}`,
          photobomb ? '#fde047' : '#7dd3fc'
        );
        this.updateSplashHud();

        const rIdx = Math.min(CH3_WATERFALL_SPLASH_HIT_REACTIONS.length - 1, this.splashHits - 1);
        this.dialogue.showBanter(CH3_WATERFALL_SPLASH_HIT_REACTIONS[rIdx], 2100);

        if (this.splashHits >= SPLASH_TARGET_HITS) {
          this.time.delayedCall(650, () => {
            if (this.beat === 'splash_roam') this.finishSplashMiniGame();
          });
          return;
        }

        // She runs away to the unreachable dry shore after being splashed
        this.sendGfBackToDryShore();
      } else if (p.y > 300 || p.x > 600 || p.x < 100) {
        if (p.y > 290) this.splashStreak = 0;
        p.sprite.destroy();
        this.splashProjectiles.splice(i, 1);
      }
    }

    const idleQuip = this.activityGuard.pollIdleQuip(time);
    if (idleQuip) this.dialogue.showBanter(idleQuip, 2200);
  }

  private updateGfSplashAi(dt: number): void {
    if (this.gfState === 'dry_shore') {
      this.gfStateTimer -= dt;
      if (this.gfStateTimer <= 0) {
        // Come closer to the waterfall to click a selfie!
        this.gfTarget = { ...Phaser.Utils.Array.GetRandom(GF_SELFIE_SPOTS) };
        this.gfState = 'to_selfie';
        this.setGfActionSprite('gf_wf_selfie_walk');
      } else {
        this.gf.setFrame(getIdleFrame('left'));
      }
      return;
    }

    if (this.gfState === 'to_selfie' || this.gfState === 'retreating') {
      const dx = this.gfTarget.x - this.gf.x;
      const dy = this.gfTarget.y - this.gf.y;
      const dist = Math.hypot(dx, dy);
      const speed = this.gfState === 'retreating' ? 148 : 72;
      if (dist <= 4) {
        this.gf.setPosition(this.gfTarget.x, this.gfTarget.y);
        if (this.gfState === 'to_selfie') {
          this.gfState = 'selfie_pose';
          this.gfStateTimer = 1.6;
          this.gfSelfieCount++;
          this.setGfActionSprite('gf_wf_selfie_enter');
          this.spawnFloatLabel(this.gf.x, this.gf.y - 30, 'SAY CHEESE! 📸', '#fde68a');
        } else {
          this.gfState = 'dry_shore';
          this.gfStateTimer = Phaser.Math.FloatBetween(3.2, 5.0);
          this.restoreGfWalkSprite();
        }
      } else {
        this.gf.x += (dx / dist) * speed * dt;
        this.gf.y += (dy / dist) * speed * dt;
        if (this.gfState === 'retreating') {
          updateCharacterWalkState(this.gf, 'gf_walk', dx, dy, dx >= 0 ? 'right' : 'left');
        } else {
          this.gf.setFlipX(dx > 6);
        }
      }
      return;
    }

    if (this.gfState === 'selfie_pose') {
      this.gfStateTimer -= dt;
      if (this.gfStateTimer <= 0) {
        this.gfState = 'selfie_flash';
        this.gfStateTimer = 0.92;
        this.gfSelfieChecked = false;
        this.setGfActionSprite('gf_wf_selfie_flash');
        SoundFX.cameraShutter();
        this.shutterFlashOverlay.setPosition(this.gf.x - 10, this.gf.y - 10).setAlpha(0.85).setScale(0.6);
        this.tweens.add({
          targets: this.shutterFlashOverlay,
          alpha: 0,
          scale: 2.1,
          duration: 320
        });
      }
      return;
    }

    if (this.gfState === 'selfie_flash') {
      this.gfStateTimer -= dt;
      if (!this.gfSelfieChecked && this.gfStateTimer <= 0.42) {
        this.gfSelfieChecked = true;
        this.setGfActionSprite('gf_wf_selfie_check');
      }
      if (this.gfStateTimer <= 0) {
        this.sendGfBackToDryShore();
      }
      return;
    }

    if (this.gfState === 'terrified') {
      this.gfAlertBadge.setPosition(this.gf.x, this.gf.y - 36);
      this.gfStateTimer -= dt;
      if (this.gfStateTimer <= 0) {
        this.triggerGfCoolBlock();
      }
      return;
    }

    if (this.gfState === 'blocking') {
      this.gfStateTimer -= dt;
      if (this.gfStateTimer <= 0) {
        void this.gfBlockVariant;
        this.sendGfBackToDryShore();
      }
    }
  }

  private drawSplashPreviewArc(): void {
    this.splashArcGraphics.clear();
    const startX = this.player.x + (this.gf.x >= this.player.x ? 12 : -12);
    const startY = this.player.y - 10;
    const { vx, vy, mega } = this.computeThrowVelocity(this.splashPower);

    for (let step = 1; step <= 9; step++) {
      const t = step * 0.075;
      const ax = startX + vx * t + 0.5 * this.splashWind * t * t;
      const ay = startY + vy * t + 0.5 * 380 * t * t;
      this.splashArcGraphics.fillStyle(
        mega ? 0x22c55e : this.splashCharging ? 0xfde047 : 0x7dd3fc,
        0.9 - step * 0.08
      );
      this.splashArcGraphics.fillCircle(ax, ay, mega ? 2.6 : 2.1);
    }
  }
}
