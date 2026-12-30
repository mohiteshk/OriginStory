import { CHAPTERS } from '../data/chapters';

export interface ChapterBestRecord {
  score: number;
  stars: 1 | 2 | 3;
  rankLabel: string;
  endingsSeen: Array<'main' | 'alt'>;
}

export type GameMode = 'story' | 'pro';

export interface SaveData {
  unlockedChapters: string[];
  completedChapters: string[];
  proCompletedChapters: string[];
  unlockedKeepsakes: string[];
  unlockedAchievements: string[];
  achievementCounters: Record<string, number>;
  gameMode: GameMode;
  devUnlockAll: boolean;
  muted: boolean;
  gyroEnabled: boolean;
  chapterBests: Record<string, ChapterBestRecord>;
}

const STORAGE_KEY = 'gokarna_scrapbook_save_v1';

function createDefaultSave(): SaveData {
  return {
    unlockedChapters: ['ch1'],
    completedChapters: [],
    proCompletedChapters: [],
    unlockedKeepsakes: [],
    unlockedAchievements: [],
    achievementCounters: {},
    gameMode: 'story',
    devUnlockAll: false,
    muted: false,
    gyroEnabled: true,
    chapterBests: {}
  };
}

class SaveManagerImpl {
  private data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const def = createDefaultSave();
      return {
        unlockedChapters:
          Array.isArray(parsed.unlockedChapters) && parsed.unlockedChapters.length > 0
            ? parsed.unlockedChapters
            : def.unlockedChapters,
        completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
        proCompletedChapters: Array.isArray(parsed.proCompletedChapters) ? parsed.proCompletedChapters : [],
        unlockedKeepsakes: Array.isArray(parsed.unlockedKeepsakes) ? parsed.unlockedKeepsakes : [],
        unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
        achievementCounters:
          parsed.achievementCounters && typeof parsed.achievementCounters === 'object'
            ? parsed.achievementCounters
            : {},
        gameMode: parsed.gameMode === 'pro' ? 'pro' : 'story',
        devUnlockAll: Boolean(parsed.devUnlockAll),
        muted: Boolean(parsed.muted),
        gyroEnabled: parsed.gyroEnabled !== undefined ? Boolean(parsed.gyroEnabled) : true,
        chapterBests:
          parsed.chapterBests && typeof parsed.chapterBests === 'object' ? parsed.chapterBests : {}
      };
    } catch {
      return createDefaultSave();
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors in private browsing modes
    }
  }

  public isChapterUnlocked(chapterId: string): boolean {
    if (this.data.devUnlockAll) return true;
    return this.data.unlockedChapters.includes(chapterId);
  }

  public isChapterCompleted(chapterId: string): boolean {
    return this.data.completedChapters.includes(chapterId);
  }

  public isProChapterCompleted(chapterId: string): boolean {
    return this.data.proCompletedChapters.includes(chapterId);
  }

  public markProChapterCompleted(chapterId: string): boolean {
    if (this.data.proCompletedChapters.includes(chapterId)) return false;
    this.data.proCompletedChapters.push(chapterId);
    this.persist();
    return true;
  }

  public getGameMode(): GameMode {
    return this.data.gameMode;
  }

  public isProMode(): boolean {
    return this.data.gameMode === 'pro';
  }

  public setGameMode(mode: GameMode): void {
    this.data.gameMode = mode;
    this.persist();
  }

  public toggleGameMode(): GameMode {
    this.data.gameMode = this.data.gameMode === 'pro' ? 'story' : 'pro';
    this.persist();
    return this.data.gameMode;
  }

  public isAchievementUnlocked(achievementId: string): boolean {
    return this.data.unlockedAchievements.includes(achievementId);
  }

  public unlockAchievement(achievementId: string): boolean {
    if (this.data.unlockedAchievements.includes(achievementId)) return false;
    this.data.unlockedAchievements.push(achievementId);
    this.persist();
    return true;
  }

  public getUnlockedAchievementCount(): number {
    return this.data.unlockedAchievements.length;
  }

  public getAchievementCounter(key: string): number {
    return this.data.achievementCounters[key] ?? 0;
  }

  public setAchievementBit(key: string, bitMask: number): number {
    const next = (this.data.achievementCounters[key] ?? 0) | bitMask;
    this.data.achievementCounters[key] = next;
    this.persist();
    return next;
  }

  public getCompletedChapterCount(): number {
    return this.data.completedChapters.length;
  }

  public getProCompletedCount(): number {
    return this.data.proCompletedChapters.length;
  }

  public isKeepsakeUnlocked(keepsakeId: string): boolean {
    if (this.data.devUnlockAll) return true;
    return this.data.unlockedKeepsakes.includes(keepsakeId);
  }

  public getUnlockedKeepsakeCount(): number {
    if (this.data.devUnlockAll) return CHAPTERS.length;
    return this.data.unlockedKeepsakes.length;
  }

  public completeChapter(chapterId: string, keepsakeId: string): { isNewKeepsake: boolean } {
    const isNewKeepsake = !this.data.unlockedKeepsakes.includes(keepsakeId);

    if (!this.data.unlockedChapters.includes(chapterId)) {
      this.data.unlockedChapters.push(chapterId);
    }
    if (!this.data.completedChapters.includes(chapterId)) {
      this.data.completedChapters.push(chapterId);
    }
    if (isNewKeepsake) {
      this.data.unlockedKeepsakes.push(keepsakeId);
    }

    const currentIndex = CHAPTERS.findIndex((c) => c.id === chapterId);
    if (currentIndex >= 0 && currentIndex + 1 < CHAPTERS.length) {
      const nextChapter = CHAPTERS[currentIndex + 1];
      if (!this.data.unlockedChapters.includes(nextChapter.id)) {
        this.data.unlockedChapters.push(nextChapter.id);
      }
    }

    this.persist();
    return { isNewKeepsake };
  }

  public recordChapterResult(
    chapterId: string,
    score: number,
    stars: 1 | 2 | 3,
    rankLabel: string,
    usedAltEnding: boolean
  ): { isNewBest: boolean; record: ChapterBestRecord } {
    const prev = this.data.chapterBests[chapterId];
    const endingTag: 'main' | 'alt' = usedAltEnding ? 'alt' : 'main';
    const endingsSeen = prev?.endingsSeen ? [...prev.endingsSeen] : [];
    if (!endingsSeen.includes(endingTag)) {
      endingsSeen.push(endingTag);
    }

    const isNewBest = !prev || score > prev.score;
    const record: ChapterBestRecord = {
      score: prev ? Math.max(prev.score, score) : score,
      stars: prev ? (Math.max(prev.stars, stars) as 1 | 2 | 3) : stars,
      rankLabel: isNewBest ? rankLabel : prev.rankLabel,
      endingsSeen
    };
    this.data.chapterBests[chapterId] = record;
    this.persist();
    return { isNewBest, record };
  }

  public getChapterBest(chapterId: string): ChapterBestRecord | undefined {
    return this.data.chapterBests[chapterId];
  }

  public isDevUnlockAll(): boolean {
    return this.data.devUnlockAll;
  }

  public toggleDevUnlockAll(): boolean {
    this.data.devUnlockAll = !this.data.devUnlockAll;
    this.persist();
    return this.data.devUnlockAll;
  }

  public isMuted(): boolean {
    return this.data.muted;
  }

  public setMuted(muted: boolean): void {
    this.data.muted = muted;
    this.persist();
  }

  public isGyroEnabled(): boolean {
    return this.data.gyroEnabled;
  }

  public setGyroEnabled(enabled: boolean): void {
    this.data.gyroEnabled = enabled;
    this.persist();
  }

  public toggleGyroEnabled(): boolean {
    this.data.gyroEnabled = !this.data.gyroEnabled;
    this.persist();
    return this.data.gyroEnabled;
  }

  public resetProgress(): void {
    const muted = this.data.muted;
    const gyro = this.data.gyroEnabled;
    this.data = createDefaultSave();
    this.data.muted = muted;
    this.data.gyroEnabled = gyro;
    this.persist();
  }
}

export const SaveManager = new SaveManagerImpl();
