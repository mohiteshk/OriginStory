import { CHAPTERS } from '../data/chapters';

export interface SaveData {
  unlockedChapters: string[];
  completedChapters: string[];
  unlockedKeepsakes: string[];
  devUnlockAll: boolean;
  muted: boolean;
}

const STORAGE_KEY = 'gokarna_scrapbook_save_v1';

function createDefaultSave(): SaveData {
  return {
    unlockedChapters: ['ch1'],
    completedChapters: [],
    unlockedKeepsakes: [],
    devUnlockAll: false,
    muted: false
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
        unlockedChapters: Array.isArray(parsed.unlockedChapters) && parsed.unlockedChapters.length > 0
          ? parsed.unlockedChapters
          : def.unlockedChapters,
        completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
        unlockedKeepsakes: Array.isArray(parsed.unlockedKeepsakes) ? parsed.unlockedKeepsakes : [],
        devUnlockAll: Boolean(parsed.devUnlockAll),
        muted: Boolean(parsed.muted)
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

  public resetProgress(): void {
    const muted = this.data.muted;
    this.data = createDefaultSave();
    this.data.muted = muted;
    this.persist();
  }
}

export const SaveManager = new SaveManagerImpl();
