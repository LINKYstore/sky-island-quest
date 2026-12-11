import * as T from 'three';

export function makeWindCape(parent, {
  color = '#ffb46b', hem = '#dd783d', trim = '#ffe09a', origin = 1.065,
  scale = 1, back = 1, roughness = 1, collarDepth = .075, crossCurve = .18, minDepth = 0
} = {}) {
  const cols = 26, rows = 17;
  const geometry = new T.PlaneGeometry(1, 1, cols, rows);
  const palette = [new T.Color(color), new T.Color(hem), new T.Color(trim)];
  const colors = [];
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const shade = palette[row === rows || col === 0 || col === cols ? 2 : row > 12 ? 1 : 0];
    colors.push(shade.r, shade.g, shade.b);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const material = new T.MeshStandardMaterial({
    color: 0xffffff, roughness, side: T.DoubleSide, vertexColors: true
  });
  const cape = new T.Mesh(geometry, material);
  cape.castShadow = cape.receiveShadow = true;
  cape.frustumCulled = false;
  parent.add(cape);
  const points = geometry.attributes.position;
  points.setUsage(T.DynamicDrawUsage);

  function update(time, stride = 0, glide = 0) {
    for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
      const v = row / rows, u = col / cols * 2 - 1;
      const wing = v * (.27 + glide * .92);
      const x = u * (.235 + wing);
      const y = -v * (.72 - glide * .41) + v * Math.abs(u) * (.14 + glide * .25);
      const z = collarDepth + crossCurve * (1 - u * u) + v * (.16 + glide * .85 + stride * .22);
      const wave = Math.sin(u * 5.2 - time * 6.7 + v * 4.4) * v * (.068 + glide * .075)
        + Math.sin(time * 4 + u * 8) * v * v * .044;
      points.setXYZ(row * (cols + 1) + col, x * scale, origin + (y + wave) * scale, back * Math.max(minDepth, z + wave * .62) * scale);
    }
    points.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  update(0);
  return { update, cape };
}
