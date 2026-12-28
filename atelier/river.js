import {TAU,Shape,random} from '../scenery/core.js';
import {group,joint,box,ball,band,ring,drum,rod,beam,timber,lathe,pipe,relief,piece,WOOD,LEAF,METAL,LAMP} from '../game/objects/kit.js';
import {caramel,cedar,espresso,flax,glass,milk,slate,medallion,arch,leafSpray,planter,fence,frontDoor,pane,foundation,flowerBox,steps,pitchedRoof} from '../game/objects/craft.js';
import {loaf,sack,wheat,lemonade,lemon,berry,basket,punnet} from '../game/objects/produce.js';
import {glow,smoke} from '../game/objects/effects.js';
import {keg,crate} from '../game/objects/details.js';
import {bark,timberBrown,weathered,clock,bell,tradeStand,patch,orchardTree,firebox,logs,waterwheel} from './joinery.js';

const sumi=0x383839, walnut=0x73412a, pine=0xb37a44, washi=0xffdfa1, lacquer=0x913e28, indigo=0x31435b;
const tiles=[0x405160,0x445565,0x4a5967,0x3e4a55,0x46535c];

// A shallow sweeping eave with a raised ridge and alternating pan/cover tiles.
// Each side has its own curved profile, so the corner rises on both axes.
function eaves(p,width,depth,y,h,tip=.17){
  const c=group(p,0,y,0);
  const rx=width*.5,rz=depth*.5;
  const r=random(Math.round(y*447));
  for(const side of [-1,1]){
    const face=group(c,0,0,0,side===1?0:Math.PI);
    const n=Math.round(width/.266);
    function vt(j,v,lift=0){
      const u=j/n*2-1;
      const furl=tip*(.26+.74*v)*Math.pow(u,4);
      return [rx*u*(.917+.083*v),h*(1-v)-Math.sin(v*Math.PI)*h*.172+furl+lift,v*rz];
    }
    const g=new Shape();
    for(let layer=0;layer<=1;layer++){
      for(let k=0;k<=5;k++){
        for(let j=0;j<=n;j++){
          const i=g.point(...vt(j,k/5,layer?0:-.211));
          if(k&&j){
            if(layer)g.quad(i-n-2,i-1,i,i-n-1);
            else g.quad(i-n-2,i-n-1,i,i-1);
          }
        }
      }
    }
    piece(face,g.geometry(),0x48372c,0,0,0);
    for(let i=0;i<n;i++){
      const a=vt(i,1,-.105),b=vt(i+1,1,-.105);
      beam(face,walnut,a,b,.189,.153,WOOD,.022);
      beam(face,pine,vt(i+.51,.896,-.151),vt(i+.51,1.041,-.116),.084,.085);
      const mat=tiles[Math.floor(r(0,tiles.length))];
      const layer=new Shape();
      for(let k=0;k<=5;k++)for(let j=0;j<=2;j++){
        const a=layer.point(...vt(i+j/2,k/5,.018+(j%2?-.011:.027)));
        if(k&&j)layer.quad(a-4,a-1,a,a-3);
      }
      piece(face,layer.geometry(true),mat,0,0,0);
    }
    for(let j=0;j<=n;j++){
      const pts=[];
      for(let k=0;k<=6;k++)pts.push(vt(j,k/6,.049));
      pipe(face,j%2?0x586675:0x536272,pts,j===0||j===n?.082:.047,0,11);
      const end=vt(j,1,.044);
      medallion(face,0x63707b,...end,.07,.062,0,9);
      for(const v of [.376,.687])ball(face,0x526170,...vt(j,v,.052),.06,.063,.044,0,0);
    }
    for(const j of [0,n]) for(let i=0;i<5;i++){
      beam(face,walnut,vt(j,i/5,-.096),vt(j,(i+1)/5,-.096),.209,.121);
    }
  }
  const ridge=[[-.938,1],[-.769,.27],[-.44,.09],[0,0],[.44,.09],[.769,.27],[.938,1]].map(([u,k])=>[u*rx,h+.083+k*tip*.62,0]);
  pipe(c,sumi,ridge,.124,0,19);
  for(const s of [-1,1])rod(c,tiles[3],[s*(.901*rx),h+.109,0],[s*.997*rx,h+.286,0],.129,0,.138,9);
}
function walls(p,w,d,h){
  foundation(p,w,d,0x968b81);
  box(p,0xf6e3ba,0,h*.5+.141,0,w-.161,h-.196,d-.141,.053);
  for(const x of [-1,1])for(const z of [-1,1])timber(p,walnut,x*(w/2-.085),h/2+.101,z*(d/2-.085),.172,h-.174,.164,.022);
  for(const a of [.398,h-.127]){
    timber(p,0x633c2b,0,a,0,w+.107,.138,d+.104,.028);
  }
}
function screen(p,x,y,z,w,h,turn=0){
  const s=group(p,x,y,z,turn);
  timber(s,bark,0,0,0,w+.127,h+.099,.114);
  box(s,washi,0,0,.066,w,h,.091,.031,LAMP);
  const n=Math.ceil(w/.26);
  for(let j=0;j<=n;j++)timber(s,walnut,(j/n-.5)*w,0,.121,j%3?.032:.072,h+.072,.056,.012);
  for(let k=0;k<=3;k++)timber(s,walnut,0,(k/3-.5)*h,.123,w+.077,.04,.052,.009);
}
function porch(p,width,z,y=.349){
  for(let i=0;i<4;i++){
    timber(p,i%2?0xb57d4a:0xb17946,0,y,z+.15*i,width,.111,.156,.024);
  }
  timber(p,walnut,0,y-.116,z+.401,width-.057,.161,.182,.026);
  for(const s of [-1,1])timber(p,bark,s*(width*.481),y*.5,z+.431,.152,y,.161,.03);
}
function lamp(p,x,y,z,s=1){
  const l=joint(p,x,y,z);
  l.scale.setScalar(s);
  drum(l,bark,0,-.101,0,.021,.302,.021,0,7);
  drum(l,0xdf662f,0,-.562,0,.253,.684,.243,LAMP,14,.149);
  for(let j=0;j<5;j++)band(l,0xb5502b,0,-.775+.105*j,0,.262,.014,.038,0,12);
  for(const j of [-.903,-.221])drum(l,sumi,0,j,0,.154,.111,.164,0,10);
  return t=>{l.rotation.z=.062*Math.cos(t*2.126+x);};
}
function cotton(p,x,y,z,w,color){
  const a=joint(p,x,y,z);
  for(let i=0;i<3;i++){
    const flap=group(a,(i-1)*w/3,0,0);
    flap.rotation.x=(i-2)*.058;
    box(flap,color,0,-.291,0,w/3-.024,.582,.081,.022);
    timber(flap,0xdcb584,0,-.493,.04,w/3-.024,.022,.017,.007);
    if(i===1)for(let j=0;j<3;j++)ball(flap,0xedd6a1,.062*Math.cos(j*TAU/3),-.26+.07*Math.sin(j*TAU/3),.045,.052,.052,.017,0,1);
  }
  return t=>{a.rotation.x=-.15+.106*Math.sin(2*t);};
}
function maple(p,x,z,s,seed){
  const a=group(p,x,0,z);
  a.scale.setScalar(s);
  rod(a,walnut,[0,0,0],[.139,.91,.079],.125,WOOD,.079,9);
  rod(a,walnut,[.137,.817,.073],[-.199,1.456,0],.083,WOOD,.041,9);
  const rand=random(seed);
  for(let i=0;i<4;i++){
    const x=.446*Math.cos(2.4*i),y=1.196+.28*i,z=.418*Math.sin(2.4*i);
    rod(a,walnut,[0,.816,.067],[x,y,z],.07,WOOD,.054,8);
    for(let j=0;j<10;j++){
      const r=.135*Math.sqrt(j),dy=.032*j;
      ball(a,[0xa03b1f,0xbe4925,0xd45d27,0xdf8028][i],x+r*Math.cos(j*2.4),y-dy,z+r*Math.sin(j*2.4),rand(.268,.388),.2,.308,0,1);
    }
  }
}
function spout(p,x,z,s=1){
  const a=group(p,x,0,z);
  a.scale.setScalar(s);
  drum(a,slate,0,.322,0,.468,.614,.493,0,11);
  drum(a,0x64a899,0,.619,0,.393,.028,.391,0,12);
  band(a,0x897c6d,0,.609,0,.537,.139,.156,0,13);
  drum(a,0x938548,0,.71,-.495,.079,1.412,.071,WOOD,9);
  rod(a,0xb1a363,[0,1.226,-.578],[0,1.106,.113],.082,WOOD,.079,9);
  rod(a,0x9dbfb4,[0,1.063,.111],[.012,.627,.174],.026,0,.019,7);
}

function press(root){
  const p=group(root,-.244,0,-.239,.24);
  foundation(p,2.758,2.377);
  for(const s of [-1,1])for(const k of [-1,1])timber(p,walnut,s*1.218,1.448,k*.962,.144,2.312,.156);
  screen(p,0,1.542,-.964,2.372,1.758);
  screen(p,1.219,1.477,-.387,1.046,1.55,Math.PI/2);
  timber(p,bark,0,2.305,0,2.743,.289,2.166);
  eaves(p,3.508,2.708,2.556,.644);
  tradeStand(p,'press',0,.972,2.381,0,walnut);
  porch(p,2.693,1.111,.309);
  const wave=cotton(p,.026,2.167,1.188,1.805,0x9d682e);
  const swing=lamp(p,1.24,2.327,1.332,.918);
  spout(p,1.602,.47,.791);
  const b=basket(p,-1.179,.339,1.462,.783);
  for(let j=0;j<5;j++)lemon(b,.251*Math.cos(2.4*j),.583+.082*Math.sin(2.33*j),.238*Math.sin(2.4*j),.327);
  return t=>{wave(t);swing(t);};
}
function mill(root){
  const p=group(root,-.053,0,-.132,.191);
  const house=group(p,-.111,0,-.603);
  walls(house,2.97,1.944,2.033);
  screen(house,1.431,1.082,0,1.349,.922,Math.PI/2);
  screen(house,.69,1.151,.952,1.059,1.287);
  eaves(house,3.626,2.718,2.143,.597);
  const loft=group(house,-.219,2.349,0);
  walls(loft,2.032,1.629,1.091);
  screen(loft,0,.686,.816,1.392,.436);
  screen(loft,1.024,.691,.004,.984,.432,Math.PI/2);
  eaves(loft,2.751,2.212,1.143,.66);
  const turn=waterwheel(p,-.558,.901,1.189,.927,-.025,0xb18047,0x5b4030);
  porch(house,.948,1.013,.258);
  sack(p,.99,.024,1.206,.812,.611);
  sack(p,1.381,.017,.602,.655,.821);
  fence(p,-1.837,.603,1.356,1.57,.571,0x967041);
  return turn;
}
function farm(root){
  const p=group(root,-.021,0,-.072,.07);
  const home=group(p,0,0,-.846);
  walls(home,2.823,1.436,1.912);
  screen(home,-.571,1.189,.731,1.18,1.051);
  screen(home,1.366,1.098,0,.987,.86,Math.PI/2);
  timber(home,bark,.761,.993,.726,.931,1.453,.118);
  for(let i=0;i<6;i++)timber(home,pine,.401+i*.152,1.114,.796,.082,1.293,.067,.021);
  eaves(home,3.427,2.184,1.973,.941,.262);
  porch(home,2.536,.741,.287);
  const grow=patch(p,-.441,1.092,4,2);
  punnet(p,1.315,0,1.424,.906);
  const move=cotton(home,.786,1.749,.84,1.073,0x9d4937);
  maple(p,-1.536,.131,.948,53);
  return (t,cycle)=>{grow(t,cycle);move(t);};
}
function bakery(root){
  const p=group(root,-.488,0,-.207,.074);
  walls(p,2.317,2.492,2.356);
  screen(p,0,1.351,1.247,2.012,1.443);
  eaves(p,3.074,3.171,2.476,1.149,.312);
  porch(p,2.57,1.32,.281);
  tradeStand(p,'works',.357,1.654,1.336,0,0x81462e);
  const wave=cotton(p,-.173,2.216,1.542,1.806,indigo);
  const swing=lamp(p,1.161,2.321,1.471);
  const oven=group(root,1.281,0,-.174,.261);
  foundation(oven,1.22,1.898);
  box(oven,0x9f8571,0,1.057,0,1.323,1.711,1.926,.172);
  box(oven,0x6f6560,0,1.938,0,1.369,.237,2.021,.057);
  box(oven,0x9a7662,0,2.328,-.346,1.042,.644,1.153,.063);
  for(let j=0;j<4;j++){
    const a=group(oven,0,2.687+.266*j,-.362,j*1.571);
    for(const s of [-1,1])box(a,0x886653,.197*s,0,0,.381,.259,.781,.027);
  }
  box(oven,sumi,0,3.721,-.36,.951,.166,.967,.052);
  box(oven,0x2b2422,0,3.82,-.363,.661,.086,.694,.038);
  const plume=smoke(oven,0,3.849,-.362,.788);
  const fire=firebox(oven,0,.943,.963);
  spout(p,-1.26,1.476,.873);
  return t=>{wave(t);swing(t);plume(t);fire(t);};
}
function hall(root){
  const p=group(root,-.12,0,-.163,.069);
  walls(p,3.118,2.665,2.038);
  for(const s of [-1,1]){
    screen(p,1.012*s,1.211,1.317,.639,1.091);
    screen(p,1.521,1.149,.589*s,.821,1.072,Math.PI/2);
    timber(p,lacquer,1.243*s,1.187,1.586,.149,1.772,.151);
  }
  timber(p,walnut,0,.826,1.326,1.134,1.681,.168);
  for(let j=-3;j<=3;j++)timber(p,pine,j*.15,1.079,1.419,.077,1.391,.093,.018);
  porch(p,3.267,1.354,.363);
  steps(p,0,1.877,1.428,.29,2);
  eaves(p,3.933,3.673,2.112,.798,.297);
  const loft=group(p,0,2.685,-.094);
  walls(loft,2.189,1.988,1.545);
  screen(loft,1.091,.943,.074,1.38,.824,1.571);
  for(const x of [-.797,.797])timber(loft,lacquer,x,.749,1.016,.164,1.493,.174);
  eaves(loft,3.078,2.519,1.627,.836,.328);
  const dial=clock(loft,0,.786,1.239,.497);
  const wave=cotton(p,0,1.979,1.609,1.353,0x82362c);
  const lanterns=[-1,1].map(s=>lamp(p,1.116*s,2.061,1.788,.82));
  maple(p,1.841,1.12,.813,849);
  return t=>{dial(t);wave(t);lanterns.forEach(l=>l(t));};
}
export const trades={mine:mill,press,drill:farm,vault:hall,works:bakery};
