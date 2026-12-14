import type {Config} from './types.js'

export type BotSkill={reaction:number;vision:number;error:number;turn:number;lapse:number}
export const botSkillBase:Readonly<Record<Config['difficulty'],Readonly<BotSkill>>>={
  easy:{reaction:.68,vision:75,error:.032,turn:3.3,lapse:.24},
  normal:{reaction:.4,vision:110,error:.018,turn:4.7,lapse:.16},
  hard:{reaction:.25,vision:145,error:.009,turn:6.1,lapse:.08}
}

function unitHash(seed:number,id:string){
  let hash=2166136261^seed
  for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619)
  hash=Math.imul(hash^(hash>>>16),0x7feb352d)
  hash=Math.imul(hash^(hash>>>15),0x846ca68b)
  return ((hash^(hash>>>16))>>>0)/4294967296
}

export function botSkill(difficulty:Config['difficulty'],seed:number,id:string):Readonly<BotSkill>{
  const base=botSkillBase[difficulty]
  const seat=/^bot(\d{1,5})$/.exec(id)
  // Spread sequential roster IDs across the interval, even in small rooms.
  // The seed rotates the spread; a reconnect or respawn does not reroll it.
  const u=seat?(unitHash(seed,'roster')+Number(seat[1])*.618033988749895)%1:unitHash(seed,id)
  const level=u*2-1
  return {
    reaction:base.reaction*(1-.2*level),
    vision:base.vision*(1+.08*level),
    error:base.error*(1-.18*level),
    turn:base.turn*(1+.12*level),
    lapse:base.lapse*(1-.15*level)
  }
}
