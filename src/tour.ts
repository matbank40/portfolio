import * as T from 'three'
import { createBank, counts } from './exhibits/bank'
import { createClock } from './exhibits/time'
import { createMoon } from './exhibits/moon'
import { base } from './projects'
import { ranges, navigation, duration, posters, introLength, spread, isStory, cameraPosition } from './scenes'
import { lunarJumps } from './exhibits/jump'
import { makeStories } from './exhibits/stories'
import { createWalker } from './walker'
const $=<E extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<E>(s)!
const {lerp,clamp,damp}=T.MathUtils
const ramp=(v:number,a:number,b:number)=>{const k=clamp((v-a)/(b-a),0,1);return k*k*(3-2*k)}

const W=1448,H=1086,CAM={x:651.8,y:264,hole:5.9}
const A: Record<string,string> = {portrait:'print',torso:'w_torso',arm:'w_arm',leg:'w_leg'}
export async function start(){
  const canvas=$<HTMLCanvasElement>('canvas')
  const context=canvas.getContext('webgl2',{antialias:true})
  if (!context) { location.replace(base+'/list/?fallback');return }
  await Promise.all(['900 100px "Sofia Sans Extra Condensed Variable"','600 20px "Onest Variable"'].map(f=>document.fonts.load(f,'Кирилл PC 1')))
  const r=new T.WebGLRenderer({canvas,context,antialias:true}); r.autoClear=false
  const L=new T.TextureLoader()
  const [photo,torso,arm,leg]=await Promise.all(['portrait','torso','arm','leg'].map(k=>L.loadAsync(base+'/media/'+A[k]+'.webp'))); photo.anisotropy=8
  for(const t of [torso,arm,leg])t.anisotropy=8
  const words=['КИРИЛЛ',...posters.filter(p=>!isStory(p.id)).map(p=>p.word)].map(s=>{
    const c=document.createElement('canvas')
    c.width=Math.min(1920,Math.max(960,Math.ceil(innerWidth*devicePixelRatio)))
    c.height=Math.min(768,Math.ceil(innerHeight*devicePixelRatio*.55))
    const g=c.getContext('2d')!
    g.font='900 1000px "Sofia Sans Extra Condensed Variable"';const m=g.measureText(s),w=m.actualBoundingBoxRight+m.actualBoundingBoxLeft,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
    g.setTransform(c.width/w,0,0,c.height/h,0,0);g.font='900 1000px "Sofia Sans Extra Condensed Variable"';g.fillText(s,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
    const t=new T.CanvasTexture(c);t.anisotropy=8;return t
  })
  const banner=(()=>{const c=document.createElement('canvas');c.width=4096;c.height=620;const g=c.getContext('2d')!;g.font='900 820px "Sofia Sans Extra Condensed Variable"';const m=g.measureText('ЛУННЫЕ КРАТЕРЫ'),k=4080/m.width;g.setTransform(k,0,0,k,8,600);g.fillStyle='#f0ede3';g.fillText('ЛУННЫЕ КРАТЕРЫ',0,0);const t=new T.CanvasTexture(c);t.anisotropy=8;t.colorSpace=T.SRGBColorSpace
    const mesh=new T.Mesh(new T.PlaneGeometry(1,620/4096),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false}));mesh.renderOrder=2;return {mesh,cap:(820*.68*k)/620}})()
  const space=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,12000);cam.position.z=6000
  const moon=createMoon();space.add(moon.root)
  const math=$('.math'), task=$('.task'), openBank=$('.math .action')
  const dial=createClock()
  space.add(dial.root)
  const screen=$<HTMLImageElement>('.time-image')
  const overview=$<HTMLImageElement>('.overview')
  const jump=lunarJumps(),stories=makeStories()
  const projection=$('.projection')
  let shotReady:Promise<void>|undefined
  function loadShot(){
    if(!shotReady){
      screen.src=base+'/media/pc-apps.webp'
      overview.src=base+'/media/pc-overview.webp'
      shotReady=Promise.all([screen,overview].map(el=>el.decode().catch(()=>{el.hidden=true}))).then(()=>{})
    }
    return shotReady
  }
  const light=new T.DirectionalLight(0xfff4e3,2.7)
  light.position.set(-4,7,4)
  space.add(light,new T.HemisphereLight(0xe4edff,0xd4bea4,1.15))
  let bank:ReturnType<typeof createBank>|undefined
  function loadBank(){
    if(!bank){bank=createBank();space.add(bank.root);bank.root.visible=false}
    return bank.ready
  }
  const man=createWalker({torso,arm,leg});space.add(man.root,banner.mesh)
  const shade=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(0.,0.,0.,.62*smoothstep(1.,.0,length(v)));}'}));shade.renderOrder=39;space.add(shade)
  // quiet stars, they drift with the camera
  const n=420,p=new Float32Array(n*3),q=new Float32Array(n);for(let i=0;i<n;i++){p[i*3]=((i*.6180339)%1-.5)*1.5;p[i*3+1]=((i*.7548776)%1-.5)*1.5;p[i*3+2]=-.4;q[i]=.4+((i*.3247)%1)**3*2.2}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(p,3));sg.setAttribute('size',new T.BufferAttribute(q,1))
  const stars=new T.Points(sg,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{px:{value:1},a:{value:1}},vertexShader:'attribute float size;uniform float px;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size*1.5*px;}',fragmentShader:'uniform float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.94,.92,.86,a*smoothstep(.5,.1,d)*.75);}'}))
  stars.frustumCulled=false;space.add(stars)
  const rgb=(hex:number)=>new T.Vector3((hex>>16)/255,(hex>>8&255)/255,(hex&255)/255)
  const colors=posters.map(p=>({bg:rgb(p.paper),ink:rgb(p.ink)}))
  const u={reveal:{value:0},ratio:{value:1},photo:{value:photo},word:{value:words[0]},res:{value:new T.Vector2()},k:{value:1},at:{value:new T.Vector2()},turn:{value:0},mirror:{value:0},bg:{value:new T.Color()},ink:{value:new T.Vector3(.082,.082,.07)},wordBox:{value:new T.Vector4()},wk:{value:1},deep:{value:0},sway:{value:0},time:{value:0},glint:{value:0}}
  const poster=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
    uniform float reveal;uniform float ratio;uniform sampler2D photo,word;
    uniform vec2 res,at;uniform float k,turn,mirror,wk,deep,sway,time,glint;uniform vec3 ink,bg;uniform vec4 wordBox;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec2 s=vec2(gl_FragCoord.x,res.y*ratio-gl_FragCoord.y)/ratio;              // css px, y down
      if(reveal>0. && abs((s.y/res.y)-.5)<.51*reveal)discard;
      if(reveal<0. && distance(s,res*.5)<-reveal*length(res)*.51)discard;
      // portrait pixel under this screen pixel; the camera rolls around the lens
      vec2 d=(s-at)/k; float c=cos(turn),z=sin(turn); d=mat2(c,z,-z,c)*d; if(mirror>.5)d.x=-d.x;
      vec2 i=vec2(651.8,264.)+d;
      i.x-=sway*smoothstep(690.,420.,i.y)*(6.+7.*(1.-pow(clamp(abs(i.x-715.)/250.,0.,1.),2.)));
      vec2 t=i/vec2(1448.,1086.);
      vec4 man=(t.x<0.||t.x>1.||t.y<0.||t.y>1.)?vec4(0.):texture2D(photo,vec2(t.x,1.-t.y));
      vec3 col=bg;
      vec2 wp=((s-res*.5)/wk+res*.5-wordBox.xy)/wordBox.zw;
      if(wp.x>0.&&wp.x<1.&&wp.y>0.&&wp.y<1.){
        vec2 uv=vec2(wp.x,1.-wp.y);
        float mask=texture2D(word,uv).a;
        col=mix(col,ink,mask);
      }
      col*=1.+(hash(floor(s*1.))-.5)*.05;
      col=mix(col,man.rgb,man.a);
      // The camera sits in the corner of the frame. Photographed pixels give way to a drawn surface up close.
      vec2 q=d*vec2(1.06,1.); float far=length(q), o=far/4.7, aa=.8/k/4.7;
      float close=smoothstep(3.5,15.,k);
      float streak=exp(-pow((dot(d,vec2(.94,.34))-8.2+sin(d.y*.16)*.5)/1.5,2.))*.05+exp(-pow((dot(d,vec2(.98,-.2))+7.4)/.5,2.))*.34;
      float dust=0.;
      vec3 plastic=vec3(.030,.030,.032)+streak*vec3(.95,.93,.88)+dust+(hash(s)-.5)*.018;
      col=mix(col,plastic,close*smoothstep(40.,12.,far));
      float ang=atan(d.y,d.x);
      float seat=smoothstep(1.16,1.02,o);                                            // recess around the module
      col=mix(col,col*.35,seat);
      float ring=smoothstep(1.+aa,1.-aa,o);
      float polish=.34+.62*pow(.5+.5*cos(ang*2.+2.2),5.)+.25*pow(.5+.5*cos(ang*3.-1.),9.);
      vec3 metal=vec3(.92,.90,.86)*polish*(.75+.25*sin(o*210.))*mix(.75,1.,close);
      vec3 m=mix(metal,vec3(.012),smoothstep(.885+aa,.885-aa,o));
      m+=vec3(.95,.55,.30)*.30*exp(-pow((o-.80)/.012,2.))*pow(.5+.5*cos(ang-2.3),3.);  // coated glass elements
      m+=vec3(.70,.85,.95)*.26*exp(-pow((o-.725)/.010,2.))*pow(.5+.5*cos(ang+.7),4.);
      m+=vec3(.8)*.10*exp(-pow((o-.665)/.02,2.));
      col=mix(col,m,ring);
      float hole=smoothstep(.628+aa,.628-aa,o);
      float inner=smoothstep(.46,.628,o)*.8*(1.-deep);
      float shine=exp(-pow(length((d-vec2(-1.1,-1.2))*vec2(1.,1.35))/.75,2.))*.22*(1.-deep)*close;
      gl_FragColor=mix(vec4(col,1.),vec4(vec3(shine),max(shine,inner)),hole);
    }`  }))
  poster.frustumCulled=false
  poster.renderOrder=10;space.add(poster)
  let w=0,h=0
  let pixelLimit=2
  const resize=()=>{w=innerWidth;h=innerHeight;const d=Math.min(devicePixelRatio,pixelLimit);r.setPixelRatio(d);r.setSize(w,h,false);u.ratio.value=d;u.res.value.set(w,h);cam.left=-w/2;cam.right=w/2;cam.top=h/2;cam.bottom=-h/2;cam.updateProjectionMatrix();stars.material.uniforms.px.value=d}
  addEventListener('resize',resize);resize()
  const tags=Array.from(document.querySelectorAll<HTMLElement>('.crater')),label=$('.label'),intro=$('.intro'),captions=Array.from(document.querySelectorAll<HTMLElement>('.caption')),spot=new T.Vector3()
  const mouse=new T.Vector2(),seen=new T.Vector2();addEventListener('pointermove',e=>mouse.set(e.clientX/w*2-1,e.clientY/h*2-1))
  const hint=$('.next[data-go]'),enable=$('.enable')
  let clock=0,soft=0,manual=false,trail=0,way=1,pace=1
  let previousProgress=0
  function pose(i:number,wide:boolean){
    const p=posters[i]
    const right=p.x>.5
    const scale=(wide?Math.min(h*p.h,w*(.5+Math.abs(.5-p.x)*.58)):Math.min(h*(.375+(p.h-.66)*.35),w*1.06))/H
    const x=wide?w*p.x:w*(right?.61:.4)
    return {x:x+(CAM.x-W*.5)*scale*(p.mirror?-1:1),y:h-(H-CAM.y)*scale,k:scale,m:p.mirror?1:0}
  }
  function tick(dt:number,at?:number){
    const reduced=nav.reduced
    if(reduced){dt=0;clock=0;at=nav.position()}
    clock+=dt
    soft=at??damp(soft,nav.position(),9,dt)
    const units=soft*duration,s=cameraPosition(units)
    const scene=spread(units)
    const {i,pass,world}=scene
    const id=posters[i].id
    const story=stories(scene,w,h)
    projection.hidden=story.covered
    $('.bar i').style.transform=`scaleX(${reduced?nav.progress():soft})`
    if(story.covered){
      document.body.classList.remove('zoom')
      document.body.style.color=story.light?'#f8eed3':'#151512'
      previousProgress=soft
      return
    }
    const inBank=id==='bank'&&world>0
    const inTime=id==='time'&&world>0
    const idx=id==='text'?posters.length-1:inTime&&pass>0?i+1:i
    const reveal=ramp(world,0,.115)*(inTime?1-ramp(pass,0,1):1)
    u.reveal.value=inTime?-reveal:reveal
    if(units>introLength-1.6&&!shotReady)void loadShot()
    if((units>=introLength-1.6 || inBank)&&!bank)void loadBank()
    const after=units>=introLength
    const dir=soft-previousProgress
    previousProgress=soft
    if(after&&Math.abs(dir)>1e-7)way=Math.sign(dir)
    seen.x=reduced?0:damp(seen.x,mouse.x,4,dt);seen.y=damp(seen.y,mouse.y,4,dt)
    const wide=w>h,IN=.25,OUT=.79,second=s>.5
    const dive=second?1-clamp((s-OUT)/.175,0,1):clamp(s/IN,0,1)
    const rest=pose(idx,wide)
    const e=dive*dive*(3-2*dive),k0=wide?Math.min(h*.76,w*.7)/H:Math.min(h*.52,w*1.14)/H,k1=Math.hypot(w,h)/2/(CAM.hole/2)*1.02
    const k=(second?rest.k:k0)*Math.pow(k1/k0,e*.8+e*e*.2)
    const m=second?-1:1
    // lens on the resting poster, then in the middle of the screen
    const home=new T.Vector2(w/2+(CAM.x-W/2)*k0*m+(second?w*(wide?.08:.275):wide?0:w*.04)+seen.x*-4,h-(H-CAM.y)*k0)
    if(second)home.set(rest.x,rest.y)
    const pull=1-Math.pow(1-e,3.2)
    const cx0=lerp(home.x,w/2,pull),cy0=lerp(home.y,h/2,pull)
    poster.visible=dive<.999
    u.k.value=k;u.at.value.set(cx0,cy0);u.turn.value=-.12*m*pull;u.mirror.value=second?rest.m:0;u.deep.value=ramp(e,.8,1)
    u.sway.value=reduced?0:(seen.x*.9+Math.sin(clock*.6)*.25)*m*(1-e);u.time.value=clock;u.glint.value=((clock*46)%420)-190
    const final=posters[idx].id==='end'
    u.word.value=words[!second?0:final?3:idx+1]
    u.ink.value.copy(second?colors[idx].ink:rgb(0x151512))
    const color=second?colors[idx].bg:rgb(0xfa4b2c)
    u.bg.value.setRGB(color.x,color.y,color.z)
    const ww=w*.925,wh=h*(second?(wide?(h<680?.344:final?.49:.402):.188):(wide?.518:.263))
    u.wordBox.value.set((w-ww)/2-seen.x*9,h*(wide?.165:.134),ww,wh)
    u.wk.value=Math.pow(k/(second?rest.k:k0),.42)
    // the world behind the glass
    const q=clamp((s-IN)/(OUT-IN),0,1)
    const full=Math.min(h*.8,w*(wide?.62:.87))
    const inside=ramp(q,0,.13),up=ramp(q,.30,.47)*(1-ramp(q,.80,.95)),back=ramp(q,.86,1)
    let size=dive<1?Math.min(CAM.hole*k*.74,full*.9):lerp(full*.9,full,inside)
    let cx=dive<1?cx0:lerp(w/2,w*(wide?.675:.5),inside*(1-back)),cy=dive<1?cy0:lerp(h/2,h*(wide?.5:.62),inside*(1-back))
    const Rb=Math.max(h*1.04,w*.66),horizon=h*(wide?.557:.626)
    size=lerp(size,2*Rb,up);cx=lerp(cx,w/2,up);cy=lerp(cy,horizon+Rb,1-Math.pow(1-up,1.6))
    const roll=2.25*ramp(q,.30,.47)+1.55*clamp((q-.45)/.40,0,1)+.12*q
    const show=[ramp(q,.17,.22)*(1-ramp(q,.285,.31)),ramp(q,.12,.18)*(1-ramp(q,.285,.31)),ramp(q,.52,.58)*(1-ramp(q,.77,.8)),ramp(q,.56,.63)*(1-ramp(q,.78,.81))]
    moon.root.position.set(cx-w/2,h/2-cy,0);moon.root.scale.setScalar(size)
    moon.update({spin:ramp(s,.0,.36),up,roll,eclipse:second?ramp(q,.84,.985):0,show})
    jump(q,cx,cy,size/2,w,h)
    man.root.visible=shade.visible=false
    const pan=clamp((q-.40)/.45,0,1),capH=h*(wide?.40:.24),bw=capH/banner.cap*(4096/620)
    banner.mesh.visible=pan>0&&pan<1;banner.mesh.scale.set(bw,bw,1);banner.mesh.position.set(lerp(w/2+bw/2,-w/2-bw/2,pan),h*(wide?.5-.115:.5-.2)-capH/2,-1500)
    stars.scale.set(w*(1+.25*q),w*(1+.25*q),1);stars.position.set(-q*w*.12,0,-2500);stars.rotation.z=roll*.06
    dial.root.visible=inTime
    dial.ui.hidden=!inTime
    if(inTime){
      const {x,diameter,floor,travel}=dial.update(world,w,h,ramp(reveal,.77,1))
      const z=diameter*.328/man.height
      const step=travel-trail
      trail=travel
      pace=at!=null?1:damp(pace,clamp(Math.abs(step)/Math.max(dt,.008)/(man.stride*z*.43),0,1),Math.abs(step)>.02?19:6,dt)
      man.root.visible=shade.visible=reveal>.992
      man.root.position.set(x-w/2,h/2-floor,3000)
      man.root.rotation.z=0
      man.root.scale.set(z*way,z,z)
      man.update(way*travel/(man.stride*z),pace,Math.sin(clock*1.6)*(1-pace))
      shade.position.set(x-w/2,h/2-floor,2990);shade.rotation.z=0
      shade.scale.set(man.stride*z*.78,diameter*.018,1)
    }
    if(bank)bank.root.visible=inBank
    math.hidden=!inBank
    if(inBank&&bank){
      // A slit in the cover opens into the chart, then the live site capture.
      const show=ramp(world,.645,.776)
      const stacks=clamp((world-.385)/.286,0,1)
      const phase=world<.385?.34*ramp(world,.11,.385):world<.671?.34+.23*stacks:.57+show*.19
      const scale=wide?Math.min(w*.64,h*1.03):Math.min(w*.91,h*.8)
      const bw=scale*(1+.045*Math.sin(stacks*Math.PI))
      const bx=w*(wide?.613:.5)+(1-reveal)*.08*w
      const by=h*(wide?.494:.525)
      const focus=Math.min(18,Math.floor(stacks*19))
      bank.root.position.set(bx-w/2,h/2-by,0)
      bank.root.scale.setScalar(bw)
      bank.update(phase,focus)
      task.hidden=phase<.335||phase>.571
      if(!task.hidden){
        const n=counts[focus]
        const noun=n%10===1?'задание':n%10>=2&&n%10<=4?'задания':'заданий'
        const text='№ '+(focus+1)+' · '+n+' '+noun
        if(task.textContent!==text)task.textContent=text
      }
      openBank.hidden=phase<.66
      math.style.opacity=String(ramp(reveal,.85,1))
      math.inert=reveal<.95||pass>.06
    }
    stars.visible=moon.root.visible=dive>.001
    r.setClearColor(inBank||inTime?0xf0ede3:0x0b0c0f,1);r.clear();r.render(space,cam);
    moon.root.updateWorldMatrix(true,true)
    moon.marks.forEach((mark,i)=>{const on=mark.shown>.35,t=tags[i];t.hidden=!on;if(!on)return;mark.anchor.getWorldPosition(spot);const rr=size*mark.km/6950;t.style.transform=`translate(${Math.min(w-t.offsetWidth-14,spot.x+w/2+rr*.8+10)}px,${h/2-spot.y-rr*.8-22}px)`;t.style.opacity=String(ramp(mark.shown,.35,1))})
    // type
    const say=ramp(q,.05,.12)*(1-ramp(q,.275,.35));label.style.opacity=String(say);label.style.visibility=say<.01?'hidden':'';label.style.setProperty('--k',String((1-ramp(q,.05,.14))-ramp(q,.275,.38)))
    intro.style.opacity=String(1-ramp(dive,0,.22));intro.hidden=second||dive>.22
    hint.hidden=reduced||second||dive>.09
    enable.hidden=!reduced||second||dive>0
    captions.forEach(c=>{
      const i=Number(c.dataset.poster)
      const opacity=second&&i===idx?(1-ramp(dive,0,.16))*(1-ramp(reveal,0,.18)):0
      c.hidden=opacity<.005
      if(!c.hidden){
        c.style.opacity=String(opacity)
        c.style.color='#'+posters[i].ink.toString(16).padStart(6,'0')
        c.inert=opacity<.4||id==='text'
      }
    })
    document.body.style.color=story.light||dive>.20?'#f0ede3':second?'#'+posters[idx].ink.toString(16).padStart(6,'0'):'#151512'
    document.body.classList.toggle('zoom',dive>.2&&dive<.85)
    const signature=$('.signature')
    signature.hidden=!final
    if(final){
      const fall=reduced?1:ramp(units-duration+1.04,0,.62)
      const size=rest.k*H
      const x=rest.x-(CAM.x-W/2)*rest.k-size*.145
      signature.style.cssText='width:'+size*.195+'px;left:'+x+'px;top:'+(h-size*1.082-(1-fall)*h*.25)+'px;opacity:'+fall
    }
  }
  const nav=navigation(p=>{manual=false;tick(0,p)})
  tick(0,nav.position())
  $('.prelude').hidden=true
  let last=performance.now(),slow=0
  const loop=(now:number)=>{
    requestAnimationFrame(loop)
    if(!manual&&!document.hidden){
      const elapsed=now-last
      if(elapsed>26&&elapsed<100&&r.getPixelRatio()>1&&++slow>30){
        pixelLimit=Math.max(1,pixelLimit-.5);resize();slow=0
      }
      tick(Math.min(.05,elapsed/1000))
    }
    last=now
  }
  requestAnimationFrame(loop)
  const resume=()=>{manual=false}
  for(const key of ['wheel','touchstart','keydown','pointerdown','resize']) addEventListener(key,resume,{passive:true})
  // Loading the terrain should never block scrolling on the cover.
  await moon.ready
  window.__ranges=ranges
  window.__seek=async p=>{
    manual=true;way=1;previousProgress=p;clock=0;mouse.set(0,0);seen.set(0,0)
    if(p*duration>=introLength-1.6)await Promise.all([loadBank(),loadShot()])
    nav.scrollToPose(p)
    trail=-Infinity
    tick(.016,p)
    await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
  }
}
