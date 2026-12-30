import { random, TAU, smooth, noise, rgb, blend } from '../../scenery/core.js';
import { forest } from '../../scenery/forest.js';
import { settings } from '../../scenery/settings.js';
import { woodland } from './land.js';

// Use the existing canopy sculptor and its folded leaf detail. Supplying
// a stand list lets the meadow end at one forest edge instead of a ring.
export function groves(model,pal,land,glade,rock,sod,renderer,firs) {
  const r = random(61764), understory = random(1447), occupied = new Map();
  const stems = glade.saplings;
  const cell = (x,z) => Math.floor(x/4)*256+Math.floor(z/4);
  function clear(x,z,w) {
    const key = cell(x,z);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
      const near=occupied.get(key+i*256+j);
      if(near) for(const tree of near)
        if((tree.x-x)**2+(tree.z-z)**2 < ((tree.w+w)*1.27)**2) return false;
    }
    return true;
  }
  function oak(x,z,w,kind,a,stretch=1) {
    if(land.shore(x,z)<.53*w || land.path(x,z)<3.26+.18*w || !clear(x,z,w)) return;
    const key = cell(x,z);
    const list = occupied.get(key) || [];
    const tree = {x,z,y:land.ground(x,z)-.087*w,w,h:w*stretch,kind,a};
    list.push(tree); occupied.set(key,list);
    stems.push(tree);
    land.shade(x,z,w*1.27,.57);
    land.exclude(x,z,w*.78);
  }
  // Pairs on the two wooded headlands, with most of the near shore open.
  for (const [t, setback, w, shape, angle] of [
    [.021,1.05,1.14,6,.69],[.045,1.61,.73,0,3.57],[.068,3.54,.87,1,.65],
    [.116,1.24,.57,4,3.14],[.31,1.02,1.04,7,3.98],[.342,1.46,.62,4,.28],
  ]) oak(...land.rim(t,setback), w,shape,angle);
  // Leave enough light between the mature oaks for a sequence of younger
  // forms leading out of the wood, then a few isolated field trees.
  for(const [x,z,w,k,a] of [
    [-30.77,-21.4,.72,0,4.38],[-27.6,-20.3,.46,7,4.13],[-27.75,-18.2,.38,4,.73],
    [-29.8,-16.3,.91,6,.59],[-31.7,-13.9,.59,4,4.18],[-32.2,6,.85,7,3.6],
    [-31.7,9,.52,3,.73],[-30,10.2,.36,5,2.93],[-29.2,8.7,.28,4,3.24],
    [-33.74,23.41,.68,1,3.98],[-32.1,25.3,.37,5,.91],[-31.3,19.5,1.07,1,.86],[-32,16.4,.69,0,3.27],
    [-21.4,-30.8,.83,6,.79],[-19.34,-29.54,.38,3,2.9],[-18.14,-34.19,.54,1,.71],[-23.9,-32.3,.56,7,3.67],
    [-21.2,35.8,1.12,6,.97],[-23.2,37.3,.64,4,3.83],
    [35.2,15.7,1.04,1,3.92],[37.6,16.44,.68,7,.35],[36.5,19,.52,4,2.94],
    [35.2,-21.6,.72,3,3.75],[38.7,-12.7,.32,4,.57],
    [41.2,-9.1,.47,7,3.19],[38,-9.7,.28,0,1.07],
  ]) oak(x,z,w,k,a);
  for(let i=0;i<12200;i++){
    const x=r(-84,-23), z=r(-84,47), wood=woodland(x,z);
    if (r()>wood*wood || wood<.1) continue;
    const w=r(.51,1.06)*(.72+.35*wood);
    oak(x,z,w,Math.floor(r(0,8)),r(0,TAU),r(.89,1.12));
  }
  // Small copses break up distant hills beyond the opening frame.
  for(let i=0;i<148;i++) {
    const x=r(-76,78), z=r(-77,78);
    if (Math.max(Math.abs(x),Math.abs(z)) < 49 || woodland(x,z)>.27) continue;
    const count=r(1,6);
    for(let j=0;j<count;j++) oak(x+r(-3,3),z+r(-3,3),r(.49,1.12),j%8,r(0,TAU));
  }
  function bush(x,z,w) {
    if(land.shore(x,z)<w*.77 || land.path(x,z)<2.23 || !clear(x,z,.198*w)) return;
    const y=land.ground(x,z)-w*.174;
    glade.trees.push([x,y,z,w]);
    land.shade(x,z,w*1.84,.49);land.exclude(x,z,w);
  }
  const s=understory;
  for(const {x,z,w} of stems){
    if (Math.max(Math.abs(x),Math.abs(z))>67 || s()<.24) continue;
    const turn=s(0,TAU), n=s(1,5);
    for(let j=0;j<n;j++){
      const a=turn+.69*j, d=s(1.06,2.64)*w;
      bush(x+Math.cos(a)*d,z+Math.sin(a)*d,s(.34,.79)*w);
    }
  }
  for(let i=0;i<840;i++) {
    const x=s(-69,-28),z=s(-64,37);
    if (s() < smooth(.03,.77,woodland(x,z))) bush(x,z,s(.46,.965));
  }
  // Low stones on the inside of a few bends. A low growth of leaves
  // shows how far the scale has fallen away from the high woods.
  for(const [x,z,size] of [
    [-27.3,27.5,.84],[-8.3,38,.58],[12.5,29.8,.59],[29.8,19.7,.45],
    [39.2,4.5,.9],[30.8,-16.3,.57],[25.3,-35.2,.68],[-25.8,-24.4,.62],
    [-33.3,12,.67],[-35.6,-16.8,.57],[4,-54,.84],[32.4,35.3,.75]
  ]){
    for(let i=0;i<4;i++) bush(x+s(-2.6,.67)*size, z+s(-2.32,.41)*size,size*s(.32,.81));
    for(let i=0;i<12;i++){
      const a=s(0,TAU), f=i===0?0:s(.65,2.92)*size;
      const u=x+f*Math.cos(a), v=z+f*Math.sin(a);
      const w=size*(i===0?1:i<4?s(.34,.68):s(.085,.27));
      const h=w*s(.61,1.32);
      rock.put(s,u,land.ground(u,v)-.29*h,v,w,h,w*s(.59,1.1),a,
        blend(rgb(0x716e73),rgb(0xb3aca1),noise(u*.34,v*.3)));
      land.shade(u,v,w*1.32,.53);
    }
  }
  const alpine = [], select = random(8741);
  if(firs) glade.saplings=stems.filter(t=>{
    const {x,z}=t;
    const pocket = noise(x*.174+.22,z*.177-1.42);
    const deep = smooth(-28,-47,x);
    const rate = (.094 + .62*smooth(.35,.89,pocket)) * (.66+.56*deep);
    if (x > -28 || z > 25 || select()>rate) return true;
    alpine.push(t);
    return false;
  });
  const evergreen=firs?.(model,pal,land,alpine);
  const oaks=forest(model,pal,land,glade,{...settings.forest,density:0,hue:-1.5},rock,sod,()=>false,renderer);
  return {
    update(zoom){oaks.update(zoom);evergreen?.update(zoom);},
    cull(f){oaks.cull(f);evergreen?.cull(f);},
    stems
  };
}
