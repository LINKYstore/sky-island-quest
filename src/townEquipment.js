import * as T from 'three';

export function mountTownMagic(traveler, inventory, sparks, onCast) {
  const flare = new T.Vector3();
  const colors = [0xffcf67, 0xf7a4ff, 0x90eeff].map(color => new T.Color(color).multiplyScalar(2));
  inventory.setMagicHandler(id => {
    onCast();
    flare.copy(traveler.root.position);
    flare.y += id === 'fireworks' ? 2.6 : 1.18;
    if (id === 'fireworks') {
      for (const color of colors) sparks.burst(flare, 58, color, 5.2, -3.1);
    } else {
      sparks.burst(flare, 34, colors[1], 2.6, -.7);
    }
  });
}
