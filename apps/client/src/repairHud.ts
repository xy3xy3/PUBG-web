import {repairTarget,serviceTool,type Player,type State,type Task} from '@rift/game'
import {t} from './i18n.js'

type Part=NonNullable<Task['service']>['part']
function title(part:Part,self:boolean){
  switch(part){
    case 'removeTire':return t('Remove tire')
    case 'installTire':return t('Fit spare tire')
    case 'vehicle':return t('Repair vehicle')
    case 'helmet':return t(self?'Repair your helmet':'Repair ally helmet')
    case 'armor':return t(self?'Repair your vest':'Repair ally vest')
  }
}

// Plain text only, escaped where inserted. Use the actual configured binding,
// not a hard-coded button, and keep the normal interaction prompt available.
export function repairHint(s:State,p:Player,key:string,touch:boolean){
  if(!p.alive||p.down||p.car||p.motion!=='ground'||p.sprint||!serviceTool(p.slots[p.slot]))return ''
  if(p.task){
    return p.task.service?title(p.task.service.part,p.task.target===p.id):''
  }
  const hit=repairTarget(s,p)
  const button=touch?t('Aim button'):key
  if(!hit)return button+' · '+t(p.slot===4?'Point at a missing or flat tire':'Aim at a vehicle, wheel or ally')
  if(hit.blocked==='empty')return t('Free slot 4 to remove this tire')
  if(hit.blocked==='spare')return t('Carry a spare tire in slot 4')
  const amount=hit.part==='installTire'?Math.min(hit.spare!,hit.max):hit.hp
  return button+' · '+title(hit.part,hit.id===p.id)+' · '+Math.ceil(amount)+'/'+hit.max
}
