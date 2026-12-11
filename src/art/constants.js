// 第一关美术共享常量：天空、光照、边缘光、调色都从这里取，保证方向和色彩一致。
import * as T from 'three';
import {chapterProfiles} from './chapterProfiles.js';

// 日盘位于光门右上方，与解题后落在左侧石碑上的圣光柱错开。
export const SKY_SUN = new T.Vector3(0.17, 0.13, -0.98).normalize();
// 实际投影光：比可见太阳高一些（约 30°），让岛面有足够受光，阴影不至于过长
export const LIGHT_DIR = new T.Vector3(-0.42, 0.52, -0.74).normalize();

export const PALETTE = {
  zenith: '#4f7fae',
  skyMid: '#a9c3d6',
  horizonWarm: '#f6c995',
  horizonCool: '#d9c9d2',
  sun: '#fff1d2',
  cloudLit: '#fff3e4',
  cloudShade: '#9a98ba',
  cloudDeep: '#6f7398',
  fog: '#e3c8b8',
  fogWarm: '#f4cfa6',
  fogCool: '#c9c4d6',
};

export const LEVEL_ART = {
  ...chapterProfiles,
  1: {
    palette: PALETTE, skySun: SKY_SUN, lightDir: LIGHT_DIR, weatherReveal: true,
    light: ['#ffd6a0', 2.6], hemi: ['#b9d3ee', '#b08a74', 1.7], bloomThreshold: 1.5,
    shadow: '#7d86b8', rim: '#ffc98a', skyTint: '#bcd2e6', cloudRim: 'vec3(1.,.66,.38)',
  },
  2: {
    palette: {
      zenith: '#7fa9c9', skyMid: '#bcd3e4', horizonWarm: '#f4cfc8', horizonCool: '#d7d3e6',
      cloudLit: '#fff6f2', cloudShade: '#a9a8c8', cloudDeep: '#7c82a8', fog: '#e9d3d6',
    },
    weatherReveal: true,
    overcast: {horizon:'#67788d', zenith:'#343e52', fog:'#6b7b8c', light:'#adbcd2', direct:.43, hemi:.98},
    skySun: new T.Vector3(.29,.15,-.94).normalize(),
    lightDir: new T.Vector3(.4,.5,-.76).normalize(),
    light: ['#fff0dc', 2.4], hemi: ['#c8dcf2', '#b7a6b0', 1.8], bloomThreshold: 1.8,
    shadow: '#8a9cc8', rim: '#ffd9c4', skyTint: '#d6e3f2', cloudRim: 'vec3(1.,.78,.70)',
    grade: {shadow: '#7f90c4', highlight: '#ffe6cf', saturation: 1.02},
  },
};
