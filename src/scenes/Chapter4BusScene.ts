import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem, type DialogueLine } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
import { ActivityGuard } from '../game/activityGuard';
import { SaveManager } from '../state/SaveManager';
import { tryUnlockAchievement } from '../ui/AchievementToast';
import { showMiniGameFailModal } from '../ui/MiniGameFailModal';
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

interface ChatOption {
  label: string;
  vibeDelta: number;
  anxietyDelta: number;
  courageDelta: number;
  reaction: DialogueLine[];
  logText: string;
}

interface BusChatPrompt {
  question: DialogueLine;
  options: ChatOption[];
}

const BUS_CHAT_PROMPTS: BusChatPrompt[] = [
  {
    question: {
      speaker: 'gf',
      expr: 'squint',
      text: "Wait—you went totally stiff when they started telling that chudail story. Are you scared of ghosts?"
    },
    options: [
      {
        label: 'Admit: "Okay yes, I hate horror!"',
        vibeDelta: 30,
        anxietyDelta: -22,
        courageDelta: 8,
        reaction: [
          {
            speaker: 'gf',
            expr: 'laugh',
            text: "Haha, seriously?! Noted—zero horror movies if we ever hang out!"
          }
        ],
        logText: 'Honesty win! +30% Vibe, Overthinking -22%!'
      },
      {
        label: 'Bluff: "Just picturing carrom!"',
        vibeDelta: 15,
        anxietyDelta: -28,
        courageDelta: -5,
        reaction: [
          {
            speaker: 'gf',
            expr: 'smirk',
            text: 'Sure, Water-Type. Because carrom is scarier than a chudail.'
          }
        ],
        logText: 'Smooth bluff! +15% Vibe, Overthinking -28%!'
      },
      {
        label: 'Panic: "Chudails hate rivers, right?"',
        vibeDelta: 20,
        anxietyDelta: -10,
        courageDelta: -12,
        reaction: [
          {
            speaker: 'gf',
            expr: 'happy',
            text: "Wait what?! Haha you're ridiculous, that actually broke the creepy vibe."
          }
        ],
        logText: 'Weirdly endearing panic! +20% Vibe!'
      }
    ]
  },
  {
    question: {
      speaker: 'gf',
      expr: 'uneasy',
      text: "Oof, that JEE hostel ghost story got super dark... are you actually doing okay over there?"
    },
    options: [
      {
        label: '"Yeah, just prefer happier vibes."',
        vibeDelta: 30,
        anxietyDelta: -24,
        courageDelta: 10,
        reaction: [
          {
            speaker: 'gf',
            expr: 'happy',
            text: "Same. Let's stick to Gokarna sunset memories instead of hostel ghosts."
          }
        ],
        logText: 'Good conversation! +30% Vibe, +10 Courage!'
      },
      {
        label: '"Tell me about your favorite trip moment!"',
        vibeDelta: 35,
        anxietyDelta: -20,
        courageDelta: 5,
        reaction: [
          {
            speaker: 'gf',
            expr: 'smirk',
            text: 'Definitely watching you fail to stay upright after three beers at carrom.'
          }
        ],
        logText: 'Topic switched smoothly! +35% Vibe!'
      },
      {
        label: '"I survived a 2-bottle shower, I fear nothing!"',
        vibeDelta: 15,
        anxietyDelta: -15,
        courageDelta: -8,
        reaction: [
          {
            speaker: 'gf',
            expr: 'laugh',
            text: 'Shh! Keep your voice down or the whole bus will hear about our Bisleri bath!'
          }
        ],
        logText: 'Made her laugh! +15% Vibe!'
      }
    ]
  },
  {
    question: {
      speaker: 'gf',
      expr: 'happy',
      text: "Dawn's almost here—ready to be back in Bangalore traffic instead of Kudle Beach?"
    },
    options: [
      {
        label: '"Only if we plan a Bangalore hangout!"',
        vibeDelta: 35,
        anxietyDelta: -28,
        courageDelta: 12,
        reaction: [
          {
            speaker: 'gf',
            expr: 'shy_surprised',
            text: 'Ooh, smooth setup... guess we should check when we are both free.'
          }
        ],
        logText: 'Mega Rapport! +35% Vibe, Overthinking -28%!'
      },
      {
        label: '"Still thinking about that sunset shack."',
        vibeDelta: 25,
        anxietyDelta: -20,
        courageDelta: 8,
        reaction: [
          {
            speaker: 'gf',
            expr: 'happy',
            text: 'Same. Easily the best evening of the whole trip.'
          }
        ],
        logText: 'Warm memory boost! +25% Vibe!'
      },
      {
        label: '"Traffic is less scary than chudails!"',
        vibeDelta: 20,
        anxietyDelta: -18,
        courageDelta: 0,
        reaction: [
          {
            speaker: 'gf',
            expr: 'laugh',
            text: 'Okay, I officially know your one weakness now: ghost stories!'
          }
        ],
        logText: 'She caught on! +20% Vibe!'
      }
    ]
  }
];

export class Chapter4BusScene extends Phaser.Scene {
  private controls!: TouchControls;
  private activityGuard!: ActivityGuard;
  private dialogue!: DialogueSystem;
  private setHeaderStatus!: (s: string) => void;

  private bgImage!: Phaser.GameObjects.Image;
  private meBusSprite!: Phaser.GameObjects.Sprite;
  private gfBusSprite!: Phaser.GameObjects.Sprite;
  private meSeatBaseX = 86;

  private bossSprite!: Phaser.GameObjects.Image;
  private bossHpFill!: Phaser.GameObjects.Rectangle;
  private bossHpText!: Phaser.GameObjects.Text;
  private bossIntentText!: Phaser.GameObjects.Text;

  private courageFill!: Phaser.GameObjects.Rectangle;
  private courageText!: Phaser.GameObjects.Text;
  private vibeFill!: Phaser.GameObjects.Rectangle;
  private vibeText!: Phaser.GameObjects.Text;

  private stopBanner!: Phaser.GameObjects.Text;
  private battleLog!: Phaser.GameObjects.Text;
  private battleHudGroup!: Phaser.GameObjects.Container;

  private moveButtons: Phaser.GameObjects.Container[] = [];
  private moveBgs: Phaser.GameObjects.Rectangle[] = [];
  private moveLabels: Phaser.GameObjects.Text[] = [];
  private selectedMoveIdx = 0;

  // Jackbox-style 3-choice bus chat overlay
  private chatModal!: Phaser.GameObjects.Container;
  private chatOptionBgs: Phaser.GameObjects.Rectangle[] = [];
  private chatOptionLabels: Phaser.GameObjects.Text[] = [];
  private activeChatPrompt?: BusChatPrompt;
  private chatIndex = 0;
  private chatOpen = false;
  private selectedChatIdx = 0;

  private playerCourage = 100;
  private vibeMeter = 20;
  private bossAnxiety = 100;
  private guarding = false;
  private turnCount = 0;
  private marathahalliUnlocked = false;
  private usedPanicConfidence = false;
  private busy = true;
  private navCooldown = 0;

  private readonly stops = [
    'NH48 Sleeper (Ghost Stories!)',
    'Dinner Stop (Skipped!)',
    'Outer Ring Rd (Pre-Dawn)',
    '★ MARATHAHALLI (Morning Stop!) ★'
  ];

  constructor() {
    super({ key: 'Chapter4BusScene' });
  }

  public create(): void {
    this.playerCourage = 100;
    this.vibeMeter = 20;
    this.bossAnxiety = 100;
    this.guarding = false;
    this.turnCount = 0;
    this.chatIndex = 0;
    this.chatOpen = false;
    this.selectedChatIdx = 0;
    this.marathahalliUnlocked = false;
    this.usedPanicConfidence = false;
    this.busy = true;
    this.selectedMoveIdx = 0;
    this.moveButtons = [];
    this.moveBgs = [];
    this.moveLabels = [];
    this.chatOptionBgs = [];
    this.chatOptionLabels = [];

    this.drawNightBusScene();

    const header = createChapterHeader(this, 'CH.4: THE MARATHAHALLI GAMBIT');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus('TURN 1 | NIGHT BUS');

    this.createBattleHud();
    this.createBusChatModal();

    this.controls = new TouchControls(this, {
      aLabel: 'SELECT',
      showB: false,
      visible: false
    });
    this.activityGuard = new ActivityGuard(
      [
        { speaker: 'gf', expr: 'squint', text: "Did that chudail story freeze you up? Say something!" },
        { speaker: 'me', expr: 'nervous', text: "Still thinking! Don't look at the back seats!" }
      ],
      6000,
      6500
    );
    this.dialogue = new DialogueSystem(this);

    this.cameras.main.fadeIn(250, 26, 26, 46);

    this.dialogue.showSequence(CH4_SETUP, () => {
      this.busy = false;
      this.activityGuard.reset(this.time.now);
      this.controls.show();
      this.refreshMoves();
      this.updateMeters();
    });
  }

  private drawNightBusScene(): void {
    if (this.textures.exists('night_bus_bg')) {
      this.bgImage = this.add.image(320, 180, 'night_bus_bg').setDisplaySize(640, 360).setDepth(0);
    } else {
      this.bgImage = this.add.image(320, 180, 'bus_coast_bg').setDisplaySize(640, 360).setTint(0x1e1b4b).setDepth(0);
    }

    this.meBusSprite = this.add
      .sprite(this.meSeatBaseX, 174, 'me_walk', getIdleFrame('down'))
      .setDisplaySize(36, 48)
      .setDepth(25);
    this.gfBusSprite = this.add
      .sprite(122, 174, 'gf_walk', getIdleFrame('down'))
      .setDisplaySize(36, 48)
      .setDepth(25);

    this.bossSprite = this.add.image(458, 124, 'brain_boss').setDisplaySize(90, 82).setDepth(30);
    this.tweens.add({
      targets: this.bossSprite,
      y: 114,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut'
    });
  }

  private createBattleHud(): void {
    this.battleHudGroup = this.add.container(0, 0).setDepth(45);

    this.stopBanner = this.add
      .text(20, 42, `BUS STOP: ${this.stops[0]}`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#93c5fd',
        backgroundColor: '#1e293bee',
        padding: { x: 8, y: 4 }
      })
      .setDepth(50);

    const bossBox = this.add.rectangle(458, 52, 238, 42, 0x1e1b4b, 0.92).setStrokeStyle(2, 0xa78bfa);
    this.bossHpText = this.add
      .text(348, 39, 'OVERTHINKING  100%', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#e9d5ff'
      });
    const bossTrack = this.add.rectangle(458, 54, 214, 9, 0x312e81);
    this.bossHpFill = this.add.rectangle(351, 54, 214, 7, 0xc084fc).setOrigin(0, 0.5);
    this.bossIntentText = this.add
      .text(458, 66, 'NEXT THOUGHT: Chudail Anxiety!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#fda4af'
      })
      .setOrigin(0.5);

    // Courage + Vibe / Rapport Panel
    const statBox = this.add.rectangle(104, 234, 172, 54, 0x1e293b, 0.94).setStrokeStyle(2, 0x38bdf8);
    this.courageText = this.add.text(26, 214, 'COURAGE: 100/100', {
      fontFamily: 'Courier New, monospace',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#bae6fd'
    });
    const cTrack = this.add.rectangle(104, 227, 152, 8, 0x0f172a);
    this.courageFill = this.add.rectangle(28, 227, 152, 6, 0x22c55e).setOrigin(0, 0.5);

    this.vibeText = this.add.text(26, 237, 'VIBE / RAPPORT: 20%', {
      fontFamily: 'Courier New, monospace',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#fde047'
    });
    const vTrack = this.add.rectangle(104, 250, 152, 8, 0x0f172a);
    this.vibeFill = this.add.rectangle(28, 250, 30, 6, 0xf472b6).setOrigin(0, 0.5);

    const logBox = this.add.rectangle(410, 226, 396, 48, 0x111827, 0.94).setStrokeStyle(2, 0xf4d58d);
    this.battleLog = this.add
      .text(410, 226, 'Talk to Her to raise Vibe, calm your nerves, and wait for Marathahalli!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        align: 'center',
        wordWrap: { width: 376 }
      })
      .setOrigin(0.5);

    this.battleHudGroup.add([
      this.stopBanner,
      bossBox,
      this.bossHpText,
      bossTrack,
      this.bossHpFill,
      this.bossIntentText,
      statBox,
      this.courageText,
      cTrack,
      this.courageFill,
      this.vibeText,
      vTrack,
      this.vibeFill,
      logBox,
      this.battleLog
    ]);

    const coords = [
      { x: 288, y: 278 },
      { x: 472, y: 278 },
      { x: 288, y: 318 },
      { x: 472, y: 318 }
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
        if (this.busy || this.chatOpen) return;
        this.selectedMoveIdx = idx;
        this.highlightSelectedMove();
        this.executeSelectedMove();
      });

      container.add([bg, label]);
      this.moveButtons.push(container);
      this.moveBgs.push(bg);
      this.moveLabels.push(label);
      this.battleHudGroup.add(container);
    });
  }

  private createBusChatModal(): void {
    this.chatModal = this.add.container(0, 0).setDepth(950).setVisible(false);
    const dim = this.add.rectangle(320, 180, 640, 360, 0x090d1a, 0.52);
    const title = this.add
      .text(320, 66, '★ HOW DO YOU REPLY ON THE BUS? ★', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047',
        backgroundColor: '#1a1a2eee',
        padding: { x: 10, y: 4 }
      })
      .setOrigin(0.5);
    this.chatModal.add([dim, title]);

    for (let i = 0; i < 3; i++) {
      const cy = 114 + i * 44;
      const bg = this.add
        .rectangle(320, cy, 380, 34, 0x2b213a, 0.96)
        .setStrokeStyle(2, 0xf4d58d)
        .setInteractive({ useHandCursor: true });
      const lbl = this.add
        .text(320, cy, '', {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fff6e5'
        })
        .setOrigin(0.5);

      const optIdx = i;
      bg.on('pointerdown', () => this.selectChatOption(optIdx));
      this.chatOptionBgs.push(bg);
      this.chatOptionLabels.push(lbl);
      this.chatModal.add([bg, lbl]);
    }
  }

  private getCurrentMoves(): RpgMove[] {
    return [
      { label: 'STEADY BREATH', desc: '+22 Courage, Brace next hit' },
      { label: 'GOKARNA FLASHBACK', desc: 'Convert Vibe into Boss DMG!' },
      { label: 'TALK TO HER', desc: 'Chat past the ghost stories!' },
      this.marathahalliUnlocked
        ? { label: 'GET OFF & ASK HER OUT ★', desc: 'MARATHAHALLI STOP!', ultimate: true }
        : { label: 'CHECK BUS STOP', desc: 'Advance toward Morning!' }
    ];
  }

  private refreshMoves(): void {
    const moves = this.getCurrentMoves();
    moves.forEach((m, idx) => {
      this.moveLabels[idx].setText(m.label);
      if (m.ultimate) {
        this.moveLabels[idx].setColor('#1a1a2e');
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
    this.vibeMeter = Phaser.Math.Clamp(this.vibeMeter, 0, 100);
    this.bossAnxiety = Phaser.Math.Clamp(this.bossAnxiety, 0, 100);

    this.courageFill.width = 152 * (this.playerCourage / 100);
    this.courageFill.setFillStyle(this.playerCourage > 35 ? 0x22c55e : 0xf59e0b);
    this.courageText.setText(`COURAGE: ${this.playerCourage}/100`);

    this.vibeFill.width = 152 * (this.vibeMeter / 100);
    this.vibeText.setText(`VIBE / RAPPORT: ${this.vibeMeter}%`);

    this.bossHpFill.width = 214 * (this.bossAnxiety / 100);
    this.bossHpText.setText(`OVERTHINKING  ${this.bossAnxiety}%`);

    const intents = [
      'NEXT: Chudail Shadow Panic!',
      'NEXT: JEE Hostel Dread!',
      'NEXT: Rejection Spiral!',
      'NEXT: Morning Deadline!'
    ];
    this.bossIntentText.setText(intents[this.turnCount % intents.length]);

    const stopIdx = Math.min(this.stops.length - 1, this.turnCount);
    this.stopBanner.setText(`BUS STOP: ${this.stops[stopIdx]}`);
    this.stopBanner.setColor(stopIdx >= 3 ? '#fde047' : '#93c5fd');
    this.setHeaderStatus(`TURN ${this.turnCount + 1} | ${stopIdx >= 3 ? 'MARATHAHALLI!' : 'ON BUS'}`);
  }

  private executeSelectedMove(): void {
    if (this.busy || this.chatOpen) return;
    this.activityGuard.markAction(this.time.now, 1);
    const moves = this.getCurrentMoves();
    const move = moves[this.selectedMoveIdx];

    if (this.selectedMoveIdx === 3 && move.ultimate) {
      this.triggerUltimateVictory();
      return;
    }

    if (this.selectedMoveIdx === 2) {
      this.openBusChatPrompt();
      return;
    }

    this.busy = true;
    SoundFX.tap();
    this.turnCount++;

    if (this.selectedMoveIdx === 0) {
      this.guarding = true;
      this.playerCourage = Math.min(100, this.playerCourage + 22);
      this.bossAnxiety = Math.max(10, this.bossAnxiety - 14);
      this.battleLog.setText('Deep Breath! +22 Courage & BRACED against ghost-story panic!');
      SoundFX.chime();
    } else if (this.selectedMoveIdx === 1) {
      const bonus = this.vibeMeter >= 30 ? 36 : 16;
      if (this.vibeMeter >= 30) this.vibeMeter -= 25;
      this.bossAnxiety = Math.max(0, this.bossAnxiety - bonus);
      this.battleLog.setText(
        bonus >= 30
          ? `Gokarna Flashback powered by Vibe! Overthinking -${bonus}%!`
          : `Thought of Gokarna sunset! Overthinking -${bonus}%!`
      );
      SoundFX.chime();
    } else if (this.selectedMoveIdx === 3) {
      this.turnCount++;
      this.bossAnxiety = Math.max(10, this.bossAnxiety - 12);
      this.battleLog.setText('You peeked past the curtains—dawn is breaking over Bangalore!');
    }

    this.updateMeters();
    if (this.turnCount >= 3 || this.bossAnxiety <= 15) {
      this.marathahalliUnlocked = true;
    }

    this.time.delayedCall(950, () => {
      this.runEnemyTurn();
    });
  }

  private openBusChatPrompt(): void {
    const prompt = BUS_CHAT_PROMPTS[this.chatIndex % BUS_CHAT_PROMPTS.length];
    this.chatIndex++;
    this.activeChatPrompt = prompt;
    this.busy = true;
    this.controls.hide();

    this.dialogue.showSequence([prompt.question], () => {
      this.chatOpen = true;
      this.selectedChatIdx = 0;
      prompt.options.forEach((opt, i) => {
        this.chatOptionLabels[i].setText(opt.label);
      });
      this.highlightChatOption();
      this.chatModal.setVisible(true);
      this.controls.show();
    });
  }

  private highlightChatOption(): void {
    this.chatOptionBgs.forEach((bg, idx) => {
      const sel = idx === this.selectedChatIdx;
      bg.setFillStyle(sel ? 0x4c1d95 : 0x2b213a, 0.96);
      bg.setStrokeStyle(sel ? 3 : 2, sel ? 0xfde047 : 0xc89f68);
    });
  }

  private selectChatOption(idx: number): void {
    if (!this.chatOpen || !this.activeChatPrompt) return;
    this.chatOpen = false;
    this.chatModal.setVisible(false);
    this.controls.hide();
    SoundFX.tap();
    this.activityGuard.markAction(this.time.now, 1);

    const opt = this.activeChatPrompt.options[idx];
    if (this.chatIndex === 1 && idx === 0 && opt.label.includes('hate horror')) {
      tryUnlockAchievement(this, 'ch4_ghost_honesty');
    }
    this.vibeMeter = Phaser.Math.Clamp(this.vibeMeter + opt.vibeDelta, 0, 100);
    this.bossAnxiety = Phaser.Math.Clamp(this.bossAnxiety + opt.anxietyDelta, 0, 100);
    this.playerCourage = Phaser.Math.Clamp(this.playerCourage + opt.courageDelta, 5, 100);
    this.turnCount++;
    this.battleLog.setText(opt.logText);
    this.updateMeters();

    if (this.turnCount >= 3 || this.bossAnxiety <= 15) {
      this.marathahalliUnlocked = true;
    }

    this.dialogue.showSequence(opt.reaction, () => {
      this.controls.show();
      this.runEnemyTurn();
    });
  }

  private runEnemyTurn(): void {
    const atkIdx = Math.min(CH4_ENEMY_THOUGHTS.length - 1, Math.max(0, this.turnCount - 1));
    const atk = CH4_ENEMY_THOUGHTS[atkIdx];
    SoundFX.hurt();
    this.cameras.main.shake(150, 0.008);
    let dmg = Phaser.Math.Between(18, 26);
    if (this.guarding) {
      dmg = Math.round(dmg * 0.45);
      this.guarding = false;
    }
    this.playerCourage -= dmg;

    if (this.playerCourage <= 0) {
      if (SaveManager.isProMode()) {
        this.playerCourage = 0;
        this.updateMeters();
        this.busy = true;
        this.controls.hide();
        showMiniGameFailModal(this, {
          title: 'Overthinking Won!',
          reason: 'Those sleeper-bus ghost stories drained your Courage to 0.',
          statText: `Vibe: ${this.vibeMeter}% | Turn ${this.turnCount}`,
          onRetry: () => this.scene.restart(),
          onSwitchToStory: () => this.scene.restart()
        });
        return;
      }
      this.playerCourage = 10;
      this.usedPanicConfidence = true;
      this.marathahalliUnlocked = true;
      tryUnlockAchievement(this, 'ch4_panic_conf');
      this.battleLog.setText(`Overthinking: ${atk}\nPANIC-CONFIDENCE KICKED IN! Courage holds at 10!`);
    } else {
      this.battleLog.setText(`Overthinking (-${dmg} Courage):\n${atk}`);
    }

    this.updateMeters();

    this.time.delayedCall(1050, () => {
      if (this.marathahalliUnlocked) {
        SoundFX.alert();
        this.dialogue.showBanter(CH4_MARATHAHALLI_CALLOUT, 3000);
        this.battleLog.setText(
          'MORNING STOP: MARATHAHALLI!\n★ GET OFF & ASK HER OUT ★ UNLOCKED!'
        );
        this.selectedMoveIdx = 3;
      }
      this.busy = false;
      this.activityGuard.reset(this.time.now);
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

    this.cameras.main.flash(320, 255, 240, 200);
    this.tweens.add({
      targets: this.bossSprite,
      scale: 0.1,
      alpha: 0,
      angle: 360,
      duration: 550,
      ease: 'Back.In',
      onComplete: () => {
        // Transition out of the overnight bus onto the early-morning Marathahalli bus stop!
        this.cameras.main.fadeOut(320, 240, 236, 220);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.battleHudGroup.setVisible(false);
          this.bossSprite.setVisible(false);

          if (this.textures.exists('marathahalli_stop_bg')) {
            this.bgImage.setTexture('marathahalli_stop_bg').setDisplaySize(640, 360).clearTint();
          }

          this.setHeaderStatus('MARATHAHALLI STOP (MORNING)');
          this.meBusSprite.setPosition(388, 222).setDepth(36);
          this.gfBusSprite.setPosition(344, 222).setDepth(36);

          this.cameras.main.fadeIn(320, 240, 236, 220);

          const score = 150 + this.vibeMeter * 2 + this.playerCourage;
          if (!this.usedPanicConfidence && this.vibeMeter >= 85) {
            tryUnlockAchievement(this, 'ch4_max_vibe');
          }
          if (this.playerCourage >= 80) {
            tryUnlockAchievement(this, 'ch4_no_chudail');
          }
          const stars: 1 | 2 | 3 =
            !this.usedPanicConfidence && this.vibeMeter >= 65 ? 3 : this.vibeMeter >= 35 ? 2 : 1;
          const rankLabel =
            stars === 3
              ? 'Smooth Morning Operator'
              : stars === 2
                ? 'Marathahalli Gambler'
                : 'Panic-Confidence Legend';

          this.dialogue.showSequence([CH4_GET_OFF_LINE, ...CH4_DEBRIEF], () => {
            this.scene.start('PhotoRevealScene', {
              chapterId: 'ch4',
              usedAltEnding: this.usedPanicConfidence,
              score,
              stars,
              rankLabel,
              summaryStat: `Vibe: ${this.vibeMeter}% | Courage: ${this.playerCourage}/100 | Overthinking: 0%`
            });
          });
        });
      }
    });
  }

  public update(time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;

    if (this.playerCourage < 65 && this.bossAnxiety > 0) {
      this.meBusSprite.setX(this.meSeatBaseX + Math.sin(time * 0.045) * 1.2);
    } else if (this.bossAnxiety > 0) {
      this.meBusSprite.setX(this.meSeatBaseX);
    }

    if (this.chatOpen) {
      this.navCooldown = Math.max(0, this.navCooldown - dt);
      const vec = this.controls.getVector();
      if (this.navCooldown <= 0 && Math.abs(vec.y) > 0.45) {
        this.selectedChatIdx = Phaser.Math.Clamp(
          this.selectedChatIdx + (vec.y > 0 ? 1 : -1),
          0,
          2
        );
        SoundFX.tap();
        this.highlightChatOption();
        this.navCooldown = 0.18;
      }
      if (this.controls.consumeJustPressedA()) {
        this.selectChatOption(this.selectedChatIdx);
      }
      return;
    }

    if (this.busy) return;

    this.navCooldown = Math.max(0, this.navCooldown - dt);
    const vec = this.controls.getVector();
    if (this.navCooldown <= 0 && (Math.abs(vec.x) > 0.45 || Math.abs(vec.y) > 0.45)) {
      this.activityGuard.markAction(time, 0.2);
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

    const idleQuip = this.activityGuard.pollIdleQuip(time);
    if (idleQuip) this.dialogue.showBanter(idleQuip, 2300);
  }
}
