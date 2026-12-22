import Phaser from 'phaser';

export const TINY_DUNGEON_TILE_SIZE = 16;
export const tinyDungeonKey = (tileIndex: number): string => 'tiny-tile-' + String(tileIndex).padStart(4, '0');
export const tinyDungeonPath = (tileIndex: number): string => '/assets/tiny-dungeon/Tiles/tile_' + String(tileIndex).padStart(4, '0') + '.png';
export const preloadTinyDungeon = (scene: Phaser.Scene, tileIndices: number[]): void => { [...new Set(tileIndices)].forEach((tileIndex) => scene.load.image(tinyDungeonKey(tileIndex), tinyDungeonPath(tileIndex))); };
export const addTinyDungeonSprite = (scene: Phaser.Scene, tileIndex: number, x: number, y: number, scale = 3): Phaser.GameObjects.Image => scene.add.image(x, y, tinyDungeonKey(tileIndex)).setScale(scale).setOrigin(0.5, 0.5);
