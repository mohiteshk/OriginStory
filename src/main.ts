import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import './style.css';

import { BootScene } from './scenes/BootScene';
import { ScrapbookMenuScene } from './scenes/ScrapbookMenuScene';
import { KeepsakeBoxScene } from './scenes/KeepsakeBoxScene';
import { AchievementsScene } from './scenes/AchievementsScene';
import { PhotoRevealScene } from './scenes/PhotoRevealScene';
import { PauseOverlayScene } from './scenes/PauseOverlayScene';
import { Chapter1RaftingScene } from './scenes/Chapter1RaftingScene';
import { Chapter2CarromScene } from './scenes/Chapter2CarromScene';
import { Chapter3WaterfallScene } from './scenes/Chapter3WaterfallScene';
import { Chapter3BusTransitScene } from './scenes/Chapter3BusTransitScene';
import { Chapter3BeachScene } from './scenes/Chapter3BeachScene';
import { Chapter4BusScene } from './scenes/Chapter4BusScene';
import { Chapter5ArcadeScene } from './scenes/Chapter5ArcadeScene';

export const WORLD_WIDTH = 640;
export const WORLD_HEIGHT = 360;
export const HD_SCALE = 3; // 1920x1080 (1080p)

registerSW({ immediate: true });

// Prevent accidental pinch-zoom / gesture bounce on mobile Safari & Android Chrome
document.addEventListener('gesturestart', (e) => e.preventDefault());

// Ensure all Phaser Text objects rasterize at >= 1080p sharpness
const TEXT_RESOLUTION = Math.max(HD_SCALE, Math.min(4, Math.ceil(window.devicePixelRatio || HD_SCALE)));
const originalTextFactory = Phaser.GameObjects.GameObjectFactory.prototype.text;
Phaser.GameObjects.GameObjectFactory.prototype.text = function (
  this: Phaser.GameObjects.GameObjectFactory,
  x: number,
  y: number,
  text: string | string[],
  style?: Phaser.Types.GameObjects.Text.TextStyle
): Phaser.GameObjects.Text {
  return originalTextFactory.call(this, x, y, text, {
    resolution: TEXT_RESOLUTION,
    ...style
  });
};

export function applyHdCamera(scene: Phaser.Scene): void {
  const cam = scene.cameras?.main;
  if (!cam) return;
  cam.setOrigin(0, 0);
  cam.setZoom(HD_SCALE);
  cam.setRoundPixels(true);
}

export function isFullscreenActive(): boolean {
  return Boolean(
    document.fullscreenElement ||
      (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement
  );
}

export async function enterFullscreen(): Promise<void> {
  if (isFullscreenActive()) return;
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void>;
  };
  try {
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' });
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    }
  } catch {
    // Browser blocked or unsupported (e.g., iOS Safari non-PWA tab)
  }
}

export async function toggleFullscreen(): Promise<void> {
  const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> };
  try {
    if (isFullscreenActive()) {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } else {
      await enterFullscreen();
    }
  } catch {
    // Ignore unsupported fullscreen toggle errors
  }
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: WORLD_WIDTH * HD_SCALE,
  height: WORLD_HEIGHT * HD_SCALE,
  backgroundColor: '#1a1a2e',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.NO_CENTER
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false
    }
  },
  input: {
    activePointers: 4
  },
  callbacks: {
    postBoot: (bootedGame) => {
      for (const scene of bootedGame.scene.scenes) {
        applyHdCamera(scene);
        scene.sys.events.on(Phaser.Scenes.Events.START, () => applyHdCamera(scene));
        scene.sys.events.on(Phaser.Scenes.Events.CREATE, () => applyHdCamera(scene));
      }
      bootedGame.scale.refresh();
    }
  },
  scene: [
    BootScene,
    ScrapbookMenuScene,
    KeepsakeBoxScene,
    AchievementsScene,
    PhotoRevealScene,
    Chapter1RaftingScene,
    Chapter2CarromScene,
    Chapter3WaterfallScene,
    Chapter3BusTransitScene,
    Chapter3BeachScene,
    Chapter4BusScene,
    Chapter5ArcadeScene,
    PauseOverlayScene
  ]
};

const game = new Phaser.Game(config);

const syncScaleBounds = () => {
  if (game.isBooted) {
    game.scale.refresh();
  }
};

window.addEventListener('resize', syncScaleBounds);
window.addEventListener('orientationchange', syncScaleBounds);
document.addEventListener('fullscreenchange', syncScaleBounds);

const container = document.getElementById('game-container');
if (container && typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(syncScaleBounds).observe(container);
}

// Browsers disallow requestFullscreen() without a user gesture; enter automatically on first tap/click
const runningAsApp =
  window.matchMedia('(display-mode: fullscreen)').matches ||
  window.matchMedia('(display-mode: standalone)').matches;
if (!runningAsApp) {
  const onFirstGesture = () => {
    void enterFullscreen();
    window.removeEventListener('pointerup', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
  };
  window.addEventListener('pointerup', onFirstGesture, { once: true });
  window.addEventListener('keydown', onFirstGesture, { once: true });
}
