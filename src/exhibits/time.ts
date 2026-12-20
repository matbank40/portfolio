import * as T from 'three'

// Times in minutes from the Overview tab, shown beside the live clock.
export const usage = [
  ['Сессия',7],['В среднем за день',403],['Рекорд',561]
] as const
const tau = Math.PI*2
const {smoothstep:step,clamp} = T.MathUtils
const red=0xe94329, dark=0x20201f

function wheel(radius:number, count:number, metal:T.Material){
  const shape=new T.Shape()
  for(let i=0;i<count*4;i++){
    const a=tau*i/(4*count)
    const r=radius-([0,3].includes(i%4)?.017:0)
    if(i===0)shape.moveTo(r,0)
    else shape.lineTo(r*Math.cos(a),r*Math.sin(a))
  }
  shape.closePath()
  const bore=new T.Path()
  bore.absarc(0,0,radius*.14,0,tau,true)
  shape.holes.push(bore)
  for(let i=0;i<6;i++){
    const hole=new T.Path(),a=tau*i/6
    hole.absarc(radius*.53*Math.cos(a),radius*.53*Math.sin(a),radius*.18,0,tau,true)
    shape.holes.push(hole)
  }
  const geo=new T.ExtrudeGeometry(shape,{depth:.012,bevelSegments:2,bevelSize:.002,bevelThickness:.002,curveSegments:12})
  return new T.Mesh(geo,metal)
}

export function createClock(){
  const root=new T.Group()
  const enamel=new T.MeshStandardMaterial({color:dark,roughness:.65})
  const steel=new T.MeshStandardMaterial({color:0xb5ab9a,metalness:.3,roughness:.44})
  const enamelRed=new T.MeshStandardMaterial({color:red,roughness:.58})
  const track=new T.Mesh(new T.TorusGeometry(.469,.032,20,180),enamel)
  const inner=new T.Mesh(new T.TorusGeometry(.424,.009,14,180),steel)
  const face=new T.Mesh(new T.CircleGeometry(.44,160),new T.MeshBasicMaterial({color:0xf9f6ec}))
  face.position.z=-.055
  const minutes=new T.Mesh(new T.RingGeometry(.457,.479,480,1,Math.PI/2),new T.MeshBasicMaterial({color:red,side:T.DoubleSide}))
  minutes.scale.x=-1
  minutes.position.z=.036
  const tick=new T.InstancedMesh(new T.BoxGeometry(1,1,1),enamel,60)
  const tickMatrix=new T.Object3D()
  for(let j=0;j<60;j++){
    const a=tau*j/60
    tickMatrix.position.set(.387*Math.sin(a),.387*Math.cos(a),0)
    tickMatrix.rotation.z=-a
    tickMatrix.scale.set(j%5===0?.009:.004,j%5===0?.04:.018,.008)
    tickMatrix.updateMatrix()
    tick.setMatrixAt(j,tickMatrix.matrix)
  }
  const large=wheel(.14,24,steel),small=wheel(.097,16,enamelRed)
  large.position.set(-.367,-.301,.034)
  small.position.set(-.531,-.159,.062)
  const hub=new T.Mesh(new T.TorusGeometry(.022,.006,8,52),enamel)
  hub.position.copy(large.position);hub.position.z=.068
  root.add(track,inner,minutes,tick,face,large,small,hub)
  const ui=document.querySelector<HTMLElement>('.time-world')!
  const counter=ui.querySelector<HTMLElement>('.clock-value')!
  const bars=Array.from(ui.querySelectorAll<HTMLElement>('.app'))
  const sum=ui.querySelector<HTMLElement>('.sum')!
  const report=ui.querySelector<HTMLElement>('.usage')!
  const preview=ui.querySelector<HTMLElement>('.pc-shots')!
  const overview=ui.querySelector<HTMLElement>('.overview')!
  const apps=ui.querySelector<HTMLElement>('.time-image')!
  const pad=(v:number)=>String(v).padStart(2,'0')
  const format=(n:number)=>Math.floor(n/60)+' ч '+pad(n%60)+' мин'
  const setText=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}
  function update(t:number,w:number,h:number,visibility:number){
    const wide=w>h
    const diameter=wide?Math.min(w*.475,h*.716):Math.min(w*.78,h*.373)
    const x=wide?w*.315:w*.5
    const y=wide?h*.528:Math.max(h*.31,70+diameter*.5)
    root.position.set(x-w/2,h/2-y,0)
    root.scale.setScalar(diameter)
    const phase=clamp((t-.085)/.685,0,1)
    const day=phase*1439
    const display=Math.floor(day)
    const turns=.71*phase
    const spin=-turns*tau
    const shot=step(t,.675,.79)
    const slide=step(t,.78,.94)
    face.material.color.setHex(0xfaf6ea).lerp(new T.Color(0xc9d2d6),Math.pow(2*phase-1,2))
    tick.rotation.z=spin
    large.rotation.z=spin*1.72
    small.rotation.z=-spin*1.72*1.5+.08
    minutes.geometry.setDrawRange(0,Math.floor(((day%60)/60)*480)*6)
    ui.style.opacity=String(visibility)
    counter.style.left=x+'px'
    counter.style.top=y-.108*diameter+'px'
    counter.style.fontSize=diameter*.229+'px'
    setText(counter,pad(Math.floor(display/60)%24)+':'+pad(display%60))
    const fill=step(t,.13,.575)
    bars.forEach((bar,i)=>{
      const n=usage[i][1]
      const current=Math.round(n*fill)
      setText(bar.querySelector('span')!,format(current))
      bar.style.setProperty('--used',String(fill*n/561))
    })
    setText(sum,format(Math.round(561*fill)))
    report.style.opacity=String(1-shot)
    preview.hidden=shot===0
    preview.style.opacity=String(shot)
    preview.style.transform='translate(-50%,-50%) scale(' + (.78+.22*shot)+')'
    overview.style.transform='translateX('+(22-15*slide)+'%) rotate('+(-6*slide)+'deg)'
    apps.style.opacity=String(slide)
    apps.style.transform='translateX('+(42*(1-slide)-7)+'%) rotate('+(4*slide)+'deg)'
    return {x,diameter,floor:y+.412*diameter,travel:turns*tau*.412*diameter}
  }
  return {root,ui,update}
}
