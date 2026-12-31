import Phaser from 'phaser';
import { getAchievementById } from '../data/achievements';
import { SaveManager } from '../state/SaveManager';
import { SoundFX } from '../audio/SoundFX';

const queueByScene = new WeakMap<Phaser.Scene, string[]>();
const activeByScene = new WeakMap<Phaser.Scene, boolean>();

function showNext(scene: Phaser.Scene): void {
  const queue = queueByScene.get(scene);
  if (!queue || queue.length === 0) {
    activeByScene.set(scene, false);
    return;
  }
  if (!scene.sys || !scene.sys.isActive()) {
    queue.length = 0;
    activeByScene.set(scene, false);
    return;
  }

  activeByScene.set(scene, true);
  const id = queue.shift()!;
  const meta = getAchievementById(id);
  if (!meta) {
    showNext(scene);
    return;
  }

  SoundFX.chime();
  const container = scene.add.container(320, -28).setDepth(960).setScrollFactor(0);
  const bg = scene.add
    .rectangle(0, 0, 272, 34, 0x1a1a2e, 0.96)
    .setStrokeStyle(2, 0xfbbf24);
  const icon = scene.add
    .text(-122, 0, meta.badge, {
      fontFamily: 'Courier New, monospace',
      fontSize: '15px'
    })
    .setOrigin(0.5);
  const title = scene.add
    .text(-104, -6, `ACHIEVEMENT UNLOCKED!`, {
      fontFamily: 'Courier New, monospace',
      fontSize: '8px',
      fontStyle: 'bold',
      color: '#fde047'
    })
    .setOrigin(0, 0.5);
  const name = scene.add
    .text(-104, 6, `${meta.title} (${meta.chapterLabel})`, {
      fontFamily: 'Courier New, monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#fff6e5'
    })
    .setOrigin(0, 0.5);

  container.add([bg, icon, title, name]);

  scene.tweens.add({
    targets: container,
    y: 44,
    duration: 240,
    ease: 'Back.Out',
    onComplete: () => {
      scene.time.delayedCall(2100, () => {
        if (!container.scene) {
          showNext(scene);
          return;
        }
        scene.tweens.add({
          targets: container,
          y: -34,
          alpha: 0,
          duration: 220,
          onComplete: () => {
            container.destroy();
            showNext(scene);
          }
        });
      });
    }
  });
}

/**
 * Unlocks an achievement persistently and queues a non-blocking golden toast in the active scene.
 */
export function tryUnlockAchievement(scene: Phaser.Scene, achievementId: string): boolean {
  const isNew = SaveManager.unlockAchievement(achievementId);
  if (!isNew) return false;

  if (!scene.sys || !scene.sys.isActive()) return true;

  let queue = queueByScene.get(scene);
  if (!queue) {
    queue = [];
    queueByScene.set(scene, queue);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      queueByScene.delete(scene);
      activeByScene.delete(scene);
    });
  }
  queue.push(achievementId);

  if (!activeByScene.get(scene)) {
    showNext(scene);
  }
  return true;
}
