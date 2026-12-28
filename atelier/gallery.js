import {collections,trades,headings,letters} from './sets.js';
import * as T from 'three';
import {buildScenery} from '../scenery/index.js';
import {sceneRenderer} from '../scenery/render.js';
import {catalog} from '../game/economy.js';
import {workshopLight} from '../game/light.js';
import {group,batch} from '../game/objects/kit.js';
import {plot} from '../game/objects/details.js';

const $=id=>document.getElementById(id);
const tint=['#a35232','#3a6781','#495e47','#718b3c','#854331'];
const cells=collections.map(({name,note},i)=>{
  const code=letters[i].repeat(5);
  const choice=headings.map((title,k)=>`<a class="cell" href="#${code}/${k+1}" aria-label="${name} ${title}"><span class="thumb" style="--x:${k*25}%;--y:${i*25}%"></span></a>`).join('');
  return `<div class="row" style="--tint:${tint[i]}"><a href="#${code}" aria-label="Preview ${name} village" class="set"><strong>${letters[i]}</strong>${name}<small>${note}</small></a>${choice}</div>`;
});
$('choices').innerHTML=`<div class="row head"><span>STYLE</span>${headings.map(h=>`<span>${h}</span>`).join('')}</div>`+cells.join('');
$('views').innerHTML=['Village','Stand','Mill','Farm','Bakery','Hall'].map(label=>`<button>${label}<em></em></button>`).join('');
$('picks').innerHTML=collections.map(({name},i)=>`<button style="--tint:${tint[i]}"><b>${letters[i]}</b><span>${name}</span></button>`).join('');
let board,code='AAAAA',slot=-1,paused=matchMedia('(prefers-reduced-motion:reduce)').matches;
const stage=$('stage');
let app,booting=false;
function change(next,focus=slot){
  const url='#'+next+(focus>=0?'/'+(focus+1):'');
  history.replaceState(null,'',url);
  read();
}
function setStyle(i){
  const next=slot<0?letters[i].repeat(5):code.slice(0,slot)+letters[i]+code.slice(slot+1);
  change(next);
}
const picks=[...$('picks').children],views=[...$('views').children];
picks.forEach((button,i)=>button.onclick=()=>setStyle(i));
views.forEach((button,i)=>button.onclick=()=>change(code,i-1));
function play(){
  $('pause').textContent=paused?'Play':'Pause';
  app?.wake();
}
$('pause').onclick=()=>{paused=!paused;play();};
async function read(){
  const parts=/^#([A-E]{5})(?:\/([1-5]))?$/.exec(location.hash);
  board=!parts;
  $('board').hidden=!board;
  $('study').hidden=board;
  if(board)return;
  code=parts[1];
  slot=Number(parts[2]||0)-1;
  const whole=new Set(code).size===1;
  const style=whole||slot>=0?letters.indexOf(code[Math.max(0,slot)]):-1;
  const name=style>=0?collections[style].name+(slot>=0?' · '+headings[slot]:' village'):'Mixed village';
  $('title').textContent=name;
  $('scope').textContent=slot>=0?'Change this building':'Change the whole village';
  picks.forEach((button,i)=>button.setAttribute('aria-pressed',i===style));
  views.forEach((button,i)=>{
    button.setAttribute('aria-pressed',i===slot+1);
    button.querySelector('em').textContent=i>0?code[i-1]:'';
  });
  play();
  if(!app&&!booting){
    booting=true;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    try{app=workbench();}catch(e){
      $('stage').querySelector('output').textContent='Enable WebGL and reload to preview the village.';
      throw e;
    }
  }
  if(!board)app?.paint();
}
addEventListener('hashchange',read);
addEventListener('keydown',e=>{
  if(board||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==='Escape')location.hash='';
  else if(/^[a-e]$/i.test(e.key))setStyle(letters.indexOf(e.key.toUpperCase()));
  else if(/^[0-5]$/.test(e.key))change(code,Number(e.key)-1);
});
read();

// Only the models on stage are allocated. The comparison is entirely local
// to the URL. No simulation, storage, purchase or placement code runs here.
function workbench(){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const env=new T.Scene(),scene=new T.Scene();
  const world=buildScenery(env,renderer),light=workshopLight(world.light);
  const camera=new T.OrthographicCamera(-10,10,10,-10,.1,260);
  const pitch=48.6*Math.PI/180,off=130*Math.cos(pitch)/Math.sqrt(2);
  const models=[],land=[];
  let dirty=true,t=1.331,zoom=1,last,queued=false,currentSlot,drawn='';
  scene.add(light.lawn);
  const draw=sceneRenderer(renderer,env,camera,world,new T.Group(),{
    scene,prepare(r){light.shadows(r,scene,dirty);dirty=false;return true;}
  });
  for(const [i,id] of trades.entries()){
    const [x,z]=catalog[id].plot;
    const p=group(scene,x,0,z);
    p.scale.setScalar(catalog[id].size/4);
    plot(p,317+424*['mine','press','drill','vault','works'].indexOf(id),world.light);
    batch(p,light.material);
    land[i]=p;
  }
  function switchTo(k,index){
    const old=models[k];
    if(old){
      old.node.traverse(o=>{
        if(!o.isMesh)return;
        o.geometry.dispose();
        if(o.material!==light.material)o.material.dispose();
      });
      old.node.removeFromParent();
    }
    const node=group(land[k]);
    const update=collections[index].buildings[trades[k]](node);
    batch(node,light.material);
    models[k]={node,update};
    dirty=true;
  }
  function resize(){
    if(board)return;
    const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
    const aspect=w/h;
    renderer.setSize(w,h,false);
    const [x,z]=slot===-1?[-14.09,-14.11]:catalog[trades[slot]].plot.map(v=>v-[.902,1.189,.953,1.041,1.229][slot]);
    const size=zoom*(slot<0?Math.max(7.492,7.683/aspect):Math.max(3.422,3.445/aspect));
    camera.position.set(x+off,130*Math.sin(pitch),z+off);
    camera.lookAt(x,0,z);
    camera.top=size;camera.bottom=-size;
    camera.right=size*aspect;camera.left=-camera.right;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    wake();
  }
  function wake(){
    if(queued||board||document.hidden)return;
    queued=true;
    requestAnimationFrame(frame);
  }
  function frame(now){
    queued=false;
    if(board||document.hidden||!drawn)return;
    if(!paused)t+=Math.min(.062,(now-(last??now))/1000);
    last=now;
    world.update(t,camera.top);
    models.forEach(({update},k)=>{
      const duration=catalog[trades[k]].cycle||30;
      update(t,{level:1,stock:.74,phase:(t/duration+[.17,.219,.251,.633,0][k])%1});
    });
    draw();
    if(!paused)wake();
  }
  function paint(){
    for(let i=0;i<5;i++)if(drawn[i]!==code[i])switchTo(i,letters.indexOf(code[i]));
    drawn=code;
    if(currentSlot!==slot)zoom=1;
    currentSlot=slot;
    resize();
  }
  stage.appendChild(renderer.domElement);
  const pointer=new T.Vector2(),ray=new T.Raycaster();
  stage.addEventListener('click',e=>{
    const {left,top,width,height}=stage.getBoundingClientRect();
    pointer.set(2*(e.clientX-left)/width-1,1-2*(e.clientY-top)/height);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects(land,true).find(({object})=>!object.userData.decor);
    let target=-1;
    for(let o=hit?.object;o;o=o.parent)if(land.includes(o)){target=land.indexOf(o);break;}
    if(target===slot)target=-1;
    if(target!==slot)change(code,target);
  });
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.0014),.663,1.443);
    resize();
  },{passive:false});
  document.addEventListener('visibilitychange',wake);
  new ResizeObserver(resize).observe(stage);
  return {paint,wake};
}
