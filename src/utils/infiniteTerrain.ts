import { createNoise2D } from 'simplex-noise';

export const CHUNK_SIZE = 40;
export const TERRAIN_STEP = 1;
const WORLD_SEED = 0x1c10a5;

export function chunkRandom(cx: number, cz: number) {
  let seed = WORLD_SEED ^ Math.imul(cx, 0x9e3779b1) ^ Math.imul(cz, 0x85ebca77);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const noise = createNoise2D(chunkRandom(0, 0));

export function terrainVertexHeight(x: number, z: number) {
  // Leave room for the last triangle crossing the town's flat radius.
  const blend = Math.max(0, Math.min(1, (Math.hypot(x, z) - 30) / 16));
  if (blend === 0) return 0;
  const hills = 5.5 * noise(x / 58, z / 58) + 1.45 * noise(x / 21, z / 21);
  return blend * blend * (3 - 2 * blend) * hills;
}

export function getTerrainHeight(x: number, z: number, vertex = terrainVertexHeight) {
  const left = Math.floor(x / TERRAIN_STEP) * TERRAIN_STEP;
  const top = Math.floor(z / TERRAIN_STEP) * TERRAIN_STEP;
  const u = (x - left) / TERRAIN_STEP;
  const v = (z - top) / TERRAIN_STEP;
  const right = left + TERRAIN_STEP;
  const bottom = top + TERRAIN_STEP;
  const east = vertex(right, top);
  const south = vertex(left, bottom);
  // Sample the same triangle as the rendered mesh, including on chunk seams.
  return u + v <= 1
    ? (1 - u - v) * vertex(left, top) + u * east + v * south
    : (u + v - 1) * vertex(right, bottom) + (1 - v) * east + (1 - u) * south;
}

export function streamChunks<T>(
  load: (cx: number, cz: number) => T,
  unload: (chunk: T) => void,
  radius: 1 | 2 = 2,
) {
  const chunks = new Map<string, T>();
  let cx = Infinity, cz = Infinity;
  return {
    update(x: number, z: number) {
      const nextX = Math.floor(x / CHUNK_SIZE);
      const nextZ = Math.floor(z / CHUNK_SIZE);
      if (nextX === cx && nextZ === cz) return;
      cx = nextX;
      cz = nextZ;
      const visible = new Set<string>();
      for (let j = cz - radius; j <= cz + radius; j++) {
        for (let i = cx - radius; i <= cx + radius; i++) {
          const key = i + ':' + j;
          visible.add(key);
          if (!chunks.has(key)) chunks.set(key, load(i, j));
        }
      }
      for (const [key, chunk] of chunks) {
        if (visible.has(key)) continue;
        unload(chunk);
        chunks.delete(key);
      }
    },
    values: () => chunks.values(),
  };
}
