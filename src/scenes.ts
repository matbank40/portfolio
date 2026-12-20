import {base} from './projects'

// A still spread followed by a horizontal change of ink, measured in viewport heights.
export const posters = [
  {id:'time',project:2,word:'PC TIME',paper:0xf0ede3,ink:0x151512,x:.62,h:.754,mirror:true},
  {id:'bank',project:0,word:'МАТБАНК',paper:0xe94329,ink:0x151512,x:.34,h:.84,mirror:false},
  {id:'disco',project:3,word:'ДИСКОТЕКА',paper:0x161617,ink:0xf1eddf,x:.68,h:.86,mirror:true},
  {id:'school',project:4,word:'ШКОЛЬНЫЙ ИИ',paper:0xcddbe3,ink:0x172327,x:.39,h:.66,mirror:false},
  {id:'bus',project:5,word:'АВТОБУСЫ',paper:0xffbf39,ink:0x171710,x:.705,h:.765,mirror:false},
  {id:'truck',project:6,word:'ТЫЛОВИК',paper:0x303b32,ink:0xf0ebd7,x:.32,h:.83,mirror:true},
  {id:'text',project:7,word:'ПЛАГНЕТ',paper:0xd9d3be,ink:0x211e18,x:.59,h:.695,mirror:true},
  {id:'end',project:8,word:'КИРИЛЛ',paper:0xfa4b2c,ink:0x151512,x:.62,h:.754,mirror:false},
]
export const introLength=9
export const hold=1.04, crossing=2.12
const worlds: Record<string,number>={time:3.85,bank:4.65}
let length=introLength
export const starts=posters.map(({id},i)=>{
  const start=length
  length+=hold+(worlds[id]??0)+(i===posters.length-1?0:crossing)
  return start
})
export const duration=length
export const ranges=[
  {id:'cover',start:0,end:2.25/duration},
  {id:'moon',start:2.25/duration,end:7.11/duration},
  {id:'exit',start:7.11/duration,end:introLength/duration},
  ...posters.map((a,i)=>({id:a.id,start:starts[i]/duration,end:(starts[i+1]??duration)/duration}))
]
const links:Record<number,number>={0:0,2:3.15/duration}
posters.forEach((p,i)=>{links[p.project+1]=(starts[i]+hold*.45)/duration})
export function spread(units:number){
  let i=starts.length-1
  while(i>0&&starts[i]>units)i--
  const t=units-starts[i]
  const extra=worlds[posters[i].id]??0
  const world=extra?Math.max(0,Math.min(1,(t-hold)/extra)):0
  return {i,t,world,pass:i===posters.length-1?0:Math.min(1,Math.max(0,(t-hold-extra)/crossing))}
}
// A compact strip of stills keeps the projects and their illustrations
// accessible without making people scroll through the length of each flight.
const frames=[0,links[2],5.36/duration]
posters.forEach(({id,project},i)=>{
  frames.push(links[project+1])
  if(worlds[id]){
    const moment=id==='time'?.73:.64
    frames.push((starts[i]+hold+worlds[id]*moment)/duration)
  }
})
function nearestFrame(p:number){
  return frames.reduce((best,value,i)=>Math.abs(value-p)<Math.abs(frames[best]-p)?i:best,0)
}
export const menu=[1,...posters.map(p=>p.project)]
declare global {
  interface Window {__seek:(value:number)=>Promise<void>;__ranges:typeof ranges}
}

export function navigation(onModeChange:(position:number)=>void){
  const dialog=document.querySelector('dialog')!
  const open=document.querySelector<HTMLButtonElement>('#contents')!
  const toggle=document.querySelector<HTMLButtonElement>('#motion')!
  const enable=document.querySelector<HTMLButtonElement>('.enable')!
  const distance=document.querySelector<HTMLElement>('.distance')!
  const system=matchMedia('(prefers-reduced-motion: reduce)')
  const key='portfolio.motion'
  const url=new URL(location.href)
  let preference=url.searchParams.get('motion')
  try{preference??=localStorage.getItem(key)}catch{/* Private browsing may disable storage. */}
  const useStills=()=>preference==='off'||(preference!=='on'&&system.matches)
  let reduced=useStills()
  const max=()=>Math.max(1,document.documentElement.scrollHeight-innerHeight)
  const progress=()=>Math.min(1,Math.max(0,scrollY/max()))
  function position(){
    const p=progress()
    return reduced?frames[Math.round(p*(frames.length-1))]:p
  }
  function scrollToPose(p:number,instant=true){
    const progress=reduced?nearestFrame(p)/(frames.length-1):p
    window.scrollTo({top:progress*max(),behavior:instant||reduced?'instant':'smooth'})
  }
  function layout(){
    const length=reduced?(frames.length-1)*.76:duration
    distance.style.setProperty('--screens',String(length+1))
    toggle.textContent=reduced?'Включить анимацию':'Отключить анимацию'
  }
  function update(){
    if(reduced===useStills())return
    const p=position()
    reduced=useStills()
    layout()
    scrollToPose(p)
    onModeChange(position())
  }
  function switchMotion(){
    if(dialog.open)dialog.close()
    preference=reduced?'on':'off'
    try{localStorage.setItem(key,preference)}catch{/* This page still works without storage. */}
    if(url.searchParams.has('motion')){
      const here=new URL(location.href)
      here.searchParams.delete('motion')
      history.replaceState(history.state,'',here)
    }
    update()
  }
  layout()
  system.addEventListener('change',update)
  toggle.onclick=enable.onclick=switchMotion
  open.onclick=()=>dialog.showModal()
  document.querySelector<HTMLButtonElement>('#close')!.onclick=()=>dialog.close()
  const go=(id:number,initial=false)=>{
    if(dialog.open)dialog.close()
    if(links[id]==null){location.assign(base+'/list/#project-'+id);return}
    scrollToPose(links[id],initial)
  }
  for(const el of document.querySelectorAll<HTMLElement>('[data-go]'))el.onclick=ev=>{ev.preventDefault();go(Number(el.dataset.go))}
  addEventListener('hashchange',()=>go(Number(location.hash.slice(1))))
  if(/^#\d+$/.test(location.hash))go(Number(location.hash.slice(1)),true)
  return {get reduced(){return reduced},position,progress,scrollToPose}
}
