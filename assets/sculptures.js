/* GypsophilaOwO — parametric point sculptures. Coordinates are in bloom radii. */
(function (root) {
  'use strict';
  const { sin, cos, PI, sqrt, pow, abs, min, max, exp, floor } = Math;
  const TAU = 2 * PI;
  const count = 185000;
  const clamp = t => min(1, max(0, t));
  const mix = (a,b,t) => a + (b-a)*t;
  const blend = (a,b,t) => [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  const lilac = [.57,.40,1], ice = [.45,.79,1], rose = [1,.45,.84];
  const pearl = [1,.89,1], honey = [1,.66,.28];
  function makeForm(index, fibres=false) {
    let seed = 40936 + index*237;
    function rnd() {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      return seed / 4294967296;
    }
    const rand = (a,b)=>mix(a,b,rnd());
    const nrm = ()=>rnd()+rnd()+rnd()-1.5;
    const points = new Float32Array(count*8);
    let k=0;
    function point(x,y,z,size,c,power) {
      const i=k++*8;
      points[i]=x; points[i+1]=y; points[i+2]=z; points[i+3]=size;
      points[i+4]=c[0]; points[i+5]=c[1]; points[i+6]=c[2]; points[i+7]=power;
    }
    // Turn a cup towards the light, then roll its major axis a little.
    function bloom(x,y,z,size,c,p,spread=0) {
      const h=.704*y+.71*z;
      const d=-.71*y+.704*z;
      point(.937*x-.35*h+.055+nrm()*spread,.35*x+.937*h-.144+nrm()*spread,
        d+nrm()*spread,size,c,p);
    }

    function flower() {
      // The outer and inner corollas have separate lengths, curl and colour.
      const petals=[
        [.12,1.10,.19,.13,.03], [.98,1.08,.31,-.14,.43],
        [1.82,1.03,.27,.2,.24], [2.77,1.09,.38,-.14,.06],
        [3.56,1.02,.22,.27,.52], [4.44,1.03,.11,-.10,.16],
        [5.36,1.07,.31,.15,.28],
        [.53,.75,.52,.25,.56], [1.97,.67,.55,-.29,.12],
        [3.36,.72,.38,-.17,.22],[4.61,.69,.37,.38,.07],[5.68,.70,.47,-.15,.44]
      ];
      petals.forEach(([angle,length,cup,bend,tint],id)=>{
        const inner = id>6;
        const phase=id*7.62;
        const colA=blend([.34,.16,.94],id%3===1 ? rose:ice,tint*.7);
        const colB=blend(lilac,id%3===1 ? rose:ice,tint);
        const colC=blend(colB,pearl,inner ? .44 : .6);
        const base = inner ? .198 : .213;
        function surface(t,w,size,level,jitter) {
          const t2=t*t, t4=t2*t2, w2=w*w;
          const ripple=sin(6*w+phase+t*3);
          const crease=sin(w*16+phase+t*5);
          const a=angle+bend*(t-.35)+w*(.41+.26*sin(2.6*t)+.035*ripple);
          const edge=1-.255*w2*w2-.065*w2+.050*ripple+.017*crease+.006*cos(w*31+phase);
          const r=.034+length*(t*(.86+.14*edge)+t4*(edge-1)*.86);
          const x=r*cos(a), y=r*sin(a);
          const z=cup*(t*.9+.32*sin(t*PI))+.14*w2*sin(t*3.1)+
            (inner ? .085 : .145)*sin(t*3.1+phase+1.9*w)*t+
            .068*ripple*t2+.022*crease*t2 +.1*sin(phase)*w*t-.06*t4;
          const rad=.004+pow(t,.68);
          const colour=blend(blend(colA,colB,rad),colC,clamp(t4*.55+w2*w2*.4));
          const light= (.7+.41*ripple+.14*crease+.32*w2)*(1.22-.3*t)+.46*t4;
          bloom(x,y,z,size,colour,level*max(.1,light),jitter);
        }
        if(fibres) {
          const strands=inner ? 65 : 102;
          for(let j=0;j<strands;j++) {
            const w=j*2/strands-1+rand(-.008,.008);
            const strength=rand(.015,.092)*(j%8===0?2.4:1);
            const phase2=rand(0,TAU);
            function emit(t) {
              surface(t,w+.009*sin(t*6+phase2),1,strength*(.14+.86*t)*(.8+.26*cos(t*10+phase2)),0);
            }
            for(let m=0;m<62;m++){ emit(m/62);emit((m+1)/62); }
          }
          return;
        }
        // Thousands of parallel fibres, with fine variation in the thickness of each one.
        const strands=inner?67:113;
        for(let line=0;line<strands;line++){
          const u=(line+rnd()*.8)/strands*2-1;
          const strength = rand(.34,1.8)*(line%13===0 ? 1.74 : 1);
          const thickness=rand(.9,1.8);
          const len=inner?80:105;
          for(let i=0;i<len;i++) {
            const t=pow((i+rnd())/len,.79);
            surface(t,u+.003*nrm(),thickness,base*strength*rand(.25,1.75)*(.24+.84*t),.0026);
          }
        }
        // Fluted rim, detached grains of pollen and fibres pulled away by the wind.
        for(let j=0;j<(inner?1250:2450);j++){
          const w=rand(-1,1), edge=rnd();
          const t=1-pow(rnd(),3.3)*.11+rand(-1,1)*.0035;
          const spark=rnd()>.955;
          surface(t,w,spark?rand(1.6,3.7):rand(.7,1.72),spark ? .7 :rand(.064,.41),.003+pow(edge,7)*.074);
        }
        for(let j=0;j<(inner?300:1100);j++){
          const sparkle = rnd()>.908;
          surface(rand(.14,1),rand(-1,1),sparkle?rand(1.4,3.35):rand(.65,1.6),
            sparkle?rand(.27,.92):rand(.04,.42),.012+.104*pow(rnd(),5));
        }
      });
      if (fibres) return;
      // Separate arcing filaments, capped in pale gold.
      for(let j=0;j<118;j++){
        const a=j*2.399963, r=rand(.095,.295), h=rand(.08,.315)*(1.26-1.6*r);
        const colour=blend([.8,.55,1],honey,rnd());
        for(let m=0;m<30;m++){
          const t=m/30;
          bloom(cos(a)*r*t,sin(a)*r*t,h*(t*1.72-.72*t*t),rand(.6,1.15),
            colour,rand(.032,.19),.003);
        }
        for(let m=0;m<18;m++){
          bloom(cos(a)*r+nrm()*.022,sin(a)*r+nrm()*.018,h+nrm()*.024,
            rand(.6,2.5),m%4===0 ? pearl : honey,rand(.22,.76),.004);
        }
      }
      for(let j=0;j<2350;j++){
        const t=rnd(), a=t*834, r=.142*sqrt(t);
        bloom(r*cos(a),r*sin(a),.073+.083*(1-t)+.024*nrm(),
          rand(.7,2.38),blend(honey,[1,.76,.64],t),rand(.1,.56),.028);
      }
      // A bent stalk and two lanceolate leaves fade out below the flower.
      for(let i=0;i<6300;i++){
        const t=rnd(),strand=rand(-1,1), a=t*4;
        point(.055+.46*t*t+.075*sin(a)+(.022-.009*t)*strand,
          -.13-1.72*t,-.32-t*.48,rand(.7,1.6),blend(lilac,ice,t),
          rand(.04,.41)*(1-.75*t)*(.58+.45*cos(strand*4)));
      }
      for(let side of [-1,1]) for(let i=0;i<5550;i++){
        const t=rnd(), w=rand(-1,1), h=sin(t*PI);
        const x0=side>0 ? .226 : .294, y0=side>0?-1.075:-1.33;
        point(x0+(.092*t+.6*t*t)*side+w*.117*h,
              y0+t*(side>0 ? .588 : .44)+.093*h-side*w*h*.068,
              -.31+.3*sin(t*5)+w*h*.22,rand(.6,1.53),
              blend([.21,.26,.74],[.47,.77,1],t),
              rand(.04,.38)*(.4+.42*sin(w*16)+.95*pow(abs(w),5)+.6*h));
      }
    }

    // A banded sphere and inclined rings with a cut-out behind the globe.
    function planet() {
      const sea=[.14,.67,1], mint=[.37,1,.87], frost=[.81,.97,1];
      const R=.685;
      for (let i=0;i<90600;i++) {
        const u=rand(-1,1), a=rand(0,TAU), f=sqrt(1-u*u);
        const x=cos(a)*f, z=sin(a)*f;
        const v=u+.021*sin(7*x+u*2)+.027*cos(9*z+9*u)+.008*cos(31*x+17*z);
        const turbulence=.62+.22*sin(36*v)+.18*sin(90*v+1.3*cos(5*a))+.14*cos(215*v)+.11*cos(390*v);
        const light=clamp(-x*.53+u*.84+z*.21+.23);
        const atmosphere=pow(1-abs(z),3);
        const strength=(.026+.41*light*light)*turbulence+.39*atmosphere;
        const c=blend(blend(sea,mint,.5+.46*sin(14*v)),frost,atmosphere*.79);
        point((x*.955-u*.296)*R,(u*.955+x*.296)*R,z*R,rand(.85,2.15),c,rand(.25,1.45)*strength);
      }
      for(let j=0;j<73500;j++){
        const a=rand(0,TAU), q=rnd();
        const r= q<.44?rand(.9,1.14):q<.7?rand(1.17,1.255):q<.88?rand(.735,.88):rand(1.27,1.49);
        const t=sin(a);
        const x=r*cos(a), y=t*r*.272+nrm()*(q>.88 ? .055 : .012);
        const light=sin(r*333+cos(r*67))*.31+sin(r*90)*.33+.61;
        if (t>0 && x*x+y*y < R*R) continue;
        const c=blend(mint,frost,.5+.49*sin(167*r));
        point(x*.915-y*.403,x*.403+y*.915,-t*r*.96,rand(.65,2.0),c,
          light*rand(.08,.75)*(q<.7?1:.45));
      }
      for(let i=0;i<6950;i++){
        const a=rand(0,TAU),r=R+.007*nrm()+pow(rnd(),10)*.115;
        point(r*cos(a),r*sin(a),nrm()*.055,rand(.67,1.8),sea,rand(.045,.4));
      }
      // A companion moon.
      for(let j=0;j<3700;j++){
        const z=rand(-1,1), a=rand(0,TAU),f=sqrt(1-z*z),x=cos(a)*f,y=sin(a)*f;
        point(x*.1+.88,y*.1-.67,z*.1-.45,rand(.78,1.75),frost,
          (.042+.36*clamp(y-x*.79+.2))*rnd());
      }
    }

    function wings() {
      const coral=[1,.32,.24], peach=[1,.62,.36], ivory=[1,.9,.7];
      function fly(x,y,z,w,c,p){
        point(x*.976-y*.218,y*.976+x*.218-.03,z,w,c,p);
      }
      for(const side of [-1,1]) {
        for (const upper of [true,false]){
          const steps=upper?303:216, seg=upper?158:124;
          function wing(t,v,w,p,jit){
            let x,y;
            const ribs=cos(v*37.7);
            if(upper) {
              x=.045+t*(.63+.56*sin(PI*v*.866+.071)-.3*pow(1-v,5));
              y=.02+t*(1.055-.97*pow(v,1.39))+.07*sin(5*t+v*2)*t-.17*sin(PI*t);
            } else {
              x=.032+t*(.876*pow(1-v,.63)+.08*sin(v*7))+.16*sin(PI*t);
              y=.015-t*(.036+.81*sin(v*1.96)+.17*exp(-pow(v-.72,2)*370));
            }
            const fringe=1+(.026*ribs+.01*cos(v*89))*pow(t,4);
            const z=-.12+.38*t*t+.11*sin(v*PI*3)*t+.029*ribs*t*t;
            const edge=pow(t,7);
            const veins=pow((1+ribs)*.5,14);
            const color=blend(blend(rose,coral,t),upper?ivory:peach,clamp(veins*.6+edge*.8+.29*t));
            const spot=.94*exp(-pow(t-.8,2)*800)*pow(.5-ribs*.5,3);
            const intensity=(.41+veins*.87+spot+edge*.6+.3*sin(19*t+v*4.2))*(.38+t*.65);
            fly(side*x*fringe+nrm()*jit,y*fringe+nrm()*jit,z+nrm()*jit,w,color,intensity*p);
          }
          for(let i=0;i<steps;i++){
            const v=(i+rnd())/steps;
            const weight=rand(.18,.64);
            for(let j=0;j<seg;j++) {
              wing(pow((j+rnd())/seg,.72),v,rand(.67,1.84),weight*rand(.22,1.25),.004);
            }
          }
          for(let j=0;j<2260;j++) wing(1,rnd(),rand(.74,2.38),rand(.21,.56),.005+.078*pow(rnd(),6));
        }
        for(let i=0;i<1030;i++){
          const t=rnd();
          fly(side*(.02+.22*t*t)+.006*nrm(),.22+.44*t-.18*t*t*t,.11,rand(.7,1.5),peach,rnd()*.28);
        }
      }
      for(let j=0;j<4500;j++){
        const t=rnd();
        fly(nrm()*(.025+.049*t),t*.76-.466,.04+.054*nrm(),rand(.85,1.66),honey,rand(.05,.34));
      }
    }
    [flower,planet,wings][index]();
    if(fibres) return points.subarray(0,k*8);
    // Dust uses the same 3D camera, including specks just beyond the focal plane.
    const colors=[[lilac,ice,pearl],[ice,[.3,.9,.88],pearl],[rose,honey,pearl]][index];
    while (k<count) {
      const a=rand(0,TAU), r=.6+pow(rnd(),1.5)*1.31;
      const depth=nrm()*1.2, size=rnd();
      point(cos(a)*r,sin(a)*r*.9,depth,.62+pow(size,5)*3.8,
        colors[floor(rnd()*3)],(.015+.65*pow(rnd(),4))*(size>.92 ? .38 : .8));
    }
    // Randomize the ordering so an adaptive resolution always preserves the silhouette.
    for(let i=count-1;i>0;i--){
      const j=floor(rnd()*(i+1))*8;
      for(let n=0;n<8;n++){
        const a=i*8+n, b=j+n, tmp=points[a];
        points[a]=points[b];points[b]=tmp;
      }
    }
    return points;
  }
  root.Sculpture = {makeForm,count};
})(typeof window==='undefined' ? globalThis : window);
