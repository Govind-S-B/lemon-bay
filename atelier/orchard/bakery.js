import {TAU, smooth, random} from '../../scenery/core.js';
import {group, joint, box, beam, ball, timber, drum, relief, lathe, rod, band, pipe, WOOD, LAMP, LEAF} from '../../game/objects/kit.js';
import {milk, plaster, cedar, espresso, caramel, ochre, trimStone, biscuit, frontDoor, arch, pane, foundation, pitchedRoof, flowerBox, leafSpray, steps} from '../../game/objects/craft.js';
import {smoke,glow} from '../../game/objects/effects.js';
import {loaf, basket} from '../../game/objects/produce.js';

function hearth(root){
  // The oven projects from the house. Voussoirs follow the arch at the
  // mouth. Its flue runs back into the chimney over a small stack of fuel.
  const p=group(root,1.138,0,-.017,.186);
  const bricks=[0x9c5338,0xae5d3a,0xb2674c,0x985039,0xbb6f45,0xac6240];
  const r=random(7835);
  foundation(p,1.234,1.716);
  box(p,0x774734,0,1.151,0,1.265,1.689,1.613,.135);
  for(let j=0;j<7;j++){
    const n=j%2?4:3;
    for(let k=0;k<n;k++){
      const z=((k+.5)/n-.5)*1.664;
      box(p,bricks[Math.floor(r(0,bricks.length))],.605,.45+.22*j,z,.173,.217,1.665/n-.013,.031);
    }
  }
  box(p,0xae6540,0,1.993,0,1.32,.252,1.692,.077);
  box(p,0xbe7851,-.02,2.156,-.22,1.145,.195,1.274,.071);
  box(p,0x944d30,-.02,2.292,-.42,.924,.16,.908,.045);
  const chim=group(p,-.02,2.245,-.461);
  for(let row=0;row<4;row++){
    const lane=group(chim,0,.134+row*.234,0,row*Math.PI*.5);
    for(const s of [-1,1])box(lane,bricks[(row+(s+1))%6],s*.189,0,0,.372,.229,.752,.036);
  }
  box(chim,0x79584b,0,1.022,0,.879,.164,.865,.04);
  box(chim,0xc27950,0,1.136,0,.935,.158,.937,.051);
  box(chim,0x433232,0,1.221,0,.666,.042,.627,.074);
  const plume=smoke(chim,0,1.235,0,.83);

  box(p,espresso,0,.496,.817,1.088,.514,.094,.028);
  for(let j=0;j<7;j++){
    const k=j<4?0:1;
    const log=group(p,(j-(k?5:1.5))*.234,.417+.197*k,.915+r(-.06,.09));
    log.rotation.x=Math.PI*.5;
    drum(log,espresso,0,0,0,.122,.269,.116,WOOD,9);
    drum(log,caramel,0,.141,0,.091,.026,.087,WOOD,9);
  }
  for(const side of [-1,1])box(p,trimStone,.547*side,.465,.878,.199,.575,.229,.046);
  box(p,0xb99e81,0,.814,.971,1.492,.203,.563,.056);
  arch(p,0x56322a,0,.883,.878,1.246,1.124,.203,.473);
  arch(p,0x3f2520,0,.894,.969,1.041,.941,.082,.444);
  for(const side of [-1,1])for(let i=0;i<2;i++)box(p,bricks[i+2],side*.559,1.024+i*.222,.966,.224,.218,.24,.037);
  for(let i=0;i<9;i++){
    const a=(i+.5)*Math.PI/9;
    const b=group(p,.566*Math.cos(a),1.361+.542*Math.sin(a),.987);
    b.rotation.z=a-Math.PI*.5;
    relief(b,i===4?0xdda571:bricks[i%6],0,0,0,[[-.068,-.103],[.068,-.103],[.097,.114],[-.097,.114]],.216,.016);
  }
  for(let i=-4;i<=4;i++){
    ball(p,i%2?0xaa3b1d:0xe86e17,i*.111,.969,1.06,.116,r(.036,.113),.099,LAMP,0);
  }
  const fire=[];
  for(let i=0;i<5;i++){
    const tongue=joint(p,(i-2)*.156,.962,1.028+(i%2)*.026);
    lathe(tongue,i%2?0xdf5618:0xfd8713,0,0,0,[[0,0],[.126,.043],[.137,.174],[.049,.411],[0,.668]],LAMP,9);
    ball(tongue,0xffb11a,.017,.096,.098,.079,.193,.045,LAMP);
    fire.push(tongue);
  }
  const light=glow(p,.016,1.387,1.14,1.866);
  const peel=joint(p,0,.958,.436);
  peel.name='Bread peel';
  timber(peel,0xa67349,0,0,.06,.824,.096,.741,.041);
  rod(peel,cedar,[0,0,.417],[0,.016,.792],.044,WOOD,.066);
  const bun=joint(peel,0,.089,.119);
  loaf(bun,0,0,0,.652);
  return (t,phase)=>{
    plume(t);
    const pull=smooth(.548,.739,phase)-smooth(.847,.979,phase);
    const close=1-pull*.511;
    light(close*(.574+.078*Math.sin(12.2*t)+.091*Math.sin(t*7)));
    fire.forEach((flame,i)=>{
      flame.rotation.z=.193*Math.sin(8.3*t+i*1.42)+.103*Math.cos(i*2.08+4*t);
      flame.scale.y=close*(1.032-.114*(i-2)**2-.226*(i%2)+.208*Math.sin(10*t+1.861*i)+.114*Math.cos(t*17+i*2.234));
    });
    peel.position.z=.591+pull*.832;
    peel.rotation.x=-.097*pull;
    bun.scale.setScalar(.004+smooth(.215,.566,phase)*(1-smooth(.842,.905,phase)));
  };
}

function shop(root){
  const p=group(root,-.534,0,-.218);
  foundation(p,2.256,2.662);
  box(p,plaster,0,1.092,0,2.17,1.741,2.604,.057);
  relief(p,plaster,0,1.849,0,[[-1.07,-.127],[1.07,-.127],[1.09,.157],[.654,.614],[0,1.278],[-.655,.614],[-1.09,.157]],2.543,.046);
  for(const x of [-1.029,1.029])for(const z of [-1.252,1.252])timber(p,cedar,x,1.084,z,.173,1.663,.196);
  for(const y of [.381,1.811])timber(p,cedar,0,y,1.307,2.221,.142,.14);
  // Soft clay tiles. Keep the timber eaves low over the shop window.
  pitchedRoof(p,[[0,3.173],[.353,2.864],[.664,2.46],[1.041,2.076],[1.412,1.874]],3.007,ochre,371,0x965934);
  for (const side of [-1,1]){
    beam(p,cedar,[side*.849,1.861,1.299],[side*.493,2.302,1.299],.094,.104);
  }
  pane(p,0,2.262,1.293,.51,.491,0x5f7763);
  flowerBox(p,0,1.847,1.415,.728,0xedaf60);
  frontDoor(p,-.535,.269,1.302,.714,1.278,0x537769);
  steps(p,-.539,1.558,1.026,.264,2);
  pane(p,.496,1.235,1.304,.712,.679,0,true);
  const shelf=group(p,.521,.864,1.564);
  timber(shelf,cedar,0,-.345,-.047,1.026,.654,.431);
  timber(shelf,caramel,0,0,0,1.126,.115,.626,.033);
  for(const x of [-.46,.46])timber(shelf,espresso,x,-.415,.181,.109,.868,.126);
  const bread=[];
  for(let i=0;i<3;i++){
    const bun=joint(shelf,.274*(i-1),.098,.028,(i-1)*-.351+1.491);
    loaf(bun,0,0,0,.528);
    bread.push(bun);
  }
  const hamper=basket(p,1.212,.023,1.946,.592,.352);
  for(let i=0;i<4;i++){
    const rod=loaf(hamper,.181*(i-1.5),.789+.095*(i%2),i%2?-.113:.099,1.083);
    rod.scale.set(1.061,.593,.463);
    rod.rotation.z=1.602-(i-1.5)*.138;
  }
  leafSpray(p,-1.249,0,1.364,.466,413,true);
  leafSpray(p,-.795,0,-1.483,.525,716);
  leafSpray(root,1.601,.011,-1.097,.38,201);
  return stock=>bread.forEach((b,i)=>b.scale.setScalar(.827+.162*stock+.162*(stock>i/4)));
}

export function bakery(root){
  const bake=hearth(root);
  const restock=shop(root);
  return (t,{phase,stock})=>{bake(t,phase);restock(stock);};
}
