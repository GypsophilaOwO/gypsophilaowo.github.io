(() => {
  'use strict';
  const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
  const root=document.documentElement, header=$('.header'), nav=$('.nav'), menu=$('.menu');
  const sections=all('main>section');
  const prefs={
    get(key){try{return localStorage.getItem('gypsophila.'+key);}catch{return null;}},
    set(key,value){try{localStorage.setItem('gypsophila.'+key,value);}catch{/* Local settings are optional. */}}
  };
  let english=prefs.get('language')==='en';
  const tr=(zh,en)=>english?en:zh;
  const stage=$('#home');
  const pauseBtn=$('.pause');
  let scene=0,lot='A';
  const motion=matchMedia('(prefers-reduced-motion:reduce)');
  let paused=prefs.get('motion')==='off'||motion.matches;
  const scenes=[['星尘花序','Stardust Bloom'],['引力星环','Gravity Rings'],['琥珀蝶翼','Amber Wings']];
  const years=$('#year');
  years.textContent=new Date().getFullYear();

  // Specks in the far background are separate from the moving sculpture.
  const stars=document.createDocumentFragment();
  let seed=14652;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<152;i++){
    const el=document.createElement('i');
    const px=random();
    el.style.cssText='left:'+px*100+'%;top:'+random()*100+'%;--alpha:'+(.08+random()*(px>.44 ? .6 : .38))+
      ';--size:'+(.7+random()**4*1.8)+'px;--speed:'+(1.35+random()*3.8)+'s;--lag:'+(-random()*4)+'s';
    stars.appendChild(el);
  }
  $('.stars').appendChild(stars);

  function closeMenu(){
    menu.setAttribute('aria-expanded','false');header.classList.remove('expanded');
  }
  menu.addEventListener('click',()=>{
    const open=header.classList.toggle('expanded');
    menu.setAttribute('aria-expanded',String(open));
  });
  document.addEventListener('click',e=>{if(!menu.contains(e.target))closeMenu();});
  document.addEventListener('focusin',e=>{if(!header.contains(e.target))closeMenu();});
  function markSection(){
    header.classList.toggle('floating',window.scrollY>25);
    let active='home';
    for (const section of sections) {
      if (section.getBoundingClientRect().top<=Math.max(window.innerHeight*.37,120)) active=section.id;
    }
    if (window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-6)active='about';
    for (const link of nav.children) {
      if(link.hash==='#'+active)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }
  let pendingFrame=false;
  function track() {
    if (pendingFrame)return;
    pendingFrame=true;
    requestAnimationFrame(()=>{markSection();pendingFrame=false;});
  }
  window.addEventListener('scroll',track,{passive:true});
  window.addEventListener('resize',()=>{closeMenu();track();});
  markSection();
  if('IntersectionObserver' in window){
    root.classList.add('js');
    const reveal=new IntersectionObserver(entries=>{
      for(const entry of entries) if (entry.isIntersecting){
        entry.target.classList.add('shown');reveal.unobserve(entry.target);
      }
    },{rootMargin:'0px 0px -5% 0px'});
    all('.reveal').forEach(el=>reveal.observe(el));
  }else all('.reveal').forEach(el=>el.classList.add('shown'));

  // Original synthesized ambient chords. Sound is always opt-in.
  const sound=$('#sound');
  const Audio=window.AudioContext||window.webkitAudioContext;
  let ctx, output, timer, soundOn=false, step=0;
  const scales=[[196,293.665,369.994,440,587.33,739.99],[164.81,246.94,329.63,415.3,493.88,659.26],[174.61,261.63,349.23,440,523.25,698.46]];
  function tone(frequency,delay,volume,attack,duration) {
    if(!soundOn||!ctx||document.hidden)return;
    const note=ctx.createOscillator(),gain=ctx.createGain();
    const now=ctx.currentTime+delay;
    note.type='sine';note.frequency.setValueAtTime(frequency,now);
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(volume,now+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,now+duration);
    note.connect(gain);gain.connect(output);
    note.start(now);note.stop(now+duration+.1);
    note.onended=()=>{note.disconnect();gain.disconnect();};
  }
  function phrase() {
    if(!soundOn||document.hidden)return;
    const scale=scales[scene];
    tone(scale[0]/2,0,.17,1.8,10);
    tone(scale[1],.32,.09,1.9,9);
    tone(scale[2+step%3],1.08,.058,.55,6);
    tone(scale[3+step%3],3.28,.038,.24,5);
    step++;
  }
  function chime() {
    if(!soundOn)return;
    tone(scales[scene][4],0,.069,.025,3.5);
    tone(scales[scene][5],.14,.048,.035,3);
  }
  function checkSound(){
    const label=tr(soundOn?'关闭环境音乐':'开启环境音乐',soundOn?'Mute ambient sound':'Play ambient sound');
    sound.setAttribute('aria-label',label);sound.title=label;
    sound.setAttribute('aria-pressed',String(soundOn));
  }
  sound.disabled=!Audio;
  sound.addEventListener('click',async()=>{
    try{
      if(!ctx){ctx=new Audio(); output=ctx.createGain();output.gain.value=0;output.connect(ctx.destination);}
      if(ctx.state==='suspended')await ctx.resume();
      soundOn=!soundOn;
      output.gain.setTargetAtTime(soundOn ? .42 : 0,ctx.currentTime,.08);
      window.clearInterval(timer);
      if(soundOn){chime();phrase();timer=window.setInterval(phrase,6330);}
    }catch{soundOn=false;sound.disabled=true;}
    checkSound();
  });
  document.addEventListener('visibilitychange',()=>{
    if(!ctx||!soundOn)return;
    if(document.hidden)ctx.suspend().catch(()=>{});
    else ctx.resume().catch(()=>{});
  });
  document.addEventListener('spark',chime);
  function pauseMotion(flag) {
    paused=flag;
    root.classList.toggle('still',flag);
    window.particleSky?.pause(flag);
    const label=tr(flag?'播放动画':'暂停动画',flag?'Play animation':'Pause animation');
    pauseBtn.title=label;pauseBtn.setAttribute('aria-label',label);
    pauseBtn.setAttribute('aria-pressed',String(flag));
  }
  pauseBtn.addEventListener('click',()=>{
    pauseMotion(!paused);prefs.set('motion',paused?'off':'on');
  });
  motion.addEventListener?.('change',e=>pauseMotion(e.matches||prefs.get('motion')==='off'));
  function caption() {
    $('.scene-title').textContent=tr(...scenes[scene]);
    $('.counter b').textContent='0'+(scene+1);
  }
  // This path also works if the renderer script itself didn't arrive.
  function changeArtwork() {
    if(window.particleSky){window.particleSky.change(scene);return;}
    const id=scene, image=new Image(1440,1440);
    image.alt='';
    image.onload=()=>{if(id===scene)$('.stills').replaceChildren(image);};
    image.src='./assets/form-'+id+'.webp';
  }
  if(!window.particleSky)changeArtwork();
  function changeScene(direction) {
    scene=(scene+direction+scenes.length)%scenes.length;
    root.dataset.scene=scene;
    changeArtwork();
    caption();chime();
    if(!paused){
      $('.scene-title').animate([{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:620,easing:'cubic-bezier(.25,1,.45,1)'});
      $('.nebula').animate([{opacity:.25},{opacity:1}],{duration:1300});
    }
  }
  $('.prev').addEventListener('click',()=>changeScene(-1));
  $('.next').addEventListener('click',()=>changeScene(1));
  const modal=$('#case'),recall=$('#recall');
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&header.classList.contains('expanded')){closeMenu();menu.focus();}
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||modal.open||recall.open||stage.getBoundingClientRect().bottom<innerHeight*.5)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();changeScene(e.key==='ArrowRight'?1:-1);
    }
  });

  // Same confirmed amounts and unverified record as the v2.1 trace demo.
  const rows=[[20,0],[5,10],[0,18]];
  const fmt=n=>english?n+' eggs':n+' 枚';
  function renderLot() {
    const a=lot==='A', idx=a?0:1;
    const counts=[rows[a?0:2][idx],rows[1][idx]];
    const total=counts[0]+counts[1];
    all('[data-lot]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.lot===lot)));
    $('#total').textContent=total;
    $('.meal').textContent=a?tr('午餐','Lunch'):tr('晚餐','Dinner');
    all('.dish').forEach((row,i)=>{
      row.querySelector('b').textContent=counts[i];
      row.querySelector('.track i').style.setProperty('--share',100*counts[i]/total+'%');
    });
    $('.case-total').textContent=tr('确认使用 '+total+' 枚',total+' eggs confirmed');
    all('[data-dish]').forEach((row,i)=>{
      const n=rows[i][idx];
      row.classList.toggle('other',!n);
      row.querySelector('b').textContent=n?fmt(n):tr('其他批次','Other lot');
    });
  }
  all('[data-lot]').forEach(el=>el.addEventListener('click',()=>{
    if(lot===el.dataset.lot)return;
    lot=el.dataset.lot;renderLot();
    if(!paused)$('#total').animate([{opacity:.25,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:380});
  }));
  for(const dialog of [modal,recall]){
    const opener=$('#'+dialog.id+'-open'),closer=$('#'+dialog.id+'-close');
    function closeDialog(){
      if(dialog.close)dialog.close();
      else {dialog.removeAttribute('open');opener.focus({preventScroll:true});}
    }
    opener.addEventListener('click',()=>{
      if(dialog.showModal)dialog.showModal();
      else {dialog.setAttribute('open','');closer.focus();}
      dialog.scrollTop=0;
    });
    closer.addEventListener('click',closeDialog);
    dialog.addEventListener('click',e=>{if(e.target===dialog)closeDialog();});
    dialog.addEventListener('close',()=>opener.focus({preventScroll:true}));
  }
  // Frozen demonstration figures from the D21-6-054 simulation.
  let site=0;
  function renderRecall(){
    const used=site?1280:560,received=used+500;
    all('[data-site]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===site)));
    $('#incoming').textContent=received.toLocaleString('en-US')+' g';
    $('#used').textContent=used.toLocaleString('en-US')+' g';
    $('.drill-bar i').style.width=100*used/received+'%';
    $('#site-state').textContent=site?tr('复核通过','Approved'):tr('待签收','Pending');
    $('#site-step').textContent=site?tr('本店已核对回执，等待另一家完成处置。','Receipt checked. Waiting for the other site.'):
      tr('先签收任务，清点结余并提交隔离凭据。','Accept the task, check the balance and document the hold.');
    recall.classList.toggle('approved',!!site);
  }
  all('[data-site]').forEach((el,i)=>el.addEventListener('click',()=>{site=i;renderRecall();}));

  const translations=all('[data-en]').map(el=>[el,Array.from(el.childNodes)]);
  const labels=all('[data-label]').map(el=>[el,el.getAttribute('aria-label')]);
  function language(){
    root.lang=english?'en':'zh-CN';
    document.title=tr('GypsophilaOwO · 开发作品集','GypsophilaOwO · Developer Portfolio');
    translations.forEach(([el,zh])=>{
      if(english)el.textContent=el.dataset.en;
      else el.replaceChildren(...zh);
    });
    labels.forEach(([el,zh])=>el.setAttribute('aria-label',tr(zh,el.dataset.label)));
    $('#language').textContent=tr('EN','中');
    $('#language').setAttribute('aria-label',tr('Switch to English','切换到中文'));
    checkSound();pauseMotion(paused);caption();renderLot();renderRecall();track();
  }
  language();
  $('#language').addEventListener('click',()=>{
    english=!english;language();prefs.set('language',root.lang);
    if(!paused) $('.lead').animate([{opacity:.1},{opacity:1}],{duration:400});
  });
})();
