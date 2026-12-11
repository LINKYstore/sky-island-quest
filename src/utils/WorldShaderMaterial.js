import { ShaderMaterial } from 'three';

// Custom world shaders must read and write the same depth scale as Three's mesh materials.
/** @param {import('three').ShaderMaterialParameters} parameters */
export function worldShaderMaterial(parameters) {
  return new ShaderMaterial({
    ...parameters,
    vertexShader: `
      #include <logdepthbuf_pars_vertex>
      #define main worldVertex
      ${parameters.vertexShader}
      #undef main
      void main() {
        worldVertex();
        #ifdef USE_LOGARITHMIC_DEPTH_BUFFER
          vFragDepth = 1.0 + gl_Position.w;
          vIsPerspective = float(projectionMatrix[2][3] == -1.0);
        #endif
      }
    `,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      #define main worldFragment
      ${parameters.fragmentShader}
      #undef main
      void main() {
        #include <logdepthbuf_fragment>
        worldFragment();
      }
    `
  });
}
