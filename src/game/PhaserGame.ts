import Phaser from 'phaser';
import { BattleScene } from '@/game/BattleScene';

export const createPhaserGame = (parent: HTMLElement): Phaser.Game => new Phaser.Game({
  type: Phaser.AUTO,
  width: 1120,
  height: 560,
  parent,
  backgroundColor: '#090d16',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  render: { antialias: false, pixelArt: true, roundPixels: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 1120, height: 560, expandParent: false },
  scene: [BattleScene],
});
