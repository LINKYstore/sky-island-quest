import * as T from 'three';

export function addCapeFabricCoordinates(geometry, morphIndex){
  if(geometry.hasAttribute('capeFabric'))return;
  const position=geometry.attributes.position;
  const morph=geometry.morphAttributes.position?.[morphIndex];
  const extension=new Float32Array(position.count);
  let top=-Infinity,bottom=Infinity,longest=0;
  for(let i=0;i<position.count;i++){
    const y=position.getY(i);
    top=Math.max(top,y);
    bottom=Math.min(bottom,y);
    if(!morph)continue;
    const change=geometry.morphTargetsRelative?morph.getY(i):morph.getY(i)-y;
    extension[i]=Math.max(0,-change);
    longest=Math.max(longest,extension[i]);
  }

  const coords=new T.Float32BufferAttribute(position.count*2,2);
  const height=Math.max(top-bottom,1e-6);
  for(let i=0;i<position.count;i++){
    const vertical=(top-position.getY(i))/height;
    // FlightSpread lengthens the hem unevenly. Its authored downward
    // displacement follows the curved edge on both sides of the fabric.
    const hem=longest>0?extension[i]/longest:vertical;
    coords.setXY(i,vertical,hem);
  }
  geometry.setAttribute('capeFabric',coords);
}

export function applyCapeFabric(material,trimColor){
  material.roughness=.78;
  material.metalness=.05;
  material.side=T.DoubleSide;
  material.onBeforeCompile=shader=>{
    shader.uniforms.uCapeTrim={value:trimColor};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      attribute vec2 capeFabric;
      varying vec2 vCapeFabric;
      varying vec3 vCapeWeave;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vCapeFabric=capeFabric;
      vCapeWeave=position;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      uniform vec3 uCapeTrim;
      varying vec2 vCapeFabric;
      varying vec3 vCapeWeave;

      float capeThread(float thread){
        return cos(thread)*(1.0-smoothstep(.75,2.6,fwidth(thread)));
      }
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      float drop=smoothstep(.03,.97,vCapeFabric.x);
      float nap=capeThread((vCapeWeave.x+vCapeWeave.z)*980.0)
              *capeThread(vCapeWeave.y*1080.0);
      float hemCoord=vCapeFabric.y;
      float hemAA=clamp(fwidth(hemCoord)*.65,.004,.025);
      float goldBand=smoothstep(.968-hemAA,.968+hemAA,hemCoord);
      float innerLine=smoothstep(.924-hemAA,.924+hemAA,hemCoord)
                     *(1.0-smoothstep(.942-hemAA,.942+hemAA,hemCoord));
      vec3 yarn=diffuseColor.rgb*(mix(.77,1.14,drop)+.065*nap);
      vec3 braid=uCapeTrim*(.85+.14*nap);
      diffuseColor.rgb=mix(yarn,braid,goldBand);
      diffuseColor.rgb=mix(diffuseColor.rgb,uCapeTrim,innerLine*.32);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float grazing=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),2.4);
      float lining=gl_FrontFacing?.024:.10;
      totalEmissiveRadiance+=diffuseColor.rgb*(lining+.095*grazing);
      totalEmissiveRadiance+=uCapeTrim*(goldBand*.13+innerLine*.19);
    `);
  };
  material.customProgramCacheKey=()=> 'player-cape-velvet';
  material.needsUpdate=true;
}
