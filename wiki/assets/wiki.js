(()=>{
  'use strict';
  const $=(sel,base=document)=>base.querySelector(sel), $$=(sel,base=document)=>[...base.querySelectorAll(sel)];
  const html=document.documentElement,{root,page}=html.dataset;
  const goto=(slug,id='')=>root+(slug==='index'?'':'articles/')+slug+'.html'+(id?'#'+id:'');
  const mobile=window.matchMedia('(max-width:1110px)');
  const theme=$('.theme');
  const themeLabel=()=>{theme.title=html.dataset.theme==='dark'?'Switch to day mode':'Switch to night mode';theme.setAttribute('aria-label',theme.title)};
  themeLabel();
  theme.addEventListener('click',()=>{
    html.dataset.theme=html.dataset.theme==='dark'?'light':'dark';themeLabel();
    try{localStorage.setItem('lbWikiTheme',html.dataset.theme)}catch{}
  });
  const browse=$('#browse'),openNav=$('.nav-toggle'),target=$('[aria-current]',browse);
  function bringIntoView(){
    if(!target||!browse.offsetHeight)return;
    const b=browse.getBoundingClientRect(),a=target.getBoundingClientRect();
    if(a.bottom>b.bottom-10||a.top<b.top)browse.scrollTop+=a.top-b.top-b.height*.47;
  }
  function nav(open){
    const was=html.classList.contains('nav-open');
    html.classList.toggle('nav-open',open);
    $('.screen').hidden=!open;
    openNav.setAttribute('aria-expanded',open);
    for(const e of [$('#article'),$('#mast'),$('.skip')])e.inert=open;
    if(open){hideSearch();$('[data-close-nav]',browse).focus({preventScroll:true});bringIntoView()}
    else if(was)openNav.focus({preventScroll:true});
  }
  openNav.addEventListener('click',()=>nav(true));
  $$('[data-close-nav]').forEach(btn=>btn.addEventListener('click',()=>nav(false)));
  mobile.addEventListener('change',()=>nav(false));
  document.fonts.ready.then(bringIntoView);
  $$('.phone-tools details').forEach(el=>el.addEventListener('toggle',()=>{
    if(el.open)for(const other of $$('.phone-tools details'))if(other!==el)other.open=false;
  }));
  $$('.small-toc a').forEach(a=>a.addEventListener('click',()=>{
    a.closest('details').open=false;
  }));

  const form=$('#search'),q=$('#query'),panel=$('#search-panel'),matches=$('#matches'),label=$('.search-heading'),find=$('.mobile-find');
  let active=-1;
  function choose(idx,scroll=true){
    const list=$$('a[role=option]',matches);
    if(!list.length){active=-1;q.removeAttribute('aria-activedescendant');return}
    active=(idx+list.length)%list.length;
    list.forEach((a,i)=>a.setAttribute('aria-selected',i===active?'true':'false'));
    const a=list[active];
    q.setAttribute('aria-activedescendant',a.id);
    if(scroll){
      const frame=panel.getBoundingClientRect(),r=a.getBoundingClientRect();
      if(r.bottom>frame.bottom-4)panel.scrollTop+=r.bottom-frame.bottom+4;
      if(r.top<frame.top+4)panel.scrollTop-=frame.top-r.top+4;
    }
  }
  let loading=false,submitOnLoad=false;
  function results(){
    if(!globalThis.BayIndex){
      if(!loading){
        loading=true;
        const script=document.createElement('script');
        script.src=root+'assets/search-index.js';
        script.onload=()=>{if(document.activeElement===q){results();if(submitOnLoad){submitOnLoad=false;form.requestSubmit()}}};
        script.onerror=()=>{loading=false;label.textContent='Search index unavailable. Browse All pages instead.';panel.hidden=false};
        document.head.append(script);
      }
      return;
    }
    if(!q.value.trim()){panel.hidden=true;q.setAttribute('aria-expanded','false');matches.replaceChildren();choose(-1);return}
    panel.hidden=false;q.setAttribute('aria-expanded','true');
    const list=BaySearch.search(q.value);
    label.textContent=list.length?'Articles and sections':'No matching articles';
    matches.replaceChildren();
    for(const [idx,{page,section}] of list.entries()){
      const a=document.createElement('a'),title=document.createElement('b'),sub=document.createElement('span');
      a.id='match-'+idx;a.href=goto(page.slug,section?.id);
      a.setAttribute('role','option');a.tabIndex=-1;
      title.textContent=page.title;
      sub.textContent=section?section.label:page.title!==page.section?page.section:'';
      if(!sub.textContent)sub.hidden=true;
      a.append(title,sub);matches.append(a);
      a.addEventListener('pointermove',()=>choose(idx,false));
      a.addEventListener('click',()=>hideSearch());
    }
    if(!list.length){
      const p=document.createElement('p'),a=document.createElement('a');
      a.href=goto('all-pages');a.textContent='all pages';
      p.append('Try a shop name, a perk or a shorter phrase. You can also browse ',a,'.');
      matches.append(p);
    }
    choose(0,false);panel.scrollTop=0;
  }
  function showSearch(){
    html.classList.add('search-open');q.focus({preventScroll:true});q.select();results();
  }
  function hideSearch(focus=false){
    submitOnLoad=false;panel.hidden=true;html.classList.remove('search-open');q.setAttribute('aria-expanded','false');
    q.removeAttribute('aria-activedescendant');active=-1;
    if(document.activeElement===q)q.blur();
    if(focus&&find.offsetWidth)find.focus({preventScroll:true});
  }
  find.addEventListener('click',showSearch);
  q.addEventListener('focus',()=>{html.classList.add('search-open');results()});
  q.addEventListener('input',results);
  q.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(panel.hidden)results();choose(active+(e.key==='ArrowDown'?1:-1))}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();q.value='';hideSearch(true)}
  });
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(!q.value.trim())return;
    if(!globalThis.BayIndex){submitOnLoad=true;results();return}
    const a=$('a[aria-selected="true"]',matches)||$('a',matches);
    if(a){hideSearch();location.assign(a.href)}
  });
  $('.search-close').addEventListener('click',()=>{q.value='';hideSearch(true)});
  document.addEventListener('pointerdown',e=>{if(html.classList.contains('search-open')&&!form.contains(e.target)&&!find.contains(e.target))hideSearch()});
  document.addEventListener('focusin',e=>{if(html.classList.contains('search-open')&&!form.contains(e.target)&&e.target!==find)hideSearch()});
  window.addEventListener('pageshow',e=>{if(e.persisted){hideSearch();nav(false)}});

  const shots=$$('[data-enlarge]'),viewer=$('#viewer'),zoom=$('.view-img',viewer),big=$('img',viewer);
  let pic=0;
  function displayShot(n){
    pic=(n+shots.length)%shots.length;
    const a=shots[pic];
    big.src=a.href;big.alt=$('img',a).alt;
    big.style.setProperty('--native-size',$('img',a).getAttribute('width')+'px');
    zoom.classList.remove('magnify');zoom.scrollTop=zoom.scrollLeft=0;
    $('.original',viewer).href=a.href;
    $('#image-number').textContent=shots.length===1?'Screenshot':(pic+1)+' / '+shots.length;
    $('#image-caption').textContent=$('figcaption',a.closest('figure')).textContent;
    for(const b of $$('.prev,.next',viewer))b.hidden=shots.length<2;
  }
  if(viewer.showModal)shots.forEach((a,i)=>a.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();displayShot(i);viewer.showModal();
  }));
  $('.exit',viewer).addEventListener('click',()=>viewer.close());
  $('.prev',viewer).addEventListener('click',()=>displayShot(pic-1));
  $('.next',viewer).addEventListener('click',()=>displayShot(pic+1));
  viewer.addEventListener('click',e=>{if([viewer,zoom,$('.view-body')].includes(e.target))viewer.close()});
  big.addEventListener('click',e=>{
    const box=big.getBoundingClientRect(),x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
    if(zoom.classList.toggle('magnify')){
      zoom.scrollLeft=big.offsetWidth*x-zoom.clientWidth/2;
      zoom.scrollTop=big.offsetHeight*y-zoom.clientHeight/2;
    }
  });
  let firstTouch;
  zoom.addEventListener('touchstart',e=>{firstTouch=e.touches.length===1?e.touches[0]:null},{passive:true});
  zoom.addEventListener('touchend',e=>{
    if(!firstTouch||zoom.classList.contains('magnify'))return;
    const end=e.changedTouches[0],diff=end.pageX-firstTouch.pageX;
    if(Math.abs(diff)>58&&Math.abs(diff)>Math.abs(end.pageY-firstTouch.pageY)*2)displayShot(pic+(diff<0?1:-1));
    firstTouch=null;
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(viewer.open){
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();displayShot(pic+(e.key==='ArrowLeft'?-1:1))}
      return;
    }
    if(html.classList.contains('nav-open')){if(e.key==='Escape')nav(false);return}
    if(e.key==='Escape'&&html.classList.contains('search-open'))hideSearch(true);
    const typing=e.target.matches('input,select,textarea,[contenteditable]');
    if((!typing&&e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey)||((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')){
      e.preventDefault();showSearch();
    }
  });

  const roster=$('.crew-search input');
  if(roster){
    const people=$$('#portraits figure'),who=$('.who');
    roster.addEventListener('input',()=>{
      const name=roster.value.trim().toLowerCase();
      for(const person of people)person.hidden=!person.dataset.person.toLowerCase().includes(name);
      who.hidden=people.some(person=>!person.hidden);
      who.textContent='No match. Try the first few letters of their name.';
    });
  }
  for(const plate of $$('.plate')){
    for(const btn of $$('[data-zone]',plate)){
      btn.addEventListener('click',()=>{
        const number=btn.dataset.zone;
        for(const zone of $$('[data-zone]',plate))zone.setAttribute('aria-pressed',zone.dataset.zone===number?'true':'false');
        for(const info of $$('[data-info]',plate))info.classList.toggle('selected',info.dataset.info===number);
        const text=$('.plate-text',plate);
        if(text.getBoundingClientRect().bottom>innerHeight)text.scrollIntoView({block:'nearest'});
      });
    }
  }

  const tabs=$$('.table-box'),line=$('.reading-line');
  const links=$$('.rail .on-this-page li a').map(a=>[a,document.getElementById(a.hash.slice(1))]);
  let here=null,pending=false;
  function reading(){
    pending=false;
    const total=html.scrollHeight-innerHeight;
    const progress=total>0?Math.max(0,Math.min(1,scrollY/total)):0;
    line.style.setProperty('--read',progress);
    let next=null;
    for(const [a,section] of links)if(section&&section.getBoundingClientRect().top<=130)next=a;
    if(links.length&&progress>=.998)next=links[links.length-1][0];
    if(here===next)return;
    here?.classList.remove('here');here=next;
    if(here){
      here.classList.add('here');
      const side=here.closest('nav');
      if(!side.clientHeight)return;
      const bound=side.getBoundingClientRect(),r=here.getBoundingClientRect();
      if(r.top<bound.top||r.bottom>bound.bottom)side.scrollTop+=r.top-bound.top-side.clientHeight/2;
    }
  }
  const refresh=()=>{if(!pending){pending=true;requestAnimationFrame(reading)}};
  const controls=new Map();
  function tableTools(t,index){
    const top=document.createElement('div'),btn=document.createElement('button'),guide=document.createElement('span');
    top.className='table-tools';btn.type='button';btn.textContent='Show as list';
    btn.setAttribute('aria-pressed','false');
    t.id=t.id||'table-'+index;btn.setAttribute('aria-controls',t.id);
    guide.textContent='Scroll across ↔';
    top.append(guide,btn);t.before(top);
    const cols=[...t.querySelectorAll('thead th')].map(x=>x.textContent.trim());
    for(const cell of t.querySelectorAll('td')){
      cell.dataset.column=cols[cell.cellIndex];
      // Keep multiple inline links or superscripts in a single column in list view.
      const group=document.createElement('div');
      while(cell.firstChild)group.append(cell.firstChild);
      cell.append(group);
    }
    btn.addEventListener('click',()=>{
      const list=t.classList.toggle('as-list');
      t.scrollLeft=t.scrollTop=0;
      btn.textContent=list?'Show as table':'Show as list';
      guide.textContent=list?'One row at a time':'Scroll across ↔';
      btn.setAttribute('aria-pressed',String(list));sizeTables();
    });
    controls.set(t,top);return top;
  }
  const sizeTables=()=>{
    for(const [i,t] of tabs.entries()){
      const more=t.scrollWidth>t.clientWidth+2,list=t.classList.contains('as-list');
      let top=controls.get(t);
      if(more&&!top)top=tableTools(t,i);
      if(top)top.hidden=!list&&!more;
      t.classList.toggle('h-scroll',more&&!list);
      t.tabIndex=more||t.scrollHeight>t.clientHeight+2?0:-1;
    }
    refresh();
  };
  $$('.fold').forEach(el=>el.addEventListener('toggle',sizeTables));
  window.addEventListener('scroll',refresh,{passive:true});
  window.addEventListener('resize',sizeTables);
  document.fonts.ready.then(sizeTables);
  window.addEventListener('load',sizeTables);
  const expanded=[];
  window.addEventListener('beforeprint',()=>{for(const d of $$('.fold:not([open])')){d.open=true;expanded.push(d)}});
  window.addEventListener('afterprint',()=>{expanded.splice(0).forEach(d=>d.open=false)});
  for(const el of $$('[data-lot]')){
    const paired=$$('[data-lot="'+el.dataset.lot+'"]');
    for(const ev of ['focus','mouseenter','blur','mouseleave'])el.addEventListener(ev,()=>paired.forEach(a=>a.classList.toggle('lit',ev==='focus'||ev==='mouseenter')));
  }
})();
