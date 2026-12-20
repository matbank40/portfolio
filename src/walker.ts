import * as T from 'three'
// Kirill in profile: photographed parts on a small skeleton. Units are pixels of the side view,
// the origin is on the ground under the hips, he faces right.
const HIP=[478,800],KNEE=[468,1120],ANKLE=[448,1412],SHOULDER=[438,352],ELBOW=[436,560],GROUND=1503
type V=[number,number]
const {smoothstep:smooth}=T.MathUtils,rad=Math.PI/180
// Joint angles of normal gait for every tenth of the cycle, starting at heel strike.
const gait={hip:[30,25,17,8,-2,-10,-5,13,27,32],knee:[4,15,16,9,5,10,36,60,52,20],foot:[0,-5,3,6,9,5,-16,-5,1,1]}
const curve=(a:number[],p:number)=>{const x=((p%1)+1)%1*10,i=Math.floor(x),t=x-i,g=(k:number)=>a[(i+k+10)%10];const q=g(-1),b=g(0),c=g(1),d=g(2);return .5*(2*b+(c-q)*t+(2*q-5*b+4*c-d)*t*t+(3*b-q-3*c+d)*t**3)}
const spin=(p:V,o:V|number[],a:number):V=>{const x=p[0]-o[0],y=p[1]-o[1],c=Math.cos(a),s=Math.sin(a);return [o[0]+x*c+y*s,o[1]-x*s+y*c]} // positive a swings forward (to the right)
function layer(map:T.Texture,x:number,y:number,w:number,h:number,cols:number,rows:number,tone:number,order:number){
  const geo=new T.PlaneGeometry(w,h,cols,rows),p=geo.attributes.position as T.BufferAttribute,rest:V[]=[]
  for(let i=0;i<p.count;i++)rest.push([x+w/2+p.getX(i),y+h/2-p.getY(i)])
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms:{map:{value:map},tone:{value:tone},rim:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D map;uniform float tone;varying vec2 v;void main(){vec4 c=texture2D(map,v);if(c.a<.01)discard;float l=texture2D(map,v+vec2(-.018,0.)).a;vec3 k=(c.rgb*1.12+.018)*tone+vec3(.34,.33,.30)*(1.-l)*tone;gl_FragColor=vec4(k,c.a);}'}))
  mesh.renderOrder=order;mesh.frustumCulled=false
  return {mesh,set(f:(p:V)=>V,drop:number){for(let i=0;i<rest.length;i++){const q=f(rest[i]);p.setXY(i,q[0]-HIP[0],GROUND-q[1]-drop)}p.needsUpdate=true}}
}
export function createWalker(tex:{torso:T.Texture,arm:T.Texture,leg:T.Texture}){
  const root=new T.Group()
  const L=(tone:number,o:number)=>layer(tex.leg,340,735,320,780,8,52,tone,o),A=(tone:number,o:number)=>layer(tex.arm,340,290,224,600,6,40,tone,o)
  const farArm=A(.5,40),farLeg=L(.55,41),leg=L(1,42),torso=layer(tex.torso,340,10,304,840,6,24,1,43),arm=A(1,44)
  root.add(farArm.mesh,farLeg.mesh,leg.mesh,torso.mesh,arm.mesh)
  const limb=(p:V,hip:number,knee:number,foot:number):V=>{
    const thigh=spin(p,HIP,hip),shin0=spin(p,KNEE,-knee),toThigh=(q:V)=>spin(q,HIP,hip)
    const shin=toThigh(shin0),ankle=toThigh(spin(ANKLE as V,KNEE,-knee))
    let q:V;const a=smooth(p[1],KNEE[1]-75,KNEE[1]+75)
    q=[thigh[0]*(1-a)+shin[0]*a,thigh[1]*(1-a)+shin[1]*a]
    const b=smooth(p[1],ANKLE[1]-20,ANKLE[1]+34); if(b>0){const f=spin(shin,ankle,foot);q=[q[0]*(1-b)+f[0]*b,q[1]*(1-b)+f[1]*b]}
    return q
  }
  const pose=(p:number,k:number)=>{
    const hip=curve(gait.hip,p)*rad*.86*k
    const knee=curve(gait.knee,p)*rad*(.25+.75*k)*k
    // Keep the sole flat in mid-stance, then lift the heel before toe-off.
    const pitch=curve([11,0,0,0,-3,-14,-32,-24,-5,9],p)*rad*k
    return [hip,knee,pitch-hip+knee] as const
  }
  const soles:V[]=[[385,1500],[440,1502],[520,1500],[585,1500],[625,1496]]
  const lowest=(a:readonly [number,number,number])=>Math.max(...soles.map(s=>limb(s,...a)[1]))
  // Distance covered by one full cycle: how far the standing foot travels under the body.
  const heel=(p:number)=>limb([450,1500],...pose(p,1))[0]
  const stride=(heel(.055)-heel(.46))/.405
  const offset=heel(.055)+stride*.055
  function lock(p:number,angles:ReturnType<typeof pose>,weight:number){
    const phase=T.MathUtils.euclideanModulo(p+.06,1)-.06
    const contact=smooth(phase,-.06,.055)*(1-smooth(phase,.46,.61))
    return (offset-stride*phase-limb([450,1500],...angles)[0])*contact*weight*weight
  }
  return {root,stride,height:1480,
    update(cycle:number,k:number,breath=0){
      const a=pose(cycle,k),b=pose(cycle+.5,k),ground=Math.max(lowest(a),lowest(b)),drop=GROUND-ground
      const shift=lock(cycle,a,k),farShift=lock(cycle+.5,b,k)
      const planted=(p:V,angles:ReturnType<typeof pose>,adjust:number)=>{
        const out=limb(p,...angles)
        out[0]+=adjust*smooth(p[1],800,1320)
        return out
      }
      leg.set(p=>planted(p,a,shift),drop);farLeg.set(p=>planted(p,b,farShift),drop)
      const lean=-.035*k,bow=Math.sin(cycle*Math.PI*4)*.008*k
      const up=(p:V):V=>{const q=spin(p,HIP,lean+bow);return [q[0]+smooth(p[1],560,850)*Math.sin(cycle*Math.PI*2-.5)*9*k*(p[0]-480)/140,q[1]-breath*2*(1-smooth(p[1],330,800))]}
      torso.set(up,drop)
      const swing=(v:number)=>(p:V):V=>{const el=(.14+.26*Math.max(0,Math.sin(v)))*k+.04,sh=Math.sin(v)*.36*k+.02,w=smooth(p[1],ELBOW[1]-60,ELBOW[1]+60),low=spin(p,ELBOW,el);const m:V=[p[0]*(1-w)+low[0]*w,p[1]*(1-w)+low[1]*w];return up(spin(m,SHOULDER,sh))}
      arm.set(swing(-Math.cos(cycle*Math.PI*2)*1.45),drop);farArm.set(swing(Math.cos(cycle*Math.PI*2)*1.45),drop)
    }}
}
