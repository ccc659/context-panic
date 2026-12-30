import Phaser from 'phaser';
import './style.css';
import { platformAdapter } from './platform/PlatformAdapter';
import { BootScene } from './scenes/BootScene';
import { OfficeScene } from './scenes/OfficeScene';

platformAdapter.applyTargetAttribute();

const phaserRoot = document.getElementById('phaser-root');

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'phaser-root',
  transparent: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: phaserRoot?.clientWidth || window.innerWidth,
    height: phaserRoot?.clientHeight || window.innerHeight,
  },
  scene: [BootScene, OfficeScene],
};

new Phaser.Game(config);
