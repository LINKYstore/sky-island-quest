import * as T from 'three';

export function makeStormRuby(radius){
  const ruby=new T.MeshStandardMaterial({color:0x5f1632,emissive:0x8a092c,emissiveIntensity:.7,roughness:.25,metalness:.37,flatShading:true});
  const crystal=new T.Mesh(new T.IcosahedronGeometry(radius,0),ruby);
  crystal.scale.set(.8,1.48,.72);
  const seams = new T.LineSegments(new T.EdgesGeometry(crystal.geometry),new T.LineBasicMaterial({color:0xff715d,transparent:true,opacity:.48}));
  crystal.add(seams);
  return crystal;
}
