import { TAU, smooth, random, Shape } from '../../scenery/core.js';
import { group,joint,piece,box,ball,timber,pipe,rod,lathe,ring,band,drum,relief,oak,bark,pine,cream,iron,brass,WOOD,METAL,GOLD } from '../../game/objects/kit.js';
import { bay, milk, plaster, biscuit, trimStone, caramel, slate, espresso, cedar, flax, glass, pineGreen, poppy,
  foundation, pane, medallion, pennant, frontDoor, pitchedRoof, steps, flowerBox, planter, leafSpray } from '../../game/objects/craft.js';
import { lamp, canopy } from '../../game/objects/details.js';
import { crown } from '../../game/objects/produce.js';
import { gleam, glow } from '../../game/objects/effects.js';

// A flared hipped roof with individually cut hip tiles. Each course widens
// toward the eaves. The outer edge of the shingle dips over the row below.
function hip(parent,y,rx,rz,topX,topZ,rise,rows,colors){
  const r=random(3706);
  const layer=group(parent,0,y,0);
  for(let face=0;face<4;face++){
    const width=face%2?rz:rx,depth=face%2?rx:rz,inner=face%2?topZ:topX,back=face%2?topX:topZ;
    const side=group(layer,0,0,0,face*Math.PI/2);
    timber(side,espresso,0,-.094,depth-.092,width*2,.149,.167);
    timber(side,milk,0,-.036,depth-.125,width*2,.128,.125);
    const frame=t=>[inner+t*(width-inner),rise*(1-t)-rise*.048*Math.sin(t*Math.PI),back+t*(depth-back)];
    for(let row=0;row<rows;row++){
      const lo=row/rows, hi=(row+1)/rows;
      const [wa,ya,za]=frame(lo),[wb,yb,zb]=frame(hi);
      const tiles=Math.max(1,Math.round(2*wb/.527));
      function tile(start,end,lift,thickness,c,extra){
        const shape=new Shape();
        for(const top of [0,1]){
          for(const v of [0,1]){
            for(let i=0;i<=4;i++){
              const u=i/4,swell=4*u*(1-u);
              const h=lift-(1-top)*thickness+.013*swell;
              const a=start+u*(end-start);
              const yy=(v?yb:ya)+h+(top&&v?.018*swell:0);
              shape.point((v?wb:wa)*a,yy,(v?zb:za)+extra*(v?.75+swell*.39:-.56));
            }
          }
        }
        for(let i=0;i<4;i++){
          shape.quad(10+i,15+i,16+i,11+i);
          shape.quad(i,i+1,i+6,i+5);
          shape.quad(5+i,6+i,16+i,15+i);
          shape.quad(i,i+10,i+11,i+1);
        }
        shape.quad(0,5,15,10);shape.quad(4,14,19,9);
        piece(side,shape.geometry(true),c,0,0,0);
      }
      tile(-1.02,1.02,.021,.121,0x38494a,.035);
      for(let i=0;i<tiles;i++)tile(i*2/tiles-1+.002,(i+1)*2/tiles-1-.002,r(.084,.108),.111,colors[Math.floor(r(0,colors.length))],.033);
    }
    for(let j=0;j<rows;j++){
      const [x1,y1,z1]=frame(j/rows),[x2,y2,z2]=frame((j+1)/rows);
      rod(side,colors[1],[x1,y1+.094,z1],[x2+.027,y2+.061,z2+.023],.094,0,.122,9);
    }
  }
  box(layer,colors[1],0,rise+.026,0,topX*2+.069,.15,topZ*2+.109,.054);
}
function belfry(parent) {
  const p=group(parent,-.188,2.793,-.168);
  box(p,cedar,0,0,0,1.131,.231,1.136,.053,WOOD);
  box(p,milk,0,.12,0,1.082,.132,1.072,.042);
  for(const i of [-1,1])for(const j of [-1,1]){
    const x=i*.389,z=j*.393;
    box(p,milk,x,.784,z,.153,1.339,.165,.032);
    for(const h of [.246,1.259])box(p,biscuit,x,h,z,.209,.137,.21,.024);
  }
  const bell=joint(p,.093,1.2,.124);bell.scale.setScalar(1.185);bell.name='Hall bell';
  lathe(bell,0xbf8040,0,0,0,[[0,-.56],[.296,-.56],[.296,-.483],[.222,-.408],[.174,-.167],[.114,-.122],[0,-.119]],GOLD,18);
  ball(bell,espresso,0,-.599,0,.089,.091,.089);
  box(p,caramel,0,1.337,0,1.068,.126,1.058,.035,WOOD);
  hip(p,1.438,.587,.587,.077,.077,.446,2,bay);
  lathe(p,0x384443,0,1.897,0,[[0,0],[.109,0],[.074,.154],[.034,.384],[0,.415]],METAL,9);
  return (t,chime)=>{
    bell.rotation.x=.106*Math.sin(t*2)+.684*Math.sin(chime*14)*Math.exp(-chime*2.12);
  };
}
function clock(p){
  const pediment=group(p,0,2.168,1.117);
  relief(pediment,biscuit,0,.024,.033,[[-.834,-.416],[.834,-.416],[.834,-.003],[0,.686],[-.834,-.003]],.881,.073);
  relief(pediment,milk,0,.021,.493,[[-.764,-.354],[.764,-.354],[.764,-.011],[0,.612],[-.764,-.011]],.076,.033);
  pitchedRoof(pediment,[[0,.74],[.469,.337],[1.026,-.026]],1.349,bay,631,milk);
  const dial=group(pediment,0,.018,.67);
  dial.rotation.x=-.259;
  medallion(dial,espresso,0,0,0,.475,.154,WOOD);
  medallion(dial,0xbe8a54,0,0,.059,.455,.134);
  medallion(dial,0xfcefcf,0,0,.126,.394,.089);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    box(dial,slate,Math.sin(a)*.322,Math.cos(a)*.322,.184,.032,.064,.036,.009).rotation.z=-a;
  }
  const minute=joint(dial,0,0,.206);
  const hour=joint(dial,0,0,.23);
  box(minute,slate,0,.108,0,.044,.332,.049,.014);
  box(hour,slate,0,.076,0,.057,.221,.053,.014);
  ball(dial,poppy,0,0,.267,.06,.061,.038);
  return t=>{minute.rotation.z=-.81-TAU*t/108;hour.rotation.z=1.064-TAU*t/1296;};
}

// The public counter is a small part of the hall. Each stack only rises
// above the lip once the level of the treasury reaches that part of the tray.
function treasury(parent){
  const p=group(parent,1.419,0,-.082,Math.PI*.5);
  timber(p,espresso,0,1.139,0,1.524,1.283,.094);
  box(p,0x4b3833,0,1.218,.062,1.364,1.046,.058);
  for(let j=-2;j<=2;j++)timber(p,oak,j*.269,.401,.268,.257,.64,.648,.025);
  timber(p,espresso,0,.71,.332,1.586,.174,.868);
  timber(p,caramel,0,.792,.329,1.63,.078,.858,.02);
  for(const x of [-.754,.754]) timber(p,cedar,x,1.237,.201,.098,1.285,.101,.025);
  // A timber bay recessed into the side wall under the slate eaves.
  for(const x of [-.686,.686]){
    box(p,0xc0b19d,x,.388,.233,.214,.665,.695,.044);
    timber(p,espresso,x,1.265,.394,.119,1.059,.121,.025);
  }
  const lintel=group(p,0,1.816,.216);
  lintel.rotation.x=.38;
  timber(lintel,espresso,0,0,0,1.731,.086,.782);
  for(let j=0;j<5;j++)box(lintel,bay[j],(j-2)*.344,.057,.037,.349,.082,.776,.036);
  for(let j=-2;j<=2;j++) {
    timber(p,0x8d6743,j*.203,1.375,.101,.036,.629,.041,.009);
  }
  timber(p,0xae8456,0,1.373,.111,1.379,.041,.052,.011);
  timber(p,espresso,0,.846,.499,1.37,.105,.455);
  for(const x of [-.658,.658]) timber(p,cedar,x,.896,.512,.066,.156,.449);
  timber(p,cedar,0,.876,.702,1.36,.168,.071);
  const till=joint(p,0,.897,.518);
  till.name='Treasury';
  for(let i=0;i<5;i++){
    const x=(i-2)*.23,z=.063*Math.sin(i*3.57);
    const n=[2,4,5,3,2][i];
    for(let j=0;j<n;j++)drum(till,j%2?0xe9a633:0xf7c460,x,.044+j*.074,z,.144,.067,.147,GOLD,10);
  }
  const coin=joint(p,0,.91,.628);
  crown(coin,0,0,0,.433);
  let balance,prior,last,chime=-10;
  return (t,f,portrait)=>{
    if(!portrait&&f>balance)chime=t;
    balance=f;
    prior=portrait?f:prior??f;
    prior+=(f-prior)*(1-Math.exp(-6.5*Math.max(0,t-(last??t))));last=t;
    till.visible=prior>.0002;till.scale.y=.108+prior*1.356;
    const u=(t-chime)/.764;
    coin.visible=u>=0&&u<1;
    if(coin.visible){
      coin.position.set(-.431+.417*u,1.112+Math.sin(u*Math.PI)*.481,1.059-.505*u);
      coin.rotation.x=u*TAU;
      coin.scale.setScalar(.001+smooth(0,.19,u)*(1-smooth(.823,1,u)));
    }
    if(portrait)prior=balance=last=undefined;
    return t-chime;
  };
}
export function hall(root) {
  const p=group(root,-.115,0,-.132,.13);
  p.scale.set(.901,.91,.901);
  foundation(p,2.788,2.513);
  box(p,plaster,0,1.118,0,2.762,1.722,2.472,.087);
  for(const x of [-1.316,1.316]){
    for(const z of [-1.172,1.172])box(p,milk,x,1.097,z,.236,1.648,.241,.046);
    pane(p,x*.811,1.103,1.234,.347,.731);
    flowerBox(p,x*.8,.548,1.373,.536,poppy);
  }
  for(let i=0;i<2;i++){
    const side=group(p,0,0,0,i*Math.PI);
    for(const y of [.396,1.862])timber(side,biscuit,0,y,1.25,2.842,.158,.131);
  }
  hip(p,2.063,1.683,1.477,.653,.509,.714,3,bay);
  frontDoor(p,0,.329,1.283,.796,1.327,pineGreen);
  steps(p,0,1.521,1.281,.378,3);
  for(const x of [-.694,.694]){
    box(p,milk,x,1.142,1.549,.172,1.528,.171,.026);
    for(const y of [.371,1.812])box(p,0xe4c5a4,x,y,1.553,.235,.249,.231,.041);
    box(p,trimStone,x,.154,1.555,.294,.316,.279,.047);
  }
  const tick=clock(p);
  const ringBell=belfry(p);
  const count=treasury(p);
  planter(p,1.261,1.604,.744,false);
  leafSpray(p,-1.445,.073,1.53,.485,79,true);
  for(let i=0;i<3;i++)leafSpray(p,1.675,.068,-.892-.304*i,.354,855+i,false);
  return (t,{stock,portrait})=>{
    const chime=count(t,stock,portrait);
    ringBell(t,chime);tick(t);
  };
}
