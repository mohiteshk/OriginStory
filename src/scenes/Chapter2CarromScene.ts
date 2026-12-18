import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
import { CH2_BANTER, CH2_DEBRIEF, CH2_SETUP } from '../data/dialogues';
import { SPEAKER_GF, SPEAKER_ME } from '../data/characters';
import { getIdleFrame } from '../textures/CharacterAnimations';

interface CoinObj {
  sprite: Phaser.Physics.Arcade.Image;
  kind: 'white' | 'black' | 'queen';
  pocketed: boolean;
}

type TurnPhase = 'dialogue' | 'player_aim' | 'player_shot' | 'ai_aim' | 'ai_shot' | 'finished';

export class Chapter2CarromScene extends Phaser.Scene {
  private controls!: TouchControls;
  private dialogue!: DialogueSystem;
  private setHeaderStatus!: (s: string) => void;

  private striker!: Phaser.Physics.Arcade.Image;
  private coins: CoinObj[] = [];
  private aimGraphics!: Phaser.GameObjects.Graphics;

  private meSprite!: Phaser.GameObjects.Sprite;
  private gfSprite!: Phaser.GameObjects.Sprite;
  private meBasePos = { x: 94, y: 238 };
  private gfBasePos = { x: 546, y: 238 };

  private phase: TurnPhase = 'dialogue';
  private round = 1;
  private readonly maxRounds = 3;

  private playerScore = 0;
  private gfScore = 0;
  private beerSips = 0;
  private aimAngle = -Math.PI / 2;
  private shotTimer = 0;
  private pocketedThisShot = 0;
  private firedLateBanter = false;

  // Board bounds (inner playable surface)
  private readonly bx = 320;
  private readonly by = 186;
  private readonly halfBoard = 112;
  private pockets: { x: number; y: number }[] = [];

  private scoreLabel!: Phaser.GameObjects.Text;
  private beerLabel!: Phaser.GameObjects.Text;
  private beerBtn!: Phaser.GameObjects.Container;
  private hintText!: Phaser.GameObjects.Text;

  private dragStart?: { x: number; y: number };
  private isDraggingAim = false;

  constructor() {
    super({ key: 'Chapter2CarromScene' });
  }

  public create(): void {
    this.phase = 'dialogue';
    this.round = 1;
    this.playerScore = 0;
    this.gfScore = 0;
    this.beerSips = 0;
    this.aimAngle = -Math.PI / 2;
    this.pocketedThisShot = 0;
    this.firedLateBanter = false;
    this.coins = [];
    this.isDraggingAim = false;

    this.drawHomestayBackdrop();
    this.drawCarromBoard();
    this.createCharacterSprites();

    this.aimGraphics = this.add.graphics().setDepth(45);

    this.striker = this.physics.add
      .image(this.bx, this.by + 74, 'carrom_striker')
      .setDisplaySize(22, 22)
      .setDepth(50);
    this.striker.setCircle(this.striker.width * 0.5);
    this.striker.setBounce(0.86);
    this.striker.setDamping(true);
    this.striker.setDrag(0.18);
    this.striker.setMaxVelocity(560);

    this.spawnCoins();
    this.setupCollisions();

    const header = createChapterHeader(this, 'CH.2: THE CARROM SHARK');
    this.setHeaderStatus = header.setStatus;
    this.updateHeaderStatus();

    this.createSidePanels();

    this.controls = new TouchControls(this, {
      aLabel: 'FLICK',
      bLabel: 'BEER',
      showB: true,
      visible: false
    });
    this.dialogue = new DialogueSystem(this);

    this.setupBoardPointerDrag();
    this.cameras.main.fadeIn(250, 26, 26, 46);

    // Beat 1: Setup
    this.dialogue.showSequence(CH2_SETUP, () => {
      this.startPlayerTurn();
    });
  }

  private drawHomestayBackdrop(): void {
    this.add.rectangle(320, 180, 640, 360, 0x2e1b12);
    const g = this.add.graphics();
    g.fillStyle(0x3f2417, 1);
    for (let x = 0; x < 640; x += 64) {
      g.fillRect(x, 0, 60, 360);
    }
  }

  private createCharacterSprites(): void {
    // Wooden stools & both walk sprites flanking the carrom table
    this.add.ellipse(this.meBasePos.x, this.meBasePos.y + 24, 34, 12, 0x1a0e07, 0.7).setDepth(20);
    this.add.ellipse(this.gfBasePos.x, this.gfBasePos.y + 24, 34, 12, 0x1a0e07, 0.7).setDepth(20);

    this.meSprite = this.add
      .sprite(this.meBasePos.x, this.meBasePos.y, 'me_walk', getIdleFrame('right'))
      .setDisplaySize(42, 56)
      .setDepth(30);
    this.gfSprite = this.add
      .sprite(this.gfBasePos.x, this.gfBasePos.y, 'gf_walk', getIdleFrame('left'))
      .setDisplaySize(42, 56)
      .setDepth(30);

    this.add
      .text(this.meBasePos.x, this.meBasePos.y + 34, SPEAKER_ME.toUpperCase(), {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#93c5fd',
        backgroundColor: '#1a1a2ecc',
        padding: { x: 4, y: 1 }
      })
      .setOrigin(0.5)
      .setDepth(32);

    this.add
      .text(this.gfBasePos.x, this.gfBasePos.y + 34, SPEAKER_GF.toUpperCase(), {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fda4af',
        backgroundColor: '#1a1a2ecc',
        padding: { x: 4, y: 1 }
      })
      .setOrigin(0.5)
      .setDepth(32);
  }

  private drawCarromBoard(): void {
    const g = this.add.graphics();
    const outer = this.halfBoard + 18;
    g.fillStyle(0x5c2e14, 1);
    g.fillRoundedRect(this.bx - outer, this.by - outer, outer * 2, outer * 2, 10);
    g.lineStyle(3, 0x2b1206, 1);
    g.strokeRoundedRect(this.bx - outer, this.by - outer, outer * 2, outer * 2, 10);

    g.fillStyle(0xf8e3b8, 1);
    g.fillRect(this.bx - this.halfBoard, this.by - this.halfBoard, this.halfBoard * 2, this.halfBoard * 2);
    g.lineStyle(2, 0x92400e, 1);
    g.strokeRect(this.bx - this.halfBoard, this.by - this.halfBoard, this.halfBoard * 2, this.halfBoard * 2);

    g.lineStyle(2, 0xdc2626, 0.7);
    g.strokeCircle(this.bx, this.by, 28);
    g.strokeCircle(this.bx, this.by, 8);

    g.lineStyle(2, 0x78350f, 0.65);
    g.strokeRoundedRect(this.bx - 74, this.by + 68, 148, 12, 6);
    g.strokeRoundedRect(this.bx - 74, this.by - 80, 148, 12, 6);

    const pOff = this.halfBoard - 11;
    this.pockets = [
      { x: this.bx - pOff, y: this.by - pOff },
      { x: this.bx + pOff, y: this.by - pOff },
      { x: this.bx - pOff, y: this.by + pOff },
      { x: this.bx + pOff, y: this.by + pOff }
    ];
    for (const p of this.pockets) {
      g.fillStyle(0x111827, 1);
      g.fillCircle(p.x, p.y, 12);
      g.lineStyle(2, 0x78350f, 0.9);
      g.strokeCircle(p.x, p.y, 12);
    }
  }

  private createSidePanels(): void {
    this.add.rectangle(94, 114, 148, 112, 0x1a1a2e, 0.85).setStrokeStyle(2, 0xf4d58d);
    this.add
      .text(94, 72, 'SCOREBOARD', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5);

    this.scoreLabel = this.add
      .text(94, 118, `${SPEAKER_ME.toUpperCase()}: 0\n${SPEAKER_GF.toUpperCase()}: 0\n\nROUND: 1/3`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e5',
        align: 'center',
        lineSpacing: 4
      })
      .setOrigin(0.5);

    this.add.rectangle(546, 114, 148, 112, 0x1a1a2e, 0.85).setStrokeStyle(2, 0xfbbf24);
    this.beerBtn = this.add.container(546, 94);
    const mug = this.add.image(-36, 0, 'beer_mug').setDisplaySize(26, 28);
    const btnTxt = this.add
      .text(14, 0, 'SIP BEER\n(B Key)', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047',
        align: 'center'
      })
      .setOrigin(0.5);
    const hitArea = this.add.rectangle(0, 0, 134, 42, 0xfbbf24, 0.14).setStrokeStyle(1, 0xfbbf24);
    hitArea.setInteractive({ useHandCursor: true });
    hitArea.on('pointerdown', () => {
      if (this.phase === 'player_aim') {
        this.sipBeer();
      }
    });
    this.beerBtn.add([hitArea, mug, btnTxt]);

    this.beerLabel = this.add
      .text(546, 142, 'Sips: 0\nAim: Steady', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        color: '#a7f3d0',
        align: 'center'
      })
      .setOrigin(0.5);

    this.hintText = this.add
      .text(320, 42, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047',
        backgroundColor: '#1a1a2ecc',
        padding: { x: 8, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(200);
  }

  private spawnCoins(): void {
    const layout: Array<{ dx: number; dy: number; kind: CoinObj['kind'] }> = [
      { dx: 0, dy: 0, kind: 'queen' },
      { dx: 0, dy: -20, kind: 'white' },
      { dx: 18, dy: -10, kind: 'black' },
      { dx: 18, dy: 10, kind: 'white' },
      { dx: 0, dy: 20, kind: 'black' },
      { dx: -18, dy: 10, kind: 'white' },
      { dx: -18, dy: -10, kind: 'black' },
      { dx: -10, dy: -28, kind: 'black' },
      { dx: 10, dy: 28, kind: 'white' }
    ];

    for (const item of layout) {
      const tex =
        item.kind === 'queen' ? 'coin_queen' : item.kind === 'white' ? 'coin_white' : 'coin_black';
      const sprite = this.physics.add
        .image(this.bx + item.dx, this.by + item.dy, tex)
        .setDisplaySize(16, 16)
        .setDepth(48);
      sprite.setCircle(sprite.width * 0.5);
      sprite.setBounce(0.85);
      sprite.setDamping(true);
      sprite.setDrag(0.2);
      sprite.setMaxVelocity(520);
      this.coins.push({ sprite, kind: item.kind, pocketed: false });
    }
  }

  private setupCollisions(): void {
    const activeCoins = this.coins.map((c) => c.sprite);
    this.physics.add.collider(this.striker, activeCoins, () => {
      SoundFX.clack();
    });
    this.physics.add.collider(activeCoins, activeCoins, () => {
      SoundFX.clack();
    });
  }

  private setupBoardPointerDrag(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const cam = this.cameras.main;
      const hudX = pointer.x / cam.zoomX;
      const hudY = pointer.y / cam.zoomY;
      if (this.phase !== 'player_aim' || this.controls.isPointOverControls(hudX, hudY)) return;
      const wp = cam.getWorldPoint(pointer.x, pointer.y);
      if (
        Math.abs(wp.x - this.bx) <= this.halfBoard + 10 &&
        Math.abs(wp.y - this.by) <= this.halfBoard + 10
      ) {
        this.isDraggingAim = true;
        this.dragStart = { x: wp.x, y: wp.y };
        if (wp.y > this.by + 45) {
          this.striker.x = Phaser.Math.Clamp(wp.x, this.bx - 70, this.bx + 70);
        }
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isDraggingAim || !this.dragStart || this.phase !== 'player_aim') return;
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const dx = this.striker.x - wp.x;
      const dy = this.striker.y - wp.y;
      if (Math.hypot(dx, dy) > 8) {
        this.aimAngle = Math.atan2(dy, dx);
      }
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!this.isDraggingAim || !this.dragStart || this.phase !== 'player_aim') {
        this.isDraggingAim = false;
        return;
      }
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const dist = Phaser.Math.Distance.Between(this.striker.x, this.striker.y, wp.x, wp.y);
      this.isDraggingAim = false;
      if (dist > 16) {
        this.firePlayerStriker(Phaser.Math.Clamp(dist * 4.5, 220, 480));
      }
    });
  }

  private sipBeer(): void {
    this.beerSips = Math.min(5, this.beerSips + 1);
    SoundFX.sip();
    const msgs = [
      'Aim: Mildly Optimistic',
      'Aim: Cozy Wobble',
      'Aim: Confidence +50%',
      'Aim: Physics Optional',
      'Aim: Double Vision!'
    ];
    this.beerLabel.setText(`Sips: ${this.beerSips}\n${msgs[this.beerSips - 1]}`);
    this.beerLabel.setColor(this.beerSips >= 3 ? '#fca5a5' : '#fde047');
    this.hintText.setText('*Glug!* Board tilt increased!');
    this.dialogue.showBanter(CH2_BANTER.beerSip, 2800);
  }

  private startPlayerTurn(): void {
    this.phase = 'player_aim';
    this.pocketedThisShot = 0;
    this.controls.show();
    this.striker.setVelocity(0, 0);
    this.striker.setPosition(this.bx, this.by + 74);
    this.striker.setVisible(true);
    this.aimAngle = -Math.PI / 2;
    this.hintText.setText('YOUR TURN: Aim & Press A (or Drag Board) to Flick!');
    this.updateScoreDisplay();

    if (this.round >= 3 && !this.firedLateBanter) {
      this.firedLateBanter = true;
      this.dialogue.showBanter(CH2_BANTER.lateMatch, 3200);
    }
  }

  private firePlayerStriker(speed = 410): void {
    const wobbleOffset = Math.sin(this.time.now * 0.005) * (this.beerSips * 0.075);
    const finalAngle = this.aimAngle + wobbleOffset;
    this.striker.setVelocity(Math.cos(finalAngle) * speed, Math.sin(finalAngle) * speed);
    this.phase = 'player_shot';
    this.pocketedThisShot = 0;
    this.shotTimer = 2.6;
    this.aimGraphics.clear();
    SoundFX.clack();
    this.hintText.setText('Striker away!');

    // Quick step lean on Me sprite
    this.tweens.add({
      targets: this.meSprite,
      x: this.meBasePos.x + 8,
      duration: 120,
      yoyo: true
    });
  }

  private startAiTurn(): void {
    const remaining = this.coins.filter((c) => !c.pocketed);
    if (remaining.length === 0) {
      this.endMatch();
      return;
    }

    this.phase = 'ai_aim';
    this.pocketedThisShot = 0;
    this.controls.hide();
    this.striker.setVelocity(0, 0);
    this.striker.setPosition(this.bx + Phaser.Math.Between(-45, 45), this.by - 74);
    this.striker.setVisible(true);
    this.hintText.setText('HER TURN: Beer in one hand, striker in the other...');

    const targetCoin = Phaser.Utils.Array.GetRandom(remaining);
    const nearestPocket = this.pockets.reduce((best, p) =>
      Phaser.Math.Distance.Between(targetCoin.sprite.x, targetCoin.sprite.y, p.x, p.y) <
      Phaser.Math.Distance.Between(targetCoin.sprite.x, targetCoin.sprite.y, best.x, best.y)
        ? p
        : best
    );

    const toPocketAngle = Phaser.Math.Angle.Between(
      targetCoin.sprite.x,
      targetCoin.sprite.y,
      nearestPocket.x,
      nearestPocket.y
    );
    const impactX = targetCoin.sprite.x - Math.cos(toPocketAngle) * 16;
    const impactY = targetCoin.sprite.y - Math.sin(toPocketAngle) * 16;
    const shotAngle = Phaser.Math.Angle.Between(this.striker.x, this.striker.y, impactX, impactY);

    this.time.delayedCall(700, () => {
      if (this.phase !== 'ai_aim') return;
      SoundFX.clack();
      this.tweens.add({
        targets: this.gfSprite,
        x: this.gfBasePos.x - 8,
        duration: 120,
        yoyo: true
      });
      this.striker.setVelocity(Math.cos(shotAngle) * 470, Math.sin(shotAngle) * 470);
      this.phase = 'ai_shot';
      this.shotTimer = 2.4;

      // Carrom Shark assist if needed
      this.time.delayedCall(950, () => {
        if (this.phase !== 'ai_shot') return;
        const stillLeft = this.coins.filter((c) => !c.pocketed);
        if (stillLeft.length > 0 && Math.random() < 0.78) {
          const victim = stillLeft[0];
          const p = this.pockets[0];
          const a = Phaser.Math.Angle.Between(victim.sprite.x, victim.sprite.y, p.x, p.y);
          victim.sprite.setVelocity(Math.cos(a) * 320, Math.sin(a) * 320);
        }
      });
    });
  }

  private updateScoreDisplay(): void {
    this.scoreLabel.setText(
      `${SPEAKER_ME.toUpperCase()}: ${this.playerScore}\n${SPEAKER_GF.toUpperCase()}: ${this.gfScore}\n\nROUND: ${Math.min(this.round, this.maxRounds)}/${this.maxRounds}`
    );
    this.updateHeaderStatus();
  }

  private updateHeaderStatus(): void {
    this.setHeaderStatus(
      `${SPEAKER_ME.toUpperCase()} ${this.playerScore} - ${this.gfScore} ${SPEAKER_GF.toUpperCase()} | RND ${Math.min(this.round, this.maxRounds)}/${this.maxRounds}`
    );
  }

  public update(time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;

    // Beer wobble effect on main camera + subtle sway on Me sprite
    if (this.beerSips > 0 && this.phase !== 'finished') {
      const intensity = this.beerSips * 0.008;
      this.cameras.main.setRotation(Math.sin(time * 0.0028) * intensity);
      this.cameras.main.setScroll(
        Math.cos(time * 0.0035) * this.beerSips * 1.3,
        Math.sin(time * 0.0042) * this.beerSips * 1.0
      );
      this.meSprite.setRotation(Math.sin(time * 0.004) * this.beerSips * 0.04);
    } else {
      this.cameras.main.setRotation(0);
      this.cameras.main.setScroll(0, 0);
      this.meSprite.setRotation(0);
    }

    this.constrainBodyToBoard(this.striker, 11);
    for (const c of this.coins) {
      if (!c.pocketed) {
        this.constrainBodyToBoard(c.sprite, 8);
        this.checkPocket(c);
      }
    }

    if (this.phase === 'player_aim') {
      const vec = this.controls.getVector();
      this.striker.x = Phaser.Math.Clamp(this.striker.x + vec.x * 135 * dt, this.bx - 70, this.bx + 70);
      this.aimAngle = Phaser.Math.Clamp(this.aimAngle + vec.y * 1.9 * dt, -Math.PI + 0.25, -0.25);

      if (this.controls.consumeJustPressedB()) {
        this.sipBeer();
      }
      if (this.controls.consumeJustPressedA()) {
        this.firePlayerStriker(420);
      } else {
        this.drawAimLine(time);
      }
    } else if (this.phase === 'player_shot' || this.phase === 'ai_shot') {
      this.shotTimer -= dt;
      const strikerSpeed = this.striker.body ? this.striker.body.velocity.length() : 0;
      const coinsMoving = this.coins.some(
        (c) => !c.pocketed && c.sprite.body && c.sprite.body.velocity.length() > 14
      );

      if (this.shotTimer <= 0 || (this.shotTimer < 2.1 && strikerSpeed < 14 && !coinsMoving)) {
        this.striker.setVelocity(0, 0);
        for (const c of this.coins) {
          if (!c.pocketed) c.sprite.setVelocity(0, 0);
        }

        const remaining = this.coins.filter((c) => !c.pocketed).length;
        if (remaining === 0) {
          this.endMatch();
          return;
        }

        if (this.phase === 'player_shot') {
          if (this.pocketedThisShot === 0) {
            this.dialogue.showBanter(CH2_BANTER.playerMiss, 2400);
          } else {
            this.dialogue.showBanter(
              this.round === 1 ? CH2_BANTER.playerHitMe : CH2_BANTER.playerHitGf,
              2400
            );
          }
          this.startAiTurn();
        } else {
          if (this.round >= this.maxRounds) {
            this.endMatch();
          } else {
            this.round++;
            this.startPlayerTurn();
          }
        }
      }
    }
  }

  private drawAimLine(time: number): void {
    this.aimGraphics.clear();
    const drift = Math.sin(time * 0.005) * (this.beerSips * 0.075);
    const angle = this.aimAngle + drift;

    this.aimGraphics.lineStyle(2, 0xe84a5f, 0.9);
    for (let d = 18; d <= 90; d += 12) {
      const px = this.striker.x + Math.cos(angle) * d;
      const py = this.striker.y + Math.sin(angle) * d;
      this.aimGraphics.fillStyle(0xe84a5f, 0.9);
      this.aimGraphics.fillCircle(px, py, 2.5);
    }
  }

  private constrainBodyToBoard(sprite: Phaser.Physics.Arcade.Image, radius: number): void {
    const body = sprite.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return;
    const minX = this.bx - this.halfBoard + radius;
    const maxX = this.bx + this.halfBoard - radius;
    const minY = this.by - this.halfBoard + radius;
    const maxY = this.by + this.halfBoard - radius;

    if (sprite.x < minX) {
      sprite.x = minX;
      body.velocity.x = Math.abs(body.velocity.x) * 0.85;
      SoundFX.clack();
    } else if (sprite.x > maxX) {
      sprite.x = maxX;
      body.velocity.x = -Math.abs(body.velocity.x) * 0.85;
      SoundFX.clack();
    }

    if (sprite.y < minY) {
      sprite.y = minY;
      body.velocity.y = Math.abs(body.velocity.y) * 0.85;
      SoundFX.clack();
    } else if (sprite.y > maxY) {
      sprite.y = maxY;
      body.velocity.y = -Math.abs(body.velocity.y) * 0.85;
      SoundFX.clack();
    }
  }

  private checkPocket(coin: CoinObj): void {
    for (const p of this.pockets) {
      const d = Phaser.Math.Distance.Between(coin.sprite.x, coin.sprite.y, p.x, p.y);
      if (d < 15) {
        coin.pocketed = true;
        coin.sprite.setVelocity(0, 0);
        coin.sprite.disableBody(true, true);
        SoundFX.pocket();
        this.pocketedThisShot++;

        const pts = coin.kind === 'queen' ? 3 : 1;
        if (this.phase === 'ai_shot' || this.phase === 'ai_aim') {
          this.gfScore += pts;
          this.dialogue.showBanter(CH2_BANTER.aiPocket, 2300);
        } else {
          this.playerScore += pts;
        }
        this.updateScoreDisplay();

        const pop = this.add
          .text(p.x, p.y - 10, `+${pts}`, {
            fontFamily: 'Courier New, monospace',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#fde047',
            stroke: '#1a1a2e',
            strokeThickness: 3
          })
          .setOrigin(0.5)
          .setDepth(100);
        this.tweens.add({ targets: pop, y: p.y - 32, alpha: 0, duration: 700, onComplete: () => pop.destroy() });
        break;
      }
    }
  }

  private endMatch(): void {
    this.phase = 'finished';
    this.controls.hide();
    this.dialogue.hideBanter();
    this.aimGraphics.clear();
    this.cameras.main.setRotation(0);
    this.cameras.main.setScroll(0, 0);
    this.meSprite.setRotation(0);

    const playerWon = this.playerScore > this.gfScore;
    // Beat 3: Debrief
    this.dialogue.showSequence(CH2_DEBRIEF, () => {
      this.scene.start('PhotoRevealScene', {
        chapterId: 'ch2',
        usedAltEnding: playerWon,
        summaryStat: `Carrom Final: ${SPEAKER_ME} ${this.playerScore} - ${this.gfScore} ${SPEAKER_GF} (${this.beerSips} sips)`
      });
    });
  }
}
