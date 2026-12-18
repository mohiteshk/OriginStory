import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
import {
  CH4_DEBRIEF,
  CH4_ENEMY_THOUGHTS,
  CH4_GET_OFF_LINE,
  CH4_MARATHAHALLI_CALLOUT,
  CH4_SETUP
} from '../data/dialogues';
import { getIdleFrame } from '../textures/CharacterAnimations';

interface RpgMove {
  label: string;
  desc: string;
  ultimate?: boolean;
}

export class Chapter4BusScene extends Phaser.Scene {
  private controls!: TouchControls;
  private dialogue!: DialogueSystem;
  private setHeaderStatus!: (s: string) => void;

  private highwayLights: Phaser.GameObjects.Rectangle[] = [];
  private meBusSprite!: Phaser.GameObjects.Sprite;
  private gfBusSprite!: Phaser.GameObjects.Sprite;
  private meSeatBaseX = 86;

  private bossSprite!: Phaser.GameObjects.Image;
  private bossHpFill!: Phaser.GameObjects.Rectangle;
  private bossHpText!: Phaser.GameObjects.Text;

  private courageFill!: Phaser.GameObjects.Rectangle;
  private courageText!: Phaser.GameObjects.Text;
  private stopBanner!: Phaser.GameObjects.Text;
  private battleLog!: Phaser.GameObjects.Text;

  private moveButtons: Phaser.GameObjects.Container[] = [];
  private moveBgs: Phaser.GameObjects.Rectangle[] = [];
  private moveLabels: Phaser.GameObjects.Text[] = [];
  private selectedMoveIdx = 0;

  private playerCourage = 100;
  private bossAnxiety = 100;
  private turnCount = 0;
  private marathahalliUnlocked = false;
  private usedPanicConfidence = false;
  private busy = true;
  private navCooldown = 0;

  private readonly stops = [
    'NH48 Highway (Sleepy)',
    'Dinner Stop (Skipped!)',
    'Outer Ring Rd (Approaching)',
    '★ MARATHAHALLI (1 Stop Early!) ★'
  ];

  constructor() {
    super({ key: 'Chapter4BusScene' });
  }

  public create(): void {
    this.playerCourage = 100;
    this.bossAnxiety = 100;
    this.turnCount = 0;
    this.marathahalliUnlocked = false;
    this.usedPanicConfidence = false;
    this.busy = true;
    this.selectedMoveIdx = 0;
    this.highwayLights = [];
    this.moveButtons = [];
    this.moveBgs = [];
    this.moveLabels = [];

    this.drawNightBusScene();

    const header = createChapterHeader(this, 'CH.4: THE MARATHAHALLI GAMBIT');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus('TURN 1 | STOP: NH48');

    this.createBattleHud();

    this.controls = new TouchControls(this, {
      aLabel: 'SELECT',
      showB: false,
      visible: false
    });
    this.dialogue = new DialogueSystem(this);

    this.cameras.main.fadeIn(250, 26, 26, 46);

    // Beat 1: Setup
    this.dialogue.showSequence(CH4_SETUP, () => {
      this.busy = false;
      this.controls.show();
      this.refreshMoves();
    });
  }

  private drawNightBusScene(): void {
    this.add.rectangle(320, 180, 640, 360, 0x0f172a);
    this.add.rectangle(320, 112, 592, 134, 0x020617).setStrokeStyle(4, 0x334155);

    for (let i = 0; i < 10; i++) {
      const lx = i * 70 + 20;
      const light = this.add.rectangle(lx, 74, 14, 6, 0xfde047, 0.75);
      this.highwayLights.push(light);
    }

    // Bus interior seats
    this.add.rectangle(320, 270, 640, 180, 0x1e1b4b);
    this.add.rectangle(104, 184, 112, 74, 0x312e81).setStrokeStyle(2, 0x4338ca);

    // Both walk sprites seated side-by-side in the bus cabin!
    this.meBusSprite = this.add
      .sprite(this.meSeatBaseX, 174, 'me_walk', getIdleFrame('down'))
      .setDisplaySize(36, 48)
      .setDepth(25);
    this.gfBusSprite = this.add
      .sprite(122, 174, 'gf_walk', getIdleFrame('down'))
      .setDisplaySize(36, 48)
      .setDepth(25);

    // Armrest bar in front of lower legs so they look seated
    this.add.rectangle(104, 200, 108, 18, 0x312e81).setStrokeStyle(1, 0x6366f1).setDepth(26);

    // Boss sprite: Your Own Overthinking
    this.bossSprite = this.add.image(444, 118, 'brain_boss').setDisplaySize(86, 76).setDepth(30);
    this.tweens.add({
      targets: this.bossSprite,
      y: 110,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut'
    });
  }

  private createBattleHud(): void {
    this.stopBanner = this.add
      .text(24, 42, `BUS STOP: ${this.stops[0]}`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#93c5fd',
        backgroundColor: '#1e293bee',
        padding: { x: 8, y: 4 }
      })
      .setDepth(50);

    this.add.rectangle(444, 52, 232, 38, 0x1e1b4b, 0.92).setStrokeStyle(2, 0xa78bfa).setDepth(45);
    this.bossHpText = this.add
      .text(336, 40, 'OVERTHINKING  100%', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#e9d5ff'
      })
      .setDepth(50);
    this.add.rectangle(444, 58, 210, 10, 0x312e81).setDepth(46);
    this.bossHpFill = this.add.rectangle(339, 58, 210, 8, 0xc084fc).setOrigin(0, 0.5).setDepth(47);

    this.add.rectangle(104, 236, 164, 38, 0x1e293b, 0.94).setStrokeStyle(2, 0x38bdf8).setDepth(45);
    this.courageText = this.add
      .text(28, 224, 'COURAGE: 100/100', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setDepth(50);
    this.add.rectangle(104, 242, 148, 10, 0x0f172a).setDepth(46);
    this.courageFill = this.add.rectangle(30, 242, 148, 8, 0x22c55e).setOrigin(0, 0.5).setDepth(47);

    this.add.rectangle(404, 224, 396, 52, 0x111827, 0.94).setStrokeStyle(2, 0xf4d58d).setDepth(45);
    this.battleLog = this.add
      .text(404, 224, 'Choose an action! Check the bus stop as Bangalore gets closer!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e5',
        align: 'center',
        wordWrap: { width: 376 }
      })
      .setOrigin(0.5)
      .setDepth(50);

    const coords = [
      { x: 256, y: 278 },
      { x: 438, y: 278 },
      { x: 256, y: 318 },
      { x: 438, y: 318 }
    ];

    coords.forEach((pos, idx) => {
      const container = this.add.container(pos.x, pos.y).setDepth(60);
      const bg = this.add.rectangle(0, 0, 174, 32, 0x2b213a).setStrokeStyle(2, 0xc89f68);
      const label = this.add
        .text(0, 0, '', {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fff6e5',
          align: 'center'
        })
        .setOrigin(0.5);

      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerdown', () => {
        if (this.busy) return;
        this.selectedMoveIdx = idx;
        this.highlightSelectedMove();
        this.executeSelectedMove();
      });

      container.add([bg, label]);
      this.moveButtons.push(container);
      this.moveBgs.push(bg);
      this.moveLabels.push(label);
    });
  }

  private getCurrentMoves(): RpgMove[] {
    return [
      { label: 'DEEP BREATH', desc: '+22 Courage, -20 Anxiety' },
      { label: 'OVERANALYZE', desc: 'Risky inner monologue!' },
      { label: 'Check Bus Stop', desc: 'Progress toward Bangalore!' },
      this.marathahalliUnlocked
        ? { label: 'Get Off Early & Ask Her Out', desc: 'ULTIMATE MOVE!', ultimate: true }
        : { label: 'ASK HER OUT (LOCKED)', desc: 'Reach Marathahalli first!' }
    ];
  }

  private refreshMoves(): void {
    const moves = this.getCurrentMoves();
    moves.forEach((m, idx) => {
      this.moveLabels[idx].setText(m.label);
      if (m.ultimate) {
        this.moveLabels[idx].setColor('#1a1a2e');
      } else if (idx === 3) {
        this.moveLabels[idx].setColor('#94a3b8');
      } else {
        this.moveLabels[idx].setColor('#fff6e5');
      }
    });
    this.highlightSelectedMove();
  }

  private highlightSelectedMove(): void {
    const moves = this.getCurrentMoves();
    this.moveBgs.forEach((bg, idx) => {
      const isUltimate = Boolean(moves[idx].ultimate);
      const selected = idx === this.selectedMoveIdx;
      if (isUltimate) {
        bg.setFillStyle(selected ? 0xfde047 : 0xfbbf24);
        bg.setStrokeStyle(selected ? 3 : 2, 0xfff6e5);
      } else {
        bg.setFillStyle(selected ? 0x4c1d95 : 0x2b213a);
        bg.setStrokeStyle(selected ? 3 : 2, selected ? 0xfde047 : 0xc89f68);
      }
    });
  }

  private updateMeters(): void {
    this.playerCourage = Phaser.Math.Clamp(this.playerCourage, 0, 100);
    this.bossAnxiety = Phaser.Math.Clamp(this.bossAnxiety, 0, 100);

    this.courageFill.width = 148 * (this.playerCourage / 100);
    this.courageFill.setFillStyle(this.playerCourage > 35 ? 0x22c55e : 0xf59e0b);
    this.courageText.setText(`COURAGE: ${this.playerCourage}/100`);

    this.bossHpFill.width = 210 * (this.bossAnxiety / 100);
    this.bossHpText.setText(`OVERTHINKING  ${this.bossAnxiety}%`);

    const stopIdx = Math.min(this.stops.length - 1, this.turnCount);
    this.stopBanner.setText(`BUS STOP: ${this.stops[stopIdx]}`);
    this.stopBanner.setColor(stopIdx >= 3 ? '#fde047' : '#93c5fd');
    this.setHeaderStatus(`TURN ${this.turnCount + 1} | ${stopIdx >= 3 ? 'MARATHAHALLI!' : 'ON BUS'}`);
  }

  private executeSelectedMove(): void {
    if (this.busy) return;
    const moves = this.getCurrentMoves();
    const move = moves[this.selectedMoveIdx];

    if (this.selectedMoveIdx === 3 && !this.marathahalliUnlocked) {
      SoundFX.bump();
      this.battleLog.setText('Not yet! Hold out or Check Bus Stop until Marathahalli!');
      return;
    }

    if (this.selectedMoveIdx === 3 && move.ultimate) {
      this.triggerUltimateVictory();
      return;
    }

    this.busy = true;
    SoundFX.tap();
    this.turnCount++;

    if (this.selectedMoveIdx === 0) {
      this.playerCourage = Math.min(100, this.playerCourage + 22);
      this.bossAnxiety = Math.max(15, this.bossAnxiety - 20);
      this.battleLog.setText('You took a Deep Breath! +22 Courage, Overthinking -20%!');
      SoundFX.chime();
    } else if (this.selectedMoveIdx === 1) {
      this.bossAnxiety = Math.max(10, this.bossAnxiety - 12);
      this.playerCourage = Math.max(12, this.playerCourage - 10);
      this.battleLog.setText('You replayed every joke from Gokarna in your head...');
    } else if (this.selectedMoveIdx === 2) {
      this.turnCount++;
      this.bossAnxiety = Math.max(15, this.bossAnxiety - 15);
      this.battleLog.setText(CH4_MARATHAHALLI_CALLOUT.text);
      if (this.turnCount >= 3) {
        this.dialogue.showBanter(CH4_MARATHAHALLI_CALLOUT, 3000);
      }
    }

    this.updateMeters();

    if (this.turnCount >= 3 && !this.marathahalliUnlocked) {
      this.marathahalliUnlocked = true;
    }

    this.time.delayedCall(1050, () => {
      this.runEnemyTurn();
    });
  }

  private runEnemyTurn(): void {
    const atkIdx = Math.min(CH4_ENEMY_THOUGHTS.length - 1, Math.max(0, this.turnCount - 1));
    const atk = CH4_ENEMY_THOUGHTS[atkIdx];
    SoundFX.hurt();
    this.cameras.main.shake(150, 0.008);
    this.playerCourage -= Phaser.Math.Between(22, 30);

    if (this.playerCourage <= 0) {
      this.playerCourage = 10;
      this.usedPanicConfidence = true;
      this.marathahalliUnlocked = true;
      this.battleLog.setText(`Overthinking: ${atk}\nPANIC-CONFIDENCE KICKED IN! Courage holds at 10!`);
    } else {
      this.battleLog.setText(`Overthinking:\n${atk}`);
    }

    this.updateMeters();

    this.time.delayedCall(1150, () => {
      if (this.marathahalliUnlocked) {
        SoundFX.alert();
        this.dialogue.showBanter(CH4_MARATHAHALLI_CALLOUT, 3000);
        this.battleLog.setText(
          'BUS STOP: MARATHAHALLI!\n★ Get Off Early & Ask Her Out ★ UNLOCKED!'
        );
        this.selectedMoveIdx = 3;
      }
      this.busy = false;
      this.refreshMoves();
    });
  }

  private triggerUltimateVictory(): void {
    this.busy = true;
    this.controls.hide();
    this.dialogue.hideBanter();
    SoundFX.chime();

    this.battleLog.setText(CH4_GET_OFF_LINE.text);
    this.bossAnxiety = 0;
    this.updateMeters();

    // Show them standing together at the Marathahalli bus stop after shattering the boss!
    this.cameras.main.flash(350, 255, 240, 200);
    this.tweens.add({
      targets: this.bossSprite,
      scale: 0.1,
      alpha: 0,
      angle: 360,
      duration: 600,
      ease: 'Back.In',
      onComplete: () => {
        // Marathahalli stop sign + duo standing together on curb
        const stopSign = this.add.rectangle(460, 128, 126, 26, 0x15803d).setStrokeStyle(2, 0xfff6e5).setDepth(35);
        const stopLbl = this.add
          .text(460, 128, 'MARATHAHALLI STOP', {
            fontFamily: 'Courier New, monospace',
            fontSize: '10px',
            fontStyle: 'bold',
            color: '#fff6e5'
          })
          .setOrigin(0.5)
          .setDepth(36);
        void [stopSign, stopLbl];

        this.meBusSprite.setPosition(442, 166).setDepth(36);
        this.gfBusSprite.setPosition(478, 166).setDepth(36);

        // Beat 3: Debrief
        this.dialogue.showSequence([CH4_GET_OFF_LINE, ...CH4_DEBRIEF], () => {
          this.scene.start('PhotoRevealScene', {
            chapterId: 'ch4',
            usedAltEnding: this.usedPanicConfidence,
            summaryStat: 'Boss Defeated: Your Own Overthinking (0% left!)'
          });
        });
      }
    });
  }

  public update(time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;

    for (const light of this.highwayLights) {
      light.x -= 190 * dt;
      if (light.x < 10) light.x = 630;
    }

    // Subtle nervous shake on Me while Courage is low
    if (this.playerCourage < 65 && this.bossAnxiety > 0) {
      this.meBusSprite.setX(this.meSeatBaseX + Math.sin(time * 0.045) * 1.2);
    } else if (this.bossAnxiety > 0) {
      this.meBusSprite.setX(this.meSeatBaseX);
    }

    if (this.busy) return;

    this.navCooldown = Math.max(0, this.navCooldown - dt);
    const vec = this.controls.getVector();
    if (this.navCooldown <= 0 && (Math.abs(vec.x) > 0.45 || Math.abs(vec.y) > 0.45)) {
      let col = this.selectedMoveIdx % 2;
      let row = Math.floor(this.selectedMoveIdx / 2);
      if (vec.x > 0.45) col = 1;
      else if (vec.x < -0.45) col = 0;
      if (vec.y > 0.45) row = 1;
      else if (vec.y < -0.45) row = 0;
      const next = row * 2 + col;
      if (next !== this.selectedMoveIdx) {
        this.selectedMoveIdx = next;
        SoundFX.tap();
        this.highlightSelectedMove();
        this.navCooldown = 0.18;
      }
    }

    if (this.controls.consumeJustPressedA()) {
      this.executeSelectedMove();
    }
  }
}
