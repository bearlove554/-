import Phaser from 'phaser';

export const TINY_DUNGEON_TILE_SIZE = 16;
export const assetUrl = (relativePath: string): string => `${import.meta.env.BASE_URL}${relativePath.replace(/^\/+/, '')}`;
export const tinyDungeonKey = (tileIndex: number): string => 'tiny-tile-' + String(tileIndex).padStart(4, '0');
export const tinyDungeonPath = (tileIndex: number): string => assetUrl('assets/tiny-dungeon/Tiles/tile_' + String(tileIndex).padStart(4, '0') + '.png');
export const preloadTinyDungeon = (scene: Phaser.Scene, tileIndices: number[]): void => { [...new Set(tileIndices)].forEach((tileIndex) => scene.load.image(tinyDungeonKey(tileIndex), tinyDungeonPath(tileIndex))); };
export const addTinyDungeonSprite = (scene: Phaser.Scene, tileIndex: number, x: number, y: number, scale = 3): Phaser.GameObjects.Image => scene.add.image(x, y, tinyDungeonKey(tileIndex)).setScale(scale).setOrigin(0.5, 0.5);

export const customAssetPath = (name: string): string => assetUrl('assets/custom/' + name);
export const preloadCustomSprite = (scene: Phaser.Scene, key: string, name: string, frameWidth: number, frameHeight: number): void => { scene.load.spritesheet(key, customAssetPath(name), { frameWidth, frameHeight }); };
export const customHeroKey = (id: string): string => 'custom-hero-' + id;
export const customMonsterFile = (id: string): string => ({ 'forest-ghoul': 'monster_goblin.png', 'forest-spider': 'monster_wolf.png', 'crypt-skeleton': 'monster_skeleton.png', 'crypt-wraith': 'monster_wraith.png', 'magma-hound': 'monster_golem.png', 'magma-cultist': 'monster_imp.png', 'abyss-angel': 'monster_abyss_knight.png', 'void-stalker': 'monster_void_stalker.png', 'elite-bone-champion': 'monster_skeleton.png', 'elite-magma-overseer': 'monster_golem.png', 'elite-arcane-hunter': 'monster_abyss_knight.png', 'forest-treant': 'boss_forest.png', 'crypt-lich': 'boss_crypt.png', 'magma-dragon': 'boss_magma.png', 'abyss-seraph': 'boss_abyss.png', 'rift-guardian': 'boss_rift_guardian.png' })[id] ?? 'monster_goblin.png';
