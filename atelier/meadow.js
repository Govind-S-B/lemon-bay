import {TAU,Shape,random} from '../scenery/core.js';
import {group,joint,box,ball,band,ring,drum,rod,beam,timber,lathe,pipe,relief,piece,WOOD,LEAF,METAL,LAMP} from '../game/objects/kit.js';
import {caramel,cedar,espresso,flax,glass,milk,slate,medallion,arch,leafSpray,planter,fence,frontDoor,pane,foundation,flowerBox,steps,pitchedRoof} from '../game/objects/craft.js';
import {loaf,sack,wheat,lemonade,lemon,berry,basket,punnet} from '../game/objects/produce.js';
import {glow,smoke} from '../game/objects/effects.js';
import {keg,crate} from '../game/objects/details.js';
import {bark,timberBrown,weathered,clock,bell,tradeStand,patch,orchardTree,firebox,logs,waterwheel} from './joinery.js';

const warm=0xf1cf91, slateStone=0xa29381, wood=0x815132, leaf=0x5c8d3f, green=0x9eba3f, russet=0xbb5937;
function porthole(p,x,y,z,r,c=0x538787){
  const a=group(p,x,y,z);
  medallion(a,bark,0,0,0,r+.067,.174,WOOD);
  medallion(a,caramel,0,0,.066,r+.027,.137,WOOD);
  medallion(a,c,0,0,.146,r-.042,.073,c===0xffbe47?LAMP:0);
  for(const j of [0,1])timber(a,wood,0,0,.201,.064,1.972*r,.066,.014).rotation.z=j*Math.PI/2;
}
function roundDoor(p,x,z,r,c=russet){
  const a=group(p,x,r+.117,z);
  medallion(a,bark,0,0,0,r+.19,.285,WOOD);
  medallion(a,0xd79653,0,0,.116,r+.119,.167,WOOD);
  medallion(a,espresso,0,0,.174,r+.064,.114,WOOD);
  medallion(a,c,0,0,.211,r,.073,WOOD);
  for(let i=-4;i<=4;i++){
    const height=1.972*r*Math.sqrt(1-(Math.abs(i)*.214+.059)**2);
    timber(a,c,i*r*.214,0,.255,.207*r,height,.062,.021);
  }
  ball(a,0xd7a039,.373*r,-.026,.347,.098,.098,.087,METAL);
  for(const y of [-.391,.296])box(a,0x42332b,-r*.643,y*r,.291,r*.425,.091,.059,.014);
  porthole(a,0,.474*r,.278,r*.181);
  steps(p,x,z+.313,r*1.718,.218,2);
}
const stones=[0xb3a18c,0xa48d79,0xbaac92,0xb09b83,0x998672];
function turf(p,w,d,rise,low,seed){
  // A soft rolling cap: the ridge runs front to back and a deeper lip of
  // earth peeks out beneath the cut sod at each gable.
  const rand=random(seed);
  const point=(u,v)=>{
    const s=Math.sin(u*1.423),c=Math.cos(u*1.423);
    const l=.074*Math.sin(v*3.4+u*3.91)+.041*Math.sin(v*6.7-u*4.7);
    return [s*(w+.081*Math.sin(v*4+.87)),low+rise*c+l,v*(d+.061*Math.cos(u*6))];
  }
  for(let layer=0;layer<2;layer++){
    const g=new Shape(),rows=28,cols=14;
    for(let i=0;i<=rows;i++){
      const u=2*i/rows-1;
      for(let j=0;j<=cols;j++){
        const v=j===0?-1:j===cols?1:(j-1)*2/(cols-2)-1;
        let [x,y,z]=point(u,v);
        const f=j===0||j===cols||i===0||i===rows;
        const tone=1+.046*Math.sin(u*7.1+v*4.8)+.015*Math.sin(u*12-v*9);
        let c=layer?[.487+.079*Math.cos(u*4+v),.646+.056*Math.sin(4*v-3*u),.184]:[.475,.303,.173];
        const k=g.point(x*(layer?1:.938),y+(layer?.167:-.089)-(f?.258:0),z*(layer?1:.971),c.map(q=>q*tone*(f?.675:1)));
        if(i&&j)g.quad(k-cols-2,k-cols-1,k,k-1);
      }
    }
    piece(p,g.geometry(true),0xffffff,0,0,0);
  }
  for(let i=0;i<Math.floor(w*d*37);i++){
    const u=rand(-.984,.984),v=rand(-.957,.996);
    const [x,y,z]=point(u,v);
    const l=group(p,x,y+.13,z);
    l.rotation.z=-u*1.397;
    const s=rand(.093,.201);
    if(i%6===0){
      leafSpray(l,0,-.056,0,s*1.134,seed+i,i%12===0?milk:false);
    }else{
      ball(l,i%3===1?0x9fba36:0x85a33b,0,0,0,s*1.37,s*.509,s*.913,0,0);
      if(i%7===1)ball(l,0xf7d05d,0,.089,0,.044,.048,.042,0,0);
    }
  }
  for(let i=0;i<25;i++){
    const [x,y,z]=point(2*i/24-1,1);
    ball(p,i%2?0x7c9a30:0x88ab2d,x,y+.021,z-.021,.161,.122+rand(-.026,.04),.133,0,1);
  }
}
function burrow(p,w,d,rise,low,seed){
  const point=(angle,r)=>[Math.cos(angle)*r*w,low+Math.sin(angle)*rise*r];
  const profile=[[-w,.088],[w,.088],[w,low]];
  for(let j=1;j<=16;j++)profile.push(point(Math.PI*j/16,1));
  relief(p,warm,0,0,0,profile,d*2,.084);
  for(let i=0;i<5;i++){
    for(const side of [-1,1])box(p,stones[i],w*side,.348,(i-2)*d*.402,.212,.742,d*.399,.076);
  }
  const blocks=Math.ceil(7*w);
  for(let j=0;j<blocks;j++){
    const a=Math.PI*(j+.5)/blocks;
    const [x,y]=point(a,.983);
    const h=box(p,stones[j%5],x,y,d+.019,.387,.328,.31,.057);
    h.rotation.z=a-Math.PI*.5;
  }
  for(const s of [-1,1])for(let j=0;j<3;j++)box(p,stones[(j+2+s)%5],s*w*.983,(j+.47)*low/3,d,.318,low/3,.288,.061);
  turf(p,w+.194,d+.228,rise+.163,low+.114,seed);
}
function stack(p,x,z,h){
  const a=group(p,x,h,z);
  a.rotation.z=-.083;
  for(let j=0;j<5;j++){
    const q=group(a,0,-j*.236,0,j*1.57);
    for(const s of [-1,1])box(q,stones[(j+1+s)%5],.159*s,0,0,.311,.23,.611,.061);
  }
  box(a,0xa94d30,0,.116,0,.784,.176,.792,.069);
  drum(a,russet,0,.361,0,.244,.597,.224,0,12);
  band(a,0xd8844e,0,.64,0,.286,.133,.131,0);
  drum(a,bark,0,.702,0,.17,.016,.171,0);
  return smoke(a,0,.677,0,.824);
}
function press(root){
  const stand=group(root,-.163,0,-.269,.193);
  burrow(stand,1.508,1.037,1.238,1.156,770);
  arch(stand,bark,0,.134,1.089,2.216,1.827,.146,.455,WOOD,.044);
  arch(stand,0x3e3028,0,.147,1.168,1.984,1.638,.069,.433);
  tradeStand(stand,'press',0,1.413,2.101,0,0x6c8d58);
  orchardTree(root,1.506,-.039,1.139,93);
  for(const x of [-1.212,1.212])planter(stand,x,1.471,.835,0xf2ca4b);
  const pot=group(stand,0,2.203,1.261,.037);
  medallion(pot,bark,0,0,0,.351,.108,WOOD,13);
  const fruit=lemon(pot,0,-.066,.084,.463);
  return t=>fruit.rotation.y=.268*Math.sin(t*1.633);
}
function mill(root){
  const p=group(root,-.291,0,-.432,.447);
  burrow(p,1.544,1.061,1.075,.831,616);
  roundDoor(p,-.394,1.097,.608,0x5c7562);
  porthole(p,.743,.861,1.116,.292,0xffbe47);
  const tower=group(p,.111,0,-.266);
  drum(tower,0xc3a986,0,2.45,0,.987,2.242,.799,0,17);
  for(let j=0;j<4;j++)for(let i=0;i<11;i++){
    const a=group(tower,0,2.522+.268*j,0,(i+.5*(j%2))*TAU/11);
    box(a,stones[(j*4+i)%5],0,0,.814-.019*j,.451,.266,.214,.052);
  }
  band(tower,bark,0,3.485,0,1.036,.222,.241,WOOD,16);
  turf(tower,1.04,.934,.732,3.43,384);
  porthole(tower,0,2.977,.961,.21);
  const axle=group(tower,0,3.448,1.023,.164);axle.rotation.x=-.292;
  medallion(axle,bark,0,0,.452,.187,1.536,WOOD);
  const w=joint(axle,0,0,1.259);
  for(let i=0;i<5;i++){
    const sail=group(w);sail.rotation.z=i*TAU/5;
    timber(sail,wood,0,.918,0,.099,1.803,.102);
    for(let j=0;j<6;j++){
      timber(sail,j%2?0xdbab61:0xdfb674,-.139-.023*j,.536+j*.201,-.052,.354+.037*j,.193,.075,.018).rotation.x=-.259;
    }
    timber(sail,0xae7940,-.429,1.053,.014,.058,1.253,.06,.014).rotation.z=.17;
  }
  medallion(w,bark,0,0,.149,.294,.281,WOOD);
  medallion(w,0xc89354,0,0,.277,.181,.139,WOOD,8);
  sack(p,.796,.017,1.571,.826);
  sack(p,1.393,0,1.292,.63);
  return t=>{w.rotation.z=-t*.534-.31;};
}
function farm(root){
  const p=group(root,-.713,0,-.373,.067);
  burrow(p,1.007,1.277,1.249,.906,618);
  roundDoor(p,0,1.319,.672);
  const beds=patch(root,1.191,-.159,2,5);
  fence(root,1.142,1.609,1.35,0,.531);
  const vent=group(p,0,2.429,-.15,.127);
  drum(vent,caramel,0,.24,0,.384,.638,.343,WOOD,13);
  porthole(vent,0,.276,.296,.227);
  lathe(vent,russet,0,.549,0,[[0,0],[.497,0],[.473,.139],[.046,.429],[0,.438]],0,13);
  punnet(p,-.766,0,1.81,.891);
  leafSpray(p,.995,.061,1.398,.39,172,true);
  return beds;
}
function bakery(root){
  const p=group(root,-.431,0,-.397,.166);
  burrow(p,1.293,1.248,1.338,1.021,419);
  roundDoor(p,-.491,1.262,.632,0x547586);
  porthole(p,.624,1.22,1.324,.446,0xffbe47);
  tradeStand(p,'works',.644,1.62,1.121);
  const a=group(root,1.236,0,.021,.756);
  drum(a,0xbda48e,0,.666,0,.882,1.281,.846,0,11);
  lathe(a,0xc46a46,0,1.071,0,[[0,0],[.901,0],[.889,.326],[.681,.641],[.352,.831],[0,.851]],0,18);
  const plume=stack(p,.714,-.31,3.13);
  const bake=firebox(a,0,.713,.937);
  logs(root,1.312,-1.145,.65,.933);
  return t=>{bake(t);plume(t);};
}
function hall(root){
  const p=group(root,-.264,0,-.19,.231);
  burrow(p,1.634,1.247,1.548,.913,234);
  roundDoor(p,0,1.257,.799,0x9e4933);
  for(const s of [-1,1]){
    porthole(p,1.236*s,.964,1.27,.261,0xffbe47);
    leafSpray(p,1.259*s,0,1.635,.52,176+s,milk);
  }
  const tower=group(p,0,2.696,-.227,.046);
  drum(tower,warm,0,.579,0,.895,2.04,.781,0,17);
  band(tower,wood,0,1.417,0,.864,.144,.158,WOOD,16);
  const tick=clock(tower,0,.911,.871,.577);
  const cap=lathe(tower,wood,0,1.556,0,[[0,0],[1.104,0],[1.178,.136],[1.114,.27],[0,.272]],WOOD,19);
  for(let i=0;i<3;i++){
    drum(tower,[0x578038,0x6e972f,0x8ca639][i],0,1.859+.233*i,0,1.238-.339*i,.326,.872-.351*i,0,16,.068);
  }
  for(let j=0;j<14;j++)leafSpray(tower,1.052*Math.cos(j*2.4),1.875,1.052*Math.sin(j*2.4),.222,112+j);
  leafSpray(tower,0,2.426,0,.397,92,true);
  return tick;
}
export const trades={mine:mill,press,drill:farm,vault:hall,works:bakery};
