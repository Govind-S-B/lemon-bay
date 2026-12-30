import * as T from 'three';
import { instanceSheet } from '../../scenery/core.js';
import { settings } from '../../scenery/settings.js';
import { palette } from '../../scenery/materials.js';
import { plantMaterial, meadow as verge, sod } from '../../scenery/plants.js';
import { undergrowth } from '../../scenery/ground.js';
import { masonry, trail } from '../../scenery/stone.js';
import { cascade } from '../../scenery/ravine.js';
import { landscape } from './land.js';
import { terrain } from './terrain.js';
import { groves } from './groves.js';
import { marsh } from './marsh.js';
import { lake } from './lake.js';
import { fringe } from './fringe.js';
import { flowers } from './flowers.js';

export function buildMeadow(scene,renderer,study={}) {
  const model=new T.Group(), late=new T.Group(), air=new T.Group(), water=new T.Group();
  model.name='Lemon Bay • summer pasture';
  late.name='Meadow • ground cover';
  air.name='Meadow • breeze';
  scene.add(model);
  const pal=palette(settings.light);
  const land=landscape();
  // Use the shaded understory coordinates in a dry fold of woodland. No
  // cascade, cliff or coast geometry is added to the study.
  const glade=cascade({...settings.falls,x:-39,z:12,rotation:0});
  const granite=masonry(model,pal,glade);
  const rock={ put(r,x,y,z,w,h,d,...rest){
    land.exclude(x,z,Math.max(w,d)*.81);
    return granite.put(r,x,y,z,w,h,d,...rest);
  }};
  pal.blades={value:undergrowth(renderer)};
  pal.plants=plantMaterial(pal);
  const grass=sod(late,pal);
  trail(model,pal,land,rock,settings.trail);
  const wood=groves(model,pal,land,glade,rock,grass,renderer,study.firs);
  const reeds=marsh(model,pal,land,rock);
  const stones=granite.finish();
  const shadePlants=fringe(model,pal,land,wood.stems,grass);
  const trim=verge(late,pal,land,grass,settings.verge);
  const garden=flowers(late,pal,land);
  const insects=study.butterflies?.(air,pal,land,garden.pollen);
  const tall=study.meadow?.({late,air,pal,land,renderer});
  const growth=grass.build();
  terrain(model,pal,land,study.surface);
  model.add(late,air);
  late.visible=air.visible=false;
  pal.uniforms.records.value=instanceSheet(model,renderer.stream);
  pal.bake(renderer,scene);
  late.visible=air.visible=true;
  scene.add(water);
  const bedDepth=lake(water,pal,land);
  if(air.children.length){
    water.add(air);
    // Grass tips move outside the lake's projected scissor rectangles.
    delete water.userData.channel;
  }
  return {
    light:{...pal.uniforms,blades:pal.blades}, road:land.road, water, bedDepth,
    cull(f){
      wood.cull(f); shadePlants.cull(f); reeds.cull(f); stones(f); trim(f); grass.cull(f);
      garden.cull(f); tall?.cull?.(f);
    },
    update(time,zoom){
      pal.uniforms.time.value=time;
      wood.update(zoom); shadePlants.update(zoom); reeds.update(zoom); growth(zoom);
      garden.update(zoom); tall?.update?.(zoom,time);insects?.update?.(zoom,time);
    }
  };
}
