import Phaser from 'phaser';
import { ACHIEVEMENTS, type AchievementMeta } from '../data/achievements';
import { SaveManager } from '../state/SaveManager';
import { SoundFX } from '../audio/SoundFX';

type FilterTab = 'all' | 'unlocked' | 'secret';

const PAGE_SIZE = 8;

export class AchievementsScene extends Phaser.Scene {
  private filter: FilterTab = 'all';
  private page = 0;
  private listContainer?: Phaser.GameObjects.Container;
  private tabTexts: Record<FilterTab, Phaser.GameObjects.Text> = {} as Record<
    FilterTab,
    Phaser.GameObjects.Text
  >;
  private pageLabel!: Phaser.GameObjects.Text;
  private prevBtn!: Phaser.GameObjects.Text;
  private nextBtn!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'AchievementsScene' });
  }

  public create(): void {
    this.filter = 'all';
    this.page = 0;
    this.cameras.main.setBackgroundColor('#24160e');
    this.cameras.main.fadeIn(220, 26, 26, 46);

    const g = this.add.graphics();
    g.fillStyle(0x3a2214, 1);
    g.fillRect(0, 0, 640, 360);
    for (let y = 0; y < 360; y += 36) {
      g.fillStyle(y % 72 === 0 ? 0x462918 : 0x3e2415, 1);
      g.fillRect(0, y, 640, 34);
      g.fillStyle(0x27150b, 0.7);
      g.fillRect(0, y + 34, 640, 2);
    }

    g.fillStyle(0xf6e7cb, 1);
    g.fillRoundedRect(20, 42, 600, 272, 8);
    g.lineStyle(3, 0x8b5a2b, 1);
    g.strokeRoundedRect(20, 42, 600, 272, 8);

    const unlocked = SaveManager.getUnlockedAchievementCount();
    this.add
      .text(24, 20, `🏆 ACHIEVEMENTS (${unlocked}/${ACHIEVEMENTS.length})`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f4d58d',
        stroke: '#1a1a2e',
        strokeThickness: 3
      })
      .setOrigin(0, 0.5);

    const backBtn = this.add
      .text(618, 20, '← MENU', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#f4d58d',
        padding: { x: 10, y: 4 }
      })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });

    backBtn.on('pointerdown', () => {
      SoundFX.tap();
      this.scene.start('ScrapbookMenuScene');
    });

    // Filter tabs
    const tabs: Array<{ key: FilterTab; label: string; x: number }> = [
      { key: 'all', label: 'ALL', x: 90 },
      { key: 'unlocked', label: 'UNLOCKED', x: 184 },
      { key: 'secret', label: 'SECRET', x: 288 }
    ];
    for (const t of tabs) {
      const txt = this.add
        .text(t.x, 60, t.label, {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fff6e5',
          backgroundColor: '#8b5a2b',
          padding: { x: 10, y: 4 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      txt.on('pointerdown', () => {
        SoundFX.tap();
        this.filter = t.key;
        this.page = 0;
        this.renderList();
      });
      this.tabTexts[t.key] = txt;
    }

    const modeBadge = SaveManager.isProMode() ? 'MODE: PRO' : 'MODE: STORY';
    this.add
      .text(596, 60, modeBadge, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: SaveManager.isProMode() ? '#fde047' : '#a7f3d0',
        backgroundColor: '#1a1a2e',
        padding: { x: 8, y: 4 }
      })
      .setOrigin(1, 0.5);

    // Pagination footer
    this.prevBtn = this.add
      .text(220, 336, '◀ PREV', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#8b5a2b',
        padding: { x: 10, y: 5 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    this.prevBtn.on('pointerdown', () => {
      if (this.page > 0) {
        SoundFX.tap();
        this.page--;
        this.renderList();
      }
    });

    this.pageLabel = this.add
      .text(320, 336, '1 / 1', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5);

    this.nextBtn = this.add
      .text(420, 336, 'NEXT ▶', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#8b5a2b',
        padding: { x: 10, y: 5 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    this.nextBtn.on('pointerdown', () => {
      const totalPages = Math.max(1, Math.ceil(this.getFiltered().length / PAGE_SIZE));
      if (this.page + 1 < totalPages) {
        SoundFX.tap();
        this.page++;
        this.renderList();
      }
    });

    this.renderList();
  }

  private getFiltered(): AchievementMeta[] {
    if (this.filter === 'unlocked') {
      return ACHIEVEMENTS.filter((a) => SaveManager.isAchievementUnlocked(a.id));
    }
    if (this.filter === 'secret') {
      return ACHIEVEMENTS.filter((a) => a.secret);
    }
    return ACHIEVEMENTS;
  }

  private renderList(): void {
    (['all', 'unlocked', 'secret'] as FilterTab[]).forEach((k) => {
      const active = this.filter === k;
      this.tabTexts[k]
        .setBackgroundColor(active ? '#1a1a2e' : '#8b5a2b')
        .setColor(active ? '#fde047' : '#fff6e5');
    });

    if (this.listContainer) {
      this.listContainer.destroy();
    }
    const c = this.add.container(0, 0);
    this.listContainer = c;

    const items = this.getFiltered();
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    this.page = Phaser.Math.Clamp(this.page, 0, totalPages - 1);

    this.pageLabel.setText(`PAGE ${this.page + 1} / ${totalPages}`);
    this.prevBtn.setAlpha(this.page > 0 ? 1 : 0.4);
    this.nextBtn.setAlpha(this.page + 1 < totalPages ? 1 : 0.4);

    if (items.length === 0) {
      c.add(
        this.add
          .text(320, 190, 'No achievements unlocked here yet — go make memories!', {
            fontFamily: 'Courier New, monospace',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#6b4c35'
          })
          .setOrigin(0.5)
      );
      return;
    }

    const slice = items.slice(this.page * PAGE_SIZE, (this.page + 1) * PAGE_SIZE);
    const colX = [174, 466];
    const startY = 104;
    const rowGap = 54;

    slice.forEach((ach, i) => {
      const unlocked = SaveManager.isAchievementUnlocked(ach.id);
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = colX[col];
      const y = startY + row * rowGap;

      const card = this.add
        .rectangle(x, y, 276, 46, unlocked ? 0xfffdf5 : 0xe7d6ba)
        .setStrokeStyle(2, unlocked ? 0xd97706 : 0xa1805a);

      const iconBg = this.add
        .rectangle(x - 114, y, 32, 32, unlocked ? 0xfef3c7 : 0xcab291)
        .setStrokeStyle(1, unlocked ? 0xd97706 : 0x8b6e4e);

      const icon = this.add
        .text(x - 114, y, unlocked ? ach.badge : ach.secret ? '❓' : '🔒', {
          fontFamily: 'Courier New, monospace',
          fontSize: '14px'
        })
        .setOrigin(0.5);

      const showDetails = unlocked || !ach.secret;
      const titleText = showDetails ? ach.title : 'Secret Achievement';
      const hintText = showDetails ? ach.hint : '??? (Keep exploring to discover!)';

      const title = this.add
        .text(x - 90, y - 9, titleText, {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: unlocked ? '#2b1810' : '#6b4c35'
        })
        .setOrigin(0, 0.5);

      const tag = this.add
        .text(x + 128, y - 9, unlocked ? `✓ ${ach.chapterLabel}` : ach.chapterLabel, {
          fontFamily: 'Courier New, monospace',
          fontSize: '8px',
          fontStyle: 'bold',
          color: unlocked ? '#15803d' : '#78573a'
        })
        .setOrigin(1, 0.5);

      const hint = this.add
        .text(x - 90, y + 8, hintText, {
          fontFamily: 'Courier New, monospace',
          fontSize: '8px',
          color: unlocked ? '#5c4028' : '#7c624a',
          wordWrap: { width: 214 }
        })
        .setOrigin(0, 0.5);

      c.add([card, iconBg, icon, title, tag, hint]);
    });
  }
}
