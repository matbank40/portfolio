import {base} from './projects'
export const ranges=[{id:'cover',start:0,end:.25},{id:'moon',start:.25,end:.79},{id:'exit',start:.79,end:1}]
const links:Record<number,number>={0:0,2:.35,3:1}
declare global {
  interface Window {__seek:(value:number)=>Promise<void>;__ranges:typeof ranges}
}
export function navigation(){
  const dialog=document.querySelector('dialog')!
  const open=document.querySelector<HTMLButtonElement>('#contents')!
  open.onclick=()=>dialog.showModal()
  document.querySelector<HTMLButtonElement>('#close')!.onclick=()=>dialog.close()
  const go=(id:number,initial=false)=>{
    if(dialog.open)dialog.close()
    if(links[id]==null){location.assign(base+'/list/#project-'+id);return}
    const p=links[id]
    window.scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*p,behavior:initial||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
    return p
  }
  for(const el of document.querySelectorAll<HTMLElement>('[data-go]'))el.onclick=ev=>{ev.preventDefault();go(Number(el.dataset.go))}
  addEventListener('hashchange',()=>go(Number(location.hash.slice(1))))
  if(/^#\d+$/.test(location.hash))return go(Number(location.hash.slice(1)),true)
}
