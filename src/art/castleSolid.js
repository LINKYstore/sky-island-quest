import {Vector3} from 'three';

// Castle surfaces are solid all the way down to the island, including the cap inside the crown.
// Rasterize the loaded meshes once. The padded footprint leaves room for the traveler's body.
export function makeCastleSolid(centerZ,size){
  const cell=.125, radius=.30, half=Math.ceil((size*.5+radius+cell)/cell);
  const width=half*2+1;
  let heights,peak=size;
  function bake(castle){
    const surface=new Float32Array(width*width);
    const a=new Vector3(),b=new Vector3(),c=new Vector3();
    const grid=(value)=>Math.round(value/cell)+half;
    castle.updateWorldMatrix(true,true);
    castle.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const geometry=mesh.geometry,vertices=geometry.attributes.position,index=geometry.index;
      const count=index?.count??vertices.count;
      function vertex(out,i){
        out.fromBufferAttribute(vertices,index?index.getX(i):i).applyMatrix4(mesh.matrixWorld);
        out.z-=centerZ;
        const slot=grid(out.z)*width+grid(out.x);
        surface[slot]=Math.max(surface[slot],out.y);
      }
      for(let i=0;i<count;i+=3){
        vertex(a,i);vertex(b,i+1);vertex(c,i+2);
        const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z,det=bx*cz-bz*cx;
        if(Math.abs(det)<1e-8)continue;
        const left=grid(Math.min(a.x,b.x,c.x)),right=grid(Math.max(a.x,b.x,c.x));
        const back=grid(Math.min(a.z,b.z,c.z)),front=grid(Math.max(a.z,b.z,c.z));
        for(let z=back;z<=front;z++)for(let x=left;x<=right;x++){
          const dx=(x-half)*cell-a.x,dz=(z-half)*cell-a.z;
          const u=(dx*cz-dz*cx)/det,v=(bx*dz-bz*dx)/det;
          if(u<0||v<0||u+v>1)continue;
          const slot=z*width+x;
          surface[slot]=Math.max(surface[slot],a.y+u*(b.y-a.y)+v*(c.y-a.y));
        }
      }
    });
    const padded=new Float32Array(surface.length),reach=Math.ceil(radius/cell);
    for(let z=0;z<width;z++)for(let x=0;x<width;x++){
      const h=surface[z*width+x];
      if(h<=0)continue;
      for(let dz=-reach;dz<=reach;dz++)for(let dx=-reach;dx<=reach;dx++){
        if((dx*dx+dz*dz)*cell*cell>radius*radius)continue;
        const nx=x+dx,nz=z+dz;
        if(nx<0||nx>=width||nz<0||nz>=width)continue;
        const slot=nz*width+nx;padded[slot]=Math.max(padded[slot],h+.012);
      }
    }
    peak=padded.reduce((a,b)=>Math.max(a,b),0);
    heights=padded;
  }
  function height(x,z){
    const dz=z-centerZ;
    if(!heights)return Math.abs(x)<size*.5+radius&&dz>-size*.49-radius&&dz<size*.34+radius?size:-Infinity;
    const ix=Math.round(x/cell)+half,iz=Math.round(dz/cell)+half;
    return ix<0||iz<0||ix>=width||iz>=width?-Infinity:(heights[iz*width+ix]||-Infinity);
  }
  function slide(p,from,step){
    const distance=Math.hypot(p.x-from.x,p.z-from.z);
    if(!distance)return;
    const n=Math.max(1,Math.ceil(distance/(cell*.65)));
    const dx=(p.x-from.x)/n,dz=(p.z-from.z)/n,limit=from.y+step+.018;
    let x=from.x,z=from.z;
    for(let i=0;i<n;i++){
      if(height(x+dx,z+dz)<=limit){x+=dx;z+=dz;}
      else{
        if(dx&&height(x+dx,z)<=limit)x+=dx;
        if(dz&&height(x,z+dz)<=limit)z+=dz;
      }
    }
    p.x=x;p.z=z;
  }
  return {bake,height,slide,get peak(){return peak;}};
}
