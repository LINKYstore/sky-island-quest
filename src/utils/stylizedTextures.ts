import * as T from 'three';

export type PaintedSurface = 'plaster' | 'timber' | 'stone' | 'glaze' | 'marble' | 'moss' | 'cloth' | 'brass';
const cache = new Map<string, { map: T.CanvasTexture; bumpMap: T.CanvasTexture }>();
const size = 768;

export function paintedRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvas() {
  const element = document.createElement('canvas');
  element.width = element.height = size;
  return element.getContext('2d')!;
}

export function paintedTextures(surface: PaintedSurface, clothColor?: string) {
  const key = clothColor ? surface + '/' + clothColor : surface;
  const cached = cache.get(key);
  if (cached) return cached;
  const pigment = canvas(), relief = canvas();
  const random = paintedRandom([...surface].reduce((seed, char) => seed * 19 + char.charCodeAt(0), 47));
  pigment.fillStyle = surface === 'cloth' ? '#eee2c9' : '#e7dfcf';
  pigment.fillRect(0, 0, size, size);
  relief.fillStyle = '#818181';
  relief.fillRect(0, 0, size, size);

  // Translucent, irregular washes over fine stippled paper grain.
  for (let i = 0; i < 440; i++) {
    const x = random() * size, y = random() * size;
    const r = 5 + random() * 130;
    const tint = ['152,100,68', '255,249,218', '112,123,111', '193,155,125'][i % 4];
    const wash = pigment.createRadialGradient(x, y, 0, x, y, r);
    wash.addColorStop(0, 'rgba(' + tint + ',' + (.035 + random() * .16) + ')');
    wash.addColorStop(1, 'rgba(' + tint + ',0)');
    pigment.fillStyle = wash;
    pigment.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 11500; i++) {
    const x = random() * size, y = random() * size;
    const r = .25 + random() * 1.3;
    const color = i % 2 ? '253,241,209' : '107,91,76';
    pigment.fillStyle = 'rgba(' + color + ',.18)';
    relief.fillStyle = i % 2 ? '#939393' : '#707070';
    pigment.fillRect(x, y, r * 1.7, r);
    relief.fillRect(x, y, r, r);
  }
  if (surface === 'timber' || surface === 'marble') {
    const wood = surface === 'timber';
    for (let i = 0; i < (wood ? 114 : 28); i++) {
      const y = random() * size, bend = 8 + random() * (wood ? 24 : 136);
      const phase = random() * Math.PI * 2;
      for (const ctx of [pigment, relief]) {
        ctx.beginPath();
        for (let x = 0; x <= size; x += 6) {
          const yy = y + Math.sin(x / 153 + phase) * bend + Math.sin(x / 39 + phase) * bend * .16;
          if (!x) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.strokeStyle = ctx === relief ? 'rgba(58,58,58,.21)' :
          wood ? 'rgba(92,57,42,.19)' : 'rgba(133,128,119,.18)';
        ctx.lineWidth = wood ? 1 + random() * 1.6 : 1 + random() * 3.5;
        ctx.stroke();
      }
    }
    if (wood) for (const [x, y] of [[190, 380], [550, 170], [470, 649]]) {
      for (let i = 0; i < 6; i++) {
        pigment.beginPath();
        pigment.ellipse(x, y, 4 + i * 8, 2 + i * 2.5, .13, 0, 2 * Math.PI);
        pigment.strokeStyle = 'rgba(94,57,42,.23)';
        pigment.lineWidth = 2;
        pigment.stroke();
      }
    }
  }
  if (surface === 'stone') {
    for (let row = 0; row < 6; row++) for (let col = -1; col < 5; col++) {
      const x = col * 166 + (row % 2) * 83;
      const y = row * 132;
      for (const ctx of [pigment, relief]) {
        ctx.beginPath();
        ctx.roundRect(x + 5, y + 6, 157, 121, [10, 17, 12, 15]);
        ctx.fillStyle = ctx === relief ? '#a2a2a2' : ['#e5dbc7', '#dcd4c6', '#ebe1ca', '#d7d5c5'][(col + row * 3 + 16) % 4];
        ctx.globalAlpha = .74; ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = ctx === relief ? '#686868' : '#afa98f';
        ctx.lineWidth = 4; ctx.stroke();
      }
    }
  }
  if (surface === 'moss' || surface === 'stone' || surface === 'plaster') {
    const moss = surface === 'moss';
    for (let i = 0; i < (moss ? 420 : 125); i++) {
      const x = random() * size, y = size * (moss ? random() : .71 + .29 * random());
      const r = 3 + random() * (moss ? 74 : 22);
      const wash = pigment.createRadialGradient(x, y, 0, x, y, r);
      wash.addColorStop(0, moss ? 'rgba(91,122,63,.65)' : 'rgba(123,137,81,.32)');
      wash.addColorStop(1, 'rgba(125,146,81,0)');
      pigment.fillStyle = wash; pigment.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  if (surface === 'glaze' || surface === 'brass') {
    for (let i = 0; i < 26; i++) {
      const y = 22 + i * 28, alpha = i % 4 === 0 ? .18 : .08;
      pigment.beginPath();
      pigment.moveTo(0, y + 7); pigment.bezierCurveTo(243, y - 15, 522, y + 24, size, y - 8);
      pigment.strokeStyle = 'rgba(255,249,213,' + alpha + ')';
      pigment.lineWidth = 4 + random() * 9; pigment.stroke();
    }
  }
  if (surface === 'cloth') {
    if (clothColor) {
      pigment.globalCompositeOperation = 'multiply';
      pigment.fillStyle = clothColor;
      pigment.fillRect(0, 0, size, size);
      pigment.globalCompositeOperation = 'source-over';
    }
    pigment.strokeStyle = '#eace91'; pigment.lineWidth = 9;
    pigment.strokeRect(31, 27, size - 62, size - 54);
    pigment.lineWidth = 3; pigment.strokeRect(51, 47, size - 102, size - 94);
    function diamond(x: number, y: number, r: number) {
      pigment.beginPath(); pigment.moveTo(x, y - r); pigment.lineTo(x + r * .63, y);
      pigment.lineTo(x, y + r); pigment.lineTo(x - r * .63, y);
      pigment.closePath(); pigment.stroke();
    }
    pigment.lineWidth = 11;
    diamond(size / 2, 328, 125);
    pigment.lineWidth = 5;
    diamond(size / 2, 328, 86);
    diamond(size / 2, 124, 36);
    diamond(size / 2, 533, 46);
    diamond(size / 2, 616, 23);
  }

  const map = new T.CanvasTexture(pigment.canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  const bumpMap = new T.CanvasTexture(relief.canvas);
  bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
  bumpMap.anisotropy = 4;
  const textures = { map, bumpMap };
  cache.set(key, textures);
  return textures;
}

export function applyPaintedLight(material: T.MeshStandardMaterial) {
  material.customProgramCacheKey = () => 'town-painted-cel-rim-v1';
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        vec3 townSun = directionalLights[0].direction;
        float lit = dot(normal, townSun) * .5 + .5;
        float cel = .74 + .14 * smoothstep(.32,.43,lit) + .12 * smoothstep(.66,.79,lit);
        reflectedLight.directDiffuse *= cel;
        reflectedLight.indirectDiffuse *= mix(vec3(.82,.86,1.05),vec3(1.08,1.00,.89),lit);
        float facing = max(dot(normal, normalize(vViewPosition)), 0.0);
        float rim = smoothstep(.40,.94,1.0-facing) * smoothstep(-.45,.68,dot(normal,townSun));
        totalEmissiveRadiance += vec3(1.0,.62,.25) * rim * .14;
      #endif
    `);
  };
}

export function paintedMaterial(surface: PaintedSurface, parameters: T.MeshStandardMaterialParameters = {}) {
  const clothColor = surface === 'cloth' ? '#' + new T.Color(parameters.color ?? '#ffffff').getHexString() : undefined;
  const material = new T.MeshStandardMaterial({
    ...paintedTextures(surface, clothColor),
    roughness: surface === 'glaze' ? .64 : .91,
    bumpScale: surface === 'stone' || surface === 'plaster' ? .042 : .019,
    ...parameters,
    ...(clothColor ? { color: '#ffffff' } : {})
  });
  applyPaintedLight(material);
  return material;
}
