import {TAU,Shape,random} from '../scenery/core.js';
import {group,joint,box,ball,band,ring,drum,rod,beam,timber,lathe,pipe,relief,piece,WOOD,LEAF,METAL,LAMP} from '../game/objects/kit.js';
import {caramel,cedar,espresso,flax,glass,milk,slate,medallion,arch,leafSpray,planter,fence,frontDoor,pane,foundation,flowerBox,steps,pitchedRoof} from '../game/objects/craft.js';
import {loaf,sack,wheat,lemonade,lemon,berry,basket,punnet} from '../game/objects/produce.js';
import {glow,smoke} from '../game/objects/effects.js';
import {keg,crate} from '../game/objects/details.js';
import {bark,timberBrown,weathered,clock,bell,tradeStand,patch,orchardTree,firebox,logs,waterwheel} from './joinery.js';

const beamWood=0x603b2b, larch=0xb27342, fir=0x39584c, honey=0xd09856, stone=0x9f9084;
const spruce=[0x375347,0x416059,0x415f50,0x4b7059,0x536e59], shake=[0x915331,0x7c4029,0xa86335,0x884d2f,0x9e5831];
function conifer(p,x,z,size=1){
  const a=group(p,x,0,z);
  a.scale.setScalar(size);
  drum(a,beamWood,0,.523,0,.124,1.07,.073,WOOD,9);
  for(let i=0;i<4;i++){
    const s=.618-.106*i;
    lathe(a,[0x2d5435,0x437042,0x578034,0x719038][i],0,.394+i*.373,0,[[0,0],[s,0],[s*.858,.235],[.04,.863],[0,.871]],0,9).rotation.y=i;
    for(let j=0;j<7;j++){
      const f=group(a,0,.362+i*.376,0,TAU*(j/7+.12*i));
      ball(f,[0x345636,0x45733e,0x5f843d,0x749537][i],0,.086,s*.765,s*.315,s*.196,s*.382,0,0).rotation.x=.317;
    }
  }
}
function gable(p,w,d,h,peak,tiles,extra=.244){
  const slope=peak-h,x=w*.5,front=d*.5;
  relief(p,beamWood,0,h-.241,0,[[-x,-.013],[x,-.013],[x,.279],[0,slope+.201],[-x,.279]],d-.067,.035,WOOD);
  const skin=group(p,0,h-.084,front);
  relief(skin,0xd7b27d,0,0,0,[[-x,0],[x,0],[x,.123],[0,slope+.027],[-x,.123]],.074,.018);
  timber(skin,larch,0,.021,.062,w+.16,.152,.181,.033);
  for(const side of [-1,1]){
    const a=group(skin,x*.669*side,0,.094);
    beam(a,beamWood,[-side*.293,0,0],[.079*side,slope*.388,0],.091,.086);
    timber(a,beamWood,-side*.296,slope*.194,0,.094,slope*.515,.095);
  }
  const edge=x+extra;
  const profile=[];
  for(let i=0;i<=4;i++){
    const t=i/4;
    profile.push([edge*t,peak-(slope+.148)*t-.097*Math.sin(t*Math.PI)]);
  }
  pitchedRoof(p,profile,d+.642,tiles,Math.floor(w*45),larch);
  for(let i=1;i<=4;i++){
    for(const side of [-1,1]){
      const a=profile[i-1],b=profile[i];
      beam(p,honey,[side*a[0],a[1]+.032,front+.376],[side*b[0],b[1]+.021,front+.376],.102,.11);
    }
  }
  for(let i=0;i<3;i++) {
    const [dx,y]=profile[i*2];
    for(const side of i?[1,-1]:[1]){
      const head=group(p,dx*.873*side,y-.074,front+.238);
      medallion(head,beamWood,0,0,0,.122,.487,WOOD,9);
      medallion(head,honey,0,0,.243,.09,.027,0,9);
    }
  }
}
function cabin(p,w,d,h,peak,tiles=spruce){
  foundation(p,w+.096,d+.159,stone);
  const rows=Math.ceil((h-.292)/.264);
  const dy=(h-.253)/rows;
  for(let i=0;i<rows;i++){
    const y=.289+dy*(i+.5),c=[0x8b4f2d,0x9e5c32,0x92502b,0xa35f34][i%4];
    timber(p,c,0,y,0,w,dy+.011,d,.053);
    for(const s of [-1,1]){
      const q=group(p,s*(.5*w-.061),y,0);
      if(i%2===1){
        timber(q,c,0,0,0,.215,dy,d+.271);
        timber(q,honey,0,0,d*.5+.132,.188,dy*.791,.042,.035);
      }else{
        timber(q,c,0,0,d*.5-.048,.454,dy,.247);
        box(q,honey,s*.224,0,d*.5-.048,.038,dy*.816,.198,.028);
      }
    }
  }
  gable(p,w,d,h,peak,tiles);
}
function chimney(p,x,z,h){
  const a=group(p,x,h-.914,z);
  for(let j=-2;j<4;j++){
    const lane=group(a,0,.239*j,0,(j%2)*Math.PI*.5);
    for(const s of [-1,1])box(lane,[0x918079,0x98847c,0xae9a8a][(j+3+(s+1))%3],.164*s,0,0,.323,.238,.662,.037);
  }
  box(a,0xb6a197,0,.931,0,.791,.176,.821,.04);
  box(a,0x46352e,0,1.026,0,.51,.039,.506,.024);
  return smoke(a,0,1.043,0,.749);
}
function rail(p,x,z,y,w){
  const a=group(p,x,y,z);
  timber(a,beamWood,0,0,0,w+.193,.142,.515);
  timber(a,larch,0,.464,.193,w+.157,.102,.16);
  const n=Math.ceil(w/.232);
  for(let j=0;j<=n;j++)timber(a,j%2?larch:honey,w*(j/n-.5),.25,.187,.103,.429,.115,.027);
}
function workWindow(p,x,y,z,w=.51){
  pane(p,x,y,z,w,.586,0,true);
  timber(p,beamWood,x,y+.414,z+.084,w+.327,.094,.392);
}
function press(root){
  const p=group(root,-.189,0,-.108,.284);
  foundation(p,2.648,2.388);
  gable(p,2.352,2.136,2.337,3.539,spruce);
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      const pole=group(p,1.078*side,0,.978*end);
      timber(pole,larch,0,1.251,0,.204,2.131,.207);
      beam(pole,beamWood,[0,1.55,0],[-.543*side,2.226,0],.119,.128);
      timber(pole,honey,0,1.54,0,.257,.093,.256);
    }
  }
  for(let i=0;i<7;i++)timber(p,i%2?larch:beamWood,0,.454+i*.264,-1.049,2.217,.263,.153);
  // An unpainted log kiosk under the firs.
  tradeStand(p,'press',0,1.039,2.167,0,larch);
  tradeStand(p,'press',1.077,-.092,1.398,Math.PI/2,0x795032);
  steps(p,0,1.433,2.028,.278,2);
  conifer(p,-1.525,.314,.881);
  keg(p,1.595,.001,.977,.996);
  const bowl=basket(p,-1.252,.009,1.444,.822);
  for(let i=0;i<7;i++)lemon(bowl,.265*Math.sin(i*2.4),.739-.048*i,.263*Math.cos(i*2.4),.326);
  const lantern=joint(p,0,2.503,1.536);
  drum(lantern,beamWood,0,-.152,0,.024,.337,.024,0,8);
  drum(lantern,0xffb03f,0,-.358,0,.142,.278,.124,LAMP,8);
  for(let i=0;i<2;i++)drum(lantern,beamWood,0,-.473+i*.261,0,.177,.098,.162,WOOD,8);
  return t=>{lantern.rotation.z=.173*Math.sin(t*2.45);};
}
function mill(root){
  const p=group(root,-.261,0,-.106);
  const house=group(p,-.271,0,-.047);
  cabin(house,2.212,2.528,2.199,3.691,shake);
  frontDoor(house,-.346,.293,1.259,.823,1.411,fir);
  workWindow(house,.586,1.375,1.291,.415);
  pane(house,0,2.583,1.335,.572,.612,0,true);
  steps(house,-.346,1.57,1.187,.31,2);
  sack(house,.738,.02,1.659,.794,.226);
  sack(house,1.298,.024,1.608,.584,.612);
  const drive=group(p,1.606,0,-.076,Math.PI/2-.022);
  const turn=waterwheel(drive,0,1.01,0,1.007,0);
  timber(drive,bark,-1.286,.864,.421,.139,1.753,.136);
  timber(drive,bark,-1.273,1.728,.065,.692,.117,.843);
  box(drive,0x69a7ac,-1.277,1.797,.054,.652,.063,.729);
  for(const s of [-1,1]){
    timber(drive,bark,-1.273,1.838,.392*s,.726,.175,.095);
    pipe(drive,0x6da9a8,[[-.966,1.802,.119*s],[-.827,1.72,.138*s],[-.757,1.523,.128*s]],.116,0,9);
  }
  conifer(root,-1.837,.773,1.036);
  return turn;
}
function farm(root){
  const lodge=group(root,-.677,0,-.536);
  cabin(lodge,1.903,1.864,1.849,3.01);
  frontDoor(lodge,0,.207,.937,.806,1.327,0x8d3e2b);
  steps(lodge,0,1.281,1.037,.23,2);
  workWindow(lodge,0,2.133,1.037,.418);
  const end=group(lodge,.965,0,-.162,Math.PI/2);
  pane(end,0,1.136,0,.761,.446,fir,true);
  rail(end,0,.143,.783,1.279);
  punnet(lodge,-.808,.019,1.719,.981);
  const grow=patch(root,1.113,-.077,2,5);
  fence(root,1.168,1.666,1.369,0,.656,honey);
  conifer(root,-1.717,.627,.779);
  return grow;
}
function bakery(root){
  const p=group(root,-.511,0,-.273);
  cabin(p,2.29,2.533,2.009,3.467);
  frontDoor(p,-.492,.297,1.276,.712,1.308,0x904a2a);
  steps(p,-.501,1.538,1.129,.311);
  workWindow(p,.529,1.416,1.29,.578);
  tradeStand(p,'works',.612,1.576,1.098);
  workWindow(p,0,2.445,1.346,.681);
  flowerBox(p,0,2.028,1.471,1.057,0xd3442c);
  const hearth=group(root,1.214,0,-.224,.193);
  const plume=chimney(hearth,-.092,-.39,3.312);
  foundation(hearth,1.244,1.418);
  for(let j=0;j<6;j++){
    const a=group(hearth,0,.431+j*.241,0,j%2?1.57:0);
    for(const s of [-1,1])box(a,j%3?0xa69689:0x918177,.346*s,0,0,.687,.243,1.396,.039);
  }
  box(hearth,stone,0,1.804,-.111,1.264,.312,1.103,.116);
  const fire=firebox(hearth,0,.702,1.014,.177);
  logs(root,1.221,-1.391,.881,.411);
  return t=>{plume(t);fire(t);};
}
function hall(root){
  const p=group(root,-.142,0,-.216);
  cabin(p,3.029,2.479,2.347,3.837,shake);
  const side=group(p,1.546,0,0,Math.PI/2);
  for(const x of [-.563,.612])workWindow(side,x,1.411,0,.617);
  rail(side,0,.192,.793,2.288);
  const tower=group(p,.221,0,.946);
  cabin(tower,1.541,1.151,3.87,4.831);
  frontDoor(tower,0,.292,.561,.854,1.468,fir);
  steps(tower,0,.899,1.393,.338,3);
  const dial=clock(tower,0,2.781,.691,.548);
  rail(tower,0,.748,1.887,1.684);
  for(const x of [-.711,.711])timber(tower,beamWood,x,1.133,.896,.117,1.667,.121);
  for(let i=0;i<3;i++)timber(tower,beamWood,0,3.647+i*.138,.634,.629,.075,.104);
  conifer(p,-1.236,1.459,1.159);
  conifer(p,-1.661,.799,.924);
  return dial;
}
export const trades={mine:mill,press,drill:farm,vault:hall,works:bakery};
