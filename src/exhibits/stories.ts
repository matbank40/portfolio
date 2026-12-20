import {MathUtils} from 'three'
import {posters,isStory,spread} from '../scenes'

const {smoothstep:step,lerp,clamp}=MathUtils
const $=(selector:string)=>document.querySelector<HTMLElement>(selector)!
const all=(selector:string)=>Array.from(document.querySelectorAll<HTMLElement>(selector))
const setText=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value}
const move=(el:HTMLElement,value:string)=>{el.style.transform=value}
const fade=(el:HTMLElement,value:number)=>{el.style.opacity=String(value)}
const percent=(f:number)=>f*100+'%'

export function makeStories(){
  const titles=all('.story')
  const ticket=$('.ticket'),stamp=$('.stamp'),tear=$('.tear'),beam=$('.scanline')
  const record=$('.record'),light=$('.spotlight'),dance=$('.dance-title')
  const rack=all('.rack-unit'),meter=$('.deploy'),load=$('.deploy b')
  const bus=$('.transit'),wheels=all('.rolling'),doors=all('.opens'),stop=$('.station')
  const beacon=all('.station i'),time=$('.arrival strong'),until=$('.arrival span')
  const near=$('.near'),far=$('.distant'),cables=$('.cables')
  const proof=$('.proof'),sources=all('.citation'),marks=all('.excerpt mark')
  const paint:Record<string,(p:number,enter:number,leave:number,w:number,h:number)=>void>={
    disco(p,enter,leave){
      const scan=step(p,.11,.62),check=step(p,.56,.67)
      const detach=step(p,.76,1)
      move(record,'translate(-50%,-50%) rotate('+(p*420+enter*70+leave*50)+'deg)')
      move(light,'rotate('+(-16+p*26)+'deg)')
      move(dance,'translateX('+(-24*(1-enter)-leave*30)+'%) skew(-7deg)')
      move(ticket,'translateY('+((1-enter)*120-15*p-100*leave)+'%) rotate('+(-22+11*enter+17*p-3*check)+'deg) rotateY('+((1-enter)*54+12-20*scan)+'deg)')
      // Limit the scan to the uninterrupted white QR area.
      beam.style.top=percent(.12+.67*scan)
      fade(beam,step(p,.06,.12)*(1-step(p,.55,.61)))
      move(stamp,'rotate(-18deg) scale('+(2.2-1.2*check)+')')
      fade(stamp,check)
      move(tear,'translate('+detach*24+'%,'+detach*32+'%) rotate('+detach*14+'deg)')
    },
    school(p,enter,leave){
      const progress=step(p,.25,.93)
      const turn=-27+13*p+10*leave
      rack.forEach((unit,i)=>{
        const insert=step(p,.02+.11*i,.4+.15*i)
        const slot=1-i
        const rise=(1-insert)*14*slot
        const y=slot*16+rise-8*(1-enter)+8*leave
        move(unit,'rotateX(-17deg) rotateY('+turn+'deg) translate3d('+(1-insert)*(i===1?-12:5)+'cqw,'+y+'cqw,'+(1-insert)*13+'cqw)')
        unit.style.zIndex=String(i)
        unit.style.setProperty('--lamp',progress>(i+.1)/3?'#ed4a23':'#747778')
      })
      meter.style.setProperty('--load',percent(progress))
      setText(load,Math.round(progress*100)+'%')
    },
    bus(p,enter,leave,w,h){
      const arrive=1-Math.pow(1-clamp(p/.74,0,1),2)
      const depart=step(p,.94,1)*.025+leave*1.08
      const opened=step(p,.71,.805)*(1-step(p,.875,.95))
      const wide=w>h
      const width=wide?Math.min(w*.60,h*.96):w*.91
      const finish=w*(wide?.795:.9)-width*.85
      const x=lerp(-width*.64,finish,arrive)+w*depart-width*(1-enter)*.55
      move(bus,'translate3d('+x+'px,'+((1-arrive)*Math.sin(p*55)*1.3)+'px,0)')
      wheels.forEach(wheel=>move(wheel,'rotate('+(x/width*1180/63)+'rad)'))
      doors.forEach(el=>move(el,'translateX('+(-opened*50)+'px)'))
      move(stop,'translateX('+w*(.18*(1-arrive)-.32*depart)+'px)')
      beacon.forEach((ring,i)=>{
        const k=(p*4+i/2)%1
        move(ring,'scale('+(1+2.6*k)+')')
        fade(ring,(1-k)*(1-depart))
      })
      const eta=Math.max(0,Math.ceil(4*(.71-p)/.71))
      setText(until,eta?'До прибытия':'На остановке')
      setText(time,eta?eta+' мин':'Прибыл')
      const d=(arrive*.85+depart*.16)
      move(far,'translateX('+(-13*d)+'%)')
      move(near,'translateX('+(-38*d)+'%)')
      move(cables,'translateX('+(-32*d)+'%)')
      bus.parentElement!.style.setProperty('--stripes',-d*1.32*w+'px')
    },
    text(p,enter,leave){
      move(proof,'translate('+(-8*p)+'%,'+((1-enter)*52-5*p)+'%) rotate('+(-8+4*p)+'deg)')
      proof.style.setProperty('--proof',String(1-step(p,.78,.94)))
      sources.forEach((el,i)=>{
        const k=step(p,.17+i*.4,.39+i*.4)
        const highlight=percent(step(p,.03+i*.4,.23+i*.4))
        marks[i].style.setProperty('--match',highlight)
        el.style.setProperty('--match',percent(step(p,.24+i*.4,.42+i*.4)))
        fade(el,k)
        move(el,'translate('+((1-k)*86+leave*38)+'%,'+((1-k)*-12)+'%) rotate('+(i?-3:5)+'deg)')
      })
    }
  }

  return (scene:ReturnType<typeof spread>,w:number,h:number)=>{
    const {i,progress,pass}=scene
    const id=posters[i].id,next=posters[i+1]?.id
    const t=step(pass,0,1)
    for(const node of titles){
      const name=node.dataset.story!
      const incoming=name===next&&pass>0
      node.hidden=!(name===id||incoming)
      if(node.hidden)continue
      const enter=incoming?t:1,exit=incoming?0:t
      node.style.clipPath=''
      node.style.transform=''
      if(name==='disco'){
        node.style.clipPath='inset('+percent(.5*(1-enter))+' 0)'
        move(node,'translateY('+(-exit*100)+'%)')
      }else if(name==='school'){
        move(node,'translateY('+(1-enter)*100+'%)')
      }else if(name==='bus'){
        node.style.clipPath='inset(0 '+percent(1-enter)+' 0 0)'
      }else{
        move(node,'translateY('+((1-enter)*135-exit*138)+'%) rotate('+((enter-1)*7+exit*8)+'deg)')
      }
      paint[name](incoming?0:progress,enter,exit,w,h)
    }
    const covered=isStory(id)&&!(next==='end'&&pass>0)
    const light=(id==='disco'&&pass<.16)||(next==='disco'&&t>.84)
    return {covered,light}
  }
}
