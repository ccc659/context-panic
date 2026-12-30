import Phaser from 'phaser';
import { safeStorage } from '../platform/SafeStorage';

export const STORAGE_KEYS = {
  theme: 'prompt_panic_theme',
  muted: 'prompt_panic_muted',
} as const;

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  create(): void {
    // Hydrate saved theme immediately (default High-Contrast Light)
    const savedTheme = safeStorage.get(STORAGE_KEYS.theme);
    const resolvedTheme = savedTheme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    const appRoot = document.getElementById('app');
    if (appRoot) {
      appRoot.setAttribute('data-theme', resolvedTheme);
    }

    // Generate tiny local procedural pixel texture for burst FX (zero external assets)
    if (!this.textures.exists('px-spark')) {
      const gfx = this.make.graphics({ x: 0, y: 0 });
      gfx.fillStyle(0xff5a1f, 1);
      gfx.fillRect(0, 0, 6, 6);
      gfx.generateTexture('px-spark', 6, 6);
      gfx.destroy();
    }

    this.scene.start('OfficeScene');
  }
}
