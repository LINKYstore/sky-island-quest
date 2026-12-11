import * as T from 'three';

type Kind = 'counter' | 'fireplace' | 'bookshelf' | 'alchemy' | 'weapons' |
  'bed' | 'rug' | 'chest' | 'anvil' | 'crystal' | 'table' | 'chair';

export type FurnitureBlueprint = {
  id?: string;
  kind?: Kind;
  at: [number, number];
  yaw?: number;
  scale?: number;
  color?: string;
  model?: string;
  footprint?: [number, number];
};

export const footprints: Partial<Record<Kind, [number, number]>> = {
  counter: [2.65, .78], fireplace: [1.68, .9], bookshelf: [1.45, .53],
  alchemy: [1.66, .84], weapons: [1.65, .35], bed: [1.13, 1.94],
  chest: [.84, .56], anvil: [.92, .58], crystal: [.66, .66],
  table: [1.34, 1.34], chair: [.53, .54]
};

type Workshop = {
  box: (p: T.Group, color: string, x: number, y: number, z: number, w: number, h: number, d: number, palette?: T.Group, glow?: number, layer?: 0 | 1 | 2) => T.Mesh;
  mesh: (p: T.Group, geo: T.BufferGeometry, color: string, x: number, y: number, z: number, palette?: T.Group, glow?: number, layer?: 0 | 1 | 2) => T.Mesh;
  group: (p: T.Group, x?: number, y?: number, z?: number) => T.Group;
  light: (p: T.Group, color: string, power: number, x: number, y: number, z: number) => T.PointLight;
  animated: ((t: number, dt: number, active: number) => void)[];
};

export function furnish(item: FurnitureBlueprint, p: T.Group, kit: Workshop) {
  const { box, mesh, group, light, animated } = kit;
  const oak = '#775039', wood = '#ab7650', trim = '#edb768', ink = '#40304b';
  const accent = item.color ?? '#9e596b';
  const block = (color: string, x: number, y: number, z: number, w: number, h: number, d: number, layer?: 1 | 2) =>
    box(p, color, x, y, z, w, h, d, undefined, 0, layer);
  const legs = (w: number, d: number, h: number) => {
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) block(oak, x, h / 2, z, .12, h, .12);
  };
  const gem = (parent: T.Group, color: string, x: number, y: number, z: number, size: number) =>
    mesh(parent, new T.OctahedronGeometry(size), color, x, y, z, undefined, .45);
  let chestLid: T.Group | undefined;
  let chestOpen = false;
  switch (item.kind) {
    case 'counter':
      block(oak, 0, .5, 0, 2.47, 1, .68);
      block(wood, 0, 1.024, 0, 2.65, .12, .78);
      block(trim, 0, .89, .355, 2.52, .07, .035);
      for (const x of [-.82, 0, .82]) {
        block(wood, x, .47, .35, .72, .64, .04);
        block(oak, x, .47, .38, .57, .49, .027);
      }
      block(ink, -.84, 1.12, 0, .32, .064, .31);
      block('#f4d19a', -.84, 1.16, 0, .28, .04, .28).rotation.y = .12;
      break;
    case 'fireplace': {
      block('#5c5360', 0, .07, 0, 1.68, .14, .9);
      block('#382b38', 0, .77, -.28, 1.47, 1.28, .24);
      for (let row = 0; row < 7; row++) {
        for (const x of [-.62, .62]) block(row % 2 ? '#94848a' : '#7f757e', x, .14 + row * .2, 0, .4, .185, .78);
        if (row > 4) block('#8f8081', 0, .14 + row * .2, .05, .86, .185, .66);
      }
      block('#ae9290', 0, 1.56, .035, 1.68, .15, .81);
      for (const x of [-.19, .19]) block('#51312d', x, .2, .08, .43, .11, .13).rotation.y = x * 2;
      const flames = Array.from({ length: 5 }, (_, i) =>
        gem(p, i % 2 ? '#ffda63' : '#ff803b', (i - 2) * .121, .46, .13, .21));
      const embers = Array.from({ length: 5 }, (_, i) => gem(p, '#ffd37a', (i - 2) * .12, .45, .28, .031));
      const glow = light(p, '#ff934a', 16, 0, .55, .48);
      animated.push((t, _dt, active) => {
        flames.forEach((f, i) => {
          f.position.y = .37 + .048 * Math.sin(t * 8 + i);
          f.scale.set(.72, 1.37 + .51 * Math.sin(t * 11 + i * 3.4), .71);
          f.rotation.z = .21 * Math.sin(t * 6.7 + i);
        });
        embers.forEach((ember, i) => {
          const age = (t * .63 + i / 5) % 1;
          ember.position.y = .47 + age * .58;
          ember.position.x = (i - 2) * .13 + .08 * Math.sin(t * 5 + i);
          ember.scale.setScalar(1 - age * .88);
        });
        glow.intensity = active * (15 + 2.5 * Math.sin(t * 11) + 1.4 * Math.sin(t * 17));
      });
      break;
    }
    case 'bookshelf': {
      block(oak, 0, 1.1, -.209, 1.45, 2.2, .08);
      for (const x of [-.68, .68]) block(wood, x, 1.093, 0, .09, 2.2, .53);
      for (let row = 0; row < 5; row++) {
        block(wood, 0, .11 + row * .51, 0, 1.43, .09, .53);
        if (row === 4) continue;
        for (let i = 0; i < 8; i++) {
          const h = .23 + ((i * 3 + row * 5) % 7) * .024;
          const x = (i - 3.5) * .147, y = .16 + row * .51 + h / 2;
          const color = [accent, '#496b91', '#ba7852', '#608f81', '#815f9d'][(i + row) % 5];
          block(color, x, y, .042, .12, h, .254);
          block(trim, x, y - h * .28, .175, .103, .026, .013);
        }
      }
      const sigil = gem(p, '#bb9cff', 0, 2.35, 0, .14);
      const spellbook = group(p, 0, 2.3, 0);
      box(spellbook, accent, 0, .27, 0, .38, .064, .26);
      box(spellbook, '#f3d3aa', 0, .306, 0, .34, .024, .23);
      animated.push(t => {
        sigil.rotation.y = t * 1.4;
        spellbook.rotation.y = -t * 1.1;
        spellbook.position.y = 2.3 + .065 * Math.sin(t * 2);
      });
      break;
    }
    case 'alchemy':
      legs(1.41, .63, .84);
      block(wood, 0, .85, 0, 1.66, .14, .84);
      block(ink, 0, .46, 0, 1.43, .09, .69);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * .33, h = i % 2 ? 1.12 : 1.05;
        const color = ['#78ddd0', '#c285fa', '#ff9d79', '#aed986'][i];
        mesh(p, new T.SphereGeometry(.128, 9, 6), color, x, h, -.11, undefined, .43).scale.y = 1.22;
        block(trim, x, h + .17, -.11, .095, .077, .095);
      }
      for (let i = 0; i < 8; i++) {
        const bubble = mesh(p, new T.IcosahedronGeometry(.064, 1), i % 2 ? '#e0afff' : '#9af9e3', 0, 0, 0, undefined, .75);
        animated.push(t => {
          const age = (t * .54 + i / 8) % 1;
          bubble.position.set(.15 + .19 * Math.sin(age * 7 + i), 1.27 + age * .98, -.08 + .13 * Math.cos(age * 9 + i));
          bubble.scale.setScalar(Math.sin(age * Math.PI));
          bubble.rotation.y = t + i;
        });
      }
      break;
    case 'weapons':
      block(oak, 0, 1.08, -.12, 1.64, 2.16, .1);
      for (const y of [.17, 1.02, 2.08]) block(wood, 0, y, 0, 1.64, .13, .32);
      for (const x of [-.55, -.19]) {
        const blade = gem(p, '#ffe19a', x, 1.56, .079, .48);
        blade.scale.set(.26, 1, .12);
        block(trim, x, 1.17, .087, .29, .07, .088);
        block('#724734', x, 1.05, .09, .08, .23, .076);
      }
      mesh(p, new T.CylinderGeometry(.34, .34, .12, 6), '#88cdeb', .38, 1.42, .08, undefined, .36).rotation.x = Math.PI / 2;
      gem(p, '#fff0a9', .38, 1.42, .167, .15).scale.z = .4;
      break;
    case 'bed':
      legs(.93, 1.72, .29);
      block(wood, 0, .28, 0, 1.13, .23, 1.94);
      block(wood, 0, .54, -.91, 1.13, .86, .12);
      block('#f3e5ca', 0, .48, .02, 1.04, .23, 1.75);
      block('#fff2dd', 0, .647, -.59, .73, .14, .38);
      block(accent, 0, .62, .33, 1.08, .11, 1.11);
      block('#ddc29a', 0, .685, .05, 1.08, .028, .13);
      for (const x of [-.535, .535]) block(accent, x, .48, .45, .035, .31, .87);
      break;
    case 'rug':
      block(accent, 0, .002, 0, 2.65, .028, 2.19, 1);
      for (const side of [-1, 1]) {
        block(trim, side * 1.24, .032, 0, .035, .008, 2.09, 2);
        block(trim, 0, .032, side, 2.43, .008, .035, 2);
        for (let i = 0; i < 16; i++) block('#e5c693', (i - 7.5) * .157, .005, side * 1.147, .046, .018, .094, 1);
      }
      for (const [x, z] of [[-.86, -.62], [.78, .51], [-.76, .63], [.9, -.59]]) {
        block(trim, x, .032, z, .17, .008, .017, 2);
        for (const side of [-1, 1]) block(trim, x, .032, z + side * .051, .017, .008, .084, 2);
      }
      mesh(p, new T.TorusGeometry(.44, .023, 6, 32, Math.PI * 1.45), '#f0ca82', -.075, .034, 0, undefined, 0, 2).rotation.x = -Math.PI / 2;
      block(trim, .15, .04, .04, .21, .012, .21, 2).rotation.y = Math.PI / 4;
      break;
    case 'chest':
      block(oak, 0, .23, 0, .84, .4, .56);
      block('#2e202a', 0, .435, 0, .75, .014, .45);
      chestLid = group(p, 0, .44, -.257);
      box(chestLid, wood, 0, .09, .257, .84, .18, .52);
      for (const x of [-.29, .29]) {
        box(chestLid, trim, x, .157, .26, .07, .06, .54);
        block(trim, x, .22, .285, .07, .41, .035);
      }
      box(chestLid, trim, 0, .034, .53, .13, .15, .047);
      animated.push((_t, dt) => {
        chestLid!.rotation.x = T.MathUtils.damp(chestLid!.rotation.x, chestOpen ? -1.06 : 0, 10, dt);
      });
      break;
    case 'anvil':
      block(oak, 0, .26, 0, .68, .52, .57);
      block('#4d5362', 0, .58, 0, .49, .15, .39);
      block('#697889', 0, .71, 0, .66, .18, .35);
      mesh(p, new T.ConeGeometry(.17, .38, 4), '#8395a1', .28, .73, 0).rotation.z = -Math.PI / 2;
      break;
    case 'crystal': {
      mesh(p, new T.CylinderGeometry(.19, .32, .67, 8), '#645471', 0, .34, 0);
      mesh(p, new T.CylinderGeometry(.32, .26, .12, 8), trim, 0, .71, 0);
      const orb = mesh(p, new T.IcosahedronGeometry(.32, 1), '#bda3ff', 0, 1.32, 0, undefined, .84);
      const orbit = mesh(p, new T.TorusGeometry(.405, .017, 6, 32), '#ffd896', 0, 1.32, 0, undefined, .64);
      animated.push(t => {
        orb.rotation.set(t * .32, t * 1.17, .16);
        orbit.rotation.set(.93, t * .87, .22);
        orbit.position.y = orb.position.y = 1.31 + .095 * Math.sin(t * 2.15);
      });
      break;
    }
    case 'table':
      legs(.68, .68, .68);
      mesh(p, new T.CylinderGeometry(.67, .63, .13, 12), wood, 0, .74, 0);
      mesh(p, new T.CylinderGeometry(.19, .15, .04, 10), '#e5baa0', .23, .826, .12);
      mesh(p, new T.SphereGeometry(.116, 8, 5), '#d89453', .23, .878, .12).scale.y = .51;
      block('#f1ba77', -.28, .9, -.12, .094, .19, .094);
      gem(p, '#ff9d48', -.28, 1.04, -.12, .057);
      break;
    case 'chair':
      legs(.38, .37, .38);
      block(wood, 0, .41, 0, .53, .11, .54);
      block(oak, 0, .69, -.22, .5, .46, .091);
      block(accent, 0, .485, .025, .43, .06, .4);
      break;
  }
  return { setOpen(open: boolean) { chestOpen = open; } };
}
