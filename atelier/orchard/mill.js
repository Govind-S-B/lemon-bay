import { TAU, random, smooth, Shape } from '../../scenery/core.js';
import {group,joint,piece,timber,box,drum,rod,beam,ball,band,lathe,oak,pine,bark,dark,cream,iron,WOOD,METAL} from '../../game/objects/kit.js';
import { terracotta, milk, plaster, biscuit, caramel, espresso, cedar, flax, glass, poppy, slate,
  frontDoor,medallion,leafSpray,pane,flowerBox,planter,fence,steps } from '../../game/objects/craft.js';
import { sack, wheat } from '../../game/objects/produce.js';
import { gleam, smoke } from '../../game/objects/effects.js';

// Stagger terracotta shingles around each ring of the mill's bell-shaped cap.
function dome(parent){
  const rows=[[1.299,2.851],[.972,3.076],[.878,3.378],[.656,3.649],[.349,3.829],[.088,3.894]];
  lathe(parent,0x704233,0,0,0,[[0,2.756],[1.259,2.756],...rows,[0,3.897]],0,22);
  const r=random(6903);
  for(let row=0;row<rows.length-1;row++){
    const s=new Shape();
    const n=[15,14,12,9,6][row];
    const [r0,h0]=rows[row],[r1,h1]=rows[row+1];
    for(let i=0;i<n;i++){
      const c=terracotta[Math.floor(r(0,terracotta.length))];
      const col=[(c>>16)/255,(c>>8&255)/255,(c&255)/255];
      const top=r(.029,.051);
      const j0=s.p.length/3;
      for(let k=0;k<4;k++){
        for(let j=0;j<6;j++){
          const u=j/5,t=Math.sin(Math.PI*u);
          const a=TAU*(i+(row%2)*.48+.013+.974*u)/n;
          const radius=[r0-.034,r0+.064+.032*t,r0+.076+.028*t,r1+.021+.013*t][k];
          const height=[h0-.019*t-.059,h0-.022*t-.044,h0+top-.024*t,h1+.047][k];
          const value=[.63,.832,.992,1.024][k]*(.975+.027*t);
          const b=s.point(radius*Math.cos(a),height,radius*Math.sin(a),col.map(x=>x*value));
          if(k&&j)s.quad(b-7,b-1,b,b-6);
        }
      }
      for(const f of [j0,j0+5])s.quad(f,f+6,f+12,f+18);
    }
    piece(parent,s.geometry(),0xffffff,0,0,0);
  }
  drum(parent,bark,0,3.948,0,.131,.225,.104,WOOD,10);
  drum(parent,0x593e30,0,4.041,0,.124,.216,.038,WOOD,9);
}
function vanes(parent){
  const head=group(parent,0,2.67,1.058);
  head.rotation.x=-.255;
  medallion(head,espresso,0,0,.149,.343,.714,WOOD,14);
  const rotor=joint(head,0,0,.496);rotor.name='Mill sails';
  for(let j=0;j<4;j++){
    const spindle=group(rotor);
    spindle.rotation.z=j*TAU/4;
    timber(spindle,espresso,.021,1.074,0,.115,2.048,.118,.037);
    timber(spindle,caramel,.033,1.077,.047,.069,2.024,.052,.016);
    const sail=group(spindle,-.017,.602,0);
    sail.rotation.y=-.208;
    // Linen bows into the wind between the timber ribs.
    for(let i=0;i<5;i++){
      const shape=new Shape();
      for(let k=0;k<4;k++){
        const t=(i+k/3)/5;
        const width=.274+.235*t;
        for(let j=0;j<=6;j++){
          const u=j/6;
          const b=shape.point(-u*width,1.424*t,.026+.064*Math.sin(Math.PI*u)+.009*Math.sin(Math.PI*k/3));
          if(j&&k)shape.quad(b-8,b-1,b,b-7);
        }
      }
      piece(sail,shape.geometry(),0xf5e4b8,0,0,0);
      const t=i/5,w=.274+.235*t;
      for(let b=0;b<4;b++){
        const rib=u=>[-u*w,1.424*t,.046+.064*Math.sin(Math.PI*u)];
        rod(sail,caramel,rib(b/4),rib((b+1)/4),.021,WOOD,.021,7);
      }
    }
    beam(sail,caramel,[-.285,-.034,.04],[-.528,1.49,.04],.054,.057);
    timber(sail,cedar,-.26,1.438,.047,.627,.082,.081,.019);
  }
  medallion(rotor,cedar,0,0,.078,.312,.222,WOOD,12);
  medallion(rotor,0xad7148,0,0,.201,.269,.091,WOOD,12);
  medallion(rotor,slate,0,0,.274,.151,.13,METAL,8);
  ball(rotor,0xa1967c,0,0,.35,.088,.091,.061);
  return t=>{rotor.rotation.z=.237-t*.709-.052*Math.sin(t*1.6);};
}
function wheatField(root){
  const r=random(961);
  fence(root,-1.749,-.368,2.94,-Math.PI/2,.604);
  const grain=joint(root,-1.448,0,-.546);
  for(let i=0;i<32;i++){
    const x=r(-.205,.434);
    const z=r(-1.32,1.528);
    const p=group(grain,x,0,z,r(-.9,.195));
    p.rotation.z=r(.097,.571);
    wheat(p,0,0,0,r(.588,1.074));
    for(const side of [1,-1]) ball(p,side===1?0xa79a39:0xcdae45,side*.086,.264,0,.066,.327,.06,0,0).rotation.z=side*-.303;
  }
  return t=>{grain.rotation.z=.016+.061*Math.sin(t*2.1)+.019*Math.sin(t*5);};
}
function hoist(parent){
  const p=group(parent,1.223,0,.046,Math.PI/2-.137);
  timber(p,espresso,0,1.112,-.303,.171,2.152,.182);
  timber(p,caramel,0,2.123,.112,.194,.19,1.171);
  beam(p,cedar,[0,1.754,-.257],[0,2.098,.213],.136,.115);
  const pulley=joint(p,0,2.122,.484);
  const disc=drum(pulley,slate,0,0,0,.167,.227,.161,METAL,12);
  disc.rotation.z=Math.PI/2;
  timber(pulley,biscuit,0,0,0,.269,.091,.247);
  const chain=joint(p,0,2.064,.583);
  rod(chain,0xebc780,[0,0,0],[0,-1,0],.026,WOOD);
  const bag=joint(p,0,0,.583);
  bag.name='Sack lift';
  sack(bag,0,-.698,0,.696,.16);
  const bins=joint(p,0,0,-.076);
  sack(bins,.884,.014,.329,.752,.247).rotation.z=-.082;
  return (phase,stock)=>{
    const lift=smooth(.033,.459,phase)-smooth(.573,.963,phase);
    bag.position.y=.787+.835*lift;
    chain.scale.y=2.113-bag.position.y;
    bag.rotation.z=.183*Math.sin(Math.PI*4*phase)*Math.sin(lift*Math.PI);
    pulley.rotation.x=lift*5.12;
    bins.scale.y=.812+.28*stock;
  };
}
export function mill(root){
  const p=group(root,-.141,0,-.286);
  const facade=group(p,0,0,0,.439);
  const glassBlue=0x517265;
  lathe(p,plaster,0,0,0,[[0,.099],[1.325,.099],[1.286,.46],[1.15,1.128],[1.043,1.877],[.998,2.607],[1.063,2.83],[0,2.88]],0,17);
  const r=random(854);
  for(let i=0;i<15;i++){
    const a=i*TAU/15;
    const face=group(p,0,0,0,a);
    box(face,i%3?0xb7aaa2:0xc6b9a8,0,.185,1.256,.58,.373,.243,.065);
    if(i>2&&i<14){
      for(let k=0;k<2;k++)box(face,k===0?0xc8ac91:0xd1b591,k*.172,.491+.141*k,1.238-.023*k,r(.227,.333),.119,.068,.026);
    }
  }
  band(p,espresso,0,2.734,0,1.175,.218,.186,WOOD,18);
  band(p,caramel,0,2.68,0,1.209,.101,.202,WOOD,18);
  band(p,cedar,0,1.702,0,1.161,.117,.174,WOOD,18);
  for(let j=0;j<10;j++){
    const section=group(p,0,0,0,.413+j*TAU/10);
    timber(section,cedar,0,2.202,1.027,.105,1.032,.086,.016).rotation.x=-.076;
    if(j===1||j===2||j===9){
      pane(section,0,2.173,1.018,.312,.51);
    }
  }
  dome(p);
  frontDoor(facade,0,.26,1.166,.767,1.249,glassBlue);
  steps(facade,0,1.445,1.18,.253,2);
  const wall=group(p,0,0,0,1.269);
  pane(wall,0,1.083,1.123,.413,.491,glassBlue);
  flowerBox(wall,0,.645,1.218,.731);
  planter(facade,-.903,1.286,.726,false);
  sack(facade,.996,.016,1.236,.715,.12).rotation.z=.123;
  leafSpray(p,1.401,.069,-1.166,.493,8123,false);
  const wind=wheatField(root);
  const turn=vanes(facade);
  const load=hoist(p);
  const dust=smoke(facade,.828,.651,1.309,.224);
  return (t,{phase,stock})=>{
    wind(t);
    turn(t);
    load(phase,stock);
    dust(t*.737);
  };
}
