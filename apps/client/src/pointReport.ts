import {guns,items,weapon,type Weapon} from '@rift/game'
import {pattern,patternRuns,type TestPose} from './pattern.js'
import {pointSummary} from './pointSummary.js'
import {el,esc,icon,toast} from './ui.js'
import {t} from './i18n.js'

type Plot=ReturnType<typeof pattern>

function dimensions(data:Plot,runs:number){
  return pointSummary(data,runs).map(group=>group?
    (group.width*1000).toFixed(1)+' × '+(group.height*1000).toFixed(1):'—')
}

export function pointReport(){
  const pins=new Map<string,Weapon>()
  const key=(entry:Weapon)=>[entry.id,...entry.mods.slice().sort()].join('.')
  const pin=el<HTMLButtonElement>('pinPlot'),clear=el<HTMLButtonElement>('clearPlots')
  const copy=el<HTMLButtonElement>('copyPlots'),area=el<HTMLTextAreaElement>('copyFallback')
  const distance=el<HTMLInputElement>('distance')
  const summary=el('plotSummary')
  const columns=['Setup','First','First 5','First 20'].map(k=>t(k))
  const note=t('Width × height · plot units (×1000). Five runs pooled. Missing samples: —')
  copy.innerHTML=icon('Copy',14)+t('Copy table')

  function show(setup:Weapon,pose:TestPose,plots:Plot[],history:Plot){
    area.hidden=true
    const id=key(setup),saved=pins.has(id)
    pin.textContent=t(saved?'Unpin':'Pin comparison')+' '+pins.size+'/2'
    pin.setAttribute('aria-pressed',String(saved))
    pin.disabled=!saved&&pins.size>=2
    clear.hidden=!pins.size
    pin.onclick=()=>{
      if(saved)pins.delete(id)
      else if(pins.size<2)pins.set(id,weapon(setup.id,[...setup.mods]))
      show(setup,pose,plots,history)
    }
    clear.onclick=()=>{pins.clear();show(setup,pose,plots,history)}
    const lines:string[]=[]
    const row=(label:string,points:Plot[],entry:Weapon,source:string)=>{
      const name=t(guns[entry.id].name)
      const details=entry.mods.map(k=>t(items[k].name)).join(' · ')||t('Base setup')
      lines.push([name,source,details].join(' · '))
      let html=`<tr class="plotModel"><th colspan="4" scope="rowgroup"><b>${esc(name)}</b> <span>${esc(source)} · ${esc(details)}</span></th></tr>`
      points.forEach((data,i)=>{
        const values=dimensions(data,patternRuns)
        const title=t(i?label:'Base setup')
        lines.push([title,...values].join('\t'))
        html+=`<tr><th scope="row" title="${esc(i?details:title)}">${title}</th>${values.map(v=>`<td>${v}</td>`).join('')}</tr>`
      })
      return '<tbody>'+html+'</tbody>'
    }
    let body=row('Current setup',plots.slice(0,2),setup,t('Simulation'))
    for(const entry of pins.values()){
      if(key(entry)===id)continue
      const n=Math.min(30,guns[entry.id].mag)
      body+=row('Pinned',[pattern(weapon(entry.id),pose,n),pattern(entry,pose,n)],entry,t('Simulation'))
    }
    const liveNote=t('In-game directions for this model, not hits. {0} samples, all setups.',history.length)
    if(history.length){
      const values=dimensions(history,1)
      const live=t('Live group')+' · '+t(guns[setup.id].name)
      lines.push([live,...values].join('\t'),liveNote)
      body+=`<tbody class="plotLive"><tr><th scope="row">${esc(live)}</th>${values.map(v=>`<td>${v}</td>`).join('')}</tr></tbody>`
    }
    summary.innerHTML=`<table><thead><tr>${columns.map(c=>`<th scope="col">${c}</th>`).join('')}</tr></thead>${body}</table>
      <small>${note}${history.length?'<br>'+liveNote:''}</small>`
    copy.onclick=async()=>{
      const context=['aimTest','moveTest'].map(key=>el<HTMLSelectElement>(key).selectedOptions[0].text)
      const text=['Riftfall · '+t('Simulation')+' · '+context.join(' · '),
        t('Distance')+': '+distance.value+' m · '+t('Direction spread is independent of distance.'),
        columns.join('\t'),...lines,note].join('\n')
      try{
        await navigator.clipboard.writeText(text)
        area.hidden=true
        toast('Table copied')
      }catch{
        area.value=text
        area.hidden=false
        area.focus()
        area.select()
      }
    }
  }
  return show
}
