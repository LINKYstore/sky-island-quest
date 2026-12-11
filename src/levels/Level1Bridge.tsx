import type { SceneModule } from './SceneModule';
import { mountLevel } from '../levelRuntime.js';
import { makeStoneBridge } from './stoneBridge.js';
import { bridgeArtwork } from './bridgeArtwork.js';
import { bridgeTasks } from './bridgeTasks.js';

export const level1Bridge: SceneModule = {
  mount(renderer, config) {
    if (config.levelId !== 1) throw new RangeError('Level1Bridge requires levelId 1.');
    return mountLevel(renderer, config, {build:makeStoneBridge, artwork:bridgeArtwork, tasks:bridgeTasks});
  }
};
