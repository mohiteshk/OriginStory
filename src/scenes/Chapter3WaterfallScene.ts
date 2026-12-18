import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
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

export class Chapter3WaterfallScene extends Phaser.Scene {
  private controls!: TouchControls;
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

  // GF reaction HUD during Splash Her!
  private gfHud!: Phaser.GameObjects.Container;
  private gfPortrait!: Phaser.GameObjects.Image;
  private gfHudLabel!: Phaser.GameObjects.Text;

  // Mini-Game A: Splash Her!
  private splashArcGraphics!: Phaser.GameObjects.Graphics;
  private splashMeterGroup!: Phaser.GameObjects.Container;
  private splashPowerFill!: Phaser.GameObjects.Rectangle;
  private splashTimer = 20;
  private splashHits = 0;
  private splashCharging = false;
  private splashPower = 0.2;
  private splashDir = 1;
  private gfBoulderX = 442;
  private gfDodgeDir = 1;
  private splashProjectiles: Array<{
    sprite: Phaser.GameObjects.Image;
    x: number;
    y: number;
    vx: number;
    vy: number;
  }> = [];

  // Mini-Game B: 3-Phase Cliff Jump
  private climbGroup!: Phaser.GameObjects.Container;
  private climbStep = 0;
  private climbExpected: 'left' | 'right' = 'left';
  private climbPromptText!: Phaser.GameObjects.Text;
  private climbLeftBtn!: Phaser.GameObjects.Rectangle;
  private climbRightBtn!: Phaser.GameObjects.Rectangle;
  private climbCooldown = 0;
  private climbRungs = [
    { x: 112, y: 214 },
    { x: 114, y: 162 },
    { x: 124, y: 114 },
    { x: 148, y: 82 }
  ];

  private qteBarGroup!: Phaser.GameObjects.Container;
  private qteCursor!: Phaser.GameObjects.Rectangle;
  private qtePos = -72;
  private qteDir = 1;

  private midairGroup!: Phaser.GameObjects.Container;
  private midairPromptText!: Phaser.GameObjects.Text;
  private midairStep = 0;
  private midairStageResolved = false;
  private stylePoints = 0;

  private beat: Beat = 'intro';

  constructor() {
    super({ key: 'Chapter3WaterfallScene' });
  }

  public create(): void {
    this.beat = 'intro';
    this.playerDir = 'left';
    this.splashTimer = 20;
    this.splashHits = 0;
    this.splashCharging = false;
    this.splashPower = 0.2;
    this.splashDir = 1;
    this.gfBoulderX = 442;
    this.gfDodgeDir = 1;
    this.splashProjectiles = [];
    this.climbStep = 0;
    this.climbExpected = 'left';
    this.climbCooldown = 0;
    this.midairStep = 0;
    this.midairStageResolved = false;
    this.stylePoints = 0;

    if (this.textures.exists('waterfall_venue_bg')) {
      this.add.image(320, 180, 'waterfall_venue_bg').setDisplaySize(640, 360).setDepth(0);
    } else {
      this.add.rectangle(320, 180, 640, 360, 0x166534).setDepth(0);
    }

    // GF stays safe & dry on the flat dry boulder
    this.gf = this.add
      .sprite(this.gfBoulderX, 196, 'gf_walk', getIdleFrame('left'))
      .setDisplaySize(34, 46)
      .setDepth(24);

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
    this.setHeaderStatus('BEAT 1/2: SPLASH HER!');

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
    this.dialogue = new DialogueSystem(this);
    this.debugOverlay = new ZoneDebugOverlay(this, WATERFALL_DEBUG_ZONES, [
      SHALLOW_SPLASH_TRIGGER,
      CLIFF_JUMP_TRIGGER
    ]);

    const kb = this.input.keyboard;
    if (kb) {
      const onKey = (e: KeyboardEvent) => {
        if (e.repeat || this.beat !== 'climb_phase') return;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.handleClimbInput('left');
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.handleClimbInput('right');
        else if (e.code === 'Space' || e.code === 'Enter') this.handleClimbInput(this.climbExpected);
      };
      kb.on('keydown', onKey);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.off('keydown', onKey));
    }

    this.cameras.main.fadeIn(250, 26, 26, 46);

    this.dialogue.showSequence(CH3_WATERFALL_SETUP, () => {
      this.beat = 'walk_to_pool';
      this.controls.show();
    });
  }

  private createGfHud(): void {
    this.gfHud = this.add.container(584, 78).setDepth(790).setVisible(false);
    const bg = this.add.rectangle(0, 0, 74, 82, 0x2b1810).setStrokeStyle(3, 0xf4d58d);
    const inner = this.add.rectangle(0, -6, 60, 60, 0xfde2e4);
    this.gfPortrait = this.add.image(0, -6, 'gf_happy').setDisplaySize(56, 56);
    this.gfHudLabel = this.add
      .text(0, 31, 'DRY: 0/3', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#a7f3d0'
      })
      .setOrigin(0.5);
    this.gfHud.add([bg, inner, this.gfPortrait, this.gfHudLabel]);
  }

  private createSplashMeter(): void {
    this.splashMeterGroup = this.add.container(320, 328).setDepth(780).setVisible(false);
    const bg = this.add.rectangle(0, 0, 232, 38, 0x1a1a2e, 0.92).setStrokeStyle(2, 0x38bdf8);
    const lbl = this.add
      .text(0, -10, 'HOLD & RELEASE [A] TO FLICK SPLASH ARC!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0.5);
    const track = this.add.rectangle(0, 7, 196, 10, 0x0f172a).setStrokeStyle(1, 0x64748b);
    this.splashPowerFill = this.add.rectangle(-96, 7, 20, 8, 0x38bdf8).setOrigin(0, 0.5);
    this.splashMeterGroup.add([bg, lbl, track, this.splashPowerFill]);
  }

  private createClimbUi(): void {
    this.climbGroup = this.add.container(320, 286).setDepth(780).setVisible(false);
    const bg = this.add.rectangle(0, 0, 260, 68, 0x1a1a2e, 0.94).setStrokeStyle(2, 0xf4d58d);
    this.climbPromptText = this.add
      .text(0, -20, 'SLIPPERY CLIMB (1/3): TAP LEFT!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);

    this.climbLeftBtn = this.add
      .rectangle(-58, 12, 98, 28, 0x3b82f6)
      .setStrokeStyle(2, 0xfff6e5)
      .setInteractive({ useHandCursor: true });
    const lTxt = this.add
      .text(-58, 12, '◄ HOP LEFT', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5);

    this.climbRightBtn = this.add
      .rectangle(58, 12, 98, 28, 0x334155)
      .setStrokeStyle(2, 0x94a3b8)
      .setInteractive({ useHandCursor: true });
    const rTxt = this.add
      .text(58, 12, 'HOP RIGHT ►', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5);

    this.climbLeftBtn.on('pointerdown', () => this.handleClimbInput('left'));
    this.climbRightBtn.on('pointerdown', () => this.handleClimbInput('right'));

    this.climbGroup.add([bg, this.climbPromptText, this.climbLeftBtn, lTxt, this.climbRightBtn, rTxt]);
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
    this.midairGroup = this.add.container(320, 314).setDepth(820).setVisible(false);
    const bg = this.add
      .rectangle(0, 0, 240, 44, 0x1a1a2e, 0.94)
      .setStrokeStyle(2, 0xfde047)
      .setInteractive({ useHandCursor: true });
    this.midairPromptText = this.add
      .text(0, 0, 'TAP [A] FOR AIR TUCK!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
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
    this.controls.setShowDpad(false);
    this.controls.setButtonLabels('SPLASH', '');
    this.objectiveText.setText('SPLASH HER! Hold/Release [A] to arc water onto her dry boulder!');
    this.updateSplashHud();
  }

  private updateSplashHud(): void {
    const idx = Phaser.Math.Clamp(this.splashHits, 0, GF_SPLASH_PORTRAITS.length - 1);
    const key = GF_SPLASH_PORTRAITS[idx];
    if (this.textures.exists(key)) {
      this.gfPortrait.setTexture(key).setDisplaySize(56, 56);
    }
    this.gfHudLabel
      .setText(`HITS: ${Math.min(this.splashHits, 3)}/3`)
      .setColor(this.splashHits >= 3 ? '#7dd3fc' : this.splashHits >= 1 ? '#fde047' : '#a7f3d0');
    this.setHeaderStatus(`SPLASH HER! ${Math.ceil(this.splashTimer)}s | HITS ${this.splashHits}/3`);
  }

  private fireSplashArc(power: number): void {
    SoundFX.splash();
    const tex = this.textures.exists('splash_burst') ? 'splash_burst' : 'splash';
    const startX = this.player.x + 12;
    const startY = this.player.y - 10;
    // Power 0.1..1.0 maps horizontal target across boulder [388..505]
    const vx = 105 + power * 185;
    const vy = -(185 + power * 70);
    const proj = this.add.image(startX, startY, tex).setDisplaySize(24, 22).setDepth(42);
    this.splashProjectiles.push({ sprite: proj, x: startX, y: startY, vx, vy });
  }

  private finishSplashMiniGame(): void {
    this.beat = 'intro';
    this.splashArcGraphics.clear();
    this.splashMeterGroup.setVisible(false);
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
      this.setHeaderStatus('BEAT 2/2: CLIFF JUMP');
      this.objectiveText.setText('Cross the stones to the glowing left cliff stairs!');
    });
  }

  private beginCliffClimbPhase(): void {
    this.beat = 'climb_phase';
    this.cliffMarker.setVisible(false);
    this.controls.hide();
    this.climbStep = 0;
    this.climbExpected = 'left';

    const jumpTex = this.textures.exists('me_jump') ? 'me_jump' : 'me_walk';
    this.player.setVisible(false);
    this.jumper = this.add
      .sprite(this.climbRungs[0].x, this.climbRungs[0].y, jumpTex, 0)
      .setDisplaySize(52, 52)
      .setDepth(45);

    this.climbGroup.setVisible(true);
    this.refreshClimbPrompt();
    this.objectiveText.setText('PHASE 1/3: Slippery Climb — alternate Left & Right rock hops!');
    this.setHeaderStatus('PHASE 1/3: CLIMB');
  }

  private refreshClimbPrompt(): void {
    const stepNum = this.climbStep + 1;
    const isLeft = this.climbExpected === 'left';
    this.climbPromptText.setText(`SLIPPERY CLIMB (${stepNum}/3): TAP ${isLeft ? 'LEFT ◄' : 'RIGHT ►'}!`);
    this.climbLeftBtn
      .setFillStyle(isLeft ? 0x22c55e : 0x334155)
      .setStrokeStyle(2, isLeft ? 0xfde047 : 0x64748b);
    this.climbRightBtn
      .setFillStyle(!isLeft ? 0x22c55e : 0x334155)
      .setStrokeStyle(2, !isLeft ? 0xfde047 : 0x64748b);
  }

  private handleClimbInput(dir: 'left' | 'right'): void {
    if (this.beat !== 'climb_phase' || this.climbCooldown > 0) return;

    if (dir === this.climbExpected) {
      this.climbStep++;
      SoundFX.tap();
      const target = this.climbRungs[this.climbStep];
      this.tweens.add({
        targets: this.jumper,
        x: target.x,
        y: target.y,
        duration: 240,
        ease: 'Back.Out'
      });

      if (this.climbStep >= 3) {
        this.climbGroup.setVisible(false);
        this.time.delayedCall(260, () => {
          this.beginLaunchPhase();
        });
      } else {
        this.climbExpected = this.climbExpected === 'left' ? 'right' : 'left';
        this.refreshClimbPrompt();
      }
    } else {
      // Short slip + wobble banter
      this.climbCooldown = 0.55;
      SoundFX.bump();
      this.cameras.main.shake(120, 0.005);
      this.tweens.add({
        targets: this.jumper,
        y: this.jumper.y + 8,
        angle: -10,
        duration: 140,
        yoyo: true,
        onComplete: () => {
          if (this.jumper.scene) this.jumper.setAngle(0);
        }
      });
      this.dialogue.showBanter(
        { speaker: 'gf', expr: 'uneasy', text: 'Steady, Water-Type! Watch those wet rocks!' },
        1600
      );
    }
  }

  private beginLaunchPhase(): void {
    this.beat = 'launch_phase';
    if (this.textures.exists('me_jump')) this.jumper.setFrame(1); // crouch_charge
    this.qtePos = -72;
    this.qteDir = 1;
    this.qteBarGroup.setVisible(true);
    this.controls.setShowDpad(false);
    this.controls.setButtonLabels('LAUNCH', '');
    this.controls.show();
    this.objectiveText.setText('PHASE 2/3: Hit [A] inside the green zone to launch!');
    this.setHeaderStatus('PHASE 2/3: LAUNCH');
  }

  private launchFromCliff(greatLaunch: boolean): void {
    this.beat = 'midair_phase';
    this.qteBarGroup.setVisible(false);
    this.midairStep = 0;
    this.midairStageResolved = false;
    this.stylePoints = greatLaunch ? 50 : 20;

    if (this.textures.exists('me_jump')) this.jumper.setFrame(2); // launch_up
    SoundFX.chime();

    this.controls.setButtonLabels('TUCK', 'FLEX');
    this.controls.setShowB(true);
    this.midairGroup.setVisible(true);
    this.midairPromptText.setText('MID-AIR [1/2]: TAP [A] FOR CANNONBALL TUCK!');
    this.objectiveText.setText('PHASE 3/3: Hit mid-air prompts for Style Points!');
    this.setHeaderStatus(`PHASE 3/3: STYLE ${this.stylePoints}`);

    // Track camera subtly downward past cliff edge
    this.tweens.add({
      targets: this.cameras.main,
      zoom: 3.22,
      scrollY: 16,
      duration: 950,
      ease: 'Sine.InOut'
    });

    // Arc up out over cliff edge -> descend into plunge pool
    this.tweens.add({
      targets: this.jumper,
      x: 220,
      y: 58,
      duration: 580,
      ease: 'Quad.Out',
      onComplete: () => {
        if (!this.scene.isActive()) return;
        this.midairStep = 1;
        this.midairStageResolved = false;
        this.midairPromptText.setText('MID-AIR [2/2]: TAP [B] OR [A] FOR FLEX/DIVE!');

        this.tweens.add({
          targets: this.jumper,
          x: 262,
          y: 204,
          duration: 1050,
          ease: 'Quad.In',
          onUpdate: (_tween, target) => {
            if (target.y > 142 && this.textures.exists('me_jump')) {
              if (target.y > 175) this.jumper.setFrame(6); // splash_impact vertical dive
              else this.jumper.setFrame(5); // fall_dive
            }
          },
          onComplete: () => {
            this.finishCliffDiveImpact();
          }
        });
      }
    });
  }

  private triggerMidairPose(): void {
    if (this.beat !== 'midair_phase' || this.midairStageResolved) return;
    this.midairStageResolved = true;
    SoundFX.chime();

    if (this.midairStep === 0) {
      if (this.textures.exists('me_jump')) this.jumper.setFrame(3); // air_peak_tuck
      this.stylePoints += 50;
      this.spawnFloatLabel(this.jumper.x, this.jumper.y - 20, 'CANNONBALL TUCK +50!', '#fde047');
    } else {
      if (this.textures.exists('me_jump')) this.jumper.setFrame(4); // air_pose_flex
      this.stylePoints += 75;
      this.spawnFloatLabel(this.jumper.x, this.jumper.y - 20, 'MID-AIR FLEX +75!', '#7dd3fc');
    }
    this.setHeaderStatus(`PHASE 3/3: STYLE ${this.stylePoints}`);
  }

  private finishCliffDiveImpact(): void {
    this.beat = 'outro';
    this.midairGroup.setVisible(false);
    this.controls.hide();

    // Reset camera zoom cleanly
    this.tweens.add({
      targets: this.cameras.main,
      zoom: 3,
      scrollY: 0,
      duration: 420
    });

    this.cameras.main.shake(220, 0.011);
    SoundFX.splash();

    if (this.textures.exists('me_jump')) {
      this.jumper.setFrame(7); // swim_victory
    }

    const burstKey = this.textures.exists('splash_burst') ? 'splash_burst' : 'splash';
    for (let i = 0; i < 6; i++) {
      const sp = this.add
        .image(262 + (i - 2.5) * 16, 196, burstKey)
        .setDisplaySize(58, 52)
        .setDepth(52);
      this.tweens.add({
        targets: sp,
        y: 148 - Math.random() * 28,
        scaleX: sp.scaleX * 1.5,
        scaleY: sp.scaleY * 1.5,
        alpha: 0,
        duration: 680,
        onComplete: () => sp.destroy()
      });
    }

    this.showTelltaleToast(
      "She will remember that... (Impressed? Or 'stupid boys'? Status: Permanently Unknown)."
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
      this.splashTimer = Math.max(0, this.splashTimer - dt);
      this.setHeaderStatus(`SPLASH HER! ${Math.ceil(this.splashTimer)}s | HITS ${this.splashHits}/3`);

      // GF playfully dodges left/right along the dry boulder
      this.gfBoulderX += this.gfDodgeDir * (56 + this.splashHits * 14) * dt;
      if (this.gfBoulderX > 484) {
        this.gfBoulderX = 484;
        this.gfDodgeDir = -1;
      } else if (this.gfBoulderX < 402) {
        this.gfBoulderX = 402;
        this.gfDodgeDir = 1;
      }
      this.gf.setPosition(this.gfBoulderX, 196 + Math.sin(time * 0.008) * 1.5);
      updateCharacterWalkState(this.gf, 'gf_walk', this.gfDodgeDir, 0, this.gfDodgeDir > 0 ? 'right' : 'left');

      // Hold & Release A on power/angle arc meter
      if (this.controls.isADown()) {
        this.splashCharging = true;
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

      this.splashPowerFill.width = 192 * this.splashPower;
      this.drawSplashPreviewArc();

      // Update flying splash droplets (gravity = 380 px/s^2)
      for (let i = this.splashProjectiles.length - 1; i >= 0; i--) {
        const p = this.splashProjectiles[i];
        p.vy += 380 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.sprite.setPosition(p.x, p.y).setRotation(p.sprite.rotation + dt * 5);

        const hitGf = Phaser.Math.Distance.Between(p.x, p.y, this.gf.x, this.gf.y) < 28;
        if (hitGf) {
          p.sprite.destroy();
          this.splashProjectiles.splice(i, 1);
          this.splashHits++;
          SoundFX.splash();
          this.cameras.main.shake(95, 0.004);
          this.spawnFloatLabel(this.gf.x, this.gf.y - 26, 'SPLASHED!', '#7dd3fc');
          this.updateSplashHud();

          const rIdx = Math.min(CH3_WATERFALL_SPLASH_HIT_REACTIONS.length - 1, this.splashHits - 1);
          this.dialogue.showBanter(CH3_WATERFALL_SPLASH_HIT_REACTIONS[rIdx], 2100);

          if (this.splashHits >= 3) {
            this.time.delayedCall(650, () => {
              if (this.beat === 'splash_game') this.finishSplashMiniGame();
            });
            return;
          }
        } else if (p.y > 290 || p.x > 580) {
          p.sprite.destroy();
          this.splashProjectiles.splice(i, 1);
        }
      }

      if (this.splashTimer <= 0) {
        this.finishSplashMiniGame();
      }
      return;
    }

    if (this.beat === 'climb_phase') {
      this.climbCooldown = Math.max(0, this.climbCooldown - dt);
      const vec = this.controls.getVector();
      if (vec.x < -0.5) this.handleClimbInput('left');
      else if (vec.x > 0.5) this.handleClimbInput('right');
      else if (this.controls.consumeJustPressedA()) this.handleClimbInput(this.climbExpected);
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
      if (this.controls.consumeJustPressedA() || this.controls.consumeJustPressedB()) {
        this.triggerMidairPose();
      }
    }
  }

  private drawSplashPreviewArc(): void {
    this.splashArcGraphics.clear();
    const startX = this.player.x + 12;
    const startY = this.player.y - 10;
    const vx = 105 + this.splashPower * 185;
    const vy = -(185 + this.splashPower * 70);

    for (let step = 1; step <= 8; step++) {
      const t = step * 0.085;
      const ax = startX + vx * t;
      const ay = startY + vy * t + 0.5 * 380 * t * t;
      this.splashArcGraphics.fillStyle(this.splashCharging ? 0xfde047 : 0x7dd3fc, 0.85 - step * 0.08);
      this.splashArcGraphics.fillCircle(ax, ay, 2.2);
    }
  }
}
