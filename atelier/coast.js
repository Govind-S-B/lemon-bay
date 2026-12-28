import {TAU,Shape,random} from '../scenery/core.js';
import {group,joint,box,ball,band,ring,drum,rod,beam,timber,lathe,pipe,relief,piece,WOOD,LEAF,METAL,LAMP} from '../game/objects/kit.js';
import {caramel,cedar,espresso,flax,glass,milk,slate,medallion,arch,leafSpray,planter,fence,frontDoor,pane,foundation,flowerBox,steps,pitchedRoof} from '../game/objects/craft.js';
import {loaf,sack,wheat,lemonade,lemon,berry,basket,punnet} from '../game/objects/produce.js';
import {glow,smoke} from '../game/objects/effects.js';
import {keg,crate} from '../game/objects/details.js';
import {bark,timberBrown,weathered,clock,bell,tradeStand,patch,orchardTree,firebox,logs,waterwheel} from './joinery.js';

const chalk=0xfff6dd,sand=0xeddabc,indigo=0x346489,aqua=0x377794,mortar=0xc9b699, clay=0xbf6441;
function house(p,x,z,w,d,h){
  const a=group(p,x,0,z);
  box(a,sand,0,h/2-.072,0,w+.052,h,d+.063,.171);
  box(a,chalk,0,h/2+.074,0,w,h,d,.154);
  box(a,mortar,0,.169,0,w+.12,.393,d+.123,.088);
  box(a,sand,0,h-.108,0,w+.092,.105,d+.105,.042);
  box(a,chalk,0,h+.012,0,w+.141,.152,d+.161,.064);
  box(a,0xe4d2b0,0,h+.091,0,w-.232,.046,d-.242,.06);
  return a;
}
function niche(parent,x,y,z,w,h,c=indigo){
  const p=group(parent,x,y,z);
  arch(p,sand,0,0,0,w+.147,h+.121,.11);
  arch(p,0x324555,0,.036,.053,w+.026,h+.004,.087);
  arch(p,c,0,.051,.09,w-.023,h-.03,.072);
  for(const a of [-1,1]){
    timber(p,0x477fa8,a*w*.238,h*.481,.14,w*.406,h*.684,.039,.01);
    for(let j=0;j<4;j++)timber(p,c,a*w*.238,h*(.216+j*.142),.151,w*.387,h*.072,.041,.012);
  }
  timber(p,chalk,0,.039,.123,w+.257,.09,.22,.026);
}
function terrace(p,x,z,w,h,d){
  const corner=group(p,x,h,z);
  box(corner,sand,0,.016,0,w,.28,d,.077);
  box(corner,chalk,0,.092,0,w+.042,.112,d+.057,.031);
  for(const side of [-1,1]){
    box(corner,chalk,side*(.5*w-.112),.315,0,.224,.454,d,.081);
  }
  return corner;
}
function urn(parent,x,y,z,s=1,c=clay){
  const p=group(parent,x,y,z);p.scale.setScalar(s);
  lathe(p,c,0,0,0,[[0,.044],[.242,.043],[.367,.314],[.335,.655],[.162,.808],[.169,.867],[.217,.892],[.223,.966],[.141,.967],[.102,.806],[0,.741]],0,15);
  for(const k of [-1,1])pipe(p,c,[[k*.193,.841,0],[k*.397,.754,0],[k*.421,.546,0],[k*.316,.443,0]],.041,0,12);
  band(p,0xe4955c,0,.591,0,.359,.058,.059,0,13);
  return p;
}
function vine(p,x,y,z,len=.89){
  const r=random(Math.floor(x*16+144));
  for(let i=0;i<Math.ceil(len*8);i++){
    const a=i*2.44;
    const h=i*.128;
    ball(p,i%2?0x65862f:0x819231,x+.094*Math.sin(a),y-h,z,.196,.127,.137,LEAF,0);
    if(i%3!==1)for(let j=0;j<3;j++)ball(p,(i+j)%2?0xc74d76:0xe86b86,x+.117*Math.cos(a+j*3),y-h+.053*j,z+.111,.079,.074,.093,0,0);
  }
}
function slats(p,x,y,z,w,d){
  const a=group(p,x,y,z);
  for(const s of [-1,1]){
    timber(a,indigo,(w*.5-.182)*s,-.16,0,.114,.115,d+.072);
    for(const k of [-1,1])timber(a,indigo,(w*.5-.182)*s,-y*.5,k*(d*.5-.121),.139,y,.139);
  }
  for(let i=0;i<8;i++){
    timber(a,i%2?weathered:0xc29563,0,-.034,d*(i/7-.5),w,.119,d*.093,.026);
  }
  return a;
}
function press(root){
  const p=group(root,-.398,0,-.159,.21);
  const kiosk=house(p,0,-.81,2.394,.577,2.097);
  niche(kiosk,0,.833,.288,1.074,.991);
  const top=slats(p,0,2.36,.142,2.918,2.269);
  for(let j=0;j<3;j++){
    leafSpray(top,-1.037+j*.582,.086,-.895,.671,96+j);
    leafSpray(top,-1.059,.037,-.416+j*.641,.583,6+j);
  }
  vine(top,-1.168,.237,1.191,1.021);
  vine(top,-.784,.184,1.184,.526);
  tradeStand(p,'press',0,.94,2.254,0,indigo);
  steps(p,0,1.445,2.75,.233,2);
  orchardTree(root,1.224,-.641,1.209,933);
  const jar=urn(root,1.535,.01,.822,.95);
  const sprig=leafSpray(jar,0,.903,0,.42,356);
  planter(root,-1.416,1.437,.95,0xcf4179);
  return ()=>{};
}
function mill(root){
  const p=group(root,-.353,0,-.358,.558);
  lathe(p,chalk,0,0,0,[[0,.051],[1.386,.051],[1.288,.393],[.958,3.27],[.979,3.401],[0,3.401]],0,24);
  band(p,mortar,0,.176,0,1.397,.315,.238,0,23);
  band(p,sand,0,.394,0,1.317,.147,.207,0,23);
  band(p,aqua,0,3.217,0,1.035,.136,.138,WOOD,24);
  // Straw conical cap under a timber mast.
  for(let i=0;i<5;i++){
    drum(p,[0xc7894d,0xd7a969,0xd8ab6b,0xdba95d,0xd1a160][i],0,3.432+.183*i,0,1.209-.222*i,.248,.926-.214*i,0,18,.047);
  }
  drum(p,bark,0,4.387,0,.113,.184,.077,WOOD);
  frontDoor(p,0,.268,1.161,.676,1.314,indigo);
  steps(p,0,1.589,1.063,.315);
  const side=group(p,0,0,0,1.054);
  niche(side,0,1.553,1.125,.429,.662);
  urn(side,.186,.014,1.568,.754);
  sack(side,-.491,0,1.623,.883);
  const rotor=group(p,0,2.631,1.073);
  rotor.rotation.x=-.349;
  medallion(rotor,bark,0,0,.239,.177,.626);
  const hub=joint(rotor,0,0,.629);
  for(let i=0;i<8;i++){
    const spoke=group(hub);
    spoke.rotation.z=i*TAU/8;
    timber(spoke,bark,0,1.018,0,.071,2.205,.08,.022);
    const cloth=new Shape();
    for(let row=0;row<=8;row++){
      const v=row/8,cc=Math.sin(v*Math.PI);
      for(let j=0;j<=6;j++){
        const u=j/6;
        const pt=cloth.point(-.596*v*u,.451+1.521*v-.054*u,.026+.186*v*Math.sin(Math.PI*u)+.076*cc);
        if(row&&j)cloth.quad(pt-8,pt-1,pt,pt-7);
      }
    }
    piece(spoke,cloth.geometry(),i%2?0xffefc9:milk,0,0,0);
    rod(spoke,0xc09a5a,[-.596,1.932,0],[-.039,.488,.02],.017,0,.013,6);
    rod(spoke,bark,[-.741,1.924,-.021],[.027,1.987,0],.025,WOOD,.025,6);
  }
  medallion(hub,indigo,0,0,.09,.257,.192,WOOD,12);
  medallion(hub,caramel,0,0,.231,.141,.182,WOOD,10);
  orchardTree(root,-1.514,.64,.961,132,false);
  return t=>{hub.rotation.z=.368-t*.424;};
}
function farm(root){
  const p=group(root,-.812,0,-.577);
  const home=house(p,0,0,1.872,2.203,1.948);
  frontDoor(home,-.131,.186,1.094,.672,1.293,indigo);
  steps(home,-.131,1.316,1.15,.19,2);
  const wall=group(home,.946,0,0,Math.PI/2);
  niche(wall,-.254,.794,0,.558,.842);
  const porch=terrace(home,0,.257,1.967,2.101,1.687);
  const roof=slats(p,0,3.124,-.063,2.041,1.793);
  for(let i=0;i<4;i++)leafSpray(roof,.462,.121,(i-1.5)*.436,.526,i+76);
  vine(roof,.716,.202,.91,.878);
  vine(roof,.377,.177,.862,.523);
  urn(porch,-.341,.135,.511,.741);
  punnet(p,.649,0,1.953,.948);
  vine(home,-.721,2.267,1.169,.631);
  const grow=patch(root,1.003,.017,2,5);
  terrace(root,1.045,1.778,1.721,.065,.329);
  return grow;
}
function bakery(root){
  const base=house(root,-.489,-.286,2.435,2.461,2.024);
  const top=house(root,-.912,-.662,1.61,1.836,2.937);
  niche(top,0,2.092,.937,.643,.652);
  niche(group(top,.82,0,0,1.57),0,2.141,0,.444,.618);
  vine(base,-1.021,2.157,1.284,.992);
  frontDoor(base,-.538,.251,1.269,.742,1.322,indigo);
  steps(base,-.529,1.574,1.129,.269);
  niche(base,.547,.849,1.264,.699,.835);
  tradeStand(base,'works',.551,1.552,1.139,0,indigo);
  const oven=group(root,1.185,0,-.418,.37);
  house(oven,0,0,1.477,1.846,1.568);
  lathe(oven,0xd67b4e,0,1.618,0,[[0,0],[.823,0],[.799,.28],[.628,.526],[.417,.657],[.288,.712],[.222,1.422],[0,1.449]],0,15);
  band(oven,0xb25935,0,3.037,0,.303,.146,.139,0);
  drum(oven,espresso,0,3.069,0,.156,.046,.146,0);
  const fire=firebox(oven,0,.95,1.04);
  const steam=smoke(oven,0,3.141,0,.797);
  logs(root,1.736,-.766,.64,1.49);
  planter(root,-1.811,1.048,.898,false);
  return t=>{fire(t);steam(t);};
}
function hall(root){
  const p=group(root,-.206,0,-.148,.091);
  house(p,0,-.216,3.053,2.441,2.19);
  house(p,.063,-.466,2.161,1.984,2.856);
  const dome=group(p,.094,2.869,-.51);
  lathe(dome,aqua,0,0,0,[[0,0],[1.018,.053],[1.04,.164],[.983,.31],[.89,.56],[.73,.787],[.475,.951],[.173,1.031],[0,1.061]],0,24);
  band(dome,indigo,0,.139,0,1.074,.163,.214,0,22);
  ball(dome,0xb28742,0,1.128,0,.088,.116,.088);
  const tower=house(p,-.998,.286,1.112,1.164,3.318);
  const tick=clock(tower,0,2.689,.621,.417);
  niche(tower,0,.713,.583,.434,1.239);
  for(const s of [-1,1])box(tower,chalk,.401*s,3.846,.163,.198,1.034,.493,.088);
  box(tower,chalk,0,4.381,.161,1.051,.23,.507,.112);
  const chime=bell(tower,0,4.32,.245,.91);
  const portico=group(p,.562,0,1.279);
  frontDoor(portico,0,.373,-.254,.884,1.489,indigo);
  for(const s of [-1,1]){
    drum(portico,chalk,.79*s,1.117,.236,.153,1.634,.139,0,12);
    for(const y of [.413,1.873])box(portico,sand,.79*s,y,.236,.388,.181,.399,.046);
  }
  box(portico,chalk,0,2.05,.013,2.085,.262,.941,.069);
  timber(portico,indigo,0,1.976,.484,2.049,.061,.068,.02);
  steps(portico,0,.246,2.103,.344,3);
  const wall=group(p,1.531,0,-.185,Math.PI/2);
  for(const x of [-.479,.479])niche(wall,x,.774,0,.522,1.036);
  urn(p,-.95,0,1.359,.818);
  orchardTree(p,1.88,.615,1.055,811,false);
  return t=>{tick(t);chime(t);};
}

export const trades={mine:mill,press,drill:farm,vault:hall,works:bakery};
