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
  CH3_BEACH_AFTER,
  CH3_BEACH_BANTER,
  CH3_BEACH_SETUP,
  CH3_BEACH_TREK_STOPS,
  CH3_DEBRIEF,
  CH3_SHACK_INTRO,
  CH3_SHACK_TOPICS,
  CH3_SHOWER_BANTER,
  CH3_SHOWER_SETUP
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
  | 'vista_pause'
  | 'beach_trek'
  | 'beach_water'
  | 'shack_stories'
  | 'shower_game'
  | 'outro';

interface ShowerSpot {
  sprite: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Arc;
  kind: 'sand' | 'salt';
  wetted: boolean;
  cleaned: boolean;
}

const BEACH_WALKABLES: PolyZone[] = [
  {
    label: 'CLIFF TREK TOP',
    kind: 'walkable',
    points: [
      { x: 18, y: 64 },
      { x: 124, y: 64 },
      { x: 132, y: 120 },
      { x: 18, y: 120 }
    ]
  },
  {
    label: 'CLIFF STAIRS',
    kind: 'walkable',
    points: [
      { x: 50, y: 114 },
      { x: 194, y: 114 },
      { x: 242, y: 274 },
      { x: 112, y: 274 }
    ]
  },
  {
    label: 'GOLDEN BEACH SAND',
    kind: 'walkable',
    points: [
      { x: 170, y: 120 },
      { x: 368, y: 112 },
      { x: 382, y: 338 },
      { x: 146, y: 338 }
    ]
  },
  {
    label: 'UPPER COVE SAND',
    kind: 'walkable',
    points: [
      { x: 318, y: 84 },
      { x: 446, y: 84 },
      { x: 446, y: 142 },
      { x: 318, y: 142 }
    ]
  }
];

const BEACH_DEBUG_ZONES: PolyZone[] = [
  ...BEACH_WALKABLES,
  {
    label: 'DRY SAND / SHACKS',
    kind: 'dry_boulder',
    points: [
      { x: 224, y: 126 },
      { x: 294, y: 126 },
      { x: 294, y: 196 },
      { x: 224, y: 196 }
    ]
  },
  {
    label: 'OCEAN WAVES (WATER)',
    kind: 'water',
    points: [
      { x: 372, y: 136 },
      { x: 632, y: 136 },
      { x: 632, y: 355 },
      { x: 382, y: 355 }
    ]
  }
];

const TREK_STOP_TRIGGERS: CircleTrigger[] = [
  { label: 'TREK STOP 1', kind: 'trigger', x: 126, y: 136, radius: 26 },
  { label: 'TREK STOP 2', kind: 'trigger', x: 206, y: 214, radius: 26 },
  { label: 'TREK STOP 3', kind: 'trigger', x: 278, y: 242, radius: 26 }
];

const SHORELINE_SURF_TRIGGER: CircleTrigger = {
  label: 'SHALLOW SURF (FLEX)',
  kind: 'trigger',
  x: 342,
  y: 234,
  radius: 34
};

export class Chapter3BeachScene extends Phaser.Scene {
  private controls!: TouchControls;
  private motion!: MotionControls;
  private activityGuard!: ActivityGuard;
  private dialogue!: DialogueSystem;
  private debugOverlay!: ZoneDebugOverlay;
  private setHeaderStatus!: (s: string) => void;

  private bgImage!: Phaser.GameObjects.Image;
  private player!: Phaser.GameObjects.Sprite;
  private gf!: Phaser.GameObjects.Sprite;
  private playerSheetKey = 'me_walk_shirtless';
  private playerDir: WalkDir = 'down';
  private gfDir: WalkDir = 'right';

  private objectiveText!: Phaser.GameObjects.Text;
  private beat: Beat = 'intro';

  // Zone 1: Beach Trek stops + Cliff Bay Vista overlay
  private trekStopIdx = 0;
  private trekMarker!: Phaser.GameObjects.Arc;
  private vistaContainer?: Phaser.GameObjects.Container;
  private vistaContinueHint?: Phaser.GameObjects.Text;
  private vistaInputArmAt = 0;
  private vistaOpenedAt = 0;
  private flexPeakHit = false;

  // Zone 2: Shallow surf Flex (real me_flex anim + pump meter) & Her POV
  private beachMarker!: Phaser.GameObjects.Arc;
  private flexStreak = 0;
  private flexScore = 0;
  private flexCharging = false;
  private flexCharge = 0;
  private flexChargeDir = 1;
  private flexMeterGroup!: Phaser.GameObjects.Container;
  private flexMeterFill!: Phaser.GameObjects.Rectangle;
  private didPov = false;
  private isFlexing = false;
  private herPovOn = false;
  private povFallbackOverlay!: Phaser.GameObjects.Rectangle;
  private povHudLabel!: Phaser.GameObjects.Text;
  private povFxPixel?: Phaser.FX.Pixelate;
  private povFxBlur?: Phaser.FX.Blur;

  // Zone 3: Sunset Shack Table & Unobstructed Bottom Story Topic Pills
  private skyTintOverlay!: Phaser.GameObjects.Rectangle;
  private twilightStars: Phaser.GameObjects.Arc[] = [];
  private shackUiContainer!: Phaser.GameObjects.Container;
  private topicCardBgs: Phaser.GameObjects.Rectangle[] = [];
  private topicCardLabels: Phaser.GameObjects.Text[] = [];
  private readTopics: Set<string> = new Set();
  private shackBusy = false;

  // Epilogue: 2-Bottle Bisleri Shower (Wet Salt Patches + Scrub + Water Conservation)
  private showerContainer!: Phaser.GameObjects.Container;
  private showerSpots: ShowerSpot[] = [];
  private spongeCursor!: Phaser.GameObjects.Rectangle;
  private waterMeterFill!: Phaser.GameObjects.Rectangle;
  private waterText!: Phaser.GameObjects.Text;
  private bottleBadge!: Phaser.GameObjects.Text;
  private waterLitres = 2.0;
  private spotsRemaining = 10;
  private firedBottleTwoBanter = false;
  private firedHalfWaterBanter = false;
  private firedLowWaterBanter = false;

  constructor() {
    super({ key: 'Chapter3BeachScene' });
  }

  public create(): void {
    this.beat = 'intro';
    this.trekStopIdx = 0;
    this.flexStreak = 0;
    this.flexScore = 0;
    this.flexCharging = false;
    this.flexCharge = 0;
    this.flexChargeDir = 1;
    this.didPov = false;
    this.isFlexing = false;
    this.herPovOn = false;
    this.playerSheetKey = this.textures.exists('me_walk_shirtless') ? 'me_walk_shirtless' : 'me_walk';
    this.playerDir = 'down';
    this.gfDir = 'right';
    this.showerSpots = [];
    this.twilightStars = [];
    this.topicCardBgs = [];
    this.topicCardLabels = [];
    this.readTopics = new Set();
    this.shackBusy = false;
    this.povFxPixel = undefined;
    this.povFxBlur = undefined;
    this.waterLitres = 2.0;
    this.spotsRemaining = 10;
    this.firedBottleTwoBanter = false;
    this.firedHalfWaterBanter = false;
    this.firedLowWaterBanter = false;

    if (this.textures.exists('beach_trek_bg')) {
      this.bgImage = this.add.image(320, 180, 'beach_trek_bg').setDisplaySize(640, 360).setDepth(0);
    } else {
      this.bgImage = this.add.image(320, 180, 'palm_tree').setDisplaySize(640, 360).setDepth(0);
      this.add.rectangle(320, 180, 640, 360, 0xf3d08a).setDepth(0);
    }

    this.skyTintOverlay = this.add.rectangle(320, 180, 640, 360, 0xf59e0b, 0).setDepth(5);

    this.gf = this.add
      .sprite(62, 86, 'gf_walk', getIdleFrame('right'))
      .setDisplaySize(34, 46)
      .setDepth(25);

    this.player = this.add
      .sprite(84, 98, this.playerSheetKey, getIdleFrame('down'))
      .setDisplaySize(34, 46)
      .setDepth(30);

    this.trekMarker = this.add
      .circle(TREK_STOP_TRIGGERS[0].x, TREK_STOP_TRIGGERS[0].y, 22, 0x22c55e, 0.32)
      .setStrokeStyle(2, 0xfde047)
      .setDepth(15);
    this.tweens.add({ targets: this.trekMarker, scale: 1.18, duration: 550, yoyo: true, repeat: -1 });

    this.beachMarker = this.add
      .circle(SHORELINE_SURF_TRIGGER.x, SHORELINE_SURF_TRIGGER.y, 26, 0x38bdf8, 0.3)
      .setStrokeStyle(2, 0xfde047)
      .setDepth(15)
      .setVisible(false);
    this.tweens.add({ targets: this.beachMarker, scale: 1.16, duration: 550, yoyo: true, repeat: -1 });

    this.flexMeterGroup = this.add.container(320, 318).setDepth(790).setVisible(false);
    const fmBg = this.add.rectangle(0, 0, 210, 34, 0x1a1a2e, 0.92).setStrokeStyle(2, 0xfde047);
    const fmLbl = this.add
      .text(0, -8, 'HOLD & RELEASE [A] AT GOLD PEAK TO FLEX!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);
    const fmTrack = this.add.rectangle(0, 7, 172, 10, 0x0f172a).setStrokeStyle(1, 0x64748b);
    const fmSweet = this.add.rectangle(26, 7, 42, 10, 0x22c55e, 0.55);
    this.flexMeterFill = this.add.rectangle(-84, 7, 10, 8, 0xfbbf24).setOrigin(0, 0.5);
    this.flexMeterGroup.add([fmBg, fmLbl, fmTrack, fmSweet, this.flexMeterFill]);

    this.povFallbackOverlay = this.add
      .rectangle(320, 180, 640, 360, 0xfef3c7, 0)
      .setDepth(700)
      .setScrollFactor(0);

    this.povHudLabel = this.add
      .text(320, 56, 'HER POV (NO GLASSES): Unrecognizable blurry smudge!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#1a1a2edd',
        padding: { x: 8, y: 4 }
      })
      .setOrigin(0.5)
      .setDepth(820)
      .setVisible(false);

    const header = createChapterHeader(this, 'CH.3 (3/3): PEAK FITNESS VS. NO GLASSES');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus('ZONE 1/3: BEACH TREK');

    this.objectiveText = this.add
      .text(320, 38, 'Walk down the coastal trail to Scenic Stop 1/3!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#1a1a2edd',
        padding: { x: 8, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(810);

    this.controls = new TouchControls(this, {
      aLabel: 'FLEX',
      bLabel: 'HER POV',
      showB: false,
      visible: false
    });
    this.motion = new MotionControls(this);
    this.motion.createToggleBadge(584, 38);

    this.activityGuard = new ActivityGuard(
      [
        { speaker: 'gf', expr: 'squint', text: 'Are you rationing Bisleri by just staring at the bottles?' },
        { speaker: 'me', expr: 'nervous', text: 'Right! Scrubbing salt before the overnight bus!' },
        { speaker: 'gf', expr: 'happy', text: 'Come on, show me that peak fitness flex already!' }
      ],
      4800,
      5200
    );

    this.dialogue = new DialogueSystem(this);
    this.debugOverlay = new ZoneDebugOverlay(this, BEACH_DEBUG_ZONES, [
      ...TREK_STOP_TRIGGERS,
      SHORELINE_SURF_TRIGGER
    ]);

    // Extra click/tap dismiss handler when lingering on the Cliff Bay Vista
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      if (wp.y <= 28) return;
      if (this.beat === 'vista_pause' && this.time.now >= this.vistaInputArmAt) {
        this.dismissVistaAndResumeTrek();
      }
    });
    const kb = this.input.keyboard;
    if (kb) {
      const onVistaKey = (e: KeyboardEvent) => {
        if (
          this.beat === 'vista_pause' &&
          this.time.now >= this.vistaInputArmAt &&
          (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ')
        ) {
          e.preventDefault();
          this.dismissVistaAndResumeTrek();
        }
      };
      kb.on('keydown', onVistaKey);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.off('keydown', onVistaKey));
    }

    this.cameras.main.fadeIn(250, 26, 26, 46);

    this.dialogue.showSequence(CH3_BEACH_SETUP, () => {
      this.beat = 'beach_trek';
      this.activityGuard.reset(this.time.now);
      this.controls.show();
    });
  }

  private showCliffBayVista(): void {
    if (this.vistaContainer) {
      this.vistaContainer.destroy();
      this.vistaContainer = undefined;
    }
    const c = this.add.container(0, 0).setDepth(680).setAlpha(0);
    const frame = this.add.rectangle(320, 180, 640, 360, 0x0f172a, 0.85);
    const vistaKey = this.textures.exists('cliff_bay_vista') ? 'cliff_bay_vista' : 'beach_trek_bg';
    const vistaImg = this.add.image(320, 152, vistaKey).setDisplaySize(540, 240);
    const border = this.add.rectangle(320, 152, 544, 244, 0x000000, 0).setStrokeStyle(4, 0xf4d58d);
    const tag = this.add
      .text(320, 42, '★ GOKARNA CLIFF OVERLOOK ★', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#f4d58d',
        padding: { x: 10, y: 3 }
      })
      .setOrigin(0.5);
    this.vistaContinueHint = this.add
      .text(320, 304, 'TAP ANYWHERE OR PRESS [SPACE] TO CONTINUE ▼', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047',
        backgroundColor: '#1a1a2eee',
        padding: { x: 10, y: 4 }
      })
      .setOrigin(0.5)
      .setVisible(false);
    this.tweens.add({
      targets: this.vistaContinueHint,
      alpha: 0.45,
      duration: 500,
      yoyo: true,
      repeat: -1
    });
    c.add([frame, vistaImg, border, tag, this.vistaContinueHint]);
    this.vistaContainer = c;
    this.vistaOpenedAt = this.time.now;

    this.tweens.add({ targets: c, alpha: 1, duration: 300 });
    this.tweens.add({
      targets: vistaImg,
      scaleX: vistaImg.scaleX * 1.06,
      scaleY: vistaImg.scaleY * 1.06,
      duration: 4200,
      ease: 'Sine.InOut'
    });
  }

  private hideCliffBayVista(): void {
    if (!this.vistaContainer) return;
    if (this.vistaOpenedAt > 0 && this.time.now - this.vistaOpenedAt >= 5000) {
      tryUnlockAchievement(this, 'ch3_vista_savor');
    }
    const target = this.vistaContainer;
    this.vistaContainer = undefined;
    this.tweens.add({
      targets: target,
      alpha: 0,
      duration: 240,
      onComplete: () => target.destroy()
    });
  }

  private triggerNextTrekStop(): void {
    const isVistaStop = this.trekStopIdx === 0;
    const lines = CH3_BEACH_TREK_STOPS[this.trekStopIdx];
    this.trekStopIdx++;
    this.beat = 'intro';
    this.controls.hide();
    SoundFX.tap();

    if (isVistaStop) {
      this.showCliffBayVista();
    }

    this.dialogue.showSequence(lines, () => {
      if (isVistaStop) {
        this.beat = 'vista_pause';
        this.vistaInputArmAt = this.time.now + 180;
        this.vistaContinueHint?.setVisible(true);
        this.objectiveText.setText('Admiring the Gokarna Cliff View... Tap to continue!');
        return;
      }
      this.advanceAfterTrekStop();
    });
  }

  private dismissVistaAndResumeTrek(): void {
    if (this.beat !== 'vista_pause') return;
    SoundFX.tap();
    this.hideCliffBayVista();
    this.advanceAfterTrekStop();
  }

  private advanceAfterTrekStop(): void {
    if (this.trekStopIdx < TREK_STOP_TRIGGERS.length) {
      const nextTrig = TREK_STOP_TRIGGERS[this.trekStopIdx];
      this.trekMarker.setPosition(nextTrig.x, nextTrig.y);
      this.objectiveText.setText(`Walk down the trail to Scenic Stop ${this.trekStopIdx + 1}/3!`);
      this.beat = 'beach_trek';
      this.controls.show();
    } else {
      this.trekMarker.setVisible(false);
      this.beachMarker.setVisible(true);
      this.beat = 'beach_water';
      this.setHeaderStatus('ZONE 2/3: SHALLOW SURF');
      this.controls.setButtonLabels('FLEX', 'HER POV');
      this.controls.setShowB(true);
      this.controls.show();
      this.flexMeterGroup.setVisible(true);
      this.activityGuard.reset(this.time.now);
      this.refreshBeachWaterObjective();
    }
  }

  private playBeachFlexEffect(chargeNorm: number): void {
    if (this.isFlexing) return;
    this.isFlexing = true;
    this.activityGuard.markAction(this.time.now, 1);
    const peakHit = chargeNorm >= 0.56 && chargeNorm <= 0.82;
    this.flexScore += peakHit ? 65 : 35;
    this.flexStreak = Math.min(3, this.flexStreak + 1);
    this.playerDir = 'down';
    SoundFX.chime();

    // Play real multi-frame me_flex animation if loaded!
    if (this.textures.exists('me_flex') && this.anims.exists('me_flex_pump')) {
      this.player.setTexture('me_flex');
      this.player.setDisplaySize(46, 46);
      this.player.anims.play('me_flex_pump', true);
    } else {
      this.player.anims.play(`${this.playerSheetKey}_idle_down`, true);
      this.tweens.add({
        targets: this.player,
        scaleX: (34 / 48) * 1.22,
        scaleY: (46 / 64) * 0.88,
        duration: 140,
        yoyo: true,
        repeat: 2
      });
    }

    const starCount = peakHit ? 14 : 9;
    for (let i = 0; i < starCount; i++) {
      const ang = (Math.PI * 2 * i) / starCount;
      const sx = this.player.x + Math.cos(ang) * 8;
      const sy = this.player.y - 4 + Math.sin(ang) * 8;
      const spark = this.add.star(sx, sy, 4, 2, 5, peakHit ? 0xfde047 : 0x7dd3fc, 1).setDepth(38);
      this.tweens.add({
        targets: spark,
        x: sx + Math.cos(ang) * 26,
        y: sy + Math.sin(ang) * 26 - 10,
        alpha: 0,
        scale: 0.4,
        duration: 650,
        onComplete: () => spark.destroy()
      });
    }

    if (peakHit) {
      this.flexPeakHit = true;
      const pop = this.add
        .text(this.player.x, this.player.y - 30, 'PEAK FLEX! +65', {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fde047',
          stroke: '#1a1a2e',
          strokeThickness: 3
        })
        .setOrigin(0.5)
        .setDepth(60);
      this.tweens.add({ targets: pop, y: pop.y - 22, alpha: 0, duration: 750, onComplete: () => pop.destroy() });
    }

    const banter =
      this.flexStreak === 1
        ? CH3_BEACH_BANTER.flex
        : this.flexStreak === 2
          ? CH3_BEACH_BANTER.flex2
          : CH3_BEACH_BANTER.flex3;
    this.dialogue.showBanter(banter, 2600);

    this.refreshBeachWaterObjective();
    this.checkZone2Done();
    this.time.delayedCall(920, () => {
      if (this.player.scene) {
        this.player.anims.stop();
        this.player.setTexture(this.playerSheetKey, getIdleFrame('down'));
        this.player.setDisplaySize(34, 46);
      }
      this.isFlexing = false;
    });
  }

  private toggleHerPov(): void {
    const firstPov = !this.didPov;
    this.herPovOn = !this.herPovOn;
    this.didPov = true;
    this.activityGuard.markAction(this.time.now, 1);
    SoundFX.tap();

    const cam = this.cameras.main;
    if (this.herPovOn) {
      if (this.flexPeakHit) tryUnlockAchievement(this, 'ch3_peak_flex');
      this.povHudLabel.setVisible(true);
      this.povFallbackOverlay.setAlpha(0.32);
      if (cam.postFX) {
        this.povFxPixel = cam.postFX.addPixelate(26);
        this.povFxBlur = cam.postFX.addBlur(0, 2, 2, 1.4);
      }
      if (firstPov) {
        this.dialogue.showBanter(CH3_BEACH_BANTER.pov, 3000);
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
    this.refreshBeachWaterObjective();
    this.checkZone2Done();
  }

  private refreshBeachWaterObjective(): void {
    this.objectiveText.setText(
      `Shallow Surf: FLEX STREAK [${this.flexStreak}/3]  |  HER POV [${this.didPov ? '✓' : ' '}]`
    );
  }

  private checkZone2Done(): void {
    if (this.flexStreak >= 3 && this.didPov && this.beat === 'beach_water') {
      this.beat = 'intro';
      this.flexMeterGroup.setVisible(false);
      this.time.delayedCall(1200, () => {
        if (this.herPovOn) this.toggleHerPov();
        this.beachMarker.setVisible(false);
        this.controls.hide();
        this.dialogue.showSequence(CH3_BEACH_AFTER, () => {
          this.enterZone3SunsetShack();
        });
      });
    }
  }

  private enterZone3SunsetShack(): void {
    this.cameras.main.fadeOut(300, 26, 18, 22);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.beat = 'shack_stories';
      this.debugOverlay.setDebugVisible(false);

      if (this.textures.exists('shack_table_bg')) {
        this.bgImage.setTexture('shack_table_bg').setDisplaySize(640, 360);
      }

      // Position characters neatly on sides of the shack table so sunset & seafood platter stay unobstructed!
      this.gf.setPosition(184, 224).setFrame(getIdleFrame('right')).setDepth(26);
      this.player.setPosition(456, 228).setFrame(getIdleFrame('left')).setDepth(26);

      for (let i = 0; i < 18; i++) {
        const star = this.add
          .circle(Phaser.Math.Between(30, 610), Phaser.Math.Between(34, 140), 1.3, 0xfffbeb, 0)
          .setDepth(6);
        this.twilightStars.push(star);
      }

      this.setHeaderStatus('ZONE 3/3: SUNSET SHACK');
      this.objectiveText.setText('Tap all 4 Story Topic Pills below to share sunset stories!');
      this.buildShackStoryCards();

      this.cameras.main.fadeIn(300, 26, 18, 22);
      this.dialogue.showSequence(CH3_SHACK_INTRO, () => {
        this.shackUiContainer.setVisible(true);
      });
    });
  }

  private buildShackStoryCards(): void {
    // Compact bottom-docked 4-pill bar leaving the center sunset & food table completely clear
    this.shackUiContainer = this.add.container(0, 0).setDepth(750).setVisible(false);
    const barBg = this.add.rectangle(320, 332, 624, 46, 0x1a1a2e, 0.84).setStrokeStyle(2, 0xc89f68);
    this.shackUiContainer.add(barBg);

    const xs = [92, 244, 396, 548];
    CH3_SHACK_TOPICS.forEach((topic, idx) => {
      const bg = this.add
        .rectangle(xs[idx], 332, 144, 32, 0x3b2820, 0.96)
        .setStrokeStyle(2, 0xf4d58d)
        .setInteractive({ useHandCursor: true });
      const lbl = this.add
        .text(xs[idx], 332, topic.title, {
          fontFamily: 'Courier New, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#fff6e5',
          align: 'center',
          wordWrap: { width: 136 }
        })
        .setOrigin(0.5);

      bg.on('pointerdown', () => {
        if (this.shackBusy || this.beat !== 'shack_stories') return;
        this.playShackTopic(topic.id, idx);
      });

      this.topicCardBgs.push(bg);
      this.topicCardLabels.push(lbl);
      this.shackUiContainer.add([bg, lbl]);
    });
  }

  private playShackTopic(id: string, idx: number): void {
    const topic = CH3_SHACK_TOPICS[idx];
    this.shackBusy = true;
    this.shackUiContainer.setVisible(false);

    const beerKey = this.textures.exists('beer_mug') ? 'beer_mug' : 'keepsake_water_bottles';
    const mugL = this.add.image(286, 224, beerKey).setDisplaySize(24, 28).setDepth(45);
    const mugR = this.add.image(354, 224, beerKey).setDisplaySize(24, 28).setFlipX(true).setDepth(45);
    this.tweens.add({
      targets: mugL,
      x: 312,
      y: 214,
      angle: 14,
      duration: 240,
      yoyo: true,
      onComplete: () => mugL.destroy()
    });
    this.tweens.add({
      targets: mugR,
      x: 328,
      y: 214,
      angle: -14,
      duration: 240,
      yoyo: true,
      onYoyo: () => {
        SoundFX.sip();
        SoundFX.chime();
      },
      onComplete: () => mugR.destroy()
    });

    this.readTopics.add(id);
    this.topicCardBgs[idx].setFillStyle(0x1e293b, 0.85).setStrokeStyle(2, 0x22c55e);
    this.topicCardLabels[idx].setText(`✓ ${topic.title}`).setColor('#86efac');
    this.updateSkySunsetTint();

    this.dialogue.showSequence(topic.lines, () => {
      this.shackBusy = false;
      if (this.readTopics.size >= CH3_SHACK_TOPICS.length) {
        this.objectiveText.setText('Night fell and the sea salt feels sticky... shower time!');
        this.time.delayedCall(650, () => {
          this.dialogue.showSequence(CH3_SHOWER_SETUP, () => {
            this.startShackShowerMiniGame();
          });
        });
      } else {
        this.shackUiContainer.setVisible(true);
        this.objectiveText.setText(
          `Stories Shared (${this.readTopics.size}/4): Pick another topic below!`
        );
      }
    });
  }

  private updateSkySunsetTint(): void {
    const count = this.readTopics.size;
    const stages: Array<{ color: number; alpha: number; starAlpha: number }> = [
      { color: 0xf59e0b, alpha: 0, starAlpha: 0 },
      { color: 0xf97316, alpha: 0.14, starAlpha: 0 },
      { color: 0xf43f5e, alpha: 0.22, starAlpha: 0.15 },
      { color: 0x6d28d9, alpha: 0.30, starAlpha: 0.45 },
      { color: 0x1e1b4b, alpha: 0.42, starAlpha: 0.85 }
    ];
    const st = stages[Math.min(count, stages.length - 1)];
    this.skyTintOverlay.setFillStyle(st.color, st.alpha);
    for (const s of this.twilightStars) {
      s.setAlpha(st.starAlpha);
    }
  }

  private startShackShowerMiniGame(): void {
    this.beat = 'shower_game';
    this.shackUiContainer.setVisible(false);
    this.setHeaderStatus('EPILOGUE: 2 BISLERI BOTTLES');
    this.objectiveText.setText('POUR [B] on crusty SALT spots, then SCRUB [A] / Tap all 10 spots!');
    this.controls.setButtonLabels('SCRUB', 'POUR');
    this.controls.setShowB(true);
    this.controls.setShowDpad(true);
    this.controls.show();
    this.motion.calibrate();
    this.activityGuard.reset(this.time.now);

    this.waterLitres = 2.0;
    this.spotsRemaining = 10;
    this.firedBottleTwoBanter = false;
    this.firedHalfWaterBanter = false;
    this.firedLowWaterBanter = false;
    if (this.showerContainer) {
      this.showerContainer.destroy();
    }

    this.showerContainer = this.add.container(0, 0).setDepth(780);
    const dim = this.add.rectangle(320, 180, 640, 360, 0x0f172a, 0.74);
    const panel = this.add.rectangle(320, 174, 356, 232, 0x3b2820).setStrokeStyle(3, 0xf4d58d);

    const title = this.add
      .text(320, 78, 'EMERGENCY 2-BISLERI SHOWER!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);

    this.bottleBadge = this.add
      .text(320, 96, 'BOTTLE #1 ACTIVE  |  TAP SALT TO WET OR USE [B] POUR', {
        fontFamily: 'Courier New, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0.5);

    this.showerContainer.add([dim, panel, title, this.bottleBadge]);
    this.showerContainer.add(this.add.image(204, 120, 'keepsake_water_bottles').setDisplaySize(28, 28));

    const meterBg = this.add.rectangle(340, 120, 180, 16, 0x1e293b).setStrokeStyle(2, 0x93c5fd);
    this.waterMeterFill = this.add.rectangle(252, 120, 176, 10, 0x38bdf8).setOrigin(0, 0.5);
    this.waterText = this.add
      .text(436, 120, '2.00 L', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0, 0.5);

    const sandySprite = this.add
      .sprite(320, 206, this.playerSheetKey, getIdleFrame('down'))
      .setDisplaySize(84, 112);
    this.showerContainer.add([meterBg, this.waterMeterFill, this.waterText, sandySprite]);

    this.showerSpots = [];
    for (let i = 0; i < 10; i++) {
      const sx = 320 + Phaser.Math.Between(-36, 36);
      const sy = 206 + Phaser.Math.Between(-42, 42);
      const isSalt = i < 4;
      const ring = this.add
        .circle(sx, sy, 13, 0x000000, 0)
        .setStrokeStyle(2, isSalt ? 0xf8fafc : 0xfbbf24, isSalt ? 0.9 : 0);
      const spot = this.add
        .image(sx, sy, 'sand_spot')
        .setDisplaySize(24, 24)
        .setInteractive({ useHandCursor: true });
      if (isSalt) spot.setTint(0xe0f2fe);

      const entry: ShowerSpot = {
        sprite: spot,
        ring,
        kind: isSalt ? 'salt' : 'sand',
        wetted: !isSalt,
        cleaned: false
      };

      spot.on('pointerdown', () => this.interactShowerSpot(entry, isSalt && !entry.wetted));
      spot.on('pointerover', (pointer: Phaser.Input.Pointer) => {
        if (pointer.isDown) this.interactShowerSpot(entry, false);
      });

      this.showerSpots.push(entry);
      this.showerContainer.add([ring, spot]);
    }

    this.spongeCursor = this.add.rectangle(320, 206, 28, 28, 0xfef08a, 0.35).setStrokeStyle(2, 0xfde047);
    this.showerContainer.add(this.spongeCursor);
  }

  private spendWater(litres: number): void {
    this.waterLitres = Math.max(0, this.waterLitres - litres);
    const ratio = this.waterLitres / 2.0;
    this.waterMeterFill.width = 176 * ratio;
    this.waterMeterFill.setFillStyle(ratio <= 0.25 ? 0xef4444 : ratio <= 0.5 ? 0xfbbf24 : 0x38bdf8);
    this.waterText.setText(`${this.waterLitres.toFixed(2)} L`);

    if (!this.firedBottleTwoBanter && this.waterLitres <= 1.0) {
      this.firedBottleTwoBanter = true;
      this.bottleBadge.setText('BOTTLE #2 OPEN! RATION EVERY DROP!').setColor('#fde047');
      this.dialogue.showBanter(CH3_SHOWER_BANTER.bottleTwo, 2500);
    } else if (!this.firedHalfWaterBanter && this.waterLitres <= 0.85) {
      this.firedHalfWaterBanter = true;
      this.dialogue.showBanter(CH3_SHOWER_BANTER.halfWater, 2400);
    } else if (!this.firedLowWaterBanter && this.waterLitres <= 0.35) {
      this.firedLowWaterBanter = true;
      this.dialogue.showBanter(CH3_SHOWER_BANTER.lowWater, 2400);
    }
  }

  private interactShowerSpot(entry: ShowerSpot, forcePour: boolean): void {
    if (entry.cleaned || this.beat !== 'shower_game') return;
    this.activityGuard.markAction(this.time.now, 1);

    if (!entry.wetted) {
      if (!forcePour && !this.controls.isBDown()) {
        // First tap on a crusty salt patch wets it using a Bisleri splash
        entry.wetted = true;
        entry.sprite.clearTint();
        entry.ring.setStrokeStyle(2, 0x38bdf8, 0.9);
        this.spendWater(0.11);
        SoundFX.splash();
        this.spawnShowerPop(entry.sprite.x, entry.sprite.y, '*bisleri splash!*', '#38bdf8');
        if (this.waterLitres <= 0) this.finishChapter(false);
        return;
      }
      entry.wetted = true;
      entry.sprite.clearTint();
      entry.ring.setStrokeStyle(2, 0x38bdf8, 0.9);
      this.spendWater(0.1);
      SoundFX.splash();
      this.spawnShowerPop(entry.sprite.x, entry.sprite.y, '*wetted!*', '#38bdf8');
      if (this.waterLitres <= 0) this.finishChapter(false);
      return;
    }

    entry.cleaned = true;
    entry.sprite.setVisible(false);
    entry.ring.setVisible(false);
    this.spotsRemaining--;
    this.spendWater(0.06);
    SoundFX.splash();
    this.spawnShowerPop(entry.sprite.x, entry.sprite.y, '*scrub!*', '#86efac');

    if (this.spotsRemaining <= 0) {
      this.finishChapter(true);
    } else if (this.waterLitres <= 0) {
      this.finishChapter(false);
    }
  }

  private spawnShowerPop(x: number, y: number, label: string, color: string): void {
    const pop = this.add
      .text(x, y, label, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color
      })
      .setOrigin(0.5)
      .setDepth(800);
    this.tweens.add({ targets: pop, y: y - 20, alpha: 0, duration: 420, onComplete: () => pop.destroy() });
  }

  private finishChapter(allClean: boolean): void {
    if (!allClean && SaveManager.isProMode()) {
      this.beat = 'intro';
      this.controls.hide();
      this.dialogue.hideBanter();
      showMiniGameFailModal(this, {
        title: 'Out of Bisleri!',
        reason: 'You ran dry with salty spots left. Pro Mode demands 10/10 spotless before the bus!',
        statText: `${this.spotsRemaining} spots remaining | 0.00L left`,
        onRetry: () => this.startShackShowerMiniGame(),
        onSwitchToStory: () => this.startShackShowerMiniGame()
      });
      return;
    }

    this.beat = 'outro';
    this.controls.hide();
    this.dialogue.hideBanter();

    if (allClean && this.waterLitres >= 0.45) {
      tryUnlockAchievement(this, 'ch3_bisleri_frugal');
    } else if (!allClean) {
      tryUnlockAchievement(this, 'ch3_salty_boarder');
    }

    const wfScore = Number(this.registry.get('ch3WaterfallScore') ?? 180);
    const showerScore = (10 - this.spotsRemaining) * 25 + Math.round(this.waterLitres * 160);
    const totalScore = wfScore + this.flexScore + showerScore;
    const stars: 1 | 2 | 3 = !allClean ? 1 : this.waterLitres >= 0.45 ? 3 : 2;
    const rankLabel =
      stars === 3
        ? 'Bisleri Conservationist'
        : stars === 2
          ? 'Sunset Shack Survivor'
          : 'Salty Bus Boarder';

    this.dialogue.showSequence(CH3_DEBRIEF, () => {
      this.scene.start('PhotoRevealScene', {
        chapterId: 'ch3',
        usedAltEnding: !allClean,
        score: totalScore,
        stars,
        rankLabel,
        summaryStat: allClean
          ? `100% Clean! (${this.waterLitres.toFixed(2)}L Bisleri saved!)`
          : `Out of Bisleri! (${this.spotsRemaining} salty spots left)`
      });
    });
  }

  public update(time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.debugOverlay.updatePlayerPos(this.player.x, this.player.y);

    if (this.beat === 'beach_trek' || this.beat === 'beach_water') {
      const vec = this.controls.getVector();
      const speed = 135;

      if (!this.isFlexing) {
        if (Math.abs(vec.x) > 0.15 || Math.abs(vec.y) > 0.15) {
          this.activityGuard.markAction(time, 0.05);
        }
        const next = moveWithinZones(
          this.player.x,
          this.player.y,
          vec.x * speed * dt,
          vec.y * speed * dt,
          BEACH_WALKABLES
        );
        this.player.setPosition(next.x, next.y);
        this.playerDir = updateCharacterWalkState(this.player, this.playerSheetKey, vec.x, vec.y, this.playerDir);
      }

      const gfTargetX = Phaser.Math.Clamp(this.player.x - 42, 46, 282);
      const gfTargetY = Phaser.Math.Clamp(this.player.y - 14, 72, 245);
      const dxGf = gfTargetX - this.gf.x;
      const dyGf = gfTargetY - this.gf.y;
      const distGf = Math.hypot(dxGf, dyGf);
      if (distGf > 20) {
        const vx = (dxGf / distGf) * 90;
        const vy = (dyGf / distGf) * 90;
        this.gf.x += vx * dt;
        this.gf.y += vy * dt;
        this.gfDir = updateCharacterWalkState(this.gf, 'gf_walk', vx, vy, this.gfDir);
      } else {
        this.gfDir = updateCharacterWalkState(this.gf, 'gf_walk', 0, 0, 'right');
      }

      if (this.beat === 'beach_trek') {
        const curStop = TREK_STOP_TRIGGERS[this.trekStopIdx];
        if (curStop) {
          const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, curStop.x, curStop.y);
          if (d <= curStop.radius) {
            this.triggerNextTrekStop();
          }
        }
      } else if (this.beat === 'beach_water') {
        const distSurf = Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          SHORELINE_SURF_TRIGGER.x,
          SHORELINE_SURF_TRIGGER.y
        );
        const nearSurf = distSurf <= SHORELINE_SURF_TRIGGER.radius + 26 || this.player.x >= 295;

        if (this.controls.isADown() && nearSurf && !this.isFlexing) {
          this.flexCharging = true;
          this.activityGuard.markAction(time, 0.1);
          this.flexCharge += this.flexChargeDir * 1.45 * dt;
          if (this.flexCharge >= 1) {
            this.flexCharge = 1;
            this.flexChargeDir = -1;
          } else if (this.flexCharge <= 0) {
            this.flexCharge = 0;
            this.flexChargeDir = 1;
          }
        } else if (this.flexCharging) {
          this.flexCharging = false;
          this.playBeachFlexEffect(this.flexCharge);
          this.flexCharge = 0;
          this.flexChargeDir = 1;
        } else if (this.controls.consumeJustPressedA() && !nearSurf) {
          this.objectiveText.setText('Walk into the glowing shallow surf (Right) to FLEX!');
        }

        this.flexMeterFill.width = 168 * this.flexCharge;
        this.flexMeterFill.setFillStyle(
          this.flexCharge >= 0.56 && this.flexCharge <= 0.82 ? 0x22c55e : 0xfbbf24
        );

        if (this.controls.consumeJustPressedB()) {
          this.toggleHerPov();
        }
      }

      const idleQuip = this.activityGuard.pollIdleQuip(time);
      if (idleQuip && this.beat === 'beach_water') {
        this.dialogue.showBanter(idleQuip, 2200);
      }
      return;
    }

    if (this.beat === 'shower_game') {
      const vec = this.controls.getVector();
      const tilt = this.motion.getTiltVector();
      const moveX = Phaser.Math.Clamp(vec.x + tilt.x * 1.15, -1, 1);
      const moveY = Phaser.Math.Clamp(vec.y + tilt.y * 1.15, -1, 1);
      if (Math.abs(moveX) > 0.15 || Math.abs(moveY) > 0.15) {
        this.activityGuard.markAction(time, 0.04);
      }

      this.spongeCursor.x = Phaser.Math.Clamp(this.spongeCursor.x + moveX * 165 * dt, 265, 375);
      this.spongeCursor.y = Phaser.Math.Clamp(this.spongeCursor.y + moveY * 165 * dt, 152, 260);

      const pouring = this.controls.consumeJustPressedB();
      const scrubbing = this.controls.consumeJustPressedA();

      if (pouring) {
        let hitSalt = false;
        for (const spot of this.showerSpots) {
          if (
            !spot.cleaned &&
            !spot.wetted &&
            Phaser.Math.Distance.Between(this.spongeCursor.x, this.spongeCursor.y, spot.sprite.x, spot.sprite.y) < 32
          ) {
            this.interactShowerSpot(spot, true);
            hitSalt = true;
            break;
          }
        }
        if (!hitSalt) {
          this.activityGuard.markAction(time, 1);
          this.spendWater(0.08);
          SoundFX.splash();
          this.spawnShowerPop(this.spongeCursor.x, this.spongeCursor.y, '*splash!*', '#7dd3fc');
          if (this.waterLitres <= 0) this.finishChapter(false);
        }
      } else if (scrubbing) {
        for (const spot of this.showerSpots) {
          if (
            !spot.cleaned &&
            Phaser.Math.Distance.Between(this.spongeCursor.x, this.spongeCursor.y, spot.sprite.x, spot.sprite.y) < 30
          ) {
            this.interactShowerSpot(spot, false);
            break;
          }
        }
      }

      const idleQuip = this.activityGuard.pollIdleQuip(time);
      if (idleQuip) this.dialogue.showBanter(idleQuip, 2300);
    }
  }
}
