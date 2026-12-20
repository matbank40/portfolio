import {MathUtils} from 'three'

const {clamp,smoothstep}=MathUtils
const rad=Math.PI/180
export function lunarJumps(){
  const root=document.querySelector<HTMLElement>('.lunar-jump')!
  const suit=root.querySelector<SVGElement>('.suit')!
  const shadow=root.querySelector<HTMLElement>('.footprint')!
  const body=root.querySelector('#eva-body')!
  const head=root.querySelector('#eva-head')!
  const joints=['front','back'].map(side=>{
    const find=(name:string)=>root.querySelector('[data-'+name+'="'+side+'"]')!
    return {hip:find('leg'),knee:find('knee'),arm:find('arm'),elbow:find('elbow')}
  })
  return (q:number,cx:number,cy:number,radius:number,w:number,h:number)=>{
    const progress=(q-.425)/.427
    root.hidden=progress<=0||progress>=1
    if(root.hidden)return
    const scale=Math.min(h*(w>h?.336:.263),w*.55)/400
    const x=(1.34*progress-.17)*w
    const dx=clamp(x-cx,-radius*.97,radius*.97)
    const tangent=Math.asin(dx/radius)
    const y=cy-Math.sqrt(radius*radius-dx*dx)
    // The arc peaks just inside the left edge, in the middle and on the right.
    const cycle=(progress-.5)*4.3+2.58
    const phase=cycle%1
    // Time on the surface is short. Compress the knees at each landing,
    // push off, then keep the centre of mass on a parabolic trajectory.
    const flight=clamp((phase-.16)/.84,0,1)
    const arc=4*flight*(1-flight)
    const bend=Math.sin(Math.PI*clamp(phase/.16,0,1))
    const stride=Math.cos(Math.floor(cycle)*Math.PI)*arc
    const load=8*bend+Math.sin(2*Math.PI*flight)*6
    const lift=arc*126-22*bend
    root.style.transform='translate('+x+'px,'+y+'px) rotate('+tangent+'rad) scale('+scale+')'
    suit.style.transform='translateY('+(-lift)+'px) rotate('+(-tangent*arc*.44)+'rad)'
    shadow.style.transform='scale('+(1-.38*arc)+')'
    shadow.style.opacity=String(1-.7*arc)
    body.setAttribute('transform','rotate('+(4+load)+' 160 223)')
    head.setAttribute('transform','rotate('+(-load*.8-9*arc)+' 165 100)')
    const armX=160-11*Math.cos((4+load)*rad)+89*Math.sin((4+load)*rad)
    const armY=223-11*Math.sin((4+load)*rad)-89*Math.cos((4+load)*rad)
    joints.forEach(({hip,knee,arm,elbow},i)=>{
      const side=i?-1:1
      const thigh=-9-20*bend-22*arc-39*stride*side
      const flex=17+44*bend+arc*42-stride*side*15
      hip.setAttribute('transform','translate('+(160-side*5)+' 223) rotate('+thigh+')')
      knee.setAttribute('transform','translate(0 76) rotate('+flex+')')
      arm.setAttribute('transform','translate('+armX+' '+armY+') rotate('+(7+side*stride*57+load*2)+')')
      elbow.setAttribute('transform','translate(0 63) rotate('+(-20-45*smoothstep(arc,0,1)+side*stride*16)+')')
    })
  }
}
