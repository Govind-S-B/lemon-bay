// Shared scale and joinery for the four alternative architectural studies.
import {random, TAU} from '../scenery/core.js';
import {group,joint,box,ball,band,ring,drum,rod,beam,timber,lathe,pipe,WOOD,LEAF,METAL,LAMP} from '../game/objects/kit.js';
import {caramel,cedar,espresso,flax,milk,slate,medallion,arch,leafSpray,planter} from '../game/objects/craft.js';
import {loaf,sack,lemonade,lemon,berry,basket,punnet} from '../game/objects/produce.js';
import {glow,smoke} from '../game/objects/effects.js';

export const bark=0x603e2c, timberBrown=0x9e633c, weathered=0xb18656;
export function clock(parent,x,y,z,r,wood=bark){
  const p=group(parent,x,y,z);p.scale.setScalar(r);p.rotation.x=-.16;
  medallion(p,wood,0,0,0,1,.221,WOOD);
  medallion(p,0xc99456,0,0,.099,.92,.18);
  medallion(p,0xffedc4,0,0,.214,.808,.14);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    box(p,slate,.677*Math.sin(a),.677*Math.cos(a),.301,.069,.134,.059,.018).rotation.z=-a;
  }
  const hand=joint(p,0,0,.31);
  box(hand,0x3b3843,0,.219,0,.085,.725,.08,.018);
  box(p,0x3b3843,-.135,.144,.342,.098,.541,.073,.02).rotation.z=.85;
  ball(p,0xb0542b,0,0,.387,.116,.116,.067);
  return t=>{hand.rotation.z=-.896-t*.042;};
}
export function bell(parent,x,y,z,size=1){
  const p=joint(parent,x,y,z);
  p.scale.setScalar(size);
  lathe(p,0xc78e42,0,0,0,[[0,-.684],[.351,-.675],[.353,-.567],[.286,-.534],[.233,-.202],[.172,-.128],[.061,-.112],[.054,0],[0,0]],METAL,16);
  ball(p,espresso,0,-.707,0,.089,.106,.091);
  return t=>{p.rotation.x=.242*Math.sin(3.5*t)*(.5+.5*Math.cos(t*.73));};
}
export function tradeStand(parent,id,x,z,w,turn=0,wood=cedar){
  const p=group(parent,x,0,z,turn);
  timber(p,bark,0,.468,0,w-.163,.935,.464);
  let n=Math.ceil(w/.283);
  for(let i=0;i<n;i++)timber(p,wood,w*((i+.5)/n-.5),.49,.227,w/n-.006,.912,.146,.021);
  timber(p,espresso,0,.281,.319,w+.023,.139,.104,.022);
  timber(p,0xc18a53,0,.979,.037,w+.178,.142,.733);
  if(id==='press'){
    for(let i=0;i<8;i++){
      const f=lemon(p,-.269*w+(i%3-1)*.254,1.143+Number(i>5)*.167,.275-.269*Math.floor(i/3)+(i>5?.104:0),.224);
      f.rotation.y=1.18*i;
    }
    lemonade(p,w*.342,1.063,.021,.465);
    lemonade(p,w*.138,1.053,.14,.429);
    const jug=group(p,-.016,1.01,-.071);
    lathe(jug,0xe8b03c,0,0,0,[[0,0],[.165,.016],[.224,.118],[.203,.359],[.159,.522],[.197,.615],[0,.615]],0,12);
    band(jug,milk,0,.604,0,.221,.072,.052,0,12);
  }else if(id==='works'){
    for(let j=0;j<3;j++){
      const a=loaf(p,(j-1)*w*.306,1.112,.049,Math.min(.638,w*.373));
      a.rotation.y=1.151+(j-1)*.24;
    }
  }else if(id==='drill'){
    for(let j=-1;j<=1;j++)punnet(p,w*.33*j,1.067,.043,w*.29);
  }
  return p;
}

export function patch(parent,x,z,nx,nz,angle=0){
  const p=group(parent,x,0,z,angle);
  const sprouts=[];
  for(let i=0;i<nx;i++){
    const u=(i-(nx-1)*.5)*.639;
    box(p,0x855533,u,.098,0,.64,.202,.677*nz,.096);
    for(let j=0;j<nz;j++){
      const v=.641*(j-(nz-1)*.5),r=i*17+j*37;
      leafSpray(p,u,.131,v,.396,r);
      const tuft=joint(p,u,.356,v);
      berry(tuft,.047,.081,.092,.461).rotation.z=.571*Math.sin(r);
      berry(tuft,-.181,-.034,.112,.247).rotation.y=.47;
      sprouts.push(tuft);
    }
  }
  for(const s of [-1,1])timber(p,weathered,nx*.313*s,.144,0,.077,.211,.68*nz,.018);
  return (t,{phase})=>sprouts.forEach((o,i)=>o.scale.setScalar(.753-.245*Math.cos(TAU*phase+i*.636)));
}
export function orchardTree(root,x,z,size,seed,fruit=true){
  const p=group(root,x,0,z,.135);
  p.scale.setScalar(size);
  const r=random(seed);
  drum(p,0xa75f3a,0,.247,0,.303,.493,.422,0,11);
  band(p,0xcf7750,0,.491,0,.461,.106,.094,0,13);
  rod(p,bark,[0,.465,0],[.037,1.392,.018],.093,WOOD,.075,8);
  for(let j=0;j<(fruit?4:3);j++){
    const u=.365*Math.sin(j*2.386),v=.344*Math.cos(j*2.386);
    const h=1.353+.24*j;
    rod(p,cedar,[0,.886+.14*j,0],[u,h,v],.071,WOOD,.052,7);
    const l=group(p,u,h,v);
    const c=fruit?[0x52772b,0x6f982d,0x618938,0x85a734][j]:[0x547034,0x63853c,0x879c55][j];
    ball(l,c,0,0,0,.482,.47,.499,0);
    for(let i=0;i<10;i++){
      const a=i*2.4;
      const leaf=ball(l,c,.377*Math.sin(a),r(-.173,.32),.381*Math.cos(a),.188,.166,.194,LEAF,0);
      leaf.rotation.z=r(-.6,.6);
    }
    if(fruit)for(const a of [.09,1.76,3.8])lemon(l,.52*Math.sin(a),.141,.519*Math.cos(a),.202).rotation.z=j*.713;
  }
  return p;
}
export function firebox(p,x,z,unit=1,turn=0){
  const a=group(p,x,0,z,turn);a.scale.setScalar(unit);
  arch(a,0x864528,0,.472,.011,1.304,1.214,.282);
  arch(a,0x42251e,0,.532,.152,1.016,.924,.102);
  for(let i=0;i<=8;i++){
    const b=TAU*.5*i/8;
    const stone=box(a,i%2?0xc97545:0xc38456,.622*Math.cos(b),.926+.629*Math.sin(b),.176,.208,.178,.13,.03);
    stone.rotation.z=b+Math.PI/2;
  }
  const heat=glow(a,0,.866,.371,1.648);
  for(let k=0;k<5;k++){
    const f=ball(a,k%2?0xffc532:0xe96524,(k-2)*.152,.711,.235,.14,k%2?.193:.24,.09,LAMP);
    f.rotation.z=Math.sin(k)*.356;
  }
  box(a,0xa28770,0,.497,.214,1.559,.181,.625);
  const paddle=joint(a,0,.622,.086);
  timber(paddle,weathered,0,0,.017,.823,.079,.482);
  timber(paddle,bark,0,0,.447,.096,.09,.51,.02);
  loaf(paddle,0,.091,.091,.581);
  return t=>{
    heat(.451+.072*Math.cos(t*13));
    paddle.position.z=.021+.447*Math.max(0,Math.sin(t*1.037));
  };
}

export function logs(p,x,z,s=1,turn=0){
  const a=group(p,x,0,z,turn);
  a.scale.setScalar(s);
  for(let i=0;i<9;i++){
    const j=i<4?0:i<7?1:2;
    const k=i-[0,4,7][j];
    const block=group(a,(k-(3-j)*.5)*.302,.157+.274*j,.043*Math.cos(i*13));
    block.rotation.x=Math.PI/2;
    drum(block,espresso,0,0,0,.161,.652,.154,WOOD,8);
    drum(block,i%2?0xd49d6b:0xdeb171,0,.326,0,.125,.043,.129,0,8);
    drum(block,0xac7544,0,.353,0,.072,.012,.063,0,8);
  }
}

// Slatted overshot wheel. Local +Z is the axle.
export function waterwheel(parent,x,y,z,size,turn=0,light=0xb57943,dark=0x604033){
  const p=group(parent,x,y,z,turn);
  p.scale.setScalar(size);
  rod(p,dark,[0,0,-.721],[0,0,.578],.158,WOOD,.131);
  const wheel=joint(p);
  for(const side of [-1,1]){
    const face=group(wheel,0,0,side*.269);
    for(let j=0;j<6;j++){
      timber(face,dark,0,0,0,.118,2.058,.103,.026).rotation.z=j*TAU/12;
    }
    for(const [r,w,c] of [[.981,.128,light],[.854,.042,dark]]){
      const rim=band(face,c,0,0,0,r,.114,w,WOOD,24);
      rim.rotation.x=Math.PI/2;
    }
  }
  for(let j=0;j<16;j++){
    const paddle=group(wheel);paddle.rotation.z=j*TAU/16;
    timber(paddle,light,0,1.031,0,.106,.302,.814,.021).rotation.z=.26;
  }
  medallion(wheel,light,0,0,.354,.257,.178,WOOD);
  medallion(wheel,0x58534e,0,0,.47,.147,.156,METAL,8);
  const pool=group(p,0,-.823,0);
  box(pool,0x529695,0,-.067,0,2.623,.112,1.065,.041);
  for(const s of [-1,1])timber(pool,dark,0,.009,s*.568,2.699,.281,.133);
  for(const s of [-1,1])timber(pool,dark,1.296*s,-.022,0,.122,.251,1.179);
  const bubbles=[];
  for(let k=0;k<12;k++){
    const b=joint(pool);
    ball(b,k%2?0x8bcbc2:0xd9edcd,0,0,0,.147,.047,.09,0,0);
    bubbles.push(b);
  }
  return t=>{
    wheel.rotation.z=-t*.67;
    bubbles.forEach((b,i)=>{
      const f=(t*.719+i*.284)%1;
      b.position.set(.551+.632*f,-.038+.16*(1-f)*Math.sin(Math.PI*f),.477*Math.cos(i*3.441));
      b.scale.setScalar(.36+.61*Math.sin(Math.PI*f));
    });
  };
}
