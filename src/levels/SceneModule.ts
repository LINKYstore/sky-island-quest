import type { WebGLRenderer } from 'three';

export type SceneConfig = {
  levelId: number;
  previewMode: string | null;
  onComplete: (result: {levelId: number}) => void;
};

export interface LevelRuntime {
  unmount(): void;
}

export interface SceneModule {
  mount(renderer: WebGLRenderer, config: SceneConfig): LevelRuntime;
}
