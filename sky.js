/* WebGL 2 point renderer. No framework, network requests or third-party scripts. */
(function() {
  'use strict';
  const root=document.documentElement;
  const container=document.querySelector('#sculpture');
  const canvas=document.querySelector('#field');
  const stills=container.querySelector('.stills');
  const surface=document.querySelector('.art-input');
  const hero=document.querySelector('.hero');
  const muted=matchMedia('(prefers-reduced-motion: reduce)');
  let scene=0, paused=muted.matches, visible=true, dirty=true, frame=0;
  let clock=0, last=0, burst=-10, transition=-1;
  let renderer=null;
  let grab=null, tiltX=0, tiltY=0, turn=0, pitch=0, x=0, y=0;
  let cursorX=0, cursorY=0, glowPower=0, brush=0;
  root.classList.toggle('still',paused);

  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec4 a;
    layout(location=1) in vec4 colA;
    layout(location=2) in vec4 b;
    layout(location=3) in vec4 colB;
    uniform vec4 uTime; // seconds, transition, burst age, scale
    uniform vec4 uPose;
    uniform vec3 uCursor;
    uniform vec4 uShape; // source, target, fibre flag, density
    out vec3 vLight;
    float hash(float p){
      vec3 h=fract(vec3(p,p,p)*vec3(.1031,.0973,.1099));
      h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
    }
    mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    vec3 breathe(vec3 p, float form,float t){
      if(form<.5){
        float weight=smoothstep(.08,1.20,length(p.xy));
        p.z+=.059*weight*sin(t*1.22+3.4*p.x+1.6*p.y);
        p.y+=weight*(.028*sin(t*.98+2.5*p.x)+.018*cos(t*1.7+p.y*3.8));
        p.x+=.021*weight*cos(t*.91+p.y*3.);
        p.xy*=1.+.025*weight*sin(t*1.05);
      }else if(form<1.5){
        p.xy=rot(.105*sin(t*.55))*p.xy;
        p.y+=.035*cos(t*.81);
      }else{
        float wing=abs(p.x);
        p.z+=wing*(.23*sin(t*2.36-.65*p.y)+.082*sin(4.72*t));
        p.x*=.945+.07*cos(2.36*t+1.2*p.y);
        p.y+=.064*sin(t*1.2)+.024*wing*cos(t*2.4);
      }
      return p;
    }
    void main() {
      float time=uTime.x;
      float seed=hash(float(gl_VertexID)+.27);
      float t=smoothstep(0.,1.,clamp(uTime.y*1.24-.24*seed,0.,1.));
      bool fibre=uShape.z>0.;
      vec3 p=breathe(a.xyz,uShape.x,time);
      vec4 c=colA;
      float size=a.w;
      if(!fibre && uTime.y>0.) {
        vec3 target=breathe(b.xyz,uShape.y,time);
        p=mix(p,target,t);
        c=mix(colA,colB,t);
        size=mix(size,b.w,t);
        float w=4.*t*(1.-t);
        p.xy=rot(w*(seed*3.3-.85))*p.xy;
        p+=w*vec3(sin(seed*127.),cos(seed*83.),sin(seed*301.))*(.53+.63*seed);
        size+=w*.67;c.w*=1.-.51*w;
      }
      float wave=clamp((uTime.z-.27*length(p.xy))*.92,0.,1.);
      float force=sin(3.14159*wave)*(1.-wave);
      if(force>0. && !fibre){
        p+=vec3(sin(seed*316.),cos(seed*512.),sin(seed*13.))*force*seed*.38;
        p.xy=rot(force*.29)*p.xy*(1.+.48*force);
        c.w*=1.+force*1.55;
      }
      p.xz=rot(uPose.x)*p.xz;
      p.yz=rot(uPose.y)*p.yz;
      p.xy=rot(uPose.z)*p.xy;
      p.y+=uPose.w;
      float perspective=1./(1.-p.z*.065);
      // The pointer pushes pollen along a soft wave. The outline stays legible.
      if(uCursor.z>.001 && !fibre){
        vec2 v=p.xy*perspective-uCursor.xy;
        float r=length(v);
        float h=uCursor.z*exp(-17.*r*r);
        p.xy+=v*(.24+.38*seed)*h;
        p.z+=.082*h*sin(13.*r-time*2.);
        c.rgb=mix(c.rgb,vec3(1.,.9,.93),h*.27);
        c.w*=1.+h*(.5+.6*cos(r*25.-time*2.6));
      }
      gl_Position=vec4(p.xy*.5625*perspective,0.,1.);
      float intensity=c.w;
      if(fibre) {
        intensity*=uTime.w*max(.0,1.-force*4.5);
      } else {
        float flicker=1.+.32*sin(seed*142.+time*(1.4+seed*2.9));
        flicker+=step(.98,seed)*1.6*pow(max(0.,cos(time*2.6+seed*2652.)),10.);
        intensity*=.75*flicker;
      }
      float requested=2.2*size*uTime.w*perspective;
      float actual=max(1.55,requested*inversesqrt(uShape.w));
      gl_PointSize=actual;
      if(!fibre) intensity*=min(1.,requested*requested/(actual*actual*uShape.w));
      vLight=c.xyz*intensity;
    }`;
  const fragment=`#version 300 es
    precision highp float;
    in vec3 vLight;
    uniform vec4 uShape;
    out vec4 color;
    void main(){
      if(uShape.z>0.) {color=vec4(vLight*uShape.z,1.);return;}
      vec2 v=gl_PointCoord*2.-1.;
      float d=dot(v,v);
      if(d>1.)discard;
      color=vec4(vLight*(.85*exp(-d*5.)+.15*(1.-d)),1.);
    }`;
  const quad=`#version 300 es
    out vec2 uv;
    void main(){
      uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }`;
  const glow=`#version 300 es
    precision highp float;
    uniform sampler2D scene;
    in vec2 uv;
    out vec4 frag;
    void main(){
      vec3 core=textureLod(scene,uv,0.).rgb;
      vec3 silk=textureLod(scene,uv,3.1).rgb;
      vec3 bloom=textureLod(scene,uv,5.3).rgb;
      frag=vec4(core+.35*silk+.45*bloom,1.);
    }`;

  function buildRenderer(){
    const gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:false,antialias:false,depth:false,powerPreference:'low-power'});
    if(!gl) return null;
    function program(v,f){
      const pr=gl.createProgram();
      for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
        const sh=gl.createShader(type);
        gl.shaderSource(sh,src); gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
        gl.attachShader(pr,sh);gl.deleteShader(sh);
      }
      gl.linkProgram(pr);
      if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
      return pr;
    }
    const shader=program(vertex,fragment), post=program(quad,glow);
    const cursorLoc=gl.getUniformLocation(shader,'uCursor');
    const timeLoc=gl.getUniformLocation(shader,'uTime'),poseLoc=gl.getUniformLocation(shader,'uPose'),shapeLoc=gl.getUniformLocation(shader,'uShape');
    let resolution=0;
    const texture=gl.createTexture(), fbo=gl.createFramebuffer();
    const meshes=[];
    function mesh(id){
      if(!meshes[id]){
        const data=Sculpture.makeForm(id===3?0:id,id===3);
        const buffer=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
        meshes[id]={length:data.length/8,buffer};
      }
      return meshes[id];
    }
    function attrib(id,start){
      const obj=mesh(id);
      gl.bindBuffer(gl.ARRAY_BUFFER,obj.buffer);
      for(let k=0;k<2;k++){
        gl.enableVertexAttribArray(k+start);
        gl.vertexAttribPointer(k+start,4,gl.FLOAT,false,32,k*16);
      }
      return obj.length;
    }
    const mobile=matchMedia('(pointer: coarse)').matches;
    let density=mobile ? .68 : 1;
    let quality=mobile?1216:1800;
    function resize(){
      const size=Math.min(quality,Math.max(512,Math.ceil(container.offsetWidth*Math.min(2.6,Math.max(1.35,window.devicePixelRatio)))));
      if(resolution===size)return;
      canvas.width=size;canvas.height=size;resolution=size;
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error("No offscreen buffer");
      gl.viewport(0,0,size,size);
    }
    function draw(from,to,progress){
      if(dirty||!resolution){resize();dirty=false;}
      const time=clock;
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
      gl.useProgram(shader);
      gl.uniform3f(cursorLoc,cursorX,cursorY,glowPower);
      gl.uniform4f(timeLoc,time,progress,time-burst,resolution*.28125/320);
      gl.uniform4f(poseLoc,x+.068*Math.sin(time*.68),y+.048*Math.sin(time*.58),.038*Math.sin(time*.55),.026*Math.sin(time*.95));
      gl.uniform4f(shapeLoc,from,to,0,density);
      const n=attrib(from,0);attrib(to,2);
      gl.drawArrays(gl.POINTS,0,Math.floor(n*density));
      const opacity=from===0 ? Math.max(0,1-progress*4) : to===0 ? Math.max(0,4*progress-3) : 0;
      if(opacity>0){
        gl.uniform4f(shapeLoc,0,0,opacity,density);
        const lines=attrib(3,0);
        gl.drawArrays(gl.LINES,0,lines);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.disable(gl.BLEND);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(post);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    return {draw,reduce(){
      if(quality>1024){density=.57;quality=1024;dirty=true;}
      else{density=.35;quality=800;dirty=true;}
    }};
  }

  let from=0, to=0, samples=0, accumulated=0, reduced=0;
  // Keep the last complete frame visible until its full-resolution replacement is ready.
  let pending=null;
  function showStill() {
    const url='./assets/form-'+scene+'.webp';
    if(stills.querySelector('img')?.getAttribute('src')===url){
      pending=null;
      root.classList.remove('interactive');
      return;
    }
    if(pending?.getAttribute('src')===url)return;
    const image=new Image(1440,1440);
    pending=image;
    image.alt='';
    image.fetchPriority='high';
    image.onload=async()=>{
      if(image.decode)try{await image.decode();}catch{/* load has already completed */}
      if(pending!==image)return;
      pending=null;
      stills.replaceChildren(image);
      root.classList.remove('interactive');
    };
    image.onerror=()=>{if(pending===image)pending=null;};
    image.src=url;
  }
  function draw(ts) {
    frame=0;
    if (!renderer||!visible||paused||document.hidden) return;
    const dt=last?Math.min(.095,(ts-last)*.001):.016;
    last=ts;
    clock+=dt;
    const f=1-Math.exp(-dt*6.5);
    x+=(tiltX+turn-x)*f;y+=(tiltY+pitch-y)*f;
    glowPower+=(brush-glowPower)*f;
    if(!grab){
      turn*=Math.exp(-dt*1.36);
      pitch*=Math.exp(-dt*1.36);
    }
    // Honour the last requested scene even if the visitor taps several times quickly.
    if(transition>=0)transition+=dt*(scene===to?1:3.75);
    const progress=transition<0 ? 0 : Math.min(1,transition/1.31);
    try {
      renderer.draw(from,to,progress);
    } catch(err){
      console.warn('Particle renderer interrupted',err);
      renderer=null;showStill();return;
    }
    pending=null;
    if(!root.classList.contains('interactive'))root.classList.add('interactive');
    if(progress>=1){from=to;transition=-1;}
    if(transition<0&&scene!==from){
      to=scene;transition=0;
    }
    // Reduce the GPU load on slower systems. The posters stay available without WebGL.
    if (reduced<2 && clock>1 && !grab && transition<0){
      samples++;accumulated+=dt;
      if(samples===32){
        if (accumulated/samples>.041){renderer.reduce();reduced++;}
        accumulated=0;samples=0;
      }
    }
    frame=requestAnimationFrame(draw);
  }
  function start(){
    cancelAnimationFrame(frame);last=0;
    if(!paused&&visible&&!document.hidden&&renderer) frame=requestAnimationFrame(draw);
  }
  function init() {
    if (!renderer && !paused && window.Sculpture){
      try { renderer=buildRenderer(); }
      catch(err) { console.warn('Static scene enabled',err); }
    }
    if(!renderer)showStill();
    start();
  }
  function change(index) {
    scene=index;
    if(paused||!renderer) {
      from=to=index;transition=-1;
      showStill();
      if(!paused)container.animate([{opacity:.38,scale:'.95'},{opacity:1,scale:'1'}],{duration:680,easing:'ease-out'});
    } else {
      if(transition<.07){to=index;transition=from===to?-1:0;}
    }
    turn=pitch=0;
  }
  function pause(value){
    paused=value;
    root.classList.toggle('still',value);
    if(value){
      cancelAnimationFrame(frame);
      if(transition>=0||!root.classList.contains('interactive')){
        from=to=scene;transition=-1;showStill();
      }
    } else init();
  }
  function react(e) {
    if(paused||e.pointerType==='touch'||grab)return;
    const box=hero.getBoundingClientRect();
    tiltX=((e.clientX-box.left)/box.width-.53)*.36;
    tiltY=((e.clientY-box.top)/box.height-.5)*.34;
    if(!renderer)stills.style.translate=tiltX*48+'px '+tiltY*36+'px';
    const art=container.getBoundingClientRect();
    cursorX=((e.clientX-art.left)/art.width-.5)/.28125;
    cursorY=(.5-(e.clientY-art.top)/art.height)/.28125;
    brush=e.target.closest('.art-input')?1:0;
  }
  hero.addEventListener('pointermove',react,{passive:true});
  hero.addEventListener('pointerleave',()=>{tiltX=tiltY=brush=0;stills.style.translate='';});
  surface.addEventListener('pointerdown',e=>{
    if(paused||!e.isPrimary||e.button!==0)return;
    brush=0;grab={x:e.clientX,y:e.clientY,turn,pitch,id:e.pointerId};
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove',e=>{
    if(!grab||e.pointerId!==grab.id)return;
    turn=grab.turn+Math.max(-1.36,Math.min(1.36,(e.clientX-grab.x)*.006));
    pitch=grab.pitch-Math.max(-.78,Math.min(.78,(e.clientY-grab.y)*.004));
    if(!renderer)stills.style.rotate=turn*16+'deg';
  });
  surface.addEventListener('pointerup',e=>{
    if(!grab||e.pointerId!==grab.id)return;
    const dx=e.clientX-grab.x, dy=e.clientY-grab.y;
    grab=null;
    if(Math.hypot(dx,dy)<8){
      burst=clock;
      if(!renderer) stills.animate([{scale:'1'},{scale:'1.13'},{scale:'1'}],{duration:875});
      document.dispatchEvent(new Event('spark'));
    }else if(e.pointerType==='touch' && Math.abs(dx)>66 && Math.abs(dx)>1.6*Math.abs(dy)){
      document.querySelector(dx<0?'.next':'.prev').click();
    }
    stills.style.rotate='';
  });
  surface.addEventListener('lostpointercapture',()=>{grab=null;});
  window.addEventListener('resize',()=>{dirty=true;});
  document.addEventListener('visibilitychange',start);
  if('IntersectionObserver' in window) new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;start();
  }).observe(hero);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    cancelAnimationFrame(frame);
    renderer=null;showStill();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    dirty=true;from=to=scene;transition=-1;init();
  });
  window.particleSky={change,pause};
  requestAnimationFrame(()=>requestAnimationFrame(init));
})();
