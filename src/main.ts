import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import './style.css';

import { BootScene } from './scenes/BootScene';
import { ScrapbookMenuScene } from './scenes/ScrapbookMenuScene';
import { KeepsakeBoxScene } from './scenes/KeepsakeBoxScene';
import { PhotoRevealScene } from './scenes/PhotoRevealScene';
import { Chapter1RaftingScene } from './scenes/Chapter1RaftingScene';
import { Chapter2CarromScene } from './scenes/Chapter2CarromScene';
import { Chapter3BeachScene } from './scenes/Chapter3BeachScene';
import { Chapter4BusScene } from './scenes/Chapter4BusScene';
import { Chapter5ArcadeScene } from './scenes/Chapter5ArcadeScene';

registerSW({ immediate: true });

// Prevent accidental pinch-zoom / gesture bounce on mobile Safari & Android Chrome
document.addEventListener('gesturestart', (e) => e.preventDefault());

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 640,
  height: 360,
  backgroundColor: '#1a1a2e',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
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
  scene: [
    BootScene,
    ScrapbookMenuScene,
    KeepsakeBoxScene,
    PhotoRevealScene,
    Chapter1RaftingScene,
    Chapter2CarromScene,
    Chapter3BeachScene,
    Chapter4BusScene,
    Chapter5ArcadeScene
  ]
};

new Phaser.Game(config);
