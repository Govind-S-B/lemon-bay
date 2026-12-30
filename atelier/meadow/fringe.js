import { Shape, Scatter, random, rgb, blend, tint, TAU, noise, smooth, visibleInstances } from '../../scenery/core.js';
import { tuft, fern, plantGeometry, drawPlantDetail } from '../../scenery/plants.js';

// The shelter under a tree supports wider leaves and shorter grass. Repeat
// that progression in miniature at stones, and around the bases of rushes.
export function fringe(model,pal,land,stems,sod) {
  const r=random(1813);
  const clumps=new Scatter(model,pal.plants,'Forest edge • small ferns and broad leaves');
  const forms=Array.from({length:7},(_,i)=>{
    const s=new Shape();
    s.far=[];
    if(i<3) fern(s,r,0,0,0,1);
    else tuft(s,r,0,0,0,1,blend(rgb(0x52932d),rgb(0xb4c837),r(.21,.83)));
    return plantGeometry(s);
  });
  function leaf(x,z,h,frond=false) {
    if (land.shore(x,z)<.02 || land.path(x,z)<1.47 || Math.max(Math.abs(x),Math.abs(z))<24.84) return;
    const g=forms[Math.floor(frond?r(0,3):r(3,7))];
    clumps.put(g,x,land.ground(x,z)-.037,z,h,h*r(.84,1.15),h,r(0,TAU),
      tint([1,1,1],r(.878,1.113)));
    land.shade(x,z,.89*h,.35);
    land.exclude(x,z,h*.4);
  }
  function patch(x,z,w) {
    const a=r(.03,TAU);
    for(let j=0;j<4;j++){
      const t=a+j*1.68, f=j===0?0:r(.44,.91)*w;
      leaf(x+f*Math.cos(t),z+f*Math.sin(t),w*(j?r(.26,.61):1),j===0&&r()<.54);
    }
  }
  for (const {x,z,w} of stems){
    if (Math.max(Math.abs(x),Math.abs(z))>64 || (x<-44 && r()<.82)) continue;
    const start=r(.24,1.61);
    for(let i=0;i<3;i++){
      const a=start+i*2.12, d=w*r(.66,1.42);
      patch(x+d*Math.cos(a),z+d*Math.sin(a),w*r(.32,.68));
    }
  }
  // The grass overhangs calm banks except for a few worn pebbly gaps.
  const cut=rgb(0x669535),sun=rgb(0xb9cd45);
  for(let i=0;i<920;i++){
    const t=i/920;
    const spread=noise(t*55,7);
    const base=.04+.44*smooth(.42,.81,noise(2,t*23));
    for(let j=0;j<10;j++){
      const off=base+.127*j+r(-.042,.042);
      if(r()>.43+spread*.69 || off>1.5)continue;
      const [x,z]=land.rim(t+r(-.00074,.00074),off);
      if(land.shore(x,z)<-.014) continue;
      const light=noise(x*.96,z*.96);
      const size=(.078+.159*light)*r(.86,1.19);
      sod.put(r,x,land.ground(x,z)-.008,z,size,blend(cut,sun,light*.85),r(.51,2.1));
      if(j===0 && r()<.061) leaf(x,z,.21+.179*light);
    }
  }
  // The low verge near the woodland road changes from turf to tiny
  // broken shoulders instead of cutting the pull-off out of the hillside.
  for(let i=0;i<4500;i++){
    const x=r(-40,-25),z=r(-17.5,7.4);
    const track=land.path(x,z);
    if(track<1.15 || track>4.25)continue;
    const tufting=noise(x*1.21,z*1.25);
    if(tufting<r(.07,.63)) continue;
    sod.put(r,x,land.ground(x,z),z,r(.092,.217),blend(cut,sun,tufting*.71),r(1.2,3.7));
  }
  for(const [x,z,f] of [[-30.8,4.1,.45],[-32.7,2.6,.61],[-30.9,-12.3,.45],[-31.9,-9.6,.46],[-29.3,-7.3,.232]])
    patch(x,z,f);
  const meshes=clumps.build();
  const cull=visibleInstances(meshes);
  return {cull,update(zoom){drawPlantDetail(meshes,zoom);}};
}
