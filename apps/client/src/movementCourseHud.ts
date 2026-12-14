import type {Player,State} from '@rift/game'
import {language,t} from './i18n.js'
import {gates,listeningPad,MovementCourse} from './movementCourse.js'
import './movementCourse.css'

const course=new MovementCourse()
export function updateMovementCourse(s:State,me:Player){
  const run=course.read(s,me)
  const pad=listeningPad(s,me)
  const entrance=s.config.mode==='training'&&s.phase==='playing'&&me.motion==='ground'&&me.alive&&!me.down&&
    Math.abs(me.x)<2.7&&Math.abs(me.z+31)<1.5
  let panel=document.getElementById('movementLesson')
  if(!run&&!pad&&!entrance){
    if(panel)panel.hidden=true
    return
  }
  if(!panel){
    panel=document.createElement('div')
    panel.id='movementLesson'
    document.getElementById('hud')!.append(panel)
  }
  panel.hidden=false
  const zh=language==='zh-CN'
  let label=''
  if(pad){
    const type={wall:t('Same floor behind wall'),above:t('Floor above'),below:zh?'楼下':'Floor below',stairs:t('Stairway')}[pad.kind]
    label=(zh?'听声练习':'Audio house')+'  /  '+type
  }else if(entrance){
    label=zh?'听声房 · 站到黄色圆圈试听':'Audio house · stand on gold circles'
  }else if(run){
    const time=run.elapsed.toFixed(1)+' s'
    if(run.stage==='ready')label=zh?'计时跑酷 · 沿蓝色箭头前进':'Time trial · follow the blue arrows'
    else if(run.stage==='finish')label=(zh?'跑酷完成':'Course complete')+'  /  '+time
    else{
      const next=gates[run.gate]
      const action=run.gate===3?(zh?'沿线跑':'Run'):run.gate===8?(zh?'终点':'Finish'):(zh?'翻越':'Vault')
      label=run.gate+'/'+gates.length+'  ·  '+action+' '+Math.ceil(Math.hypot(next.x-me.x,next.z-me.z))+' m  /  '+time
    }
  }
  if(panel.textContent!==label)panel.textContent=label
}
